-- Dados que as telas da referência visual (docs/flowfit-referencia/) precisam.

-- 1) Link do aluno: acrescenta SÓ o nome do personal (card "Seu personal").
--    Nada de id, contato ou anamnese. O resto da resposta fica igual.
--    Personal desligado (inativo) não aparece: o nome vem nulo e a tela mostra "Personal a definir".
create or replace function public.treino_por_token(p_token text)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_aluno public.aluno := public._aluno_por_token(p_token);
  v_treino public.treino;
  v_personal_nome text;
begin
  select * into v_treino from public.treino where aluno_id = v_aluno.id and ativo;
  select u.nome into v_personal_nome from public.usuario u where u.id = v_aluno.personal_id and u.ativo;

  return jsonb_build_object(
    'aluno_nome', v_aluno.nome,
    'personal_nome', v_personal_nome,
    'treino', case when v_treino.id is null then null else jsonb_build_object(
      'id', v_treino.id,
      'conteudo', v_treino.conteudo,
      'inicio_em', v_treino.inicio_em,
      'vence_em', v_treino.vence_em,
      'vencido', v_treino.vence_em <= now()
    ) end,
    'avisos', coalesce((
      select jsonb_agg(jsonb_build_object('tipo', n.tipo, 'dados', n.dados, 'criado_em', n.criado_em)
                       order by n.criado_em desc)
      from (
        select * from public.notificacao
        where destinatario_aluno_id = v_aluno.id
        order by criado_em desc limit 20
      ) n
    ), '[]'::jsonb)
  );
end
$$;

-- 2) Último acesso na catraca por aluno ativo ("Sumidos há 15+ dias" / "Não vem há X dias").
--    Gerente e recepção da academia. Devolve só a data do último acesso (não o histórico).
--    Aluno sem acesso nenhum: ultimo_acesso nulo e a conta é feita a partir do cadastro (criado_em).
create function public.ultimos_acessos()
returns table (aluno_id uuid, criado_em timestamptz, ultimo_acesso timestamptz)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
begin
  if v_eu.perfil not in ('gerente', 'recepcao') then
    perform public._sem_permissao();
  end if;

  return query
    select a.id, a.criado_em, max(ac.data_hora)
    from public.aluno a
    left join public.acesso ac on ac.aluno_id = a.id
    where a.academia_id = v_eu.academia_id
      and a.status = 'ativo'
    group by a.id, a.criado_em;
end
$$;

revoke execute on function public.ultimos_acessos() from public, anon, authenticated;
grant execute on function public.ultimos_acessos() to authenticated;
