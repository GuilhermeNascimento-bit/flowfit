# Sistema de Gestão de Personal Trainers para Academias (V1)

## O que é
Uma camada de controle da equipe para academias. Ela não substitui o sistema de gestão (EVO, Pacto), que continua cuidando de matrícula e financeiro.
Problema central: garantir que **nenhum aluno fique sem anamnese e treino** e que **nenhum treino vencido passe sem o gestor saber**.

Projeto de aprendizado e portfólio (GitHub público). Prioridades, em ordem: lógica correta > segurança dos dados > código legível > visual.

## Stack
- Front: React + Vite + TypeScript, React Router, CSS com custom properties (tokens da Família Pulso em `src/styles/tokens.css`, tema claro único)
- Back: Supabase (Postgres, Auth, Row Level Security, funções SQL/RPC)
- Testes: Vitest para as regras de negócio
- Idioma da interface: pt-BR. Fuso: America/Sao_Paulo. Datas guardadas em UTC (timestamptz).
- Todo código fica dentro de `src/` (front) e `supabase/` (migrations, seeds, funções). Nada solto na raiz.

## Identidade visual — Família Pulso (OBRIGATÓRIO)
- Fonte da verdade do visual: docs/flowfit-referencia/. Toda tela nova segue esses componentes e valores.
- Componentes base em `src/components/pulso/`. Bloco da referência sem função no sistema fica igual, desativado, com "em breve". Gerente no PC usa o menu lateral grafite (padrão da recepcao-desktop).
- Uma marca só; cada perfil tem UMA cor de destaque. O resto é fixo.
- Fontes: Archivo (800) nos títulos, Inter (400–700) no texto.
- Neutros fixos: Grafite #16161A (texto, fundos escuros), Areia #F6F3EE (fundo do app), Branco #FFFFFF (cards), Borda #E4DFD7, Texto secundário #5C5A57.
- Destaque por perfil:
  - Aluno: Coral #FF5A36 (texto sobre ele: #16161A)
  - Personal: Menta #3CC6A5 (texto sobre ele: #16161A)
  - Gerente: Azul #2F5BEA (texto sobre ele: #FFFFFF)
  - Recepção: Sol #FFC233 (texto sobre ele: #16161A)
- Logo: quadrado arredondado na cor do perfil com uma onda grafite + "flow" grafite e "fit" na cor do perfil.
  - Exceções de legibilidade: sem perfil (login, 404, favicon) o quadrado é Grafite e a onda branca; sobre fundo grafite (lateral do gerente) "flow" fica branco.
  - Contorno de foco do teclado é Grafite (Sol/Menta não dão 3:1 sobre Areia); --accent nunca é cor de texto sobre fundo claro.
- Cantos: cards 18px, botões 18px, inputs 16px.
  - Exceção: segmento interno de um controle (ex.: opções do Segmentado) segue o raio do pai menos o padding (16 − 4 = 12px), para os cantos ficarem concêntricos.
- PROIBIDO: degradês, glassmorphism/backdrop-filter/blur, brilho neon, sombras pesadas, animação em tudo. Cores chapadas.
- Animações: só transform e opacity, até 200ms, e respeitar prefers-reduced-motion.
- Nenhum componente padrão do navegador (date, select, checkbox, radio, alert).
- Implementação: tokens em `src/styles/tokens.css`; `--accent`/`--on-accent` mudam pelo `data-role` no `<html>` (`usePapelVisual` em `src/lib/papel.ts`). Sem perfil (login, 404): destaque Grafite. Tema escuro removido.

## Perfis
| Perfil | Acesso | Faz |
|---|---|---|
| recepcao | web | cadastra aluno + pré-anamnese + consentimento LGPD |
| personal | web (mobile-first) | vê seus alunos, faz anamnese, monta/edita treino, justifica treino vencido |
| gerente | web | painel da equipe, regras da academia, importa acessos da catraca, auditoria |
| aluno | link com token (sem login) | vê treino atual, pede ajuste |

## Entidades
academia (com regras configuráveis), usuario (perfil, academia, disponível), aluno (sem dados de saúde), anamnese (separada, dado sensível), treino (um ativo por aluno, histórico mantido), pedido_ajuste, justificativa, acesso (catraca), auditoria.

## Regras de negócio (o coração do projeto: implementar e TESTAR)
1. **Atribuição justa:** ao cadastrar um aluno, ele vai para o personal ativo e disponível da academia com MENOS alunos ativos. Empate: quem recebeu a última atribuição há mais tempo. Troca manual pelo gerente também conta como atribuição. O gerente só pode passar um aluno para personal **disponível** (aluno nunca fica com quem está de férias); mudar isso só se o cliente pedir. Rodar numa transação com lock para dois cadastros simultâneos não caírem no mesmo personal.
2. **Prazo da anamnese:** configurável por academia (padrão 7 dias). Passou do prazo sem anamnese concluída → status "atrasada" e aparece no painel do gerente.
3. **Ciclo do treino:** validade configurável (padrão 60 dias). Aviso para personal e aluno X dias antes (padrão 7, configurável). Ao atualizar o treino, o anterior vai para o histórico e começa um novo ciclo.
4. **Justificativa conferida pela catraca:** se o personal justificar um treino vencido com "não encontrei o aluno", o sistema cruza com a tabela `acesso`. Se o aluno teve ao menos 1 acesso entre o vencimento e o **momento** em que a justificativa foi registrada (instante, não o dia inteiro) → justificativa marcada como "contestada" para o gerente.
5. **Aluno sempre avisado:** a notificação de vencimento ao aluno sai mesmo quando há justificativa.
6. **Auditoria:** toda leitura e alteração de anamnese e toda alteração de treino/justificativa gravam (quem, o quê, quando). Leitura de anamnese só por RPC que registra o acesso.

## Segurança e LGPD (não negociável)
- RLS ligado em TODAS as tabelas. Nada de política "allow all".
- Anamnese: recepção só insere; leitura apenas pelo personal responsável e pelo gerente da academia.
- Consentimento do aluno obrigatório no cadastro (data + versão do termo).
- Isolamento por academia: um usuário nunca vê dados de outra academia.
- Catraca: a tabela `acesso` é só do gerente. A recepção vê apenas o ÚLTIMO acesso de cada aluno ativo (RPC `ultimos_acessos`), para ligar para quem sumiu; nunca o histórico. Decisão registrada em 08/12/2026.
- Token do link do aluno: aleatório, longo, revogável; dá acesso só ao treino daquele aluno, nunca à anamnese.
- Nunca commitar chaves. Usar `.env.local` + `.env.example`.

## Integração com catraca (V1)
- Importação de CSV pelo gerente: colunas `codigo_aluno` (ID no sistema de gestão), `data_hora`.
- Importação idempotente (não duplica acesso com mesmo aluno + data_hora). Mostrar resumo: importados, duplicados, sem aluno correspondente.
- Isolar a importação num "adaptador" para depois trocar por API (EVO tem API aberta) ou webhook sem mexer no resto.

## Notificações (V1)
- Uma interface `notificar(destinatario, tipo, dados)` com implementação inicial que só grava numa tabela `notificacao` e mostra na tela. WhatsApp/e-mail entram depois atrás da mesma interface.

## Fora da V1
App nativo, personal externo e repasse, integração direta com catraca/API, matrícula, cobrança, multi-unidade além do isolamento básico.

## Como trabalhar comigo
- Trabalhe por fases. No fim de cada fase: rode os testes, me mostre o que mudou em poucas linhas e espere meu ok antes da próxima.
- Prefiro comandos de terminal diretos a explicações longas.
- Quando uma regra de negócio estiver ambígua, pergunte em vez de inventar.
- Commits pequenos, mensagens em português no imperativo ("adiciona regra de atribuição").
