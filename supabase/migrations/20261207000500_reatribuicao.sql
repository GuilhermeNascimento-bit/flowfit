-- Gerente: reatribuir aluno manualmente e redistribuir a carteira de um personal.
-- A escolha "justa" do personal passa a viver numa função só, usada pelo cadastro e pela redistribuição.

-- Regra 1 (atribuição justa): personal ativo e disponível com MENOS alunos ativos;
-- empate => quem recebeu a última atribuição há mais tempo (nunca recebeu = há mais tempo).
-- Quem chama precisa segurar o lock da academia (select ... for update) para não haver corrida.
create function public._escolher_personal(p_academia uuid, p_excluir uuid)
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select u.id
  from public.usuario u
  where u.academia_id = p_academia
    and u.perfil = 'personal' and u.ativo and u.disponivel
    and u.id is distinct from p_excluir
  order by
    (select count(*) from public.aluno a where a.personal_id = u.id and a.status = 'ativo'),
    u.ultima_atribuicao_em asc nulls first,
    u.criado_em,
    u.id
  limit 1
$$;

create or replace function public.cadastrar_aluno(
  p_codigo_externo text,
  p_nome text,
  p_telefone text,
  p_email text,
  p_pre_anamnese jsonb,
  p_aceitou_termo boolean,
  p_agora timestamptz default null
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_agora timestamptz := public._agora(p_agora);
  v_academia public.academia;
  v_personal uuid;
  v_aluno uuid;
  v_anamnese uuid;
begin
  if v_eu.perfil not in ('recepcao', 'gerente') then
    perform public._sem_permissao();
  end if;
  if not coalesce(p_aceitou_termo, false) then
    raise exception 'consentimento_obrigatorio';
  end if;
  if p_pre_anamnese is not null and jsonb_typeof(p_pre_anamnese) <> 'object' then
    raise exception 'pre_anamnese_invalida';
  end if;

  -- Lock na linha da academia: dois cadastros simultâneos da mesma academia
  -- fazem a escolha do personal em fila. O segundo só conta os alunos depois
  -- que o primeiro gravou o dele, então não caem no mesmo personal.
  select * into v_academia from public.academia where id = v_eu.academia_id for update;

  v_personal := public._escolher_personal(v_academia.id, null);

  begin
    insert into public.aluno (
      academia_id, codigo_externo, nome, telefone, email,
      personal_id, atribuido_em, consentimento_em, consentimento_versao, cadastrado_por, criado_em
    ) values (
      v_academia.id, trim(p_codigo_externo), trim(p_nome),
      nullif(trim(p_telefone), ''), nullif(trim(p_email), ''),
      v_personal, case when v_personal is not null then v_agora end,
      v_agora, v_academia.versao_termo_atual, v_eu.id, v_agora
    )
    returning id into v_aluno;
  exception when unique_violation then
    raise exception 'codigo_aluno_duplicado';
  end;

  -- Regra 2: o prazo da anamnese conta a partir do cadastro.
  insert into public.anamnese (aluno_id, academia_id, pre_anamnese, prazo_em, criado_em)
  values (
    v_aluno, v_academia.id, coalesce(p_pre_anamnese, '{}'),
    v_agora + make_interval(days => v_academia.prazo_anamnese_dias), v_agora
  )
  returning id into v_anamnese;

  perform public._auditar(v_academia.id, v_eu.id, 'criar', 'aluno', v_aluno,
    jsonb_build_object('personal_id', v_personal, 'consentimento_versao', v_academia.versao_termo_atual));
  perform public._auditar(v_academia.id, v_eu.id, 'criar', 'anamnese', v_anamnese,
    jsonb_build_object('campos', public._campos(p_pre_anamnese)));

  if v_personal is not null then
    update public.usuario set ultima_atribuicao_em = v_agora where id = v_personal;
    perform public.notificar(v_academia.id, v_personal, null, 'aluno_atribuido',
      jsonb_build_object('aluno_id', v_aluno, 'aluno_nome', trim(p_nome)),
      'aluno_atribuido:' || v_aluno, v_agora);
  else
    -- Sem personal disponível: o cadastro segue e o gerente é avisado.
    perform public._notificar_gerentes(v_academia.id, 'aluno_sem_personal',
      jsonb_build_object('aluno_id', v_aluno, 'aluno_nome', trim(p_nome)),
      'aluno_sem_personal:' || v_aluno, v_agora);
  end if;

  return v_aluno;
end
$$;

-- Troca o personal de um aluno e avisa os envolvidos. Interno: quem chama valida permissão e lock.
create function public._trocar_personal(p_aluno public.aluno, p_novo uuid, p_por uuid, p_motivo text, p_agora timestamptz)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.aluno set personal_id = p_novo, atribuido_em = p_agora where id = p_aluno.id;
  update public.usuario set ultima_atribuicao_em = p_agora where id = p_novo;

  perform public._auditar(p_aluno.academia_id, p_por, 'reatribuir', 'aluno', p_aluno.id,
    jsonb_build_object('de', p_aluno.personal_id, 'para', p_novo, 'motivo', p_motivo));

  perform public.notificar(p_aluno.academia_id, p_novo, null, 'aluno_atribuido',
    jsonb_build_object('aluno_id', p_aluno.id, 'aluno_nome', p_aluno.nome),
    'aluno_atribuido:' || p_aluno.id || ':' || p_novo || ':' || extract(epoch from p_agora), p_agora);
  if p_aluno.personal_id is not null then
    perform public.notificar(p_aluno.academia_id, p_aluno.personal_id, null, 'aluno_reatribuido',
      jsonb_build_object('aluno_id', p_aluno.id, 'aluno_nome', p_aluno.nome),
      'aluno_reatribuido:' || p_aluno.id || ':' || p_aluno.personal_id || ':' || extract(epoch from p_agora), p_agora);
  end if;
end
$$;

-- Gerente escolhe o personal de um aluno.
create function public.reatribuir_aluno(p_aluno_id uuid, p_personal_id uuid, p_agora timestamptz default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_agora timestamptz := public._agora(p_agora);
  v_aluno public.aluno;
begin
  if v_eu.perfil <> 'gerente' then
    perform public._sem_permissao();
  end if;
  perform 1 from public.academia where id = v_eu.academia_id for update;

  select * into v_aluno from public.aluno
  where id = p_aluno_id and academia_id = v_eu.academia_id and status = 'ativo';
  if not found then
    perform public._sem_permissao();
  end if;

  if not exists (
    select 1 from public.usuario
    where id = p_personal_id and academia_id = v_eu.academia_id and perfil = 'personal' and ativo
  ) then
    raise exception 'personal_invalido';
  end if;
  if v_aluno.personal_id = p_personal_id then
    return; -- já é dele: nada a fazer
  end if;

  perform public._trocar_personal(v_aluno, p_personal_id, v_eu.id, 'manual', v_agora);
end
$$;

-- Redistribui os alunos ativos de um personal pela regra justa (sem ele).
-- Tudo ou nada: se não houver ninguém disponível, nada muda.
create function public.redistribuir_alunos(p_personal_id uuid, p_agora timestamptz default null)
returns int
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_agora timestamptz := public._agora(p_agora);
  v_aluno public.aluno;
  v_novo uuid;
  v_total int := 0;
begin
  if v_eu.perfil <> 'gerente' then
    perform public._sem_permissao();
  end if;
  if not exists (
    select 1 from public.usuario where id = p_personal_id and academia_id = v_eu.academia_id and perfil = 'personal'
  ) then
    raise exception 'personal_invalido';
  end if;

  perform 1 from public.academia where id = v_eu.academia_id for update;

  -- Um por vez: cada escolha já enxerga a carga atualizada pela anterior.
  for v_aluno in
    select * from public.aluno
    where personal_id = p_personal_id and academia_id = v_eu.academia_id and status = 'ativo'
    order by atribuido_em nulls first, criado_em
  loop
    v_novo := public._escolher_personal(v_eu.academia_id, p_personal_id);
    if v_novo is null then
      raise exception 'nenhum_personal_disponivel';
    end if;
    perform public._trocar_personal(v_aluno, v_novo, v_eu.id, 'redistribuicao', v_agora);
    -- Avanço mínimo no relógio: desempate por "atribuição mais antiga" funciona dentro do mesmo lote.
    v_agora := v_agora + interval '1 millisecond';
    v_total := v_total + 1;
  end loop;

  return v_total;
end
$$;

revoke execute on function public._escolher_personal(uuid, uuid) from public, anon, authenticated;
revoke execute on function public._trocar_personal(public.aluno, uuid, uuid, text, timestamptz) from public, anon, authenticated;
revoke execute on function public.reatribuir_aluno(uuid, uuid, timestamptz) from public, anon;
revoke execute on function public.redistribuir_alunos(uuid, timestamptz) from public, anon;
grant execute on function public.reatribuir_aluno(uuid, uuid, timestamptz) to authenticated;
grant execute on function public.redistribuir_alunos(uuid, timestamptz) to authenticated;

-- Auditoria legível para o gerente: quem, o quê, quando e de qual aluno.
-- Resolve o aluno a partir da entidade (anamnese/treino/justificativa) sem expor conteúdo.
create function public.listar_auditoria(p_entidade text default null, p_limite int default 100)
returns table (
  id bigint, criado_em timestamptz, usuario_nome text, acao text, entidade text,
  aluno_id uuid, aluno_nome text, detalhes jsonb
)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
begin
  if v_eu.perfil <> 'gerente' then
    perform public._sem_permissao();
  end if;

  return query
    select au.id, au.criado_em, u.nome, au.acao, au.entidade, al.id, al.nome, au.detalhes
    from public.auditoria au
    left join public.usuario u on u.id = au.usuario_id
    left join lateral (
      select case au.entidade
        when 'aluno' then au.entidade_id
        when 'anamnese' then (select an.aluno_id from public.anamnese an where an.id = au.entidade_id)
        when 'treino' then (select t.aluno_id from public.treino t where t.id = au.entidade_id)
        when 'justificativa' then (
          select t.aluno_id from public.justificativa j join public.treino t on t.id = j.treino_id
          where j.id = au.entidade_id)
      end as aluno_id
    ) ref on true
    left join public.aluno al on al.id = ref.aluno_id
    where au.academia_id = v_eu.academia_id
      and (p_entidade is null or au.entidade = p_entidade)
    order by au.id desc
    limit least(greatest(coalesce(p_limite, 100), 1), 500);
end
$$;

revoke execute on function public.listar_auditoria(text, int) from public, anon;
grant execute on function public.listar_auditoria(text, int) to authenticated;
