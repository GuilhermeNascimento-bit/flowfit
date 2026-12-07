import { afterAll, describe, expect, it } from 'vitest'
import { admin, cadastrar, cenario, como, pool, primeira, rpc } from './helpers/db'

afterAll(() => pool.end())

// Vetor de rosto de teste: 128 números. Rostos "parecidos" diferem pouco; "outra pessoa" difere muito.
const rosto = (base: number, ruido = 0) => Array.from({ length: 128 }, (_, i) => Math.sin(i * base) * 0.1 + ruido)
const JOANA = rosto(1)
const JOANA_DE_NOVO = rosto(1, 0.002) // mesma pessoa, outra foto (distância ~0,02)
const ESTRANHO = rosto(7) // distância bem acima do limiar
const TERMO = 'biometria-v1'

describe('biometria facial (catraca virtual)', () => {
  it('recepção cadastra; a catraca reconhece e registra o acesso', async () => {
    const c = await cenario(1)
    const aluno = await cadastrar(c.recepcao, 'J1')
    await rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: JOANA, p_consentimento_versao: TERMO })

    const r = await rpc<Record<string, unknown>>(c.gerente, 'identificar_face', { p_vetor: JOANA_DE_NOVO })
    expect(r).toMatchObject({ reconhecido: true, aluno_id: aluno, codigo: 'J1', registrou: true })

    const acessos = await admin<{ origem: string }>('select origem from public.acesso where aluno_id = $1', [aluno])
    expect(acessos).toEqual([{ origem: 'catraca_virtual' }])
  })

  it('não reconhece um rosto de fora (nem registra acesso)', async () => {
    const c = await cenario(1)
    const aluno = await cadastrar(c.recepcao, 'J1')
    await rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: JOANA, p_consentimento_versao: TERMO })
    expect(await rpc(c.gerente, 'identificar_face', { p_vetor: ESTRANHO })).toEqual({ reconhecido: false })
    expect(await admin('select 1 from public.acesso where aluno_id = $1', [aluno])).toHaveLength(0)
  })

  it('parado na frente da câmera: um acesso só a cada 2 minutos', async () => {
    const c = await cenario(1)
    const aluno = await cadastrar(c.recepcao, 'J1')
    await rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: JOANA, p_consentimento_versao: TERMO })
    const ver = (agora: string) => rpc<{ registrou: boolean }>(c.gerente, 'identificar_face', { p_vetor: JOANA, p_agora: agora })
    expect((await ver('2026-12-07T10:00:00Z')).registrou).toBe(true)
    expect((await ver('2026-12-07T10:00:30Z')).registrou).toBe(false)
    expect((await ver('2026-12-07T10:03:00Z')).registrou).toBe(true)
    expect(await admin('select 1 from public.acesso where aluno_id = $1', [aluno])).toHaveLength(2)
  })

  it('o acesso pela câmera contesta a justificativa "não encontrei o aluno" (regra 4)', async () => {
    const c = await cenario(1)
    const aluno = await cadastrar(c.recepcao, 'J1', { agora: '2026-10-01T12:00:00Z' })
    const personal = primeira(c.personal)
    await rpc(personal, 'salvar_treino', { p_aluno_id: aluno, p_conteudo: { divisoes: [] }, p_modo: 'renovar', p_agora: '2026-10-01T12:00:00Z' })
    const treino = primeira(await admin<{ id: string; vence_em: Date }>('select id, vence_em from public.treino where aluno_id = $1 and ativo', [aluno]))
    const depois = (d: number) => new Date(treino.vence_em.getTime() + d * 86_400_000).toISOString()

    await rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: JOANA, p_consentimento_versao: TERMO })
    await rpc(c.gerente, 'identificar_face', { p_vetor: JOANA, p_agora: depois(1) })
    await rpc(personal, 'justificar_treino_vencido', {
      p_treino_id: treino.id, p_motivo: 'nao_encontrei_aluno', p_texto: null, p_agora: depois(2),
    })
    const j = primeira(await admin<{ status: string }>('select status from public.justificativa where treino_id = $1', [treino.id]))
    expect(j.status).toBe('contestada')
  })

  it('ninguém lê os vetores pela API, nem o gerente', async () => {
    const c = await cenario(1)
    for (const u of [c.gerente, c.recepcao, primeira(c.personal)]) {
      await expect(como(u, 'select * from public.biometria_facial')).rejects.toThrow(/permission denied/)
    }
  })

  it('só recepção e gerente cadastram; só o gerente usa a catraca', async () => {
    const c = await cenario(1)
    const aluno = await cadastrar(c.recepcao, 'J1')
    const personal = primeira(c.personal)
    await expect(rpc(personal, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: JOANA, p_consentimento_versao: TERMO })).rejects.toThrow('sem_permissao')
    await expect(rpc(c.recepcao, 'identificar_face', { p_vetor: JOANA })).rejects.toThrow('sem_permissao')
    await expect(rpc(personal, 'identificar_face', { p_vetor: JOANA })).rejects.toThrow('sem_permissao')
    await expect(rpc(null, 'identificar_face', { p_vetor: JOANA })).rejects.toThrow()
  })

  it('exige consentimento e vetor com 128 números', async () => {
    const c = await cenario(1)
    const aluno = await cadastrar(c.recepcao, 'J1')
    await expect(rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: JOANA, p_consentimento_versao: ' ' })).rejects.toThrow('consentimento_obrigatorio')
    await expect(rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: [1, 2, 3], p_consentimento_versao: TERMO })).rejects.toThrow('vetor_invalido')
  })

  it('isolamento: não reconhece nem cadastra aluno de outra academia', async () => {
    const a = await cenario(1)
    const b = await cenario(1)
    const alunoB = await cadastrar(b.recepcao, 'B1')
    await rpc(b.recepcao, 'cadastrar_face', { p_aluno_id: alunoB, p_vetor: JOANA, p_consentimento_versao: TERMO })
    expect(await rpc(a.gerente, 'identificar_face', { p_vetor: JOANA })).toEqual({ reconhecido: false })
    await expect(rpc(a.recepcao, 'cadastrar_face', { p_aluno_id: alunoB, p_vetor: JOANA, p_consentimento_versao: TERMO })).rejects.toThrow('aluno_nao_encontrado')
    expect(await rpc(a.recepcao, 'remover_face', { p_aluno_id: alunoB })).toBe(false)
  })

  it('revogar apaga o vetor; tudo fica na auditoria sem o vetor', async () => {
    const c = await cenario(1)
    const aluno = await cadastrar(c.recepcao, 'J1')
    await rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: JOANA, p_consentimento_versao: TERMO })
    expect(await como(c.recepcao, 'select * from public.listar_faces()')).toHaveLength(1)
    await rpc(c.gerente, 'identificar_face', { p_vetor: JOANA })
    expect(await rpc(c.recepcao, 'remover_face', { p_aluno_id: aluno })).toBe(true)
    expect(await admin('select 1 from public.biometria_facial where aluno_id = $1', [aluno])).toHaveLength(0)
    expect(await rpc(c.gerente, 'identificar_face', { p_vetor: JOANA })).toEqual({ reconhecido: false })

    const log = await admin<{ acao: string; detalhes: Record<string, unknown> }>(
      `select acao, detalhes from public.auditoria where entidade = 'biometria' and entidade_id = $1 order by id`, [aluno])
    expect(log.map((l) => l.acao)).toEqual(['cadastrar', 'reconhecer', 'remover'])
    expect(JSON.stringify(log)).not.toMatch(/vetor/)
  })
})
