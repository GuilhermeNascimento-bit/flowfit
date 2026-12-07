# Flowfit

Camada de controle da equipe de personal trainers para academias. Garante que **nenhum aluno fique sem anamnese e treino** e que **nenhum treino vencido passe sem o gestor saber**. Não substitui o sistema de gestão (EVO, Pacto), que segue cuidando de matrícula e financeiro.

Projeto de aprendizado e portfólio. As regras de negócio e de segurança estão descritas em [CLAUDE.md](CLAUDE.md).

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
  features/      telas por perfil (recepção, personal, gerente, aluno)
  adapters/      integrações trocáveis (ex.: importação da catraca)
supabase/
  migrations/    esquema, RLS e funções SQL versionados
  seed.sql       dados de desenvolvimento
  tests/         testes de integração (regras de negócio e RLS)
```

## Segurança

- RLS ligado em todas as tabelas; isolamento por academia.
- Chaves ficam em `.env.local` (ignorado pelo git). O front usa só a anon key; a segurança vem do RLS.
- Anamnese não tem policy de leitura: só sai pela RPC `ler_anamnese`, que grava auditoria.
- Datas de teste (`p_agora`) só valem em sessão direta do `postgres`; pela API são ignoradas.
