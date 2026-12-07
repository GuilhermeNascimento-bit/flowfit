-- Pós-reconhecimento da catraca virtual, como numa catraca de verdade:
--   1. reconheceu o rosto -> cria uma LIBERAÇÃO com prazo curto (ainda não é entrada);
--   2. a pessoa gira a catraca dentro do prazo -> grava o ACESSO com o horário da passagem;
--   3. não passou no prazo -> a liberação expira e não conta; ela coloca o rosto de novo.
-- Toda tentativa fica guardada com horário (entrou, expirou ou foi substituída por outra).

create table public.liberacao_catraca (
  id uuid primary key default gen_random_uuid(),
  academia_id uuid not null,
  aluno_id uuid not null,
  reconhecido_em timestamptz not null,
  expira_em timestamptz not null,
  -- pendente: esperando a passagem; usada: passou; substituida: reconheceu de novo antes de passar.
  -- Pendente com prazo vencido é "expirada" (calculado na leitura, sem precisar de job).
  status text not null default 'pendente' check (status in ('pendente', 'usada', 'substituida')),
  passagem_em timestamptz,
  acesso_id uuid references public.acesso (id) on delete set null,
  operador_id uuid not null references public.usuario (id),
  check ((status = 'usada') = (passagem_em is not null)),
  foreign key (aluno_id, academia_id) references public.aluno (id, academia_id) on delete cascade
);
create index liberacao_catraca_academia_idx on public.liberacao_catraca (academia_id, reconhecido_em desc);
create index liberacao_catraca_pendente_idx on public.liberacao_catraca (aluno_id) where status = 'pendente';

alter table public.liberacao_catraca enable row level security;
-- Sem grant nem policy: leitura pela RPC listar_passagens (só gerente), escrita pelas RPCs abaixo.

-- Quanto tempo a catraca fica liberada depois de reconhecer o rosto.
create function public._prazo_passagem()
returns interval
language sql immutable
set search_path = ''
as $$ select interval '20 seconds' $$;

-- Reconhecimento agora só LIBERA. A entrada é gravada em confirmar_passagem.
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
  select max(data_hora) into v_ultima from public.acesso where aluno_id = v_aluno;

  -- Colocou o rosto de novo com a liberação anterior ainda valendo: ela dá lugar à nova.
  -- (Se já tinha expirado, continua registrada como "não passou".)
  update public.liberacao_catraca set status = 'substituida'
  where aluno_id = v_aluno and status = 'pendente' and expira_em >= v_agora;

  insert into public.liberacao_catraca (academia_id, aluno_id, reconhecido_em, expira_em, operador_id)
  values (v_eu.academia_id, v_aluno, v_agora, v_agora + public._prazo_passagem(), v_eu.id)
  returning * into v_liberacao;

  perform public._auditar(v_eu.academia_id, v_eu.id, 'reconhecer', 'biometria', v_aluno,
    jsonb_build_object('distancia', round(v_distancia::numeric, 3)));

  return jsonb_build_object(
    'reconhecido', true, 'aluno_id', v_aluno, 'nome', v_nome, 'codigo', v_codigo,
    'distancia', round(v_distancia::numeric, 3),
    'liberacao_id', v_liberacao.id, 'expira_em', v_liberacao.expira_em,
    'prazo_segundos', extract(epoch from public._prazo_passagem())::int,
    'ultima_entrada', v_ultima
  );
end
$$;

-- A pessoa girou a catraca. Dentro do prazo: grava a entrada com o horário da passagem.
-- Fora do prazo: não grava nada; a tela pede para colocar o rosto de novo.
create function public.confirmar_passagem(p_liberacao_id uuid, p_agora timestamptz default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_agora timestamptz := public._agora(p_agora);
  v_lib public.liberacao_catraca;
  v_acesso uuid;
  v_data_hora timestamptz := date_trunc('second', v_agora);
begin
  if v_eu.perfil <> 'gerente' then
    perform public._sem_permissao();
  end if;

  -- Trava a liberação: dois giros ao mesmo tempo não viram duas entradas.
  select * into v_lib from public.liberacao_catraca
  where id = p_liberacao_id and academia_id = v_eu.academia_id
  for update;
  if not found then
    raise exception 'liberacao_nao_encontrada';
  end if;

  if v_lib.status = 'usada' then
    return jsonb_build_object('passou', false, 'motivo', 'ja_usada');
  end if;
  if v_lib.status = 'substituida' then
    return jsonb_build_object('passou', false, 'motivo', 'substituida');
  end if;
  if v_agora > v_lib.expira_em then
    return jsonb_build_object('passou', false, 'motivo', 'expirada');
  end if;

  insert into public.acesso (academia_id, aluno_id, data_hora, origem)
  values (v_lib.academia_id, v_lib.aluno_id, v_data_hora, 'catraca_virtual')
  on conflict (aluno_id, data_hora) do nothing
  returning id into v_acesso;
  if v_acesso is null then
    select id into v_acesso from public.acesso where aluno_id = v_lib.aluno_id and data_hora = v_data_hora;
  end if;

  update public.liberacao_catraca
  set status = 'usada', passagem_em = v_data_hora, acesso_id = v_acesso
  where id = v_lib.id;

  perform public._auditar(v_eu.academia_id, v_eu.id, 'passagem', 'biometria', v_lib.aluno_id,
    jsonb_build_object('segundos_ate_passar', extract(epoch from (v_data_hora - v_lib.reconhecido_em))::int));

  return jsonb_build_object('passou', true, 'data_hora', v_data_hora);
end
$$;

-- Histórico da catraca virtual (gerente): cada tentativa com horário e resultado.
create function public.listar_passagens(p_limite int default 20, p_agora timestamptz default null)
returns table (
  id uuid, aluno_id uuid, aluno_nome text, codigo text,
  reconhecido_em timestamptz, passagem_em timestamptz, situacao text
)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_eu public.usuario := public._usuario_atual();
  v_agora timestamptz := public._agora(p_agora);
begin
  if v_eu.perfil <> 'gerente' then
    perform public._sem_permissao();
  end if;
  return query
    select l.id, l.aluno_id, a.nome, a.codigo_externo, l.reconhecido_em, l.passagem_em,
      case
        when l.status = 'usada' then 'entrou'
        when l.status = 'substituida' then 'tentou_de_novo'
        when v_agora > l.expira_em then 'nao_passou'
        else 'aguardando'
      end
    from public.liberacao_catraca l
    join public.aluno a on a.id = l.aluno_id
    where l.academia_id = v_eu.academia_id
    order by l.reconhecido_em desc
    limit least(greatest(coalesce(p_limite, 20), 1), 100);
end
$$;

revoke execute on function
  public._prazo_passagem(),
  public.confirmar_passagem(uuid, timestamptz),
  public.listar_passagens(int, timestamptz)
from public, anon, authenticated;

grant execute on function
  public.confirmar_passagem(uuid, timestamptz),
  public.listar_passagens(int, timestamptz)
to authenticated;
