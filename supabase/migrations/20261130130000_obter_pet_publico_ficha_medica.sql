-- ============================================================================
-- PetSafe — Inclui ficha médica básica na página pública da medalha
-- ============================================================================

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
    ),
    'ficha_medica', case
      when fm.pet_id is null then null
      else json_build_object(
        'peso_kg', fm.peso_kg,
        'castrado', fm.castrado,
        'tipo_sanguineo', nullif(btrim(fm.tipo_sanguineo), ''),
        'microchip', nullif(btrim(fm.microchip), ''),
        'alergias', nullif(btrim(fm.alergias), ''),
        'doencas_cronicas', nullif(btrim(fm.doencas_cronicas), ''),
        'medicamentos_uso', nullif(btrim(fm.medicamentos_uso), ''),
        'veterinario_nome', nullif(btrim(fm.veterinario_nome), ''),
        'veterinario_telefone', nullif(btrim(fm.veterinario_telefone), ''),
        'observacoes_medicas', nullif(btrim(fm.observacoes_medicas), '')
      )
    end
  )
  from public.medalhas m
  join public.pets p on p.id = m.pet_id
  join public.usuarios u on u.id = p.tutor_id
  left join public.ficha_medica fm on fm.pet_id = p.id
  where m.codigo_qr = public.normalizar_codigo_medalha(p_codigo)
    and m.status = 'ativa'
  limit 1;
$$;

revoke all on function public.obter_pet_publico(text) from public;
grant execute on function public.obter_pet_publico(text) to anon, authenticated;
