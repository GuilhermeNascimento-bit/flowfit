-- Seed de DESENVOLVIMENTO (roda no `supabase db reset`). Nunca usar em produção.
-- Todos os usuários têm a senha: senha123
--
--   gerente@demo.local    gerente   Academia Demo
--   recepcao@demo.local   recepcao  Academia Demo
--   ana@demo.local        personal  Academia Demo
--   bruno@demo.local      personal  Academia Demo
--   carla@demo.local      personal  Academia Demo (indisponível: férias)
--   gerente@outra.local   gerente   Academia Outra (para ver o isolamento)
--
-- Datas relativas a now(): o painel sempre tem algo vencendo/atrasado.

-- Usuário que consegue logar por e-mail e senha no Supabase Auth local.
create function pg_temp.criar_login(p_id uuid, p_email text)
returns void
language sql
as $$
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email,
    extensions.crypt('senha123', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(),
    '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), p_id, p_id::text,
          jsonb_build_object('sub', p_id::text, 'email', p_email, 'email_verified', true),
          'email', now(), now(), now());
$$;

-- Academias ---------------------------------------------------------------
insert into public.academia (id, nome) values
  ('a0000000-0000-0000-0000-000000000001', 'Academia Demo'),
  ('a0000000-0000-0000-0000-000000000002', 'Academia Outra');

-- Equipe ------------------------------------------------------------------
select pg_temp.criar_login('00000000-0000-0000-0000-0000000000a1', 'gerente@demo.local');
select pg_temp.criar_login('00000000-0000-0000-0000-0000000000a2', 'recepcao@demo.local');
select pg_temp.criar_login('00000000-0000-0000-0000-0000000000b1', 'ana@demo.local');
select pg_temp.criar_login('00000000-0000-0000-0000-0000000000b2', 'bruno@demo.local');
select pg_temp.criar_login('00000000-0000-0000-0000-0000000000b3', 'carla@demo.local');
select pg_temp.criar_login('00000000-0000-0000-0000-0000000000c1', 'gerente@outra.local');

insert into public.usuario (id, academia_id, nome, perfil, disponivel, ultima_atribuicao_em) values
  ('00000000-0000-0000-0000-0000000000a1', 'a0000000-0000-0000-0000-000000000001', 'Gabriela Gerente', 'gerente', true, null),
  ('00000000-0000-0000-0000-0000000000a2', 'a0000000-0000-0000-0000-000000000001', 'Rafael Recepção', 'recepcao', true, null),
  ('00000000-0000-0000-0000-0000000000b1', 'a0000000-0000-0000-0000-000000000001', 'Ana Personal',   'personal', true,  now() - interval '3 days'),
  ('00000000-0000-0000-0000-0000000000b2', 'a0000000-0000-0000-0000-000000000001', 'Bruno Personal', 'personal', true,  now() - interval '2 days'),
  ('00000000-0000-0000-0000-0000000000b3', 'a0000000-0000-0000-0000-000000000001', 'Carla Personal', 'personal', false, now() - interval '40 days'),
  ('00000000-0000-0000-0000-0000000000c1', 'a0000000-0000-0000-0000-000000000002', 'Otávio Gerente', 'gerente', true, null);

-- Alunos (Academia Demo) ----------------------------------------------------
-- Cada um ilustra uma situação do painel.
insert into public.aluno (id, academia_id, codigo_externo, nome, telefone, personal_id, atribuido_em,
                          consentimento_em, consentimento_versao, cadastrado_por, criado_em) values
  -- Ana
  ('10000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '1001', 'Joana Lima',     '11990000001', '00000000-0000-0000-0000-0000000000b1', now() - interval '50 days', now() - interval '50 days', 'v1', '00000000-0000-0000-0000-0000000000a2', now() - interval '50 days'),
  ('10000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', '1002', 'Marcos Souza',   '11990000002', '00000000-0000-0000-0000-0000000000b1', now() - interval '70 days', now() - interval '70 days', 'v1', '00000000-0000-0000-0000-0000000000a2', now() - interval '70 days'),
  ('10000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', '1003', 'Paula Reis',     '11990000003', '00000000-0000-0000-0000-0000000000b1', now() - interval '10 days', now() - interval '10 days', 'v1', '00000000-0000-0000-0000-0000000000a2', now() - interval '10 days'),
  -- Bruno
  ('10000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', '1004', 'Diego Alves',    '11990000004', '00000000-0000-0000-0000-0000000000b2', now() - interval '75 days', now() - interval '75 days', 'v1', '00000000-0000-0000-0000-0000000000a2', now() - interval '75 days'),
  ('10000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001', '1005', 'Fernanda Costa', '11990000005', '00000000-0000-0000-0000-0000000000b2', now() - interval '2 days',  now() - interval '2 days',  'v1', '00000000-0000-0000-0000-0000000000a2', now() - interval '2 days'),
  ('10000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000001', '1006', 'Lucas Martins',  '11990000006', '00000000-0000-0000-0000-0000000000b2', now() - interval '20 days', now() - interval '20 days', 'v1', '00000000-0000-0000-0000-0000000000a2', now() - interval '20 days'),
  -- Carla (de férias, mas ainda com aluno antigo)
  ('10000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000001', '1007', 'Renata Dias',    '11990000007', '00000000-0000-0000-0000-0000000000b3', now() - interval '45 days', now() - interval '45 days', 'v1', '00000000-0000-0000-0000-0000000000a2', now() - interval '45 days'),
  -- Sem personal (ninguém disponível naquele dia)
  ('10000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000001', '1008', 'Tiago Nunes',    '11990000008', null,                                    null,                      now() - interval '1 day',   'v1', '00000000-0000-0000-0000-0000000000a2', now() - interval '1 day');

-- Aluno da outra academia, com o mesmo código externo de um da Demo.
insert into public.aluno (id, academia_id, codigo_externo, nome, consentimento_em, consentimento_versao, criado_em) values
  ('20000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', '1001', 'Aluno da Outra', now(), 'v1', now());

-- Anamneses -----------------------------------------------------------------
insert into public.anamnese (aluno_id, academia_id, pre_anamnese, dados, prazo_em, concluida_em, concluida_por, criado_em)
select a.id, a.academia_id,
       '{"objetivo": "hipertrofia", "experiencia": "iniciante", "dores_lesoes": "nenhuma"}'::jsonb,
       case when x.concluida then '{"pressao_arterial": "12x8", "frequencia_semanal": "4", "liberacao_medica": "sim"}'::jsonb end,
       a.criado_em + interval '7 days',
       case when x.concluida then a.criado_em + interval '3 days' end,
       case when x.concluida then a.personal_id end,
       a.criado_em
from public.aluno a
join (values
  ('10000000-0000-0000-0000-000000000001'::uuid, true),
  ('10000000-0000-0000-0000-000000000002'::uuid, true),
  ('10000000-0000-0000-0000-000000000003'::uuid, false), -- 10 dias sem anamnese => ATRASADA
  ('10000000-0000-0000-0000-000000000004'::uuid, true),
  ('10000000-0000-0000-0000-000000000005'::uuid, false), -- 2 dias => pendente, no prazo
  ('10000000-0000-0000-0000-000000000006'::uuid, true),
  ('10000000-0000-0000-0000-000000000007'::uuid, true),
  ('10000000-0000-0000-0000-000000000008'::uuid, false),
  ('20000000-0000-0000-0000-000000000001'::uuid, false)
) as x(aluno_id, concluida) on x.aluno_id = a.id;

-- Treinos -------------------------------------------------------------------
insert into public.treino (id, aluno_id, academia_id, personal_id, conteudo, inicio_em, vence_em, ativo, encerrado_em, criado_em) values
  -- Joana: vence em 3 dias => janela de aviso
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1',
   '{"divisoes": [{"nome": "A", "exercicios": [{"nome": "Agachamento livre", "series": "4", "repeticoes": "10", "carga": "40kg", "descanso": "90s"}, {"nome": "Leg press 45", "series": "3", "repeticoes": "12", "carga": "120kg", "descanso": "60s"}, {"nome": "Cadeira extensora", "series": "3", "repeticoes": "15", "descanso": "45s"}]}, {"nome": "B", "exercicios": [{"nome": "Supino reto", "series": "4", "repeticoes": "8", "carga": "30kg", "descanso": "90s"}, {"nome": "Remada baixa", "series": "3", "repeticoes": "12", "descanso": "60s"}, {"nome": "Desenvolvimento com halteres", "series": "3", "repeticoes": "10", "carga": "10kg", "descanso": "60s", "observacao": "Cotovelos levemente à frente"}]}], "observacoes": "Aquecer 10 min na esteira antes."}',
   now() - interval '57 days', now() + interval '3 days', true, null, now() - interval '57 days'),
  -- Marcos: VENCIDO há 5 dias, justificou "não encontrei o aluno" mas o aluno passou na catraca => CONTESTADA
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1',
   '{"divisoes": [{"nome": "A", "exercicios": [{"nome": "Leg press", "series": "3", "repeticoes": "12", "descanso": "60s"}, {"nome": "Mesa flexora", "series": "3", "repeticoes": "12", "descanso": "60s"}]}], "observacoes": ""}',
   now() - interval '65 days', now() - interval '5 days', true, null, now() - interval '65 days'),
  -- Diego: histórico + treino atual em dia
  ('30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b2',
   '{"divisoes": [{"nome": "A", "exercicios": [{"nome": "Remada baixa", "series": "3", "repeticoes": "12", "descanso": "60s"}]}], "observacoes": ""}',
   now() - interval '72 days', now() - interval '12 days', false, now() - interval '12 days', now() - interval '72 days'),
  ('30000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b2',
   '{"divisoes": [{"nome": "A", "exercicios": [{"nome": "Remada curvada", "series": "4", "repeticoes": "10", "carga": "25kg", "descanso": "75s"}, {"nome": "Puxada frontal", "series": "3", "repeticoes": "12", "descanso": "60s"}]}, {"nome": "B", "exercicios": [{"nome": "Agachamento búlgaro", "series": "3", "repeticoes": "10", "descanso": "60s", "observacao": "Cada perna"}]}], "observacoes": ""}',
   now() - interval '12 days', now() + interval '48 days', true, null, now() - interval '12 days'),
  -- Lucas: em dia
  ('30000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b2',
   '{"divisoes": [{"nome": "A", "exercicios": [{"nome": "Esteira", "series": "", "repeticoes": "20 min", "descanso": ""}, {"nome": "Prancha", "series": "3", "repeticoes": "30s", "descanso": "30s"}]}], "observacoes": ""}',
   now() - interval '15 days', now() + interval '45 days', true, null, now() - interval '15 days'),
  -- Renata: VENCIDO há 2 dias, sem justificativa (personal de férias)
  ('30000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b3',
   '{"divisoes": [{"nome": "A", "exercicios": [{"nome": "Bicicleta", "series": "", "repeticoes": "30 min", "descanso": ""}]}], "observacoes": ""}',
   now() - interval '62 days', now() - interval '2 days', true, null, now() - interval '62 days');

-- Catraca: Marcos passou 2x depois do vencimento.
insert into public.acesso (academia_id, aluno_id, data_hora) values
  ('a0000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', now() - interval '4 days'),
  ('a0000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', now() - interval '2 days'),
  ('a0000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', now() - interval '1 day');

insert into public.justificativa (treino_id, academia_id, personal_id, motivo, texto, status, acessos_no_periodo, criado_em) values
  ('30000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1',
   'nao_encontrei_aluno', null, 'contestada', 2, now() - interval '1 hour');

-- Joana pediu ajuste pelo link.
insert into public.pedido_ajuste (aluno_id, academia_id, treino_id, mensagem, criado_em) values
  ('10000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001',
   'O agachamento está incomodando o joelho esquerdo. Dá para trocar?', now() - interval '3 hours');
select public.notificar('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1', null, 'pedido_ajuste',
  '{"aluno_id": "10000000-0000-0000-0000-000000000001", "aluno_nome": "Joana Lima"}', 'pedido_ajuste:seed-joana');

-- Avisos que o pg_cron teria gerado.
select public.gerar_avisos();
