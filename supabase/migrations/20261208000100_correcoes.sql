-- Correções da auditoria de 08/12:
--   1. catraca virtual: volta a trava "não repete entrada em 2 min" (perdida na 700);
--   2. reatribuição manual só para personal DISPONÍVEL;
--   3. biometria: aceite explícito validado no servidor, com a versão do termo vinda da academia;
--   4. biometria: apagada automaticamente quando o aluno fica inativo (retenção LGPD);
--   5. indisponibilizar personal (+ redistribuir) numa transação só;
--   6. auditoria em atender_pedido_ajuste e EXECUTE de funções novas fechado por padrão.

-- ---------------------------------------------------------------------------
-- 6b. Privilégios padrão. O EXECUTE para PUBLIC é global no Postgres: o revoke
-- "in schema" da migration 100 não o remove. Aqui fechamos de verdade, para que
-- uma função nova esquecida sem revoke não fique executável por anon.
-- ---------------------------------------------------------------------------
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1. Catraca virtual: quem acabou de entrar não é liberado de novo.
-- ---------------------------------------------------------------------------
create function public._janela_reentrada()
returns interval
language sql immutable
set search_path = ''
as $$ select interval '2 minutes' $$;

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

  -- Acabou de entrar (parado na frente da câmera, ou passou de novo): não libera
  -- outra vez. Sem isso, cada giro vira uma entrada nova e a regra 4 recebe acessos falsos.
  if v_ultima is not null and v_ultima > v_agora - public._janela_reentrada() then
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
-- 2. Reatribuição manual: só para personal ativo E disponível.
-- (Decisão do dono: aluno nunca fica com quem está de férias. Troca manual
-- continua contando como "última atribuição" no desempate.)
-- ---------------------------------------------------------------------------
create or replace function public.reatribuir_aluno(p_aluno_id uuid, p_personal_id uuid, p_agora timestamptz default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_agora timestamptz := public._agora(p_agora);
  v_aluno public.aluno;
  v_personal public.usuario;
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

  select * into v_personal from public.usuario
  where id = p_personal_id and academia_id = v_eu.academia_id and perfil = 'personal' and ativo;
  if not found then
    raise exception 'personal_invalido';
  end if;
  if v_aluno.personal_id = p_personal_id then
    return; -- já é dele: nada a fazer
  end if;
  if not v_personal.disponivel then
    raise exception 'personal_indisponivel';
  end if;

  perform public._trocar_personal(v_aluno, p_personal_id, v_eu.id, 'manual', v_agora);
end
$$;

-- ---------------------------------------------------------------------------
-- 3. Biometria: aceite explícito + versão do termo conferida no servidor.
-- ---------------------------------------------------------------------------
alter table public.academia
  add column versao_termo_biometria text not null default 'biometria-v1'
    check (length(trim(versao_termo_biometria)) > 0);

drop function public.cadastrar_face(uuid, jsonb, text);

create function public.cadastrar_face(p_aluno_id uuid, p_vetor jsonb, p_consentimento_versao text, p_aceitou boolean)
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
  -- O aluno aceitou o texto que a tela mostrou; ele tem que ser o termo vigente da academia.
  select versao_termo_biometria into v_versao from public.academia where id = v_eu.academia_id;
  if trim(coalesce(p_consentimento_versao, '')) is distinct from v_versao then
    raise exception 'termo_desatualizado';
  end if;

  select * into v_aluno from public.aluno
  where id = p_aluno_id and academia_id = v_eu.academia_id and status = 'ativo';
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

revoke execute on function public.cadastrar_face(uuid, jsonb, text, boolean) from public, anon, authenticated;
grant execute on function public.cadastrar_face(uuid, jsonb, text, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Retenção: aluno inativo não mantém biometria (dado sensível, LGPD art. 11).
-- ---------------------------------------------------------------------------
create function public._apagar_biometria_de_inativo()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_n int;
begin
  delete from public.biometria_facial where aluno_id = new.id;
  get diagnostics v_n = row_count;
  if v_n > 0 then
    perform public._auditar(new.academia_id,
      (select u.id from public.usuario u where u.id = auth.uid()),
      'remover', 'biometria', new.id, jsonb_build_object('motivo', 'aluno_inativo'));
  end if;
  return null;
end
$$;

create trigger aluno_inativo_apaga_biometria
after update of status on public.aluno
for each row
when (new.status = 'inativo' and old.status is distinct from 'inativo')
execute function public._apagar_biometria_de_inativo();

-- ---------------------------------------------------------------------------
-- 5. Indisponibilizar personal e (opcional) redistribuir: tudo ou nada.
-- ---------------------------------------------------------------------------
create function public.indisponibilizar_personal(p_personal_id uuid, p_redistribuir boolean, p_agora timestamptz default null)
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

revoke execute on function public.indisponibilizar_personal(uuid, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.indisponibilizar_personal(uuid, boolean, timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- 6a. Atender pedido de ajuste: grava auditoria e usa o relógio testável.
-- ---------------------------------------------------------------------------
drop function public.atender_pedido_ajuste(uuid);

create function public.atender_pedido_ajuste(p_pedido_id uuid, p_agora timestamptz default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_agora timestamptz := public._agora(p_agora);
  v_pedido public.pedido_ajuste;
begin
  select * into v_pedido from public.pedido_ajuste
  where id = p_pedido_id and academia_id = v_eu.academia_id;
  if not found then
    perform public._sem_permissao();
  end if;
  perform public._aluno_do_responsavel(v_pedido.aluno_id, v_eu, true);

  update public.pedido_ajuste set status = 'atendido', atendido_em = v_agora
  where id = v_pedido.id and status = 'aberto';
  if found then
    perform public._auditar(v_eu.academia_id, v_eu.id, 'atender', 'pedido_ajuste', v_pedido.id,
      jsonb_build_object('aluno_id', v_pedido.aluno_id));
  end if;
end
$$;

revoke execute on function public.atender_pedido_ajuste(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.atender_pedido_ajuste(uuid, timestamptz) to authenticated;

-- Internas: ninguém chama pela API.
revoke execute on function public._janela_reentrada(), public._apagar_biometria_de_inativo()
from public, anon, authenticated;
