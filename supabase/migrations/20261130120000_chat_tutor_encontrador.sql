-- ============================================================================
-- PetSafe — Chat em tempo real entre Encontrador (público) e Tutor (logado)
-- ============================================================================

-- 1. TABELAS
create table if not exists public.chat_conversas (
  id uuid not null default gen_random_uuid(),
  pet_id uuid not null,
  medalha_id uuid not null,
  tutor_id uuid not null,
  encontrador_nome text,
  token_hash text not null,
  status text not null default 'ativa'::text,
  ultima_mensagem_texto text,
  ultima_mensagem_em timestamp with time zone not null default now(),
  ultima_mensagem_remetente text,
  nao_lidas_tutor integer not null default 0,
  nao_lidas_encontrador integer not null default 0,
  criado_em timestamp with time zone not null default now(),
  atualizado_em timestamp with time zone not null default now(),
  constraint chat_conversas_pkey primary key (id),
  constraint chat_conversas_token_hash_unique unique (token_hash),
  constraint chat_conversas_status_check check (status in ('ativa', 'encerrada')),
  constraint chat_conversas_ultima_remetente_check check (
    ultima_mensagem_remetente is null or ultima_mensagem_remetente in ('encontrador', 'tutor')
  ),
  constraint chat_conversas_nao_lidas_tutor_check check (nao_lidas_tutor >= 0),
  constraint chat_conversas_nao_lidas_encontrador_check check (nao_lidas_encontrador >= 0),
  constraint chat_conversas_pet_id_fkey foreign key (pet_id) references public.pets(id) on delete cascade,
  constraint chat_conversas_medalha_id_fkey foreign key (medalha_id) references public.medalhas(id) on delete cascade,
  constraint chat_conversas_tutor_id_fkey foreign key (tutor_id) references public.usuarios(id) on delete cascade
);

create table if not exists public.chat_mensagens (
  id uuid not null default gen_random_uuid(),
  conversa_id uuid not null,
  remetente text not null,
  tipo text not null default 'texto'::text,
  conteudo text,
  latitude double precision,
  longitude double precision,
  lida_em timestamp with time zone,
  criado_em timestamp with time zone not null default now(),
  constraint chat_mensagens_pkey primary key (id),
  constraint chat_mensagens_conversa_id_fkey foreign key (conversa_id) references public.chat_conversas(id) on delete cascade,
  constraint chat_mensagens_remetente_check check (remetente in ('encontrador', 'tutor')),
  constraint chat_mensagens_tipo_check check (tipo in ('texto', 'localizacao')),
  constraint chat_mensagens_conteudo_ou_localizacao_check check (
    (
      tipo = 'texto'
      and conteudo is not null
      and char_length(btrim(conteudo)) between 1 and 1000
    )
    or (
      tipo = 'localizacao'
      and latitude is not null
      and longitude is not null
      and latitude between -90 and 90
      and longitude between -180 and 180
      and (conteudo is null or char_length(btrim(conteudo)) <= 1000)
    )
  )
);

-- 2. ÍNDICES
create index if not exists idx_chat_conversas_tutor_ordem
  on public.chat_conversas (tutor_id, ultima_mensagem_em desc);

create index if not exists idx_chat_conversas_tutor_nao_lidas
  on public.chat_conversas (tutor_id)
  where nao_lidas_tutor > 0;

create index if not exists idx_chat_conversas_medalha_criado
  on public.chat_conversas (medalha_id, criado_em desc);

create index if not exists idx_chat_conversas_pet
  on public.chat_conversas (pet_id);

create index if not exists idx_chat_mensagens_conversa_criado
  on public.chat_mensagens (conversa_id, criado_em asc);

-- 3. TRIGGERS
create or replace function public.sincronizar_ultima_mensagem_chat()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_preview text;
begin
  if new.tipo = 'localizacao' then
    v_preview := coalesce(
      '📍 ' || left(nullif(btrim(new.conteudo), ''), 120),
      '📍 Localização compartilhada'
    );
  else
    v_preview := left(btrim(new.conteudo), 160);
  end if;

  update public.chat_conversas
  set
    ultima_mensagem_texto = v_preview,
    ultima_mensagem_em = new.criado_em,
    ultima_mensagem_remetente = new.remetente,
    nao_lidas_tutor = nao_lidas_tutor + case when new.remetente = 'encontrador' then 1 else 0 end,
    nao_lidas_encontrador = nao_lidas_encontrador + case when new.remetente = 'tutor' then 1 else 0 end,
    atualizado_em = now()
  where id = new.conversa_id;

  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'trg_chat_conversas_atualizado_em'
  ) then
    create trigger trg_chat_conversas_atualizado_em
      before update on public.chat_conversas
      for each row execute function public.set_atualizado_em();
  end if;

  if not exists (
    select 1 from pg_trigger where tgname = 'trg_chat_mensagens_sincronizar'
  ) then
    create trigger trg_chat_mensagens_sincronizar
      after insert on public.chat_mensagens
      for each row execute function public.sincronizar_ultima_mensagem_chat();
  end if;
end $$;

-- 4. RLS E PERMISSÕES GRANULARES
alter table public.chat_conversas enable row level security;
alter table public.chat_mensagens enable row level security;

revoke all on public.chat_conversas from public, anon;
revoke all on public.chat_mensagens from public, anon;

grant select on public.chat_conversas to authenticated;
grant update (status, nao_lidas_tutor) on public.chat_conversas to authenticated;

grant select, insert on public.chat_mensagens to authenticated;
grant update (lida_em) on public.chat_mensagens to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'chat_conversas' and policyname = 'chat_conversas_select_tutor'
  ) then
    create policy "chat_conversas_select_tutor"
      on public.chat_conversas for select
      to authenticated
      using ((select auth.uid()) = tutor_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'chat_conversas' and policyname = 'chat_conversas_update_tutor'
  ) then
    create policy "chat_conversas_update_tutor"
      on public.chat_conversas for update
      to authenticated
      using ((select auth.uid()) = tutor_id)
      with check ((select auth.uid()) = tutor_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'chat_mensagens' and policyname = 'chat_mensagens_select_tutor'
  ) then
    create policy "chat_mensagens_select_tutor"
      on public.chat_mensagens for select
      to authenticated
      using (
        exists (
          select 1 from public.chat_conversas c
          where c.id = chat_mensagens.conversa_id
            and c.tutor_id = (select auth.uid())
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'chat_mensagens' and policyname = 'chat_mensagens_insert_tutor'
  ) then
    create policy "chat_mensagens_insert_tutor"
      on public.chat_mensagens for insert
      to authenticated
      with check (
        remetente = 'tutor'
        and exists (
          select 1 from public.chat_conversas c
          where c.id = chat_mensagens.conversa_id
            and c.tutor_id = (select auth.uid())
            and c.status = 'ativa'
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'chat_mensagens' and policyname = 'chat_mensagens_update_lida_tutor'
  ) then
    create policy "chat_mensagens_update_lida_tutor"
      on public.chat_mensagens for update
      to authenticated
      using (
        remetente = 'encontrador'
        and exists (
          select 1 from public.chat_conversas c
          where c.id = chat_mensagens.conversa_id
            and c.tutor_id = (select auth.uid())
        )
      )
      with check (
        remetente = 'encontrador'
        and exists (
          select 1 from public.chat_conversas c
          where c.id = chat_mensagens.conversa_id
            and c.tutor_id = (select auth.uid())
        )
      );
  end if;
end $$;

-- 5. REALTIME
alter table public.chat_conversas replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_conversas'
  ) then
    alter publication supabase_realtime add table public.chat_conversas;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_mensagens'
  ) then
    alter publication supabase_realtime add table public.chat_mensagens;
  end if;
end $$;

-- 6. RPCs PARA O ENCONTRADOR (PÚBLICAS POR TOKEN DE SESSÃO) E TUTOR
create or replace function public.iniciar_conversa_publica(
  p_codigo text,
  p_encontrador_nome text default null,
  p_mensagem_inicial text default null,
  p_latitude double precision default null,
  p_longitude double precision default null
)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_codigo text := public.normalizar_codigo_medalha(p_codigo);
  v_medalha_id uuid;
  v_pet_id uuid;
  v_tutor_id uuid;
  v_pet_nome text;
  v_pet_especie text;
  v_pet_foto_url text;
  v_tutor_nome text;
  v_encontrador text := left(nullif(btrim(p_encontrador_nome), ''), 120);
  v_mensagem text := left(nullif(btrim(p_mensagem_inicial), ''), 1000);
  v_token text;
  v_token_hash text;
  v_conversa_id uuid;
  v_tem_coords boolean := (p_latitude is not null or p_longitude is not null);
begin
  select
    m.id,
    p.id,
    p.tutor_id,
    p.nome,
    p.especie,
    p.foto_url,
    split_part(btrim(u.nome), ' ', 1)
  into
    v_medalha_id,
    v_pet_id,
    v_tutor_id,
    v_pet_nome,
    v_pet_especie,
    v_pet_foto_url,
    v_tutor_nome
  from public.medalhas m
  join public.pets p on p.id = m.pet_id
  join public.usuarios u on u.id = p.tutor_id
  where m.codigo_qr = v_codigo
    and m.status = 'ativa'
  limit 1;

  if v_medalha_id is null then
    raise exception 'Medalha não encontrada ou desativada.' using errcode = 'PT404';
  end if;

  if v_tem_coords and (
    p_latitude is null
    or p_longitude is null
    or p_latitude not between -90 and 90
    or p_longitude not between -180 and 180
  ) then
    raise exception 'Localização inválida.' using errcode = 'PT400';
  end if;

  if not v_tem_coords and v_mensagem is null then
    raise exception 'Escreva uma mensagem ou envie sua localização para iniciar a conversa.'
      using errcode = 'PT400';
  end if;

  if (
    select count(*) from public.chat_conversas c
    where c.medalha_id = v_medalha_id
      and c.criado_em > now() - interval '10 minutes'
  ) >= 5 then
    raise exception 'Muitas conversas iniciadas recentemente. Tente novamente em alguns minutos.'
      using errcode = 'PT429';
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  v_token_hash := encode(extensions.digest(v_token::text, 'sha256'::text), 'hex');

  insert into public.chat_conversas (
    pet_id,
    medalha_id,
    tutor_id,
    encontrador_nome,
    token_hash
  )
  values (
    v_pet_id,
    v_medalha_id,
    v_tutor_id,
    v_encontrador,
    v_token_hash
  )
  returning id into v_conversa_id;

  if v_tem_coords then
    insert into public.chat_mensagens (
      conversa_id,
      remetente,
      tipo,
      conteudo,
      latitude,
      longitude
    )
    values (
      v_conversa_id,
      'encontrador',
      'localizacao',
      v_mensagem,
      p_latitude,
      p_longitude
    );
  else
    insert into public.chat_mensagens (
      conversa_id,
      remetente,
      tipo,
      conteudo
    )
    values (
      v_conversa_id,
      'encontrador',
      'texto',
      v_mensagem
    );
  end if;

  return json_build_object(
    'conversa_id', v_conversa_id,
    'token_acesso', v_token,
    'status', 'ativa',
    'encontrador_nome', v_encontrador,
    'pet_nome', v_pet_nome,
    'pet_especie', v_pet_especie,
    'pet_foto_url', v_pet_foto_url,
    'tutor_primeiro_nome', coalesce(nullif(v_tutor_nome, ''), 'Tutor')
  );
end;
$$;

create or replace function public.obter_conversa_publica(
  p_conversa_id uuid,
  p_token text
)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token_hash text := encode(extensions.digest(coalesce(p_token, '')::text, 'sha256'::text), 'hex');
  v_conversa json;
  v_mensagens json;
begin
  select json_build_object(
    'id', c.id,
    'status', c.status,
    'encontrador_nome', c.encontrador_nome,
    'pet_nome', p.nome,
    'pet_especie', p.especie,
    'pet_foto_url', p.foto_url,
    'tutor_primeiro_nome', coalesce(nullif(split_part(btrim(u.nome), ' ', 1), ''), 'Tutor'),
    'ultima_mensagem_em', c.ultima_mensagem_em
  )
  into v_conversa
  from public.chat_conversas c
  join public.pets p on p.id = c.pet_id
  join public.usuarios u on u.id = c.tutor_id
  where c.id = p_conversa_id
    and c.token_hash = v_token_hash
  limit 1;

  if v_conversa is null then
    raise exception 'Conversa não encontrada.' using errcode = 'PT404';
  end if;

  update public.chat_mensagens
  set lida_em = now()
  where conversa_id = p_conversa_id
    and remetente = 'tutor'
    and lida_em is null;

  update public.chat_conversas
  set nao_lidas_encontrador = 0
  where id = p_conversa_id
    and nao_lidas_encontrador > 0;

  select coalesce(
    json_agg(
      json_build_object(
        'id', m.id,
        'conversa_id', m.conversa_id,
        'remetente', m.remetente,
        'tipo', m.tipo,
        'conteudo', m.conteudo,
        'latitude', m.latitude,
        'longitude', m.longitude,
        'lida_em', m.lida_em,
        'criado_em', m.criado_em
      )
      order by m.criado_em asc, m.id asc
    ),
    '[]'::json
  )
  into v_mensagens
  from public.chat_mensagens m
  where m.conversa_id = p_conversa_id;

  return json_build_object(
    'conversa', v_conversa,
    'mensagens', v_mensagens
  );
end;
$$;

create or replace function public.enviar_mensagem_publica(
  p_conversa_id uuid,
  p_token text,
  p_conteudo text default null,
  p_latitude double precision default null,
  p_longitude double precision default null
)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token_hash text := encode(extensions.digest(coalesce(p_token, '')::text, 'sha256'::text), 'hex');
  v_status text;
  v_conteudo text := left(nullif(btrim(p_conteudo), ''), 1000);
  v_tem_coords boolean := (p_latitude is not null or p_longitude is not null);
  v_nova public.chat_mensagens;
begin
  select c.status into v_status
  from public.chat_conversas c
  where c.id = p_conversa_id
    and c.token_hash = v_token_hash
  limit 1;

  if v_status is null then
    raise exception 'Conversa não encontrada.' using errcode = 'PT404';
  end if;

  if v_status <> 'ativa' then
    raise exception 'Esta conversa foi encerrada pelo tutor.' using errcode = 'PT409';
  end if;

  if (
    select count(*) from public.chat_mensagens m
    where m.conversa_id = p_conversa_id
      and m.remetente = 'encontrador'
      and m.criado_em > now() - interval '1 minute'
  ) >= 20 then
    raise exception 'Muitas mensagens seguidas. Aguarde um instante para enviar novamente.'
      using errcode = 'PT429';
  end if;

  if v_tem_coords then
    if p_latitude is null
       or p_longitude is null
       or p_latitude not between -90 and 90
       or p_longitude not between -180 and 180 then
      raise exception 'Localização inválida.' using errcode = 'PT400';
    end if;

    insert into public.chat_mensagens (
      conversa_id,
      remetente,
      tipo,
      conteudo,
      latitude,
      longitude
    )
    values (
      p_conversa_id,
      'encontrador',
      'localizacao',
      v_conteudo,
      p_latitude,
      p_longitude
    )
    returning * into v_nova;
  else
    if v_conteudo is null then
      raise exception 'Digite uma mensagem antes de enviar.' using errcode = 'PT400';
    end if;

    insert into public.chat_mensagens (
      conversa_id,
      remetente,
      tipo,
      conteudo
    )
    values (
      p_conversa_id,
      'encontrador',
      'texto',
      v_conteudo
    )
    returning * into v_nova;
  end if;

  return json_build_object(
    'id', v_nova.id,
    'conversa_id', v_nova.conversa_id,
    'remetente', v_nova.remetente,
    'tipo', v_nova.tipo,
    'conteudo', v_nova.conteudo,
    'latitude', v_nova.latitude,
    'longitude', v_nova.longitude,
    'lida_em', v_nova.lida_em,
    'criado_em', v_nova.criado_em
  );
end;
$$;

create or replace function public.marcar_conversa_lida_tutor(p_conversa_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Faça login para marcar a conversa como lida.' using errcode = 'PT401';
  end if;

  update public.chat_mensagens
  set lida_em = now()
  where conversa_id = p_conversa_id
    and remetente = 'encontrador'
    and lida_em is null;

  update public.chat_conversas
  set nao_lidas_tutor = 0
  where id = p_conversa_id
    and tutor_id = v_uid
    and nao_lidas_tutor > 0;
end;
$$;

-- Permissões explícitas nas funções
revoke all on function public.iniciar_conversa_publica(
  text, text, text, double precision, double precision
) from public;
grant execute on function public.iniciar_conversa_publica(
  text, text, text, double precision, double precision
) to anon, authenticated;

revoke all on function public.obter_conversa_publica(uuid, text) from public;
grant execute on function public.obter_conversa_publica(uuid, text) to anon, authenticated;

revoke all on function public.enviar_mensagem_publica(
  uuid, text, text, double precision, double precision
) from public;
grant execute on function public.enviar_mensagem_publica(
  uuid, text, text, double precision, double precision
) to anon, authenticated;

revoke all on function public.marcar_conversa_lida_tutor(uuid) from public, anon;
grant execute on function public.marcar_conversa_lida_tutor(uuid) to authenticated;

revoke all on function public.sincronizar_ultima_mensagem_chat() from public, anon, authenticated;
