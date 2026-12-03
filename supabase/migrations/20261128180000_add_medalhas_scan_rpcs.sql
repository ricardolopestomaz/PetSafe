-- ============================================================================
-- PetSafe — Scan de medalhas (QR Code)
--   1. vincular_medalha:          tutor escaneia a medalha no app e liga ao pet
--   2. obter_pet_publico:          página pública que abre ao escanear a medalha
--   3. registrar_leitura_publica:  quem encontrou o pet envia a localização
--
-- As funções são SECURITY DEFINER para expor só os campos seguros ao público
-- (anon nunca lê pets/usuarios direto) e para o tutor conseguir vincular um
-- código que ainda não existe no banco (as policies de medalhas só enxergam
-- medalhas já ligadas aos pets do próprio tutor).
--
-- Os erros usam SQLSTATE 'PTxxx': o PostgREST responde com o código HTTP xxx
-- (400, 401, 404, 409, 429) e a mensagem vai no corpo, pronta para a tela.
-- ============================================================================

-- Código aceito: letras maiúsculas, números, "-" e "_" (4 a 64 caracteres).
-- O app sempre envia o código já normalizado (maiúsculo, sem espaços).
create or replace function public.normalizar_codigo_medalha(p_codigo text)
returns text
language sql
immutable
set search_path = ''
as $$
  select upper(btrim(coalesce(p_codigo, '')));
$$;

-- ---------------------------------------------------------------------------
-- 1. VINCULAR MEDALHA AO PET (tutor autenticado)
--    - Código novo: cria a medalha já vinculada e ativa.
--    - Código já do próprio tutor: move para o pet escolhido e reativa.
--    - Código de outro tutor: recusa.
--    O pet fica com uma única medalha ativa: as anteriores viram "inativa".
-- ---------------------------------------------------------------------------
create or replace function public.vincular_medalha(p_codigo text, p_pet_id uuid)
returns public.medalhas
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_codigo text := public.normalizar_codigo_medalha(p_codigo);
  v_existente public.medalhas;
  v_resultado public.medalhas;
begin
  if v_uid is null then
    raise exception 'Faça login para vincular uma medalha.' using errcode = 'PT401';
  end if;

  if v_codigo !~ '^[A-Z0-9_-]{4,64}$' then
    raise exception 'Código de medalha inválido.' using errcode = 'PT400';
  end if;

  if not exists (
    select 1 from public.pets p where p.id = p_pet_id and p.tutor_id = v_uid
  ) then
    raise exception 'Pet não encontrado.' using errcode = 'PT404';
  end if;

  select * into v_existente
  from public.medalhas m
  where m.codigo_qr = v_codigo
  for update;

  if v_existente.id is not null
     and v_existente.pet_id is not null
     and not exists (
       select 1 from public.pets p
       where p.id = v_existente.pet_id and p.tutor_id = v_uid
     ) then
    raise exception 'Esta medalha já está vinculada a outro tutor.' using errcode = 'PT409';
  end if;

  -- Desativa as outras medalhas ativas deste pet (troca de medalha)
  update public.medalhas
  set status = 'inativa'
  where pet_id = p_pet_id
    and status = 'ativa'
    and codigo_qr <> v_codigo;

  if v_existente.id is not null then
    update public.medalhas
    set pet_id = p_pet_id,
        status = 'ativa',
        data_ativacao = now()
    where id = v_existente.id
    returning * into v_resultado;
  else
    begin
      insert into public.medalhas (pet_id, codigo_qr, status, data_ativacao)
      values (p_pet_id, v_codigo, 'ativa', now())
      returning * into v_resultado;
    exception when unique_violation then
      raise exception 'Esta medalha acabou de ser vinculada por outra conta.' using errcode = 'PT409';
    end;
  end if;

  return v_resultado;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. DADOS PÚBLICOS DO PET (qualquer pessoa, sem login)
--    Retorna null se a medalha não existe, está inativa ou sem pet.
--    Só expõe o necessário para devolver o pet: nada de e-mail, endereço,
--    ids internos ou ficha médica.
-- ---------------------------------------------------------------------------
create or replace function public.obter_pet_publico(p_codigo text)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'codigo', m.codigo_qr,
    'pet', json_build_object(
      'nome', p.nome,
      'especie', p.especie,
      'raca', p.raca,
      'data_nascimento', p.data_nascimento,
      'foto_url', p.foto_url,
      'observacoes', p.observacoes
    ),
    'tutor', json_build_object(
      'primeiro_nome', split_part(btrim(u.nome), ' ', 1),
      'telefone', nullif(btrim(u.telefone), '')
    ),
    'contatos', coalesce(
      (
        select json_agg(
          json_build_object('nome', c.nome, 'telefone', c.telefone)
          order by c.prioridade nulls last, c.nome
        )
        from public.contatos_emergencia c
        where c.pet_id = p.id
      ),
      '[]'::json
    )
  )
  from public.medalhas m
  join public.pets p on p.id = m.pet_id
  join public.usuarios u on u.id = p.tutor_id
  where m.codigo_qr = public.normalizar_codigo_medalha(p_codigo)
    and m.status = 'ativa'
  limit 1;
$$;

-- ---------------------------------------------------------------------------
-- 3. REGISTRAR LEITURA PELA PÁGINA PÚBLICA
--    Exige a localização (o mapa do tutor depende dela) e só é chamada depois
--    que a pessoa autorizou a geolocalização no navegador (RNF09).
--    Limite simples anti-spam: 5 leituras por medalha a cada 10 minutos.
-- ---------------------------------------------------------------------------
create or replace function public.registrar_leitura_publica(
  p_codigo text,
  p_latitude double precision,
  p_longitude double precision,
  p_encontrado_nome text default null,
  p_encontrado_telefone text default null,
  p_mensagem text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_medalha_id uuid;
  v_leitura_id uuid;
begin
  select m.id into v_medalha_id
  from public.medalhas m
  where m.codigo_qr = public.normalizar_codigo_medalha(p_codigo)
    and m.status = 'ativa'
    and m.pet_id is not null;

  if v_medalha_id is null then
    raise exception 'Medalha não encontrada ou desativada.' using errcode = 'PT404';
  end if;

  if p_latitude is null or p_longitude is null
     or p_latitude not between -90 and 90
     or p_longitude not between -180 and 180 then
    raise exception 'Localização inválida.' using errcode = 'PT400';
  end if;

  if (
    select count(*) from public.leituras l
    where l.medalha_id = v_medalha_id
      and l.criado_em > now() - interval '10 minutes'
  ) >= 5 then
    raise exception 'Muitas leituras em pouco tempo. Tente novamente em alguns minutos.'
      using errcode = 'PT429';
  end if;

  insert into public.leituras (
    medalha_id, latitude, longitude,
    encontrado_nome, encontrado_telefone, mensagem
  )
  values (
    v_medalha_id, p_latitude, p_longitude,
    left(nullif(btrim(p_encontrado_nome), ''), 120),
    left(nullif(btrim(p_encontrado_telefone), ''), 30),
    left(nullif(btrim(p_mensagem), ''), 500)
  )
  returning id into v_leitura_id;

  return v_leitura_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------------
revoke all on function public.vincular_medalha(text, uuid) from public, anon;
grant execute on function public.vincular_medalha(text, uuid) to authenticated;

revoke all on function public.obter_pet_publico(text) from public;
grant execute on function public.obter_pet_publico(text) to anon, authenticated;

revoke all on function public.registrar_leitura_publica(
  text, double precision, double precision, text, text, text
) from public;
grant execute on function public.registrar_leitura_publica(
  text, double precision, double precision, text, text, text
) to anon, authenticated;
