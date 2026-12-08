-- Ajustes da revisão das correções de 08/12:
--   1. disponibilidade/ativo do personal só por RPC (a API não contorna mais a redistribuição);
--   2. indisponibilizar_personal trava a academia antes de mexer no usuário (sem deadlock);
--   3. catraca: reconhecimento de quem "já entrou" também vai para a auditoria;
--   4. cadastrar_face trava o aluno (não grava biometria de quem está sendo inativado);
--   5. cadastro do aluno: a versão do termo que a tela mostrou tem que ser a vigente.
--
-- Atenção (efeito da 20261208000100): EXECUTE não é mais concedido por padrão. Toda função
-- nova usada em policy de RLS (como minha_academia/meu_perfil) precisa de
-- `grant execute ... to authenticated` explícito, senão a policy falha com permission denied.

-- ---------------------------------------------------------------------------
-- 1. Disponibilidade e ativo: sem UPDATE direto pela API.
-- ---------------------------------------------------------------------------
revoke update (ativo, disponivel) on public.usuario from authenticated;

create function public.disponibilizar_personal(p_personal_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
begin
  if v_eu.perfil <> 'gerente' then
    perform public._sem_permissao();
  end if;
  update public.usuario set disponivel = true
  where id = p_personal_id and academia_id = v_eu.academia_id and perfil = 'personal' and ativo;
  if not found then
    raise exception 'personal_invalido';
  end if;
  perform public._auditar(v_eu.academia_id, v_eu.id, 'disponibilizar', 'usuario', p_personal_id, '{}');
end
$$;

revoke execute on function public.disponibilizar_personal(uuid) from public, anon, authenticated;
grant execute on function public.disponibilizar_personal(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Lock da academia primeiro (mesma ordem de reatribuir/redistribuir/cadastrar).
-- ---------------------------------------------------------------------------
create or replace function public.indisponibilizar_personal(p_personal_id uuid, p_redistribuir boolean, p_agora timestamptz default null)
returns int
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_total int := 0;
begin
  if v_eu.perfil <> 'gerente' then
    perform public._sem_permissao();
  end if;
  perform 1 from public.academia where id = v_eu.academia_id for update;

  update public.usuario set disponivel = false
  where id = p_personal_id and academia_id = v_eu.academia_id and perfil = 'personal';
  if not found then
    raise exception 'personal_invalido';
  end if;

  perform public._auditar(v_eu.academia_id, v_eu.id, 'indisponibilizar', 'usuario', p_personal_id,
    jsonb_build_object('redistribuir', coalesce(p_redistribuir, false)));

  -- Mesma transação: se a redistribuição falhar, o personal continua disponível.
  if coalesce(p_redistribuir, false) then
    v_total := public.redistribuir_alunos(p_personal_id, p_agora);
  end if;
  return v_total;
end
$$;

-- ---------------------------------------------------------------------------
-- 3. Catraca: "já entrou" também é um reconhecimento auditado.
-- ---------------------------------------------------------------------------
create or replace function public.identificar_face(p_vetor jsonb, p_agora timestamptz default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_vetor extensions.vector := public._ler_vetor_face(p_vetor);
  v_agora timestamptz := public._agora(p_agora);
  v_aluno uuid;
  v_nome text;
  v_codigo text;
  v_distancia double precision;
  v_liberacao public.liberacao_catraca;
  v_ultima timestamptz;
begin
  if v_eu.perfil <> 'gerente' then
    perform public._sem_permissao();
  end if;

  select b.aluno_id, b.vetor operator(extensions.<->) v_vetor
    into v_aluno, v_distancia
  from public.biometria_facial b
  join public.aluno a on a.id = b.aluno_id
  where b.academia_id = v_eu.academia_id and a.status = 'ativo'
  order by b.vetor operator(extensions.<->) v_vetor
  limit 1;

  if v_aluno is null or v_distancia > public._limiar_face() then
    return jsonb_build_object('reconhecido', false);
  end if;

  select nome, codigo_externo into v_nome, v_codigo from public.aluno where id = v_aluno;
  select max(data_hora) into v_ultima from public.acesso where aluno_id = v_aluno and data_hora <= v_agora;

  -- Acabou de entrar: não libera de novo (senão cada giro vira uma entrada e a regra 4
  -- recebe acessos falsos). O reconhecimento fica registrado mesmo assim.
  if v_ultima is not null and v_ultima > v_agora - public._janela_reentrada() then
    perform public._auditar(v_eu.academia_id, v_eu.id, 'reconhecer', 'biometria', v_aluno,
      jsonb_build_object('distancia', round(v_distancia::numeric, 3), 'ja_entrou', true));
    return jsonb_build_object(
      'reconhecido', true, 'ja_entrou', true, 'aluno_id', v_aluno, 'nome', v_nome, 'codigo', v_codigo,
      'ultima_entrada', v_ultima
    );
  end if;

  update public.liberacao_catraca set status = 'substituida'
  where aluno_id = v_aluno and status = 'pendente' and expira_em >= v_agora;

  insert into public.liberacao_catraca (academia_id, aluno_id, reconhecido_em, expira_em, operador_id)
  values (v_eu.academia_id, v_aluno, v_agora, v_agora + public._prazo_passagem(), v_eu.id)
  returning * into v_liberacao;

  perform public._auditar(v_eu.academia_id, v_eu.id, 'reconhecer', 'biometria', v_aluno,
    jsonb_build_object('distancia', round(v_distancia::numeric, 3)));

  return jsonb_build_object(
    'reconhecido', true, 'ja_entrou', false, 'aluno_id', v_aluno, 'nome', v_nome, 'codigo', v_codigo,
    'distancia', round(v_distancia::numeric, 3),
    'liberacao_id', v_liberacao.id, 'expira_em', v_liberacao.expira_em,
    'prazo_segundos', extract(epoch from public._prazo_passagem())::int,
    'ultima_entrada', v_ultima
  );
end
$$;

-- ---------------------------------------------------------------------------
-- 4. cadastrar_face: trava o aluno enquanto grava.
-- ---------------------------------------------------------------------------
create or replace function public.cadastrar_face(p_aluno_id uuid, p_vetor jsonb, p_consentimento_versao text, p_aceitou boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_aluno public.aluno;
  v_vetor extensions.vector := public._ler_vetor_face(p_vetor);
  v_versao text;
begin
  if v_eu.perfil not in ('recepcao', 'gerente') then
    perform public._sem_permissao();
  end if;
  if not coalesce(p_aceitou, false) then
    raise exception 'consentimento_obrigatorio';
  end if;
  select versao_termo_biometria into v_versao from public.academia where id = v_eu.academia_id;
  if trim(coalesce(p_consentimento_versao, '')) is distinct from v_versao then
    raise exception 'termo_desatualizado';
  end if;

  -- for share: uma inativação simultânea espera este cadastro (e o trigger apaga depois).
  select * into v_aluno from public.aluno
  where id = p_aluno_id and academia_id = v_eu.academia_id and status = 'ativo'
  for share;
  if not found then
    raise exception 'aluno_nao_encontrado';
  end if;

  insert into public.biometria_facial (aluno_id, academia_id, vetor, consentimento_versao, consentimento_em, cadastrado_por)
  values (v_aluno.id, v_aluno.academia_id, v_vetor, v_versao, now(), v_eu.id)
  on conflict (aluno_id) do update
    set vetor = excluded.vetor,
        consentimento_versao = excluded.consentimento_versao,
        consentimento_em = excluded.consentimento_em,
        cadastrado_por = excluded.cadastrado_por,
        criado_em = now();

  perform public._auditar(v_eu.academia_id, v_eu.id, 'cadastrar', 'biometria', v_aluno.id,
    jsonb_build_object('consentimento_versao', v_versao));
end
$$;

-- Quem já estava inativo antes da retenção automática também perde a biometria.
delete from public.biometria_facial b
using public.aluno a
where a.id = b.aluno_id and a.status = 'inativo';

-- ---------------------------------------------------------------------------
-- 5. Cadastro do aluno: aceite vale para a versão que a tela mostrou.
-- ---------------------------------------------------------------------------
drop function public.cadastrar_aluno(text, text, text, text, jsonb, boolean, timestamptz);

create function public.cadastrar_aluno(
  p_codigo_externo text,
  p_nome text,
  p_telefone text,
  p_email text,
  p_pre_anamnese jsonb,
  p_aceitou_termo boolean,
  p_versao_termo text,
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
  -- fazem a escolha do personal em fila (regra 1).
  select * into v_academia from public.academia where id = v_eu.academia_id for update;

  -- O aluno aceitou o texto que a tela mostrou: tem que ser o termo vigente.
  if trim(coalesce(p_versao_termo, '')) is distinct from v_academia.versao_termo_atual then
    raise exception 'termo_desatualizado';
  end if;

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

revoke execute on function public.cadastrar_aluno(text, text, text, text, jsonb, boolean, text, timestamptz)
from public, anon, authenticated;
grant execute on function public.cadastrar_aluno(text, text, text, text, jsonb, boolean, text, timestamptz)
to authenticated;
