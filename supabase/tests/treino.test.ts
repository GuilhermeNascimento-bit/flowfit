import { afterAll, describe, expect, it } from 'vitest'
import { admin, cadastrar, cenario, dias, personalDo, pool, primeira, rpc } from './helpers/db'

afterAll(() => pool.end())

const T0 = '2026-04-01T12:00:00Z'

async function alunoComTreino() {
  const c = await cenario(1)
  const aluno = await cadastrar(c.recepcao, 't1', { agora: T0 })
  const personal = (await personalDo(aluno))!
  // Anamnese concluída para que os avisos contados aqui sejam só os de treino.
  await rpc(personal, 'salvar_anamnese', { p_aluno_id: aluno, p_dados: { ok: true }, p_concluir: true })
  const treino = await rpc<string>(personal, 'salvar_treino', {
    p_aluno_id: aluno, p_conteudo: { a: ['agachamento 3x10'] }, p_modo: 'renovar', p_agora: T0,
  })
  return { ...c, aluno, personal, treino }
}

const treinosDo = (aluno: string) => admin<{ id: string; ativo: boolean; vence_em: Date; encerrado_em: Date | null }>(
  'select id, ativo, vence_em, encerrado_em from public.treino where aluno_id = $1 order by inicio_em', [aluno])

const notificacoes = (academia: string) => admin<{ tipo: string; usuario: string | null; aluno: string | null }>(
  `select tipo, destinatario_usuario_id as usuario, destinatario_aluno_id as aluno
   from public.notificacao where academia_id = $1 and tipo like 'treino_ven%' order by tipo, usuario, aluno`,
  [academia])

describe('regra 3: ciclo do treino', () => {
  it('primeiro treino vence na validade padrão (60 dias)', async () => {
    const { aluno } = await alunoComTreino()
    const t = primeira(await treinosDo(aluno))
    expect(t.vence_em.toISOString()).toBe(dias(T0, 60))
  })

  it('renovar manda o anterior para o histórico e abre ciclo novo', async () => {
    const { aluno, personal, treino } = await alunoComTreino()
    const T1 = dias(T0, 30)
    const novo = await rpc<string>(personal, 'salvar_treino', {
      p_aluno_id: aluno, p_conteudo: { a: ['leg press'] }, p_modo: 'renovar', p_agora: T1,
    })

    const ts = await treinosDo(aluno)
    expect(ts).toHaveLength(2)
    expect(ts[0]).toMatchObject({ id: treino, ativo: false })
    expect(ts[0]?.encerrado_em?.toISOString()).toBe(T1)
    expect(ts[1]).toMatchObject({ id: novo, ativo: true })
    expect(ts[1]?.vence_em.toISOString()).toBe(dias(T1, 60))

    const log = await admin(`select acao from public.auditoria where entidade = 'treino' and entidade_id = $1`, [novo])
    expect(log).toEqual([{ acao: 'renovar' }])
  })

  it('corrigir muda o conteúdo e mantém o ciclo, com auditoria', async () => {
    const { aluno, personal, treino } = await alunoComTreino()
    const id = await rpc<string>(personal, 'salvar_treino', {
      p_aluno_id: aluno, p_conteudo: { a: ['agachamento 4x8'] }, p_modo: 'corrigir', p_agora: dias(T0, 10),
    })
    expect(id).toBe(treino)
    const ts = await treinosDo(aluno)
    expect(ts).toHaveLength(1)
    expect(ts[0]?.vence_em.toISOString()).toBe(dias(T0, 60))

    const log = await admin(`select acao, usuario_id from public.auditoria where entidade = 'treino' and entidade_id = $1 order by id`, [treino])
    expect(log).toEqual([{ acao: 'renovar', usuario_id: personal }, { acao: 'corrigir', usuario_id: personal }])
  })

  it('corrigir sem treino ativo dá erro', async () => {
    const c = await cenario(1)
    const aluno = await cadastrar(c.recepcao, 'sem')
    await expect(rpc(primeira(c.personal), 'salvar_treino', {
      p_aluno_id: aluno, p_conteudo: {}, p_modo: 'corrigir',
    })).rejects.toThrow('sem_treino_ativo')
  })

  it('só o personal responsável mexe no treino', async () => {
    const { aluno, gerente, academia } = await alunoComTreino()
    const { criarUsuario } = await import('./helpers/db')
    const outro = await criarUsuario(academia, 'personal')
    const args = { p_aluno_id: aluno, p_conteudo: {}, p_modo: 'renovar' }
    await expect(rpc(outro, 'salvar_treino', args)).rejects.toThrow('sem_permissao')
    await expect(rpc(gerente, 'salvar_treino', args)).rejects.toThrow('sem_permissao')
  })
})

describe('regra 3 e 5: avisos de vencimento', () => {
  it('avisa personal e aluno 7 dias antes, sem repetir', async () => {
    const { academia, gerente, aluno, personal } = await alunoComTreino()
    const gerar = (agora: string) => rpc<number>(gerente, 'gerar_avisos', { p_agora: agora })

    expect(await gerar(dias(T0, 52))).toBe(0)
    expect(await gerar(dias(T0, 54))).toBe(2)
    expect(await gerar(dias(T0, 55))).toBe(0) // idempotente

    expect(await notificacoes(academia)).toEqual([
      { tipo: 'treino_vencendo', usuario: personal, aluno: null },
      { tipo: 'treino_vencendo', usuario: null, aluno },
    ].sort((a, b) => String(a.usuario).localeCompare(String(b.usuario))))
  })

  it('treino vencido avisa aluno, personal e gerente', async () => {
    const { academia, gerente, aluno, personal } = await alunoComTreino()
    expect(await rpc<number>(gerente, 'gerar_avisos', { p_agora: dias(T0, 61) })).toBe(3)
    const vencidos = (await notificacoes(academia)).filter((n) => n.tipo === 'treino_vencido')
    expect(vencidos).toHaveLength(3)
    expect(vencidos.map((n) => n.usuario ?? n.aluno).sort()).toEqual([aluno, gerente, personal].sort())
  })

  it('aluno é avisado mesmo quando o personal já justificou', async () => {
    const { gerente, aluno, personal, treino } = await alunoComTreino()
    await rpc(personal, 'justificar_treino_vencido', {
      p_treino_id: treino, p_motivo: 'aluno_afastado', p_texto: null, p_agora: dias(T0, 61),
    })
    await rpc(gerente, 'gerar_avisos', { p_agora: dias(T0, 62) })
    const n = primeira(await admin(
      `select tipo from public.notificacao where destinatario_aluno_id = $1 and tipo = 'treino_vencido'`, [aluno]))
    expect(n).toEqual({ tipo: 'treino_vencido' })
  })

  it('gerente só gera avisos da própria academia; personal não gera', async () => {
    const a = await alunoComTreino()
    const b = await cenario(0)
    expect(await rpc<number>(b.gerente, 'gerar_avisos', { p_agora: dias(T0, 61) })).toBe(0)
    await expect(rpc(a.personal, 'gerar_avisos', {})).rejects.toThrow('sem_permissao')
  })
})
