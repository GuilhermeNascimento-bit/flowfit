import { afterAll, describe, expect, it } from 'vitest'
import { admin, cadastrar, cenario, dias, personalDo, pool, rpc } from './helpers/db'

afterAll(() => pool.end())

const T0 = '2026-05-01T12:00:00Z'
const VENCE = dias(T0, 60)

async function treinoVencido() {
  const c = await cenario(1)
  const aluno = await cadastrar(c.recepcao, 'j1', { agora: T0 })
  const personal = (await personalDo(aluno))!
  const treino = await rpc<string>(personal, 'salvar_treino', {
    p_aluno_id: aluno, p_conteudo: { a: [] }, p_modo: 'renovar', p_agora: T0,
  })
  const acesso = (quando: string) => admin(
    'insert into public.acesso (academia_id, aluno_id, data_hora) values ($1, $2, $3)', [c.academia, aluno, quando])
  const justificar = (motivo: string, agora: string, texto: string | null = null) =>
    rpc<string>(personal, 'justificar_treino_vencido', {
      p_treino_id: treino, p_motivo: motivo, p_texto: texto, p_agora: agora,
    })
  const status = async (id: string) => (await admin<{ status: string; acessos_no_periodo: number }>(
    'select status, acessos_no_periodo from public.justificativa where id = $1', [id]))[0]
  return { ...c, aluno, personal, treino, acesso, justificar, status }
}

describe('regra 4: justificativa conferida pela catraca', () => {
  it('"não encontrei o aluno" com acesso depois do vencimento => contestada e gerente avisado', async () => {
    const c = await treinoVencido()
    await c.acesso(dias(VENCE, 2))
    const id = await c.justificar('nao_encontrei_aluno', dias(VENCE, 5))

    expect(await c.status(id)).toEqual({ status: 'contestada', acessos_no_periodo: 1 })
    const avisos = await admin(
      `select tipo from public.notificacao where destinatario_usuario_id = $1 and tipo = 'justificativa_contestada'`,
      [c.gerente])
    expect(avisos).toHaveLength(1)
  })

  it('acesso só antes do vencimento ou depois da justificativa não conta => registrada', async () => {
    const c = await treinoVencido()
    await c.acesso(dias(VENCE, -1))
    await c.acesso(dias(VENCE, 10))
    const id = await c.justificar('nao_encontrei_aluno', dias(VENCE, 5))
    expect(await c.status(id)).toEqual({ status: 'registrada', acessos_no_periodo: 0 })
  })

  it('outros motivos não são contestados, mesmo com acesso', async () => {
    const c = await treinoVencido()
    await c.acesso(dias(VENCE, 1))
    const id = await c.justificar('aluno_afastado', dias(VENCE, 3))
    expect(await c.status(id)).toEqual({ status: 'registrada', acessos_no_periodo: 1 })
  })

  it('motivo "outro" exige texto', async () => {
    const c = await treinoVencido()
    await expect(c.justificar('outro', dias(VENCE, 1))).rejects.toThrow()
    await expect(c.justificar('outro', dias(VENCE, 1), 'viajou')).resolves.toBeTruthy()
  })

  it('não justifica treino que ainda não venceu, nem duas vezes', async () => {
    const c = await treinoVencido()
    await expect(c.justificar('aluno_afastado', dias(VENCE, -1))).rejects.toThrow('treino_nao_vencido')
    await c.justificar('aluno_afastado', dias(VENCE, 1))
    await expect(c.justificar('aluno_afastado', dias(VENCE, 2))).rejects.toThrow('treino_ja_justificado')
  })

  it('só o personal responsável justifica, e fica auditado', async () => {
    const c = await treinoVencido()
    await expect(rpc(c.gerente, 'justificar_treino_vencido', {
      p_treino_id: c.treino, p_motivo: 'aluno_afastado', p_texto: null, p_agora: dias(VENCE, 1),
    })).rejects.toThrow('sem_permissao')

    const id = await c.justificar('aluno_afastado', dias(VENCE, 1))
    const log = await admin(`select acao, usuario_id from public.auditoria where entidade = 'justificativa' and entidade_id = $1`, [id])
    expect(log).toEqual([{ acao: 'criar', usuario_id: c.personal }])
  })
})
