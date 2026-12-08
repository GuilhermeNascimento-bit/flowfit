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
  it('recepção cadastra; a catraca reconhece e libera (a entrada só conta ao passar)', async () => {
    const c = await cenario(1)
    const aluno = await cadastrar(c.recepcao, 'J1')
    await rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: JOANA, p_consentimento_versao: TERMO, p_aceitou: true })

    const r = await rpc<Record<string, unknown>>(c.gerente, 'identificar_face', { p_vetor: JOANA_DE_NOVO })
    expect(r).toMatchObject({ reconhecido: true, aluno_id: aluno, codigo: 'J1', prazo_segundos: 20 })
    expect(await admin('select 1 from public.acesso where aluno_id = $1', [aluno])).toHaveLength(0)
  })

  it('não reconhece um rosto de fora (nem registra acesso)', async () => {
    const c = await cenario(1)
    const aluno = await cadastrar(c.recepcao, 'J1')
    await rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: JOANA, p_consentimento_versao: TERMO, p_aceitou: true })
    expect(await rpc(c.gerente, 'identificar_face', { p_vetor: ESTRANHO })).toEqual({ reconhecido: false })
    expect(await admin('select 1 from public.acesso where aluno_id = $1', [aluno])).toHaveLength(0)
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
    await expect(rpc(personal, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: JOANA, p_consentimento_versao: TERMO, p_aceitou: true })).rejects.toThrow('sem_permissao')
    await expect(rpc(c.recepcao, 'identificar_face', { p_vetor: JOANA })).rejects.toThrow('sem_permissao')
    await expect(rpc(personal, 'identificar_face', { p_vetor: JOANA })).rejects.toThrow('sem_permissao')
    await expect(rpc(null, 'identificar_face', { p_vetor: JOANA })).rejects.toThrow()
  })

  it('exige consentimento e vetor com 128 números', async () => {
    const c = await cenario(1)
    const aluno = await cadastrar(c.recepcao, 'J1')
    // Aceite é conferido no servidor, não só na tela.
    await expect(rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: JOANA, p_consentimento_versao: TERMO, p_aceitou: false })).rejects.toThrow('consentimento_obrigatorio')
    await expect(rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: JOANA, p_consentimento_versao: TERMO, p_aceitou: null })).rejects.toThrow('consentimento_obrigatorio')
    // A versão aceita tem que ser o termo vigente da academia.
    await expect(rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: JOANA, p_consentimento_versao: ' ', p_aceitou: true })).rejects.toThrow('termo_desatualizado')
    await expect(rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: JOANA, p_consentimento_versao: 'qualquer-coisa', p_aceitou: true })).rejects.toThrow('termo_desatualizado')
    await admin(`update public.academia set versao_termo_biometria = 'biometria-v2' where id = $1`, [c.academia])
    await expect(rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: JOANA, p_consentimento_versao: TERMO, p_aceitou: true })).rejects.toThrow('termo_desatualizado')
    await rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: JOANA, p_consentimento_versao: 'biometria-v2', p_aceitou: true })
    expect(await admin('select consentimento_versao from public.biometria_facial where aluno_id = $1', [aluno]))
      .toEqual([{ consentimento_versao: 'biometria-v2' }])
    await expect(rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: [1, 2, 3], p_consentimento_versao: TERMO, p_aceitou: true })).rejects.toThrow('vetor_invalido')
  })

  it('isolamento: não reconhece nem cadastra aluno de outra academia', async () => {
    const a = await cenario(1)
    const b = await cenario(1)
    const alunoB = await cadastrar(b.recepcao, 'B1')
    await rpc(b.recepcao, 'cadastrar_face', { p_aluno_id: alunoB, p_vetor: JOANA, p_consentimento_versao: TERMO, p_aceitou: true })
    expect(await rpc(a.gerente, 'identificar_face', { p_vetor: JOANA })).toEqual({ reconhecido: false })
    await expect(rpc(a.recepcao, 'cadastrar_face', { p_aluno_id: alunoB, p_vetor: JOANA, p_consentimento_versao: TERMO, p_aceitou: true })).rejects.toThrow('aluno_nao_encontrado')
    expect(await rpc(a.recepcao, 'remover_face', { p_aluno_id: alunoB })).toBe(false)
  })

  it('revogar apaga o vetor; tudo fica na auditoria sem o vetor', async () => {
    const c = await cenario(1)
    const aluno = await cadastrar(c.recepcao, 'J1')
    await rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: JOANA, p_consentimento_versao: TERMO, p_aceitou: true })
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

  it('retenção LGPD: aluno inativado perde a biometria automaticamente (e fica auditado)', async () => {
    const c = await cenario(1)
    const aluno = await cadastrar(c.recepcao, 'J1')
    const outro = await cadastrar(c.recepcao, 'J2')
    await rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: JOANA, p_consentimento_versao: TERMO, p_aceitou: true })
    await rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: outro, p_vetor: ESTRANHO, p_consentimento_versao: TERMO, p_aceitou: true })

    await admin(`update public.aluno set status = 'inativo' where id = $1`, [aluno])

    expect(await admin('select 1 from public.biometria_facial where aluno_id = $1', [aluno])).toHaveLength(0)
    expect(await admin('select 1 from public.biometria_facial where aluno_id = $1', [outro])).toHaveLength(1) // só o inativado
    const log = await admin<{ acao: string; detalhes: Record<string, unknown> }>(
      `select acao, detalhes from public.auditoria where entidade = 'biometria' and entidade_id = $1 order by id`, [aluno])
    expect(log.at(-1)).toEqual({ acao: 'remover', detalhes: { motivo: 'aluno_inativo' } })
    // Inativo também não pode recadastrar o rosto.
    await expect(rpc(c.recepcao, 'cadastrar_face', { p_aluno_id: aluno, p_vetor: JOANA, p_consentimento_versao: TERMO, p_aceitou: true }))
      .rejects.toThrow('aluno_nao_encontrado')
  })
})
