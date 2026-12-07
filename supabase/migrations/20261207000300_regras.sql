-- Regras de negócio (RPCs).
-- Todas são security definer com search_path vazio: passam por cima do RLS,
-- então cada uma confere permissão e academia por conta própria.

-- ===========================================================================
-- Auxiliares internos (sem grant para ninguém da API)
-- ===========================================================================

-- Relógio. Só uma sessão direta do postgres (testes, pg_cron) pode fixar a data.
-- Pela API a sessão é 'authenticator', então p_agora é ignorado: ninguém forja datas.
create function public._agora(p_agora timestamptz)
returns timestamptz
language sql stable
set search_path = ''
as $$
  select case when session_user = 'postgres' and p_agora is not null then p_agora else now() end
$$;

-- Usuário logado e ativo, ou erro.
create function public._usuario_atual()
returns public.usuario
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v public.usuario;
begin
  select * into v from public.usuario where id = auth.uid() and ativo;
  if not found then
    raise exception 'usuario_nao_autorizado' using errcode = '42501';
  end if;
  return v;
end
$$;

create function public._sem_permissao()
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'sem_permissao' using errcode = '42501';
end
$$;

-- Nomes dos campos de um objeto JSON. A auditoria guarda isto, nunca os valores.
create function public._campos(p jsonb)
returns text[]
language sql immutable
set search_path = ''
as $$
  select coalesce(array_agg(k order by k), '{}')
  from jsonb_object_keys(case when jsonb_typeof(p) = 'object' then p else '{}'::jsonb end) k
$$;

create function public._auditar(
  p_academia uuid, p_usuario uuid, p_acao text, p_entidade text, p_entidade_id uuid,
  p_detalhes jsonb default '{}'
)
returns void
language sql security definer
set search_path = ''
as $$
  insert into public.auditoria (academia_id, usuario_id, acao, entidade, entidade_id, detalhes)
  values (p_academia, p_usuario, p_acao, p_entidade, p_entidade_id, coalesce(p_detalhes, '{}'))
$$;

-- Interface única de notificação. V1: só grava na tabela.
-- Destinatário é um usuário da equipe OU um aluno. chave_unica torna o envio idempotente.
-- Retorna true se a notificação foi criada agora.
create function public.notificar(
  p_academia uuid, p_usuario uuid, p_aluno uuid, p_tipo text, p_dados jsonb,
  p_chave text default null, p_agora timestamptz default null
)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  v_n int;
begin
  insert into public.notificacao
    (academia_id, destinatario_usuario_id, destinatario_aluno_id, tipo, dados, chave_unica, criado_em)
  values
    (p_academia, p_usuario, p_aluno, p_tipo, coalesce(p_dados, '{}'), p_chave, public._agora(p_agora))
  on conflict (chave_unica) do nothing;
  get diagnostics v_n = row_count;
  return v_n > 0;
end
$$;

-- Notifica todos os gerentes ativos da academia. Retorna quantas foram criadas.
create function public._notificar_gerentes(
  p_academia uuid, p_tipo text, p_dados jsonb, p_chave text default null, p_agora timestamptz default null
)
returns int
language plpgsql security definer
set search_path = ''
as $$
declare
  v_g uuid;
  v_total int := 0;
begin
  for v_g in
    select id from public.usuario where academia_id = p_academia and perfil = 'gerente' and ativo
  loop
    if public.notificar(p_academia, v_g, null, p_tipo, p_dados,
                        case when p_chave is null then null else p_chave || ':' || v_g end, p_agora) then
      v_total := v_total + 1;
    end if;
  end loop;
  return v_total;
end
$$;

-- Data/hora vinda da catraca. Aceita ISO 8601; sem fuso => horário de São Paulo.
create function public._ler_data_hora(p text)
returns timestamptz
language plpgsql stable
set search_path = ''
as $$
declare
  v text := trim(p);
begin
  if v !~ '^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}(:?\d{2})?)?$' then
    raise exception 'data_hora_invalida';
  end if;
  if v ~ '(Z|[+-]\d{2}(:?\d{2})?)$' then
    return v::timestamptz;
  end if;
  return v::timestamp at time zone 'America/Sao_Paulo';
end
$$;

-- ===========================================================================
-- Regra 1: cadastro do aluno com atribuição justa
-- ===========================================================================
create function public.cadastrar_aluno(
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

  -- Menos alunos ativos; empate => quem recebeu a última atribuição há mais tempo
  -- (nunca recebeu conta como "há mais tempo").
  select u.id into v_personal
  from public.usuario u
  where u.academia_id = v_academia.id
    and u.perfil = 'personal' and u.ativo and u.disponivel
  order by
    (select count(*) from public.aluno a where a.personal_id = u.id and a.status = 'ativo'),
    u.ultima_atribuicao_em asc nulls first,
    u.criado_em,
    u.id
  limit 1;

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

-- ===========================================================================
-- Regra 2 e 6: anamnese (leitura e escrita sempre auditadas)
-- ===========================================================================

-- Gerente da academia ou personal responsável. Qualquer outro caso (inclusive
-- aluno inexistente ou de outra academia) dá o mesmo erro, para não vazar existência.
create function public._aluno_do_responsavel(p_aluno uuid, p_eu public.usuario, p_gerente_pode boolean)
returns public.aluno
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v public.aluno;
begin
  select * into v from public.aluno where id = p_aluno and academia_id = p_eu.academia_id;
  if not found
     or not ((p_gerente_pode and p_eu.perfil = 'gerente')
             or (p_eu.perfil = 'personal' and v.personal_id = p_eu.id)) then
    perform public._sem_permissao();
  end if;
  return v;
end
$$;

create function public.ler_anamnese(p_aluno_id uuid, p_agora timestamptz default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_agora timestamptz := public._agora(p_agora);
  v_aluno public.aluno := public._aluno_do_responsavel(p_aluno_id, v_eu, true);
  v public.anamnese;
begin
  select * into v from public.anamnese where aluno_id = v_aluno.id;

  perform public._auditar(v_eu.academia_id, v_eu.id, 'ler', 'anamnese', v.id);

  return jsonb_build_object(
    'id', v.id,
    'aluno_id', v.aluno_id,
    'pre_anamnese', v.pre_anamnese,
    'dados', v.dados,
    'prazo_em', v.prazo_em,
    'concluida_em', v.concluida_em,
    'atrasada', v.concluida_em is null and v_agora > v.prazo_em
  );
end
$$;

-- Só o personal responsável preenche/conclui.
create function public.salvar_anamnese(
  p_aluno_id uuid, p_dados jsonb, p_concluir boolean default true, p_agora timestamptz default null
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_agora timestamptz := public._agora(p_agora);
  v_aluno public.aluno := public._aluno_do_responsavel(p_aluno_id, v_eu, false);
  v_id uuid;
begin
  if p_dados is null or jsonb_typeof(p_dados) <> 'object' or p_dados = '{}'::jsonb then
    raise exception 'dados_anamnese_invalidos';
  end if;

  update public.anamnese
  set dados = p_dados,
      atualizado_em = v_agora,
      concluida_em = coalesce(concluida_em, case when p_concluir then v_agora end),
      concluida_por = coalesce(concluida_por, case when p_concluir then v_eu.id end)
  where aluno_id = v_aluno.id
  returning id into v_id;

  perform public._auditar(v_eu.academia_id, v_eu.id, 'alterar', 'anamnese', v_id,
    jsonb_build_object('campos', public._campos(p_dados), 'concluir', coalesce(p_concluir, false)));
end
$$;

-- Pendências de anamnese (metadados apenas, sem conteúdo de saúde).
-- Gerente vê a academia toda; personal vê só os seus.
create function public.pendencias_anamnese(p_agora timestamptz default null)
returns table (
  aluno_id uuid, aluno_nome text, personal_id uuid, personal_nome text,
  prazo_em timestamptz, atrasada boolean
)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_agora timestamptz := public._agora(p_agora);
begin
  if v_eu.perfil not in ('gerente', 'personal') then
    perform public._sem_permissao();
  end if;

  return query
    select a.id, a.nome, a.personal_id, u.nome, an.prazo_em, v_agora > an.prazo_em
    from public.anamnese an
    join public.aluno a on a.id = an.aluno_id
    left join public.usuario u on u.id = a.personal_id
    where an.academia_id = v_eu.academia_id
      and an.concluida_em is null
      and a.status = 'ativo'
      and (v_eu.perfil = 'gerente' or a.personal_id = v_eu.id)
    order by an.prazo_em;
end
$$;

-- ===========================================================================
-- Regra 3: ciclo do treino
--   'renovar'  => o ativo vai para o histórico e começa um ciclo novo
--   'corrigir' => muda o conteúdo do ativo, mantendo o ciclo (auditado)
-- ===========================================================================
create function public.salvar_treino(
  p_aluno_id uuid, p_conteudo jsonb, p_modo text, p_agora timestamptz default null
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_agora timestamptz := public._agora(p_agora);
  v_aluno public.aluno := public._aluno_do_responsavel(p_aluno_id, v_eu, false);
  v_validade int;
  v_ativo public.treino;
  v_novo uuid;
  v_vence timestamptz;
begin
  if p_modo not in ('renovar', 'corrigir') then
    raise exception 'modo_invalido';
  end if;
  if p_conteudo is null or jsonb_typeof(p_conteudo) not in ('object', 'array') then
    raise exception 'conteudo_treino_invalido';
  end if;

  select * into v_ativo from public.treino where aluno_id = v_aluno.id and ativo for update;

  if p_modo = 'corrigir' then
    if v_ativo.id is null then
      raise exception 'sem_treino_ativo';
    end if;
    update public.treino set conteudo = p_conteudo, atualizado_em = v_agora where id = v_ativo.id;
    perform public._auditar(v_eu.academia_id, v_eu.id, 'corrigir', 'treino', v_ativo.id,
      jsonb_build_object('vence_em', v_ativo.vence_em));
    return v_ativo.id;
  end if;

  -- renovar
  if v_ativo.id is not null then
    update public.treino set ativo = false, encerrado_em = v_agora where id = v_ativo.id;
  end if;

  select validade_treino_dias into v_validade from public.academia where id = v_eu.academia_id;
  v_vence := v_agora + make_interval(days => v_validade);

  insert into public.treino (aluno_id, academia_id, personal_id, conteudo, inicio_em, vence_em, criado_em)
  values (v_aluno.id, v_eu.academia_id, v_eu.id, p_conteudo, v_agora, v_vence, v_agora)
  returning id into v_novo;

  perform public._auditar(v_eu.academia_id, v_eu.id, 'renovar', 'treino', v_novo,
    jsonb_build_object('treino_anterior', v_ativo.id, 'vence_em', v_vence));
  perform public.notificar(v_eu.academia_id, null, v_aluno.id, 'treino_novo',
    jsonb_build_object('treino_id', v_novo, 'vence_em', v_vence), 'treino_novo:' || v_novo, v_agora);

  return v_novo;
end
$$;

-- ===========================================================================
-- Regra 4: justificativa conferida pela catraca
-- ===========================================================================
create function public.justificar_treino_vencido(
  p_treino_id uuid, p_motivo public.motivo_justificativa, p_texto text, p_agora timestamptz default null
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_agora timestamptz := public._agora(p_agora);
  v_treino public.treino;
  v_acessos int;
  v_status public.status_justificativa;
  v_id uuid;
begin
  select t.* into v_treino
  from public.treino t
  join public.aluno a on a.id = t.aluno_id
  where t.id = p_treino_id
    and t.academia_id = v_eu.academia_id
    and a.personal_id = v_eu.id;
  if not found or v_eu.perfil <> 'personal' then
    perform public._sem_permissao();
  end if;

  if not v_treino.ativo then
    raise exception 'treino_nao_ativo';
  end if;
  if v_treino.vence_em > v_agora then
    raise exception 'treino_nao_vencido';
  end if;

  -- Acessos entre o vencimento e a data da justificativa.
  select count(*) into v_acessos
  from public.acesso
  where aluno_id = v_treino.aluno_id
    and data_hora >= v_treino.vence_em
    and data_hora <= v_agora;

  v_status := case
    when p_motivo = 'nao_encontrei_aluno' and v_acessos > 0 then 'contestada'
    else 'registrada'
  end;

  begin
    insert into public.justificativa
      (treino_id, academia_id, personal_id, motivo, texto, status, acessos_no_periodo, criado_em)
    values
      (v_treino.id, v_eu.academia_id, v_eu.id, p_motivo, nullif(trim(p_texto), ''), v_status, v_acessos, v_agora)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'treino_ja_justificado';
  end;

  perform public._auditar(v_eu.academia_id, v_eu.id, 'criar', 'justificativa', v_id,
    jsonb_build_object('treino_id', v_treino.id, 'motivo', p_motivo, 'status', v_status,
                       'acessos_no_periodo', v_acessos));

  if v_status = 'contestada' then
    perform public._notificar_gerentes(v_eu.academia_id, 'justificativa_contestada',
      jsonb_build_object('justificativa_id', v_id, 'treino_id', v_treino.id,
                         'aluno_id', v_treino.aluno_id, 'acessos_no_periodo', v_acessos),
      'justificativa_contestada:' || v_id, v_agora);
  end if;

  return v_id;
end
$$;

-- ===========================================================================
-- Catraca: importação idempotente. Recebe linhas já normalizadas pelo adaptador
-- do front: [{ "codigo_aluno": "...", "data_hora": "2026-12-01T08:30:00" }, ...]
-- ===========================================================================
create function public.importar_acessos(p_linhas jsonb)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  r record;
  v_aluno uuid;
  v_data_hora timestamptz;
  v_n int;
  v_importados int := 0;
  v_duplicados int := 0;
  v_sem_aluno int := 0;
  v_invalidos int := 0;
  v_resumo jsonb;
begin
  if v_eu.perfil <> 'gerente' then
    perform public._sem_permissao();
  end if;
  if p_linhas is null or jsonb_typeof(p_linhas) <> 'array' then
    raise exception 'linhas_invalidas';
  end if;
  if jsonb_array_length(p_linhas) > 50000 then
    raise exception 'arquivo_grande_demais';
  end if;

  for r in
    select x.codigo_aluno, x.data_hora
    from jsonb_to_recordset(p_linhas) as x(codigo_aluno text, data_hora text)
  loop
    if nullif(trim(r.codigo_aluno), '') is null then
      v_invalidos := v_invalidos + 1;
      continue;
    end if;
    begin
      v_data_hora := public._ler_data_hora(r.data_hora);
    exception when others then
      v_invalidos := v_invalidos + 1;
      continue;
    end;

    select id into v_aluno
    from public.aluno
    where academia_id = v_eu.academia_id and codigo_externo = trim(r.codigo_aluno);
    if not found then
      v_sem_aluno := v_sem_aluno + 1;
      continue;
    end if;

    insert into public.acesso (academia_id, aluno_id, data_hora, origem)
    values (v_eu.academia_id, v_aluno, v_data_hora, 'csv')
    on conflict (aluno_id, data_hora) do nothing;
    get diagnostics v_n = row_count;

    if v_n > 0 then
      v_importados := v_importados + 1;
    else
      v_duplicados := v_duplicados + 1;
    end if;
  end loop;

  v_resumo := jsonb_build_object(
    'importados', v_importados, 'duplicados', v_duplicados,
    'sem_aluno', v_sem_aluno, 'invalidos', v_invalidos
  );
  perform public._auditar(v_eu.academia_id, v_eu.id, 'importar', 'acesso', v_eu.academia_id, v_resumo);
  return v_resumo;
end
$$;

-- ===========================================================================
-- Regras 2, 3 e 5: avisos (idempotentes por chave_unica)
-- Pela API: só gerente, só a própria academia. Pelo pg_cron (sessão postgres): todas.
-- O aviso de vencimento ao aluno sai mesmo se houver justificativa (regra 5).
-- ===========================================================================
create function public.gerar_avisos(p_agora timestamptz default null)
returns int
language plpgsql security definer
set search_path = ''
as $$
declare
  v_agora timestamptz := public._agora(p_agora);
  v_academia uuid;
  v_eu public.usuario;
  r record;
  v_total int := 0;
begin
  if auth.uid() is not null then
    v_eu := public._usuario_atual();
    if v_eu.perfil <> 'gerente' then
      perform public._sem_permissao();
    end if;
    v_academia := v_eu.academia_id;
  elsif session_user <> 'postgres' then
    perform public._sem_permissao();
  end if;

  -- Treino perto de vencer (janela de aviso) ou já vencido.
  for r in
    select t.id, t.academia_id, t.aluno_id, t.vence_em, a.personal_id,
           t.vence_em <= v_agora as vencido
    from public.treino t
    join public.aluno a on a.id = t.aluno_id
    join public.academia ac on ac.id = t.academia_id
    where t.ativo
      and a.status = 'ativo'
      and (v_academia is null or t.academia_id = v_academia)
      and t.vence_em - make_interval(days => ac.aviso_vencimento_dias) <= v_agora
  loop
    if r.vencido then
      v_total := v_total
        + public.notificar(r.academia_id, null, r.aluno_id, 'treino_vencido',
            jsonb_build_object('treino_id', r.id, 'vence_em', r.vence_em),
            'treino_vencido:' || r.id || ':aluno', v_agora)::int
        + public._notificar_gerentes(r.academia_id, 'treino_vencido',
            jsonb_build_object('treino_id', r.id, 'aluno_id', r.aluno_id, 'vence_em', r.vence_em),
            'treino_vencido:' || r.id, v_agora);
      if r.personal_id is not null then
        v_total := v_total + public.notificar(r.academia_id, r.personal_id, null, 'treino_vencido',
            jsonb_build_object('treino_id', r.id, 'aluno_id', r.aluno_id, 'vence_em', r.vence_em),
            'treino_vencido:' || r.id || ':' || r.personal_id, v_agora)::int;
      end if;
    else
      v_total := v_total + public.notificar(r.academia_id, null, r.aluno_id, 'treino_vencendo',
          jsonb_build_object('treino_id', r.id, 'vence_em', r.vence_em),
          'treino_vencendo:' || r.id || ':aluno', v_agora)::int;
      if r.personal_id is not null then
        v_total := v_total + public.notificar(r.academia_id, r.personal_id, null, 'treino_vencendo',
            jsonb_build_object('treino_id', r.id, 'aluno_id', r.aluno_id, 'vence_em', r.vence_em),
            'treino_vencendo:' || r.id || ':' || r.personal_id, v_agora)::int;
      end if;
    end if;
  end loop;

  -- Anamnese atrasada.
  for r in
    select an.id, an.academia_id, an.aluno_id, an.prazo_em, a.personal_id
    from public.anamnese an
    join public.aluno a on a.id = an.aluno_id
    where an.concluida_em is null
      and a.status = 'ativo'
      and an.prazo_em < v_agora
      and (v_academia is null or an.academia_id = v_academia)
  loop
    v_total := v_total + public._notificar_gerentes(r.academia_id, 'anamnese_atrasada',
        jsonb_build_object('aluno_id', r.aluno_id, 'prazo_em', r.prazo_em),
        'anamnese_atrasada:' || r.id, v_agora);
    if r.personal_id is not null then
      v_total := v_total + public.notificar(r.academia_id, r.personal_id, null, 'anamnese_atrasada',
          jsonb_build_object('aluno_id', r.aluno_id, 'prazo_em', r.prazo_em),
          'anamnese_atrasada:' || r.id || ':' || r.personal_id, v_agora)::int;
    end if;
  end loop;

  return v_total;
end
$$;

-- ===========================================================================
-- Link do aluno (token). Guardamos só o sha256; o token aparece uma única vez.
-- ===========================================================================
create function public.gerar_token_aluno(p_aluno_id uuid)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_aluno public.aluno := public._aluno_do_responsavel(p_aluno_id, v_eu, true);
  v_token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  update public.aluno_token set revogado_em = now()
  where aluno_id = v_aluno.id and revogado_em is null;

  insert into public.aluno_token (aluno_id, academia_id, token_hash)
  values (v_aluno.id, v_aluno.academia_id, encode(extensions.digest(v_token, 'sha256'), 'hex'));

  perform public._auditar(v_aluno.academia_id, v_eu.id, 'gerar_token', 'aluno', v_aluno.id);
  return v_token;
end
$$;

create function public.revogar_token_aluno(p_aluno_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_aluno public.aluno := public._aluno_do_responsavel(p_aluno_id, v_eu, true);
begin
  update public.aluno_token set revogado_em = now()
  where aluno_id = v_aluno.id and revogado_em is null;
  perform public._auditar(v_aluno.academia_id, v_eu.id, 'revogar_token', 'aluno', v_aluno.id);
end
$$;

-- Aluno ativo dono de um token válido, ou erro.
create function public._aluno_por_token(p_token text)
returns public.aluno
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v public.aluno;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'token_invalido' using errcode = '42501';
  end if;
  select a.* into v
  from public.aluno_token t
  join public.aluno a on a.id = t.aluno_id
  where t.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and t.revogado_em is null
    and a.status = 'ativo';
  if not found then
    raise exception 'token_invalido' using errcode = '42501';
  end if;
  return v;
end
$$;

-- O que o aluno vê pelo link: treino atual e avisos. Nunca a anamnese.
create function public.treino_por_token(p_token text)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_aluno public.aluno := public._aluno_por_token(p_token);
  v_treino public.treino;
begin
  select * into v_treino from public.treino where aluno_id = v_aluno.id and ativo;

  return jsonb_build_object(
    'aluno_nome', v_aluno.nome,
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

create function public.pedir_ajuste_por_token(p_token text, p_mensagem text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_aluno public.aluno := public._aluno_por_token(p_token);
  v_treino uuid;
  v_id uuid;
begin
  if length(trim(coalesce(p_mensagem, ''))) not between 1 and 1000 then
    raise exception 'mensagem_invalida';
  end if;

  select id into v_treino from public.treino where aluno_id = v_aluno.id and ativo;
  if v_treino is null then
    raise exception 'sem_treino_ativo';
  end if;
  -- Freio contra abuso do link: no máximo 3 pedidos abertos por aluno.
  if (select count(*) from public.pedido_ajuste where aluno_id = v_aluno.id and status = 'aberto') >= 3 then
    raise exception 'limite_pedidos_abertos';
  end if;

  insert into public.pedido_ajuste (aluno_id, academia_id, treino_id, mensagem)
  values (v_aluno.id, v_aluno.academia_id, v_treino, trim(p_mensagem))
  returning id into v_id;

  if v_aluno.personal_id is not null then
    perform public.notificar(v_aluno.academia_id, v_aluno.personal_id, null, 'pedido_ajuste',
      jsonb_build_object('pedido_id', v_id, 'aluno_id', v_aluno.id, 'aluno_nome', v_aluno.nome),
      'pedido_ajuste:' || v_id);
  end if;
  return v_id;
end
$$;

create function public.atender_pedido_ajuste(p_pedido_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_pedido public.pedido_ajuste;
begin
  select * into v_pedido from public.pedido_ajuste
  where id = p_pedido_id and academia_id = v_eu.academia_id;
  if not found then
    perform public._sem_permissao();
  end if;
  perform public._aluno_do_responsavel(v_pedido.aluno_id, v_eu, true);

  update public.pedido_ajuste set status = 'atendido', atendido_em = now()
  where id = v_pedido.id and status = 'aberto';
end
$$;

-- ===========================================================================
-- Permissões: nenhuma função é executável por padrão; liberamos só as RPCs.
-- ===========================================================================
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.minha_academia(),
  public.meu_perfil(),
  public.cadastrar_aluno(text, text, text, text, jsonb, boolean, timestamptz),
  public.ler_anamnese(uuid, timestamptz),
  public.salvar_anamnese(uuid, jsonb, boolean, timestamptz),
  public.pendencias_anamnese(timestamptz),
  public.salvar_treino(uuid, jsonb, text, timestamptz),
  public.justificar_treino_vencido(uuid, public.motivo_justificativa, text, timestamptz),
  public.importar_acessos(jsonb),
  public.gerar_avisos(timestamptz),
  public.gerar_token_aluno(uuid),
  public.revogar_token_aluno(uuid),
  public.atender_pedido_ajuste(uuid)
to authenticated;

grant execute on function
  public.treino_por_token(text),
  public.pedir_ajuste_por_token(text, text)
to anon, authenticated;
