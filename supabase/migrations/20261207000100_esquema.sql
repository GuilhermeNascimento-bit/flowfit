-- Esquema base: tipos, tabelas, índices.
-- Convenções: datas em timestamptz (UTC); toda tabela de negócio tem academia_id
-- e FKs compostas (id, academia_id) para impedir referência cruzada entre academias.

create extension if not exists pgcrypto with schema extensions;

-- Nada criado em public fica executável/visível por padrão: cada permissão é explícita.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

create type public.perfil_usuario as enum ('recepcao', 'personal', 'gerente');
create type public.status_aluno as enum ('ativo', 'inativo');
create type public.motivo_justificativa as enum ('nao_encontrei_aluno', 'aluno_afastado', 'outro');
create type public.status_justificativa as enum ('registrada', 'contestada');
create type public.status_pedido_ajuste as enum ('aberto', 'atendido');

-- ---------------------------------------------------------------------------
create table public.academia (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) > 0),
  prazo_anamnese_dias int not null default 7 check (prazo_anamnese_dias between 1 and 90),
  validade_treino_dias int not null default 60 check (validade_treino_dias between 7 and 365),
  aviso_vencimento_dias int not null default 7 check (aviso_vencimento_dias >= 0),
  versao_termo_atual text not null default 'v1' check (length(trim(versao_termo_atual)) > 0),
  criado_em timestamptz not null default now(),
  check (aviso_vencimento_dias < validade_treino_dias)
);

-- ---------------------------------------------------------------------------
create table public.usuario (
  id uuid primary key references auth.users (id) on delete cascade,
  academia_id uuid not null references public.academia (id),
  nome text not null check (length(trim(nome)) > 0),
  perfil public.perfil_usuario not null,
  ativo boolean not null default true,
  disponivel boolean not null default true,
  ultima_atribuicao_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (id, academia_id)
);
create index usuario_academia_perfil_idx on public.usuario (academia_id, perfil);

-- ---------------------------------------------------------------------------
-- Aluno: só dados cadastrais. Nada de saúde aqui (isso fica em anamnese).
create table public.aluno (
  id uuid primary key default gen_random_uuid(),
  academia_id uuid not null references public.academia (id),
  codigo_externo text not null check (length(trim(codigo_externo)) > 0),
  nome text not null check (length(trim(nome)) > 0),
  telefone text,
  email text,
  status public.status_aluno not null default 'ativo',
  personal_id uuid,
  atribuido_em timestamptz,
  consentimento_em timestamptz not null,
  consentimento_versao text not null,
  cadastrado_por uuid references public.usuario (id),
  criado_em timestamptz not null default now(),
  unique (academia_id, codigo_externo),
  unique (id, academia_id),
  foreign key (personal_id, academia_id) references public.usuario (id, academia_id)
);
create index aluno_personal_idx on public.aluno (personal_id) where status = 'ativo';

-- ---------------------------------------------------------------------------
-- Token do link do aluno. Guardamos só o hash; o token em texto aparece uma única vez.
create table public.aluno_token (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null,
  academia_id uuid not null,
  token_hash text not null unique,
  criado_em timestamptz not null default now(),
  revogado_em timestamptz,
  foreign key (aluno_id, academia_id) references public.aluno (id, academia_id) on delete cascade
);
create unique index aluno_token_um_ativo_idx on public.aluno_token (aluno_id) where revogado_em is null;

-- ---------------------------------------------------------------------------
-- Anamnese: dado sensível. Sem nenhuma policy de RLS; acesso só por RPC auditada.
create table public.anamnese (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null unique,
  academia_id uuid not null,
  pre_anamnese jsonb not null default '{}'::jsonb,
  dados jsonb,
  prazo_em timestamptz not null,
  concluida_em timestamptz,
  concluida_por uuid references public.usuario (id),
  atualizado_em timestamptz,
  criado_em timestamptz not null default now(),
  foreign key (aluno_id, academia_id) references public.aluno (id, academia_id) on delete cascade
);

-- ---------------------------------------------------------------------------
-- Treino: um ativo por aluno; os anteriores ficam como histórico (ativo = false).
create table public.treino (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null,
  academia_id uuid not null,
  personal_id uuid not null,
  conteudo jsonb not null,
  inicio_em timestamptz not null,
  vence_em timestamptz not null,
  ativo boolean not null default true,
  encerrado_em timestamptz,
  atualizado_em timestamptz,
  criado_em timestamptz not null default now(),
  check (vence_em > inicio_em),
  check (ativo or encerrado_em is not null),
  unique (id, academia_id),
  foreign key (aluno_id, academia_id) references public.aluno (id, academia_id) on delete cascade,
  foreign key (personal_id, academia_id) references public.usuario (id, academia_id)
);
create unique index treino_um_ativo_idx on public.treino (aluno_id) where ativo;
create index treino_vencimento_idx on public.treino (vence_em) where ativo;

-- ---------------------------------------------------------------------------
-- Justificativa de treino vencido. Uma por treino.
create table public.justificativa (
  id uuid primary key default gen_random_uuid(),
  treino_id uuid not null unique,
  academia_id uuid not null,
  personal_id uuid not null,
  motivo public.motivo_justificativa not null,
  texto text,
  status public.status_justificativa not null,
  acessos_no_periodo int not null default 0,
  criado_em timestamptz not null default now(),
  check (motivo <> 'outro' or length(trim(coalesce(texto, ''))) > 0),
  foreign key (treino_id, academia_id) references public.treino (id, academia_id) on delete cascade,
  foreign key (personal_id, academia_id) references public.usuario (id, academia_id)
);

-- ---------------------------------------------------------------------------
-- Acesso pela catraca. Idempotente por (aluno, data_hora).
create table public.acesso (
  id uuid primary key default gen_random_uuid(),
  academia_id uuid not null,
  aluno_id uuid not null,
  data_hora timestamptz not null,
  origem text not null default 'csv',
  criado_em timestamptz not null default now(),
  unique (aluno_id, data_hora),
  foreign key (aluno_id, academia_id) references public.aluno (id, academia_id) on delete cascade
);

-- ---------------------------------------------------------------------------
create table public.pedido_ajuste (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null,
  academia_id uuid not null,
  treino_id uuid not null,
  mensagem text not null check (length(trim(mensagem)) between 1 and 1000),
  status public.status_pedido_ajuste not null default 'aberto',
  atendido_em timestamptz,
  criado_em timestamptz not null default now(),
  foreign key (aluno_id, academia_id) references public.aluno (id, academia_id) on delete cascade,
  foreign key (treino_id, academia_id) references public.treino (id, academia_id) on delete cascade
);

-- ---------------------------------------------------------------------------
-- Notificação: destino é um usuário da equipe OU um aluno. chave_unica evita aviso repetido.
create table public.notificacao (
  id uuid primary key default gen_random_uuid(),
  academia_id uuid not null references public.academia (id),
  destinatario_usuario_id uuid references public.usuario (id) on delete cascade,
  destinatario_aluno_id uuid references public.aluno (id) on delete cascade,
  tipo text not null,
  dados jsonb not null default '{}'::jsonb,
  chave_unica text unique,
  lida_em timestamptz,
  criado_em timestamptz not null default now(),
  check (num_nonnulls(destinatario_usuario_id, destinatario_aluno_id) = 1)
);
create index notificacao_usuario_idx on public.notificacao (destinatario_usuario_id, criado_em desc);
create index notificacao_aluno_idx on public.notificacao (destinatario_aluno_id, criado_em desc);

-- ---------------------------------------------------------------------------
-- Auditoria: só cresce. detalhes nunca guarda conteúdo de saúde, só metadados.
create table public.auditoria (
  id bigint generated always as identity primary key,
  academia_id uuid not null references public.academia (id),
  usuario_id uuid references public.usuario (id),
  acao text not null,
  entidade text not null,
  entidade_id uuid not null,
  detalhes jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);
create index auditoria_academia_idx on public.auditoria (academia_id, criado_em desc);
create index auditoria_entidade_idx on public.auditoria (entidade, entidade_id);
