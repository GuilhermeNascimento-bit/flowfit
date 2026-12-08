// Helpers dos testes de banco.
// Conectamos direto no Postgres local e simulamos cada usuário do jeito que o
// PostgREST faz: `role authenticated` + claims do JWT. Assim o RLS e as RPCs
// rodam exatamente como em produção.
// A sessão é do `postgres`, então as RPCs aceitam p_agora (relógio de teste).
import { randomUUID } from 'node:crypto'
import pg from 'pg'

const DB_URL = process.env.SUPABASE_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'

export const pool = new pg.Pool({ connectionString: DB_URL, max: 10 })

/**
 * Conexão com o mesmo usuário que o PostgREST usa (`authenticator`).
 * Serve para provar que, vindo da API, as RPCs ignoram p_agora.
 * Senha padrão do Supabase local; não existe fora da máquina de dev.
 */
export async function conectarComoApi() {
  const url = new URL(DB_URL)
  url.username = 'authenticator'
  const client = new pg.Client({ connectionString: url.toString() })
  await client.connect()
  return client
}

export type Perfil = 'recepcao' | 'personal' | 'gerente'
type Linha = Record<string, unknown>

/** Executa SQL como administrador (ignora RLS). Só para montar cenários e conferir resultados. */
export async function admin<T = Linha>(sql: string, params: unknown[] = []): Promise<T[]> {
  const r = await pool.query(sql, params)
  return r.rows as T[]
}

/** Primeira linha de um resultado; falha com mensagem clara se vier vazio. */
export function primeira<T>(linhas: T[]): T {
  const linha = linhas[0]
  if (linha === undefined) throw new Error('esperava ao menos uma linha, veio nenhuma')
  return linha
}

export async function criarAcademia(config: Linha = {}): Promise<string> {
  const colunas = ['nome', ...Object.keys(config)]
  const valores = [`Academia ${randomUUID().slice(0, 8)}`, ...Object.values(config)]
  const marcadores = valores.map((_, i) => `$${i + 1}`)
  const a = primeira(await admin<{ id: string }>(
    `insert into public.academia (${colunas.join(', ')}) values (${marcadores.join(', ')}) returning id`,
    valores,
  ))
  return a.id
}

interface OpcoesUsuario {
  nome?: string
  ativo?: boolean
  disponivel?: boolean
}

let sequenciaUsuario = 0

export async function criarUsuario(academiaId: string, perfil: Perfil, opcoes: OpcoesUsuario = {}) {
  const id = randomUUID()
  // criado_em crescente garante ordem determinística no desempate.
  sequenciaUsuario += 1
  const criadoEm = new Date(Date.UTC(2020, 0, 1) + sequenciaUsuario * 1000).toISOString()
  await admin(
    `insert into auth.users (id, email, aud, role) values ($1, $2, 'authenticated', 'authenticated')`,
    [id, `${id}@teste.local`],
  )
  await admin(
    `insert into public.usuario (id, academia_id, nome, perfil, ativo, disponivel, criado_em)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [id, academiaId, opcoes.nome ?? `${perfil} ${id.slice(0, 4)}`, perfil,
      opcoes.ativo ?? true, opcoes.disponivel ?? true, criadoEm],
  )
  return id
}

/** Academia com gerente, recepção e `personais` personais. */
export async function cenario(personais = 2, config: Linha = {}) {
  const academia = await criarAcademia(config)
  const gerente = await criarUsuario(academia, 'gerente')
  const recepcao = await criarUsuario(academia, 'recepcao')
  const personal: string[] = []
  for (let i = 0; i < personais; i++) personal.push(await criarUsuario(academia, 'personal'))
  return { academia, gerente, recepcao, personal }
}

/** Sessão transacional como um usuário (uuid) ou como anônimo (null). */
export interface Sessao {
  query<T = Linha>(sql: string, params?: unknown[]): Promise<T[]>
  rpc<T = unknown>(funcao: string, args?: Linha): Promise<T>
  commit(): Promise<void>
  rollback(): Promise<void>
}

export async function abrirSessao(usuarioId: string | null): Promise<Sessao> {
  const client = await pool.connect()
  let fechada = false
  await client.query('begin')
  const role = usuarioId ? 'authenticated' : 'anon'
  const claims = usuarioId ? { sub: usuarioId, role } : { role }
  await client.query(
    `select set_config('role', $1, true), set_config('request.jwt.claims', $2, true)`,
    [role, JSON.stringify(claims)],
  )

  const fechar = async (comando: 'commit' | 'rollback') => {
    if (fechada) return
    fechada = true
    try {
      await client.query(comando)
    } finally {
      client.release()
    }
  }

  const query = async <T = Linha>(sql: string, params: unknown[] = []) =>
    (await client.query(sql, params)).rows as T[]

  return {
    query,
    async rpc<T = unknown>(funcao: string, args: Linha = {}) {
      const { sql, params } = montarChamada(funcao, args)
      const [linha] = await query(sql, params)
      return linha?.[funcao] as T
    },
    commit: () => fechar('commit'),
    rollback: () => fechar('rollback'),
  }
}

/** Chama uma RPC numa transação própria: commit se der certo, rollback se falhar. */
export async function rpc<T = unknown>(usuarioId: string | null, funcao: string, args: Linha = {}): Promise<T> {
  const s = await abrirSessao(usuarioId)
  try {
    const r = await s.rpc<T>(funcao, args)
    await s.commit()
    return r
  } catch (e) {
    await s.rollback()
    throw e
  }
}

/** Roda uma query como o usuário (para testar RLS). */
export async function como<T = Linha>(usuarioId: string | null, sql: string, params: unknown[] = []): Promise<T[]> {
  const s = await abrirSessao(usuarioId)
  try {
    const r = await s.query<T>(sql, params)
    await s.commit()
    return r
  } catch (e) {
    await s.rollback()
    throw e
  }
}

function montarChamada(funcao: string, args: Linha) {
  if (!/^[a-z_]+$/.test(funcao)) throw new Error(`nome de função inválido: ${funcao}`)
  const nomes = Object.keys(args)
  const params = Object.values(args).map((v) =>
    v instanceof Date ? v.toISOString() : v !== null && typeof v === 'object' ? JSON.stringify(v) : v,
  )
  const lista = nomes.map((n, i) => `${n} => $${i + 1}`).join(', ')
  // Retorno escalar vira uma coluna com o nome da função; tabela vem com o nome da 1ª coluna.
  return { sql: `select public.${funcao}(${lista}) as ${funcao}`, params }
}

/** Atalho: recepção cadastra um aluno com consentimento. */
export async function cadastrar(
  recepcaoId: string,
  codigo: string,
  extra: { agora?: string; preAnamnese?: Linha; nome?: string } = {},
) {
  return rpc<string>(recepcaoId, 'cadastrar_aluno', {
    p_versao_termo: await versaoTermo(recepcaoId),
    p_codigo_externo: codigo,
    p_nome: extra.nome ?? `Aluno ${codigo}`,
    p_telefone: null,
    p_email: null,
    p_pre_anamnese: extra.preAnamnese ?? {},
    p_aceitou_termo: true,
    p_agora: extra.agora ?? null,
  })
}

/** Versão do termo vigente na academia do usuário (o que a tela de cadastro mostraria). */
export async function versaoTermo(usuarioId: string) {
  return primeira(await admin<{ v: string }>(
    `select a.versao_termo_atual v from public.academia a join public.usuario u on u.academia_id = a.id where u.id = $1`,
    [usuarioId])).v
}

export async function personalDo(alunoId: string) {
  const a = primeira(await admin<{ personal_id: string | null }>(
    'select personal_id from public.aluno where id = $1', [alunoId]))
  return a.personal_id
}

export function dias(base: string, n: number) {
  return new Date(new Date(base).getTime() + n * 86_400_000).toISOString()
}
