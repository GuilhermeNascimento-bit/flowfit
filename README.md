# Flowfit

[![CI](https://github.com/GuilhermeNascimento-bit/flowfit/actions/workflows/ci.yml/badge.svg)](https://github.com/GuilhermeNascimento-bit/flowfit/actions/workflows/ci.yml)

Camada de controle da equipe de personal trainers para academias. Garante que **nenhum aluno fique sem anamnese e treino** e que **nenhum treino vencido passe sem o gestor saber**. Não substitui o sistema de gestão (EVO, Pacto), que segue cuidando de matrícula e financeiro.

Projeto de aprendizado e portfólio. As regras de negócio e de segurança estão descritas em [CLAUDE.md](CLAUDE.md).

## O que faz

| Perfil | Onde | Principais telas |
|---|---|---|
| Recepção | web | cadastro do aluno com pré-anamnese e consentimento LGPD; o aluno já sai atribuído a um personal |
| Personal | web, pensado para celular | meus alunos por prioridade, anamnese, montar/renovar treino, justificar treino vencido, link do aluno |
| Gerente | web | painel da equipe, disponibilidade e redistribuição, troca de personal, importação da catraca, auditoria, regras da academia |
| Aluno | link com token, sem login | treino atual, avisos de vencimento, pedido de ajuste |

| Painel do gerente | Justificativa contestada pela catraca |
|---|---|
| ![Painel do gerente com pendências da equipe](docs/prints/painel.png) | ![Justificativa "não encontrei o aluno" marcada como contestada](docs/prints/contestada.png) |
| **Personal (celular)** | **Aluno pelo link** |
| ![Lista de alunos do personal ordenada por prioridade](docs/prints/personal-lista.png) | ![Treino atual visto pelo aluno, sem login](docs/prints/aluno.png) |

### Regras de negócio (todas com teste)

| Regra | Onde está | Teste |
|---|---|---|
| Atribuição justa: personal disponível com menos alunos; empate pela atribuição mais antiga; com lock | `_escolher_personal`, `cadastrar_aluno` | `supabase/tests/atribuicao.test.ts` |
| Prazo da anamnese configurável; atrasada vai para o painel | `pendencias_anamnese`, `gerar_avisos` | `anamnese.test.ts` |
| Ciclo do treino: validade, aviso antes, histórico ao renovar | `salvar_treino`, `gerar_avisos` | `treino.test.ts` |
| Justificativa "não encontrei o aluno" conferida pela catraca → contestada | `justificar_treino_vencido` | `justificativa.test.ts` |
| Aluno sempre avisado do vencimento, mesmo com justificativa | `gerar_avisos` | `treino.test.ts` |
| Auditoria de leitura/alteração de anamnese e de treino/justificativa | `_auditar`, `ler_anamnese` | `anamnese.test.ts`, `reatribuicao.test.ts` |
| Importação da catraca idempotente | `importar_acessos`, `src/adapters/catraca` | `catraca.test.ts`, `csv.test.ts` |
| Isolamento entre academias e RLS | `20261207000200_seguranca.sql` | `isolamento.test.ts`, `token.test.ts` |

## Stack

- React + Vite + TypeScript, React Router
- Supabase: Postgres, Auth, Row Level Security, funções SQL/RPC
- Vitest (testes de unidade e de integração com o banco)

## Pré-requisitos

- Node.js 20+
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) rodando (o Supabase local sobe em containers)
  - Windows: `winget install Docker.DockerDesktop` (requer WSL2)
- A Supabase CLI vem como dependência de desenvolvimento (`npx supabase ...`), então não é preciso instalá-la globalmente.

## Como rodar

```bash
npm install
npm run db:start          # sobe o Supabase local (1ª vez demora: baixa as imagens)
npx supabase status       # mostra URL e chaves
cp .env.example .env.local  # preencha com os valores do status
npm run db:reset          # aplica migrations + seed
npm run dev               # http://localhost:5173
```

Studio do banco: http://127.0.0.1:54323

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | checagem de tipos + build de produção |
| `npm run lint` | ESLint |
| `npm test` | testes de unidade (`src/**/*.test.ts`) |
| `npm run test:db` | testes de integração contra o Supabase local (`supabase/tests`); exigem `db:start` |
| `npm run db:reset` | recria o banco local com migrations + seed |
| `npm run db:types` | gera `src/lib/database.types.ts` a partir do banco |

## Estrutura

```
src/
  lib/           cliente Supabase, configuração, tipos gerados
  styles/        tema (custom properties, claro/escuro)
  features/      telas por perfil (recepção, personal, gerente, aluno, catraca virtual)
  adapters/      integrações trocáveis (ex.: importação da catraca)
  scripts/       copia os modelos do reconhecimento facial antes do dev/build
  publico/       arquivos estáticos servidos pelo Vite (modelos ficam fora do git)
supabase/
  migrations/    esquema, RLS e funções SQL versionados
  seed.sql       dados de demonstração (datas relativas a hoje)
  demo/          arquivo CSV de exemplo para a tela da catraca
  tests/         testes de integração (regras de negócio e RLS)
docs/prints/     capturas de tela usadas neste README
.github/         CI (GitHub Actions)
```

## Segurança

- RLS ligado em todas as tabelas; isolamento por academia.
- Chaves ficam em `.env.local` (ignorado pelo git). O front usa só a anon key; a segurança vem do RLS.
- Anamnese não tem policy de leitura: só sai pela RPC `ler_anamnese`, que grava auditoria.
- Datas de teste (`p_agora`) só valem em sessão direta do `postgres`; pela API são ignoradas.
- Biometria facial (catraca virtual, só demonstração): guarda só o vetor do rosto (128 números), nunca a foto. A tabela não tem grant nem policy; cadastro, exclusão e comparação só por RPC auditada, com consentimento específico (`biometria-v1`). A comparação é feita no banco (pgvector): a tela recebe só "é o aluno X" ou "não reconheci".

## Decisões técnicas

- **Regras no banco, não no front.** Atribuição, prazos, contestação e auditoria são funções SQL (`security definer`). Qualquer cliente (web, futura API, WhatsApp) passa pelas mesmas regras, e o front não consegue pular nenhuma.
- **Atribuição justa com lock.** O cadastro trava a linha da academia (`select ... for update`) antes de chamar `_escolher_personal`, então dois cadastros simultâneos não caem no mesmo personal. Há teste de concorrência para isso.
- **Anamnese sem policy de leitura.** Nem o RLS libera `select` direto: o único caminho é a RPC `ler_anamnese`, que confere o vínculo e grava auditoria na mesma transação. Ler sem deixar rastro é impossível por construção.
- **Token do aluno guardado como hash.** O link carrega um token aleatório longo; o banco guarda só o `sha256`. Um vazamento da tabela não abre nenhum treino, e revogar marca `revogado_em` (com auditoria), o que derruba o link na hora. A página do aluno usa `referrer: no-referrer` para o token não vazar em links externos.
- **Tempo injetável nos testes.** As funções aceitam `p_agora` para testar vencimentos sem esperar 60 dias, mas só honram o parâmetro na sessão do `postgres`. Pela API, vale sempre `now()`.
- **Adaptadores nas bordas.** A catraca entra por `src/adapters/catraca` (hoje CSV) e as notificações por `notificar(...)` (hoje uma tabela). Trocar por API do EVO ou WhatsApp não mexe nas regras.
- **Catraca virtual pelo mesmo caminho da catraca real.** Reconhecer o rosto só libera a catraca por 20 segundos; a passagem grava em `acesso` (origem `catraca_virtual`), a mesma tabela da importação, com o horário em que a pessoa passou. A regra 4 (justificativa contestada) não sabe de onde veio a entrada, e há teste provando que reconhecer sem passar não conta.
- **Testes contra o Postgres real.** As regras são testadas em integração com o Supabase local (também no CI), não com mocks, porque o que importa é o comportamento do RLS e das transações.

## Apresentação (local)

### Antes de começar

1. Abra o Docker Desktop e espere ficar "running".
2. No terminal, na pasta do projeto:

```bash
npm run db:start   # se o Supabase não estiver de pé
npm run db:reset   # dados de demonstração zerados, com datas relativas a hoje
npm run dev        # abra http://localhost:5173
```

3. Crie `.env.development.local` com `VITE_MODO_DEMO=true` (nunca no `.env.local`: o build de produção falha com a flag ligada): a tela de login mostra botões "entrar como...".

Rode o `db:reset` sempre no dia da apresentação: o seed calcula vencimentos a partir da data atual (a Joana sempre "vence em 3 dias").

Contas do seed (senha `senha123`): `gerente@demo.local`, `recepcao@demo.local`, `ana@demo.local`, `bruno@demo.local`, `carla@demo.local` (indisponível).

### Roteiro (≈ 10 minutos)

**1. O problema (1 min).** O sistema de gestão (EVO, Pacto) cuida de matrícula e cobrança, mas ninguém controla se o aluno recebeu anamnese e treino, nem se o treino venceu. O Flowfit é essa camada.

**2. Gerente: o painel (2 min).** Entre como *Gerente*.
- Os números do topo são o que precisa de ação hoje: 1 justificativa contestada, 1 treino vencido sem justificativa, 1 anamnese atrasada, 1 aluno sem personal, 1 treino vencendo.
- Mostre o **Marcos Souza** em "contestadas": a Ana justificou "não encontrei o aluno", mas a catraca registrou entrada dele depois do vencimento. O sistema marca sozinho.
- Mostre a **carga da equipe** no fim da página.

**3. Recepção: cadastro (1,5 min).** Saia e entre como *Recepção*. Cadastre um aluno novo (qualquer código, ex.: `2001`), com o consentimento marcado. A tela mostra para qual personal ele foi: o de menos alunos entre os disponíveis. A Carla está indisponível e nunca recebe.

**4. Personal no celular (2,5 min).** Abra o DevTools (F12 → modo celular) e entre como *Personal (Ana)*.
- A lista vem ordenada por prioridade: vencido, anamnese atrasada, vencendo.
- Abra o aluno recém-cadastrado: faça a anamnese (a leitura fica registrada na auditoria) e monte um treino.
- Abra a **Joana Lima**, veja o pedido de ajuste e clique em **Gerar link**.

**5. Aluno pelo link (1 min).** Abra o link numa janela anônima, sem login: treino, aviso "vence em 3 dias" e pedido de ajuste. Não há nada da anamnese. Volte na Ana e clique em **Revogar link**: recarregue a janela anônima e o link para de funcionar.

**6. Gerente: equipe, catraca e auditoria (2 min).** Entre como *Gerente*.
- **Equipe:** marque o Bruno como indisponível. A tela pergunta se mantém ou redistribui os alunos dele. Mostre e cancele (ou redistribua).
- **Catraca:** importe `supabase/demo/catraca-exemplo.csv`. O resumo mostra importados, duplicados, código sem aluno e linha inválida. Importe de novo: nada duplica.
- **Auditoria:** quem leu a anamnese, quem salvou treino, quem trocou personal. Sem nenhum dado de saúde.

**7. Catraca virtual (2 min, opcional, precisa de webcam).**
- Como *Recepção*, abra **Biometria**, escolha a **Joana Lima**, marque o consentimento e clique em **Capturar rosto** com você na frente da câmera.
- Entre como *Gerente* e abra **Catraca virtual**: ao olhar para a câmera aparece "Liberado" com a Joana e uma contagem de 20 segundos. Clique em **Passar pela catraca** (ou aperte a barra de espaço): "Entrada registrada" com o horário.
- Faça de novo e deixe o tempo acabar: "Não passou a tempo", nada é gravado e a pessoa coloca o rosto de novo. O histórico mostra cada tentativa (entrou, não passou) com horário.
- Mostre na **Auditoria** o cadastro e o reconhecimento (sem o vetor). Em **Biometria**, "Apagar rosto" exclui o vetor de vez.
- Deixe claro o limite: é demonstração. Não há detecção de rosto vivo (uma foto engana a câmera); numa academia real o reconhecimento fica no hardware da catraca e chega pelo adaptador.

**Fechamento.** As regras moram no banco (Postgres + RLS + funções), não no front: mesmo chamando a API direto, um personal não lê aluno de outro, ninguém forja datas e a anamnese só sai por uma função auditada. São 168 testes automatizados (`npm test` e `npm run test:db`).

### Se algo der errado

| Sintoma | Solução |
|---|---|
| "Sem conexão com o servidor" | Docker fechado ou Supabase parado: abra o Docker e rode `npm run db:start` |
| Dados bagunçados de um ensaio | `npm run db:reset` |
| Câmera não abre | Use Chrome ou Edge em `http://localhost:5173` e libere a câmera no cadeado da barra de endereço |
| Login sem botões de demo | `VITE_MODO_DEMO=true` no `.env.development.local` e reinicie o `npm run dev` |
