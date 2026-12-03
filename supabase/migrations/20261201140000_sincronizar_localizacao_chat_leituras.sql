-- ============================================================================
-- PetSafe — Sincroniza localizações enviadas pelo encontrador no chat com leituras
-- ============================================================================

create or replace function public.registrar_leitura_de_chat_localizacao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_medalha_id uuid;
  v_encontrador text;
begin
  if new.remetente <> 'encontrador'
     or new.tipo <> 'localizacao'
     or new.latitude is null
     or new.longitude is null then
    return new;
  end if;

  begin
    select c.medalha_id, c.encontrador_nome
      into v_medalha_id, v_encontrador
    from public.chat_conversas c
    where c.id = new.conversa_id;

    if v_medalha_id is not null then
      insert into public.leituras (
        medalha_id,
        latitude,
        longitude,
        endereco_aprox,
        encontrado_nome,
        mensagem,
        criado_em
      )
      values (
        v_medalha_id,
        new.latitude,
        new.longitude,
        'Localização compartilhada via chat',
        left(nullif(btrim(v_encontrador), ''), 120),
        coalesce(
          left(nullif(btrim(new.conteudo), ''), 500),
          'Localização compartilhada no chat'
        ),
        new.criado_em
      );
    end if;
  exception when others then
    raise warning '[registrar_leitura_de_chat_localizacao] %', sqlerrm;
  end;

  return new;
end;
$$;

revoke all on function public.registrar_leitura_de_chat_localizacao() from public, anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'trg_chat_mensagens_registrar_leitura'
  ) then
    create trigger trg_chat_mensagens_registrar_leitura
      after insert on public.chat_mensagens
      for each row execute function public.registrar_leitura_de_chat_localizacao();
  end if;
end $$;

-- Backfill idempotente das localizações já enviadas anteriormente via chat
insert into public.leituras (
  medalha_id,
  latitude,
  longitude,
  endereco_aprox,
  encontrado_nome,
  mensagem,
  criado_em
)
select
  c.medalha_id,
  m.latitude,
  m.longitude,
  'Localização compartilhada via chat',
  left(nullif(btrim(c.encontrador_nome), ''), 120),
  coalesce(
    left(nullif(btrim(m.conteudo), ''), 500),
    'Localização compartilhada no chat'
  ),
  m.criado_em
from public.chat_mensagens m
join public.chat_conversas c on c.id = m.conversa_id
where m.remetente = 'encontrador'
  and m.tipo = 'localizacao'
  and m.latitude is not null
  and m.longitude is not null
  and not exists (
    select 1
    from public.leituras l
    where l.medalha_id = c.medalha_id
      and l.criado_em = m.criado_em
  );
