-- Catraca virtual (demonstração): reconhecimento facial pela webcam.
--
-- LGPD: biometria é dado pessoal sensível (art. 11). Por isso:
--   * guardamos só o vetor do rosto (128 números), nunca a foto;
--   * exige consentimento específico (versão do termo + data), separado do termo geral;
--   * a tabela não tem grant nem policy: ninguém lê os vetores pela API, nem o gerente.
--     Cadastro, remoção e comparação só por RPC, e cada uma grava na auditoria;
--   * a comparação acontece aqui dentro: a tela recebe só "é o aluno X" ou "não reconheci".
-- Não é segurança de verdade (sem detecção de rosto vivo). Serve para testar e apresentar.

create extension if not exists vector with schema extensions;

create table public.biometria_facial (
  aluno_id uuid primary key,
  academia_id uuid not null,
  vetor extensions.vector(128) not null,
  consentimento_versao text not null check (consentimento_versao <> ''),
  consentimento_em timestamptz not null,
  cadastrado_por uuid not null references public.usuario (id),
  criado_em timestamptz not null default now(),
  foreign key (aluno_id, academia_id) references public.aluno (id, academia_id) on delete cascade
);

alter table public.biometria_facial enable row level security;
-- Sem grant e sem policy de propósito (igual à anamnese): só as RPCs abaixo tocam nela.

-- Distância máxima (euclidiana) para considerar o mesmo rosto. Com os vetores do face-api,
-- a mesma pessoa costuma ficar abaixo de 0,45; usamos 0,5 para não confundir pessoas.
create function public._limiar_face()
returns double precision
language sql immutable
set search_path = ''
as $$ select 0.5::double precision $$;

-- Vetor vindo do navegador (JSON): exatamente 128 números.
create function public._ler_vetor_face(p jsonb)
returns extensions.vector
language plpgsql immutable
set search_path = ''
as $$
begin
  if p is null or jsonb_typeof(p) <> 'array' or jsonb_array_length(p) <> 128
     or exists (select 1 from jsonb_array_elements(p) x where jsonb_typeof(x) <> 'number') then
    raise exception 'vetor_invalido';
  end if;
  -- O texto de um array JSON de números ("[0.1, -0.2, ...]") é o formato de entrada do vector.
  return (p::text)::extensions.vector;
end
$$;

-- Recepção ou gerente cadastram (ou trocam) o rosto de um aluno da própria academia.
create function public.cadastrar_face(p_aluno_id uuid, p_vetor jsonb, p_consentimento_versao text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_aluno public.aluno;
  v_vetor extensions.vector := public._ler_vetor_face(p_vetor);
begin
  if v_eu.perfil not in ('recepcao', 'gerente') then
    perform public._sem_permissao();
  end if;
  if nullif(trim(p_consentimento_versao), '') is null then
    raise exception 'consentimento_obrigatorio';
  end if;
  select * into v_aluno from public.aluno where id = p_aluno_id and academia_id = v_eu.academia_id;
  if not found then
    raise exception 'aluno_nao_encontrado';
  end if;

  insert into public.biometria_facial (aluno_id, academia_id, vetor, consentimento_versao, consentimento_em, cadastrado_por)
  values (v_aluno.id, v_aluno.academia_id, v_vetor, trim(p_consentimento_versao), now(), v_eu.id)
  on conflict (aluno_id) do update
    set vetor = excluded.vetor,
        consentimento_versao = excluded.consentimento_versao,
        consentimento_em = excluded.consentimento_em,
        cadastrado_por = excluded.cadastrado_por,
        criado_em = now();

  perform public._auditar(v_eu.academia_id, v_eu.id, 'cadastrar', 'biometria', v_aluno.id,
    jsonb_build_object('consentimento_versao', trim(p_consentimento_versao)));
end
$$;

-- Aluno revogou o consentimento (ou saiu): apaga o vetor de vez.
create function public.remover_face(p_aluno_id uuid)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_n int;
begin
  if v_eu.perfil not in ('recepcao', 'gerente') then
    perform public._sem_permissao();
  end if;
  delete from public.biometria_facial where aluno_id = p_aluno_id and academia_id = v_eu.academia_id;
  get diagnostics v_n = row_count;
  if v_n > 0 then
    perform public._auditar(v_eu.academia_id, v_eu.id, 'remover', 'biometria', p_aluno_id, '{}');
  end if;
  return v_n > 0;
end
$$;

-- Quais alunos da academia têm rosto cadastrado (sem os vetores).
create function public.listar_faces()
returns table (aluno_id uuid, consentimento_em timestamptz)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
begin
  if v_eu.perfil not in ('recepcao', 'gerente') then
    perform public._sem_permissao();
  end if;
  return query
    select b.aluno_id, b.consentimento_em from public.biometria_facial b where b.academia_id = v_eu.academia_id;
end
$$;

-- Catraca virtual: compara o rosto com os da academia. Se reconhecer, registra o acesso
-- (origem 'catraca_virtual') na mesma tabela da importação: a regra 4 enxerga igual.
-- Quem ficar parado na frente da câmera não gera uma entrada por segundo: dentro de 2 min, não repete.
create function public.identificar_face(p_vetor jsonb, p_agora timestamptz default null)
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
  v_registrou boolean := false;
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

  if not exists (
    select 1 from public.acesso
    where aluno_id = v_aluno and data_hora > v_agora - interval '2 minutes' and data_hora <= v_agora
  ) then
    insert into public.acesso (academia_id, aluno_id, data_hora, origem)
    values (v_eu.academia_id, v_aluno, date_trunc('second', v_agora), 'catraca_virtual')
    on conflict (aluno_id, data_hora) do nothing;
    v_registrou := true;
    perform public._auditar(v_eu.academia_id, v_eu.id, 'reconhecer', 'biometria', v_aluno,
      jsonb_build_object('distancia', round(v_distancia::numeric, 3)));
  end if;

  return jsonb_build_object(
    'reconhecido', true, 'aluno_id', v_aluno, 'nome', v_nome, 'codigo', v_codigo,
    'registrou', v_registrou, 'distancia', round(v_distancia::numeric, 3)
  );
end
$$;

revoke execute on function
  public._limiar_face(), public._ler_vetor_face(jsonb),
  public.cadastrar_face(uuid, jsonb, text), public.remover_face(uuid),
  public.listar_faces(), public.identificar_face(jsonb, timestamptz)
from public, anon, authenticated;

grant execute on function
  public.cadastrar_face(uuid, jsonb, text),
  public.remover_face(uuid),
  public.listar_faces(),
  public.identificar_face(jsonb, timestamptz)
to authenticated;

-- Auditoria legível: registros de biometria apontam direto para o aluno.
create or replace function public.listar_auditoria(p_entidade text default null, p_limite int default 100)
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
        when 'biometria' then au.entidade_id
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
