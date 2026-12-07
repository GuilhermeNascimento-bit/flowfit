-- Funções auxiliares de identidade, RLS e permissões de tabela.

-- Academia e perfil de quem está logado. Usuário inativo => null => nenhuma policy passa.
create function public.minha_academia()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select academia_id from public.usuario where id = auth.uid() and ativo
$$;

create function public.meu_perfil()
returns public.perfil_usuario
language sql stable security definer
set search_path = ''
as $$
  select perfil from public.usuario where id = auth.uid() and ativo
$$;

-- RLS ligado em todas as tabelas. Sem policy = sem acesso.
alter table public.academia      enable row level security;
alter table public.usuario       enable row level security;
alter table public.aluno         enable row level security;
alter table public.aluno_token   enable row level security;
alter table public.anamnese      enable row level security;
alter table public.treino        enable row level security;
alter table public.justificativa enable row level security;
alter table public.acesso        enable row level security;
alter table public.pedido_ajuste enable row level security;
alter table public.notificacao   enable row level security;
alter table public.auditoria     enable row level security;

-- Ponto de partida: ninguém (anon/authenticated) tem nada. Depois concedemos o mínimo.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- academia -------------------------------------------------------------------
grant select on public.academia to authenticated;
grant update (nome, prazo_anamnese_dias, validade_treino_dias, aviso_vencimento_dias, versao_termo_atual)
  on public.academia to authenticated;

create policy academia_select on public.academia for select to authenticated
  using (id = public.minha_academia());

create policy academia_update_gerente on public.academia for update to authenticated
  using (id = public.minha_academia() and public.meu_perfil() = 'gerente')
  with check (id = public.minha_academia());

-- usuario --------------------------------------------------------------------
grant select on public.usuario to authenticated;
grant update (nome, ativo, disponivel) on public.usuario to authenticated;

create policy usuario_select on public.usuario for select to authenticated
  using (academia_id = public.minha_academia());

create policy usuario_update_gerente on public.usuario for update to authenticated
  using (academia_id = public.minha_academia() and public.meu_perfil() = 'gerente')
  with check (academia_id = public.minha_academia());

-- aluno ----------------------------------------------------------------------
-- Escrita só pela RPC cadastrar_aluno. Personal vê apenas os seus.
grant select on public.aluno to authenticated;

create policy aluno_select on public.aluno for select to authenticated
  using (
    academia_id = public.minha_academia()
    and (public.meu_perfil() in ('gerente', 'recepcao') or personal_id = auth.uid())
  );

-- aluno_token: sem grant e sem policy. Só RPCs.
-- anamnese:    sem grant e sem policy. Só RPCs auditadas (ler_anamnese / salvar_anamnese).

-- treino ---------------------------------------------------------------------
grant select on public.treino to authenticated;

create policy treino_select on public.treino for select to authenticated
  using (
    academia_id = public.minha_academia()
    and (
      public.meu_perfil() = 'gerente'
      or exists (
        select 1 from public.aluno a
        where a.id = treino.aluno_id and a.personal_id = auth.uid()
      )
    )
  );

-- justificativa --------------------------------------------------------------
grant select on public.justificativa to authenticated;

create policy justificativa_select on public.justificativa for select to authenticated
  using (
    academia_id = public.minha_academia()
    and (public.meu_perfil() = 'gerente' or personal_id = auth.uid())
  );

-- acesso ---------------------------------------------------------------------
grant select on public.acesso to authenticated;

create policy acesso_select_gerente on public.acesso for select to authenticated
  using (academia_id = public.minha_academia() and public.meu_perfil() = 'gerente');

-- pedido_ajuste --------------------------------------------------------------
grant select on public.pedido_ajuste to authenticated;

create policy pedido_ajuste_select on public.pedido_ajuste for select to authenticated
  using (
    academia_id = public.minha_academia()
    and (
      public.meu_perfil() = 'gerente'
      or exists (
        select 1 from public.aluno a
        where a.id = pedido_ajuste.aluno_id and a.personal_id = auth.uid()
      )
    )
  );

-- notificacao ----------------------------------------------------------------
grant select on public.notificacao to authenticated;
grant update (lida_em) on public.notificacao to authenticated;

create policy notificacao_select on public.notificacao for select to authenticated
  using (
    academia_id = public.minha_academia()
    and (destinatario_usuario_id = auth.uid() or public.meu_perfil() = 'gerente')
  );

create policy notificacao_marcar_lida on public.notificacao for update to authenticated
  using (destinatario_usuario_id = auth.uid() and academia_id = public.minha_academia())
  with check (destinatario_usuario_id = auth.uid());

-- auditoria ------------------------------------------------------------------
grant select on public.auditoria to authenticated;

create policy auditoria_select_gerente on public.auditoria for select to authenticated
  using (academia_id = public.minha_academia() and public.meu_perfil() = 'gerente');

-- Funções auxiliares precisam ser executáveis por quem passa pelas policies.
revoke execute on function public.minha_academia() from public, anon;
revoke execute on function public.meu_perfil() from public, anon;
grant execute on function public.minha_academia() to authenticated;
grant execute on function public.meu_perfil() to authenticated;
