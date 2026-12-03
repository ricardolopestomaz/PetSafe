-- ============================================================================
-- PetSafe — Notificações (Issue #17) e Lembretes de Saúde (Issue #45)
--
-- O que esta migração faz:
--   1. preferencias_notificacao : como cada tutor quer ser avisado (canais,
--                                 categorias e antecedência).
--   2. dispositivos_push        : tokens Expo Push dos aparelhos do tutor.
--   3. lembretes_saude          : lembretes de cuidados ligados a tutor + pet.
--   4. notificacoes (existente) : passa a ser o registro único de avisos
--                                 (lembretes e leituras), com proteção contra
--                                 duplicidade e caixa de avisos no app.
--   5. Funções de servidor que GERAM os avisos respeitando as preferências
--      (o app nunca decide sozinho o que é enviado pelo servidor).
--
-- Segurança: RLS em todas as tabelas novas; o tutor só enxerga e altera os
-- próprios registros; tutor_id/usuario_id nunca vêm do app (default auth.uid()
-- + grants por coluna); as funções de envio só podem ser chamadas pelo
-- service_role (Edge Function / pg_cron), nunca pelo app.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. PREFERÊNCIAS DE NOTIFICAÇÃO (uma linha por tutor)
--    Sem linha = valores padrão (as funções de servidor usam coalesce).
-- ----------------------------------------------------------------------------
create table if not exists public.preferencias_notificacao (
  usuario_id uuid not null default auth.uid(),
  -- Canais
  canal_push boolean not null default true,
  canal_app boolean not null default true,
  canal_email boolean not null default false,
  -- Categorias
  lembretes_saude boolean not null default true,
  alertas_leitura boolean not null default true,
  -- Quanto tempo antes do horário do lembrete o aviso sai
  antecedencia_minutos integer not null default 0
    check (antecedencia_minutos in (0, 15, 60, 1440)),
  -- Fuso do aparelho, usado para escrever "às 10:00" na mensagem
  fuso_horario text not null default 'America/Sao_Paulo'
    check (char_length(fuso_horario) between 1 and 64),
  criado_em timestamp with time zone not null default now(),
  atualizado_em timestamp with time zone not null default now(),
  constraint preferencias_notificacao_pkey primary key (usuario_id),
  constraint preferencias_notificacao_usuario_id_fkey foreign key (usuario_id)
    references public.usuarios(id) on delete cascade
);

-- Rejeita fusos inválidos (um fuso inválido quebraria a geração dos avisos)
create or replace function public.validar_fuso_preferencias()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform now() at time zone new.fuso_horario;
  return new;
exception when others then
  raise exception 'Fuso horário inválido: %', new.fuso_horario
    using errcode = '22023';
end;
$$;

create trigger trg_preferencias_notificacao_fuso
  before insert or update of fuso_horario on public.preferencias_notificacao
  for each row execute function public.validar_fuso_preferencias();

create trigger trg_preferencias_notificacao_atualizado_em
  before update on public.preferencias_notificacao
  for each row execute function public.set_atualizado_em();

alter table public.preferencias_notificacao enable row level security;

create policy "tutor ve suas preferencias de notificacao"
  on public.preferencias_notificacao for select to authenticated
  using ((select auth.uid()) = usuario_id);

create policy "tutor cria suas preferencias de notificacao"
  on public.preferencias_notificacao for insert to authenticated
  with check ((select auth.uid()) = usuario_id);

create policy "tutor edita suas preferencias de notificacao"
  on public.preferencias_notificacao for update to authenticated
  using ((select auth.uid()) = usuario_id)
  with check ((select auth.uid()) = usuario_id);

-- Supabase pode dar ALL em tabelas novas para anon/authenticated (privilégios
-- padrão): revoga tudo antes de liberar só o necessário.
revoke all on public.preferencias_notificacao from anon, authenticated;
grant select, insert, update on public.preferencias_notificacao to authenticated;


-- ----------------------------------------------------------------------------
-- 2. DISPOSITIVOS (tokens Expo Push)
--    O app não grava direto na tabela: usa registrar_dispositivo_push(), que
--    transfere o token quando outro tutor entra no mesmo aparelho.
-- ----------------------------------------------------------------------------
create table if not exists public.dispositivos_push (
  id uuid not null default gen_random_uuid(),
  usuario_id uuid not null default auth.uid(),
  token text not null,
  plataforma text not null check (plataforma in ('ios', 'android')),
  ativo boolean not null default true,
  criado_em timestamp with time zone not null default now(),
  atualizado_em timestamp with time zone not null default now(),
  constraint dispositivos_push_pkey primary key (id),
  constraint dispositivos_push_token_unique unique (token),
  constraint dispositivos_push_token_formato
    check (token ~ '^(Expo|Exponent)PushToken\[[A-Za-z0-9_-]+\]$'),
  constraint dispositivos_push_usuario_id_fkey foreign key (usuario_id)
    references public.usuarios(id) on delete cascade
);

create index if not exists idx_dispositivos_push_usuario_ativo
  on public.dispositivos_push (usuario_id) where ativo;

create trigger trg_dispositivos_push_atualizado_em
  before update on public.dispositivos_push
  for each row execute function public.set_atualizado_em();

alter table public.dispositivos_push enable row level security;

create policy "tutor ve seus dispositivos"
  on public.dispositivos_push for select to authenticated
  using ((select auth.uid()) = usuario_id);

create policy "tutor remove seus dispositivos"
  on public.dispositivos_push for delete to authenticated
  using ((select auth.uid()) = usuario_id);

-- Supabase pode dar ALL em tabelas novas para anon/authenticated (privilégios
-- padrão): revoga tudo antes de liberar só o necessário.
revoke all on public.dispositivos_push from anon, authenticated;
grant select, delete on public.dispositivos_push to authenticated;

create or replace function public.registrar_dispositivo_push(
  p_token text,
  p_plataforma text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Sessão inválida' using errcode = '42501';
  end if;

  -- Um único comando atômico (sem janela de corrida entre checar e gravar):
  --   token novo            -> insere para o usuário autenticado;
  --   token do próprio dono -> atualiza plataforma e reativa;
  --   token de outro tutor  -> o WHERE impede o update, nada volta no RETURNING.
  -- usuario_id nunca é alterado em um dispositivo já cadastrado.
  insert into public.dispositivos_push (usuario_id, token, plataforma, ativo)
  values (v_uid, p_token, p_plataforma, true)
  on conflict (token) do update
    set plataforma = excluded.plataforma,
        ativo = true
    where public.dispositivos_push.usuario_id = v_uid
  returning id into v_id;

  if v_id is null then
    raise exception 'Este aparelho já está vinculado a outra conta'
      using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.registrar_dispositivo_push(text, text) from public, anon;
grant execute on function public.registrar_dispositivo_push(text, text) to authenticated;


-- ----------------------------------------------------------------------------
-- 3. LEMBRETES DE SAÚDE
-- ----------------------------------------------------------------------------
create table if not exists public.lembretes_saude (
  id uuid not null default gen_random_uuid(),
  tutor_id uuid not null default auth.uid(),
  pet_id uuid not null,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 120),
  descricao text check (descricao is null or char_length(descricao) <= 1000),
  tipo text not null default 'outro' check (
    tipo in ('vacina', 'vermifugo', 'antiparasitario', 'medicamento',
             'consulta', 'exame', 'higiene', 'outro')
  ),
  data_hora timestamp with time zone not null,
  concluido boolean not null default false,
  concluido_em timestamp with time zone,
  -- Momento em que o horário foi definido pela última vez. Só lembretes cujo
  -- horário estava no futuro quando foram agendados geram aviso.
  agendado_em timestamp with time zone not null default now(),
  criado_em timestamp with time zone not null default now(),
  atualizado_em timestamp with time zone not null default now(),
  constraint lembretes_saude_pkey primary key (id),
  constraint lembretes_saude_tutor_id_fkey foreign key (tutor_id)
    references public.usuarios(id) on delete cascade,
  constraint lembretes_saude_pet_id_fkey foreign key (pet_id)
    references public.pets(id) on delete cascade
);

create index if not exists idx_lembretes_saude_tutor_data
  on public.lembretes_saude (tutor_id, data_hora);
create index if not exists idx_lembretes_saude_pet_id
  on public.lembretes_saude (pet_id);
create index if not exists idx_lembretes_saude_pendentes
  on public.lembretes_saude (data_hora) where not concluido;

-- Mantém concluido_em/agendado_em coerentes e confirma no banco que o pet
-- pertence ao mesmo tutor do lembrete (validação de propriedade no servidor).
create or replace function public.lembretes_saude_antes_de_gravar()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_tutor_pet uuid;
begin
  if tg_op = 'UPDATE' then
    new.tutor_id := old.tutor_id; -- dono do lembrete nunca muda
  end if;

  select p.tutor_id into v_tutor_pet from public.pets p where p.id = new.pet_id;
  if v_tutor_pet is null or v_tutor_pet <> new.tutor_id then
    raise exception 'O pet informado não pertence a este tutor'
      using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    new.agendado_em := now();
    new.concluido_em := case when new.concluido then now() end;
  else
    if new.data_hora is distinct from old.data_hora
       or (old.concluido and not new.concluido) then
      new.agendado_em := now();
    else
      new.agendado_em := old.agendado_em;
    end if;

    if new.concluido and not old.concluido then
      new.concluido_em := now();
    elsif not new.concluido then
      new.concluido_em := null;
    else
      new.concluido_em := old.concluido_em;
    end if;
  end if;

  return new;
end;
$$;

create trigger trg_lembretes_saude_antes_de_gravar
  before insert or update on public.lembretes_saude
  for each row execute function public.lembretes_saude_antes_de_gravar();

create trigger trg_lembretes_saude_atualizado_em
  before update on public.lembretes_saude
  for each row execute function public.set_atualizado_em();

alter table public.lembretes_saude enable row level security;

create policy "tutor ve seus lembretes"
  on public.lembretes_saude for select to authenticated
  using ((select auth.uid()) = tutor_id);

create policy "tutor cria lembretes dos seus pets"
  on public.lembretes_saude for insert to authenticated
  with check (
    (select auth.uid()) = tutor_id
    and exists (
      select 1 from public.pets p
      where p.id = lembretes_saude.pet_id and p.tutor_id = (select auth.uid())
    )
  );

create policy "tutor edita seus lembretes"
  on public.lembretes_saude for update to authenticated
  using ((select auth.uid()) = tutor_id)
  with check (
    (select auth.uid()) = tutor_id
    and exists (
      select 1 from public.pets p
      where p.id = lembretes_saude.pet_id and p.tutor_id = (select auth.uid())
    )
  );

create policy "tutor apaga seus lembretes"
  on public.lembretes_saude for delete to authenticated
  using ((select auth.uid()) = tutor_id);

-- tutor_id, concluido_em, agendado_em e datas de controle não são graváveis pelo app
-- Supabase pode dar ALL em tabelas novas para anon/authenticated (privilégios
-- padrão): revoga tudo antes de liberar só o necessário.
revoke all on public.lembretes_saude from anon, authenticated;
grant select, delete on public.lembretes_saude to authenticated;
grant insert (pet_id, titulo, descricao, tipo, data_hora, concluido)
  on public.lembretes_saude to authenticated;
grant update (pet_id, titulo, descricao, tipo, data_hora, concluido)
  on public.lembretes_saude to authenticated;


-- ----------------------------------------------------------------------------
-- 4. NOTIFICAÇÕES (tabela já existente, até agora sem uso no app)
--    Passa a guardar avisos de lembretes além dos de leitura da medalha.
--    Linhas canal = 'app' formam a caixa de avisos do tutor.
-- ----------------------------------------------------------------------------
alter table public.notificacoes alter column leitura_id drop not null;

alter table public.notificacoes
  add column if not exists lembrete_id uuid,
  add column if not exists categoria text not null default 'alerta_leitura',
  add column if not exists titulo text,
  add column if not exists mensagem text,
  add column if not exists dados jsonb not null default '{}'::jsonb,
  -- Horário do lembrete no momento do aviso: chave contra duplicidade.
  -- Se o tutor remarcar o lembrete, o novo horário gera um novo aviso.
  add column if not exists referencia_em timestamp with time zone,
  add column if not exists tentativas integer not null default 0,
  add column if not exists reservado_em timestamp with time zone,
  add column if not exists erro text,
  add column if not exists lida_em timestamp with time zone,
  add column if not exists criado_em timestamp with time zone not null default now();

alter table public.notificacoes
  add constraint notificacoes_lembrete_id_fkey foreign key (lembrete_id)
    references public.lembretes_saude(id) on delete cascade,
  add constraint notificacoes_canal_check
    check (canal in ('push', 'app', 'email')),
  add constraint notificacoes_status_envio_check
    check (status_envio in ('pendente', 'enviando', 'enviado', 'erro', 'ignorado')),
  add constraint notificacoes_categoria_check
    check (categoria in ('lembrete_saude', 'alerta_leitura')),
  add constraint notificacoes_origem_check check (
    (categoria = 'alerta_leitura' and leitura_id is not null)
    or (categoria = 'lembrete_saude' and lembrete_id is not null)
  );

create unique index if not exists uq_notificacoes_lembrete_canal
  on public.notificacoes (lembrete_id, canal, referencia_em)
  where lembrete_id is not null;
create unique index if not exists uq_notificacoes_leitura_canal
  on public.notificacoes (leitura_id, canal, usuario_id)
  where leitura_id is not null;
create index if not exists idx_notificacoes_lembrete_id
  on public.notificacoes (lembrete_id);
create index if not exists idx_notificacoes_fila
  on public.notificacoes (criado_em)
  where status_envio in ('pendente', 'enviando');
create index if not exists idx_notificacoes_caixa
  on public.notificacoes (usuario_id, criado_em desc)
  where canal = 'app';

-- RLS já estava ligada; faltavam as policies
create policy "tutor ve suas notificacoes"
  on public.notificacoes for select to authenticated
  using ((select auth.uid()) = usuario_id);

create policy "tutor marca suas notificacoes como lidas"
  on public.notificacoes for update to authenticated
  using ((select auth.uid()) = usuario_id)
  with check ((select auth.uid()) = usuario_id);

create policy "tutor apaga suas notificacoes"
  on public.notificacoes for delete to authenticated
  using ((select auth.uid()) = usuario_id);

-- O app só lê, marca como lida e apaga. Quem cria é o servidor.
revoke all on public.notificacoes from anon, authenticated;
grant select, delete on public.notificacoes to authenticated;
grant update (lida_em) on public.notificacoes to authenticated;


-- ----------------------------------------------------------------------------
-- 5a. GERAÇÃO DOS AVISOS DE LEMBRETES (rodar a cada minuto via pg_cron)
--     Respeita: categoria lembretes_saude, cada canal e a antecedência.
--     A chave única impede avisos duplicados mesmo se rodar duas vezes.
-- ----------------------------------------------------------------------------
create or replace function public.gerar_notificacoes_lembretes()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer;
begin
  with devidos as (
    select
      l.id, l.tutor_id, l.pet_id, l.titulo, l.tipo, l.data_hora,
      p.nome as pet_nome,
      coalesce(pr.canal_push, true) as canal_push,
      coalesce(pr.canal_app, true) as canal_app,
      coalesce(pr.canal_email, false) as canal_email,
      coalesce(pr.fuso_horario, 'America/Sao_Paulo') as fuso
    from public.lembretes_saude l
    join public.pets p on p.id = l.pet_id and p.tutor_id = l.tutor_id
    left join public.preferencias_notificacao pr on pr.usuario_id = l.tutor_id
    where not l.concluido
      and coalesce(pr.lembretes_saude, true)
      and l.data_hora > l.agendado_em
      and l.data_hora - make_interval(mins => coalesce(pr.antecedencia_minutos, 0)) <= now()
      and l.data_hora > now() - interval '24 hours'
  ),
  inseridos as (
    insert into public.notificacoes (
      usuario_id, lembrete_id, categoria, canal, titulo, mensagem, dados,
      referencia_em, status_envio, enviado_em
    )
    select
      d.tutor_id,
      d.id,
      'lembrete_saude',
      c.canal,
      d.titulo || ' · ' || d.pet_nome,
      'Lembrete de ' || d.pet_nome || ' para '
        || to_char(d.data_hora at time zone d.fuso, 'DD/MM "às" HH24:MI') || '.',
      jsonb_build_object(
        'categoria', 'lembrete_saude',
        'lembreteId', d.id,
        'petId', d.pet_id,
        'tipo', d.tipo,
        'url', '/lembretes/editar?id=' || d.id
      ),
      d.data_hora,
      case when c.canal = 'app' then 'enviado' else 'pendente' end,
      case when c.canal = 'app' then now() end
    from devidos d
    cross join lateral (
      values ('push', d.canal_push), ('app', d.canal_app), ('email', d.canal_email)
    ) as c(canal, ativo)
    where c.ativo
    on conflict (lembrete_id, canal, referencia_em)
      where lembrete_id is not null
      do nothing
    returning 1
  )
  select count(*) into v_total from inseridos;

  return v_total;
end;
$$;

revoke all on function public.gerar_notificacoes_lembretes() from public, anon, authenticated;
grant execute on function public.gerar_notificacoes_lembretes() to service_role;


-- ----------------------------------------------------------------------------
-- 5b. AVISOS DE LEITURA DA MEDALHA (gerados na hora em que a leitura chega)
--     Respeita: categoria alertas_leitura e cada canal.
--     Uma falha aqui nunca impede o registro da leitura.
-- ----------------------------------------------------------------------------
create or replace function public.gerar_notificacoes_leitura()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pet_id uuid;
  v_pet_nome text;
  v_tutor uuid;
  v_push boolean;
  v_app boolean;
  v_email boolean;
  v_alertas boolean;
begin
  begin
    select p.id, p.nome, p.tutor_id into v_pet_id, v_pet_nome, v_tutor
    from public.medalhas m
    join public.pets p on p.id = m.pet_id
    where m.id = new.medalha_id;

    if v_tutor is null then
      return new;
    end if;

    select pr.canal_push, pr.canal_app, pr.canal_email, pr.alertas_leitura
      into v_push, v_app, v_email, v_alertas
    from public.preferencias_notificacao pr
    where pr.usuario_id = v_tutor;

    if not coalesce(v_alertas, true) then
      return new;
    end if;

    insert into public.notificacoes (
      usuario_id, leitura_id, categoria, canal, titulo, mensagem, dados,
      status_envio, enviado_em
    )
    select
      v_tutor,
      new.id,
      'alerta_leitura',
      c.canal,
      'A medalha de ' || v_pet_nome || ' foi escaneada',
      coalesce(
        'Leitura perto de ' || nullif(btrim(new.endereco_aprox), '') || '.',
        'Toque para ver os detalhes da leitura.'
      ),
      jsonb_build_object(
        'categoria', 'alerta_leitura',
        'leituraId', new.id,
        'petId', v_pet_id,
        'url', '/pet/' || v_pet_id
      ),
      case when c.canal = 'app' then 'enviado' else 'pendente' end,
      case when c.canal = 'app' then now() end
    from (
      values ('push', coalesce(v_push, true)),
             ('app', coalesce(v_app, true)),
             ('email', coalesce(v_email, false))
    ) as c(canal, ativo)
    where c.ativo
    on conflict (leitura_id, canal, usuario_id)
      where leitura_id is not null
      do nothing;
  exception when others then
    raise warning '[gerar_notificacoes_leitura] %', sqlerrm;
  end;

  return new;
end;
$$;

revoke all on function public.gerar_notificacoes_leitura() from public, anon, authenticated;

create trigger trg_leituras_gerar_notificacoes
  after insert on public.leituras
  for each row execute function public.gerar_notificacoes_leitura();


-- ----------------------------------------------------------------------------
-- 5c. FILA DE ENVIO (push/e-mail) usada pela Edge Function enviar-notificacoes
--     Confere as preferências DE NOVO no momento do envio: se o tutor desligou
--     o canal/categoria depois que o aviso foi gerado, ele é descartado.
-- ----------------------------------------------------------------------------
create or replace function public.reservar_notificacoes_envio(p_limite integer default 100)
returns table (
  id uuid,
  usuario_id uuid,
  canal text,
  categoria text,
  titulo text,
  mensagem text,
  dados jsonb
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  -- Descarta o que ficou velho ou foi desligado pelo tutor
  update public.notificacoes n
     set status_envio = 'ignorado',
         erro = case
           when n.criado_em < now() - interval '24 hours' then 'expirada'
           else 'desativada pelo tutor'
         end
    from public.notificacoes x
    left join public.preferencias_notificacao pr on pr.usuario_id = x.usuario_id
   where n.id = x.id
     and x.status_envio in ('pendente', 'enviando')
     and x.canal in ('push', 'email')
     and (
       x.criado_em < now() - interval '24 hours'
       or (x.canal = 'push' and not coalesce(pr.canal_push, true))
       or (x.canal = 'email' and not coalesce(pr.canal_email, false))
       or (x.categoria = 'lembrete_saude' and not coalesce(pr.lembretes_saude, true))
       or (x.categoria = 'alerta_leitura' and not coalesce(pr.alertas_leitura, true))
     );

  -- Lembrete concluído/apagado depois de gerado o aviso: não envia
  update public.notificacoes n
     set status_envio = 'ignorado', erro = 'lembrete concluído ou remarcado'
   where n.status_envio in ('pendente', 'enviando')
     and n.categoria = 'lembrete_saude'
     and not exists (
       select 1 from public.lembretes_saude l
        where l.id = n.lembrete_id
          and not l.concluido
          and l.data_hora = n.referencia_em
     );

  -- Esgotou as tentativas
  update public.notificacoes n
     set status_envio = 'erro', erro = coalesce(n.erro, 'tentativas esgotadas')
   where n.status_envio = 'enviando'
     and n.tentativas >= 3
     and n.reservado_em < now() - interval '5 minutes';

  return query
  with reservadas as (
    update public.notificacoes n
       set status_envio = 'enviando',
           tentativas = n.tentativas + 1,
           reservado_em = now()
     where n.id in (
       select f.id from public.notificacoes f
        where f.canal in ('push', 'email')
          and (
            f.status_envio = 'pendente'
            or (f.status_envio = 'enviando'
                and f.tentativas < 3
                and f.reservado_em < now() - interval '5 minutes')
          )
        order by f.criado_em
        limit greatest(1, least(p_limite, 500))
        for update skip locked
     )
    returning n.id, n.usuario_id, n.canal, n.categoria, n.titulo, n.mensagem, n.dados
  )
  select r.id, r.usuario_id, r.canal, r.categoria, r.titulo, r.mensagem, r.dados
    from reservadas r;
end;
$$;

revoke all on function public.reservar_notificacoes_envio(integer) from public, anon, authenticated;
grant execute on function public.reservar_notificacoes_envio(integer) to service_role;
