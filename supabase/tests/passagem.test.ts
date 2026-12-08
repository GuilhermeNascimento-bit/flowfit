import { afterAll, describe, expect, it } from 'vitest'
import { admin, cadastrar, cenario, como, pool, primeira, rpc } from './helpers/db'

afterAll(() => pool.end())

const ROSTO = Array.from({ length: 128 }, (_, i) => Math.sin(i) * 0.1)
const T0 = '2026-12-07T10:00:00Z'
const seg = (s: number) => new Date(new Date(T0).getTime() + s * 1000).toISOString()

interface Liberacao { liberacao_id: string; expira_em: string }
interface Passagem { passou: boolean; motivo?: string; data_hora?: string }

/** Academia com a Joana já com rosto cadastrado. */
async function preparar() {
  const c = await cenario(1)
  const aluno = await cadastrar(c.recepcao, 'J1')
  await rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: ROSTO, p_consentimento_versao: 'biometria-v1', p_aceitou: true })
  const reconhecer = (s: number) => rpc<Liberacao>(c.gerente, 'identificar_face', { p_vetor: ROSTO, p_agora: seg(s) })
  const passar = (id: string, s: number) => rpc<Passagem>(c.gerente, 'confirmar_passagem', { p_liberacao_id: id, p_agora: seg(s) })
  const acessos = () => admin<{ data_hora: Date; origem: string }>('select data_hora, origem from public.acesso where aluno_id = $1 order by data_hora', [aluno])
  const historico = (s: number) => como<{ situacao: string; passagem_em: Date | null }>(
    c.gerente, 'select situacao, passagem_em from public.listar_passagens(20, $1)', [seg(s)])
  return { c, aluno, reconhecer, passar, acessos, historico }
}

describe('passagem pela catraca virtual (pós-reconhecimento)', () => {
  it('passou dentro do prazo: grava a entrada com o horário da passagem', async () => {
    const t = await preparar()
    const lib = await t.reconhecer(0)
    expect(new Date(lib.expira_em).toISOString()).toBe(seg(20))

    const r = await t.passar(lib.liberacao_id, 8)
    expect(r.passou).toBe(true)
    const [acesso] = await t.acessos()
    expect(acesso?.data_hora.toISOString()).toBe(seg(8)) // hora em que passou, não a do reconhecimento
    expect(acesso?.origem).toBe('catraca_virtual')
    expect((await t.historico(10))[0]).toMatchObject({ situacao: 'entrou' })
  })

  it('não passou no prazo: não conta; colocou o rosto de novo e entrou', async () => {
    const t = await preparar()
    const primeiraTentativa = await t.reconhecer(0)
    expect(await t.passar(primeiraTentativa.liberacao_id, 25)).toEqual({ passou: false, motivo: 'expirada' })
    expect(await t.acessos()).toHaveLength(0)

    const segunda = await t.reconhecer(40)
    expect((await t.passar(segunda.liberacao_id, 45)).passou).toBe(true)
    expect((await t.acessos()).map((a) => a.data_hora.toISOString())).toEqual([seg(45)])

    const h = await t.historico(50)
    expect(h.map((x) => x.situacao)).toEqual(['entrou', 'nao_passou']) // as duas tentativas ficam salvas
  })

  it('reconheceu de novo antes de passar: a liberação antiga deixa de valer', async () => {
    const t = await preparar()
    const antiga = await t.reconhecer(0)
    const nova = await t.reconhecer(5)
    expect(await t.passar(antiga.liberacao_id, 6)).toEqual({ passou: false, motivo: 'substituida' })
    expect((await t.passar(nova.liberacao_id, 7)).passou).toBe(true)
    expect(await t.acessos()).toHaveLength(1)
    expect((await t.historico(8)).map((x) => x.situacao)).toEqual(['entrou', 'tentou_de_novo'])
  })

  it('girar duas vezes não vira duas entradas', async () => {
    const t = await preparar()
    const lib = await t.reconhecer(0)
    expect((await t.passar(lib.liberacao_id, 3)).passou).toBe(true)
    expect(await t.passar(lib.liberacao_id, 4)).toEqual({ passou: false, motivo: 'ja_usada' })
    expect(await t.acessos()).toHaveLength(1)
  })

  // Regressão: a migration 700 tinha perdido a trava de 2 min da 600.
  it('acabou de entrar: reconhecer de novo não libera nem gera segunda entrada', async () => {
    const t = await preparar()
    const lib = await t.reconhecer(0)
    await t.passar(lib.liberacao_id, 5)

    const deNovo = await rpc<Record<string, unknown>>(t.c.gerente, 'identificar_face', { p_vetor: ROSTO, p_agora: seg(30) })
    expect(deNovo).toMatchObject({ reconhecido: true, ja_entrou: true })
    expect(deNovo).not.toHaveProperty('liberacao_id')
    expect(await t.acessos()).toHaveLength(1)
    expect(await t.historico(31)).toHaveLength(1) // nenhuma liberação nova
    const log = await admin<{ detalhes: Record<string, unknown> }>(
      `select detalhes from public.auditoria where entidade = 'biometria' and acao = 'reconhecer' and entidade_id = $1 order by id`, [t.aluno])
    expect(log.at(-1)?.detalhes).toMatchObject({ ja_entrou: true }) // reconhecimento auditado mesmo sem liberar

    // Passada a janela de 2 min (contada da entrada), libera normalmente.
    const depois = await t.reconhecer(5 + 121)
    expect(depois.liberacao_id).toBeTruthy()
    expect((await t.passar(depois.liberacao_id, 5 + 125)).passou).toBe(true)
    expect(await t.acessos()).toHaveLength(2)
  })

  it('entrada importada da catraca física também segura a reentrada', async () => {
    const t = await preparar()
    await admin(`insert into public.acesso (academia_id, aluno_id, data_hora, origem) values ($1, $2, $3, 'csv')`,
      [t.c.academia, t.aluno, seg(-60)])
    expect(await rpc(t.c.gerente, 'identificar_face', { p_vetor: ROSTO, p_agora: seg(0) })).toMatchObject({ ja_entrou: true })
  })

  it('reconhecer sem passar não conta para a regra 4; passar conta', async () => {
    const c = await cenario(1)
    const personal = primeira(c.personal)
    const aluno = await cadastrar(c.recepcao, 'J1', { agora: '2026-10-01T12:00:00Z' })
    await rpc(personal, 'salvar_treino', { p_aluno_id: aluno, p_conteudo: { divisoes: [] }, p_modo: 'renovar', p_agora: '2026-10-01T12:00:00Z' })
    const treino = primeira(await admin<{ id: string; vence_em: Date }>('select id, vence_em from public.treino where aluno_id = $1 and ativo', [aluno]))
    const depois = (dias: number, s = 0) => new Date(treino.vence_em.getTime() + dias * 86_400_000 + s * 1000).toISOString()
    await rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: ROSTO, p_consentimento_versao: 'biometria-v1', p_aceitou: true })

    // Só reconheceu (não passou): a justificativa não é contestada.
    await rpc(c.gerente, 'identificar_face', { p_vetor: ROSTO, p_agora: depois(1) })
    await rpc(personal, 'justificar_treino_vencido', { p_treino_id: treino.id, p_motivo: 'nao_encontrei_aluno', p_texto: null, p_agora: depois(2) })
    const j = primeira(await admin<{ status: string }>('select status from public.justificativa where treino_id = $1', [treino.id]))
    expect(j.status).toBe('registrada')
  })

  it('passagem conta para a regra 4 (justificativa contestada)', async () => {
    const c = await cenario(1)
    const personal = primeira(c.personal)
    const aluno = await cadastrar(c.recepcao, 'J1', { agora: '2026-10-01T12:00:00Z' })
    await rpc(personal, 'salvar_treino', { p_aluno_id: aluno, p_conteudo: { divisoes: [] }, p_modo: 'renovar', p_agora: '2026-10-01T12:00:00Z' })
    const treino = primeira(await admin<{ id: string; vence_em: Date }>('select id, vence_em from public.treino where aluno_id = $1 and ativo', [aluno]))
    const depois = (dias: number, s = 0) => new Date(treino.vence_em.getTime() + dias * 86_400_000 + s * 1000).toISOString()
    await rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: ROSTO, p_consentimento_versao: 'biometria-v1', p_aceitou: true })

    const lib = await rpc<Liberacao>(c.gerente, 'identificar_face', { p_vetor: ROSTO, p_agora: depois(1) })
    await rpc(c.gerente, 'confirmar_passagem', { p_liberacao_id: lib.liberacao_id, p_agora: depois(1, 5) })
    await rpc(personal, 'justificar_treino_vencido', { p_treino_id: treino.id, p_motivo: 'nao_encontrei_aluno', p_texto: null, p_agora: depois(2) })
    const j = primeira(await admin<{ status: string }>('select status from public.justificativa where treino_id = $1', [treino.id]))
    expect(j.status).toBe('contestada')
  })

  it('só o gerente da mesma academia confirma e vê o histórico', async () => {
    const t = await preparar()
    const outra = await cenario(1)
    const lib = await t.reconhecer(0)
    await expect(rpc(t.c.recepcao, 'confirmar_passagem', { p_liberacao_id: lib.liberacao_id })).rejects.toThrow('sem_permissao')
    await expect(rpc(outra.gerente, 'confirmar_passagem', { p_liberacao_id: lib.liberacao_id })).rejects.toThrow('liberacao_nao_encontrada')
    expect(await como(outra.gerente, 'select * from public.listar_passagens()')).toHaveLength(0)
    await expect(como(t.c.recepcao, 'select * from public.listar_passagens()')).rejects.toThrow('sem_permissao')
    await expect(como(t.c.gerente, 'select * from public.liberacao_catraca')).rejects.toThrow(/permission denied/)
  })

  it('a passagem fica na auditoria', async () => {
    const t = await preparar()
    const lib = await t.reconhecer(0)
    await t.passar(lib.liberacao_id, 12)
    const log = await admin<{ acao: string; detalhes: Record<string, unknown> }>(
      `select acao, detalhes from public.auditoria where entidade = 'biometria' and entidade_id = $1 order by id`, [t.aluno])
    expect(log.map((l) => l.acao)).toEqual(['cadastrar', 'reconhecer', 'passagem'])
    expect(log[2]?.detalhes).toEqual({ segundos_ate_passar: 12 })
  })
})
