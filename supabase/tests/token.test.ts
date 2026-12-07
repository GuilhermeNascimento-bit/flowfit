import { afterAll, describe, expect, it } from 'vitest'
import { admin, cadastrar, cenario, como, personalDo, pool, primeira, rpc } from './helpers/db'

afterAll(() => pool.end())

async function alunoComLink() {
  const c = await cenario(1)
  const aluno = await cadastrar(c.recepcao, 'k1', { preAnamnese: { cirurgia: 'hernia' } })
  const personal = (await personalDo(aluno))!
  await rpc(personal, 'salvar_treino', { p_aluno_id: aluno, p_conteudo: { a: ['remada'] }, p_modo: 'renovar' })
  const token = await rpc<string>(c.gerente, 'gerar_token_aluno', { p_aluno_id: aluno })
  return { ...c, aluno, personal, token }
}

describe('link do aluno (token)', () => {
  it('token longo e aleatório; o banco guarda só o hash', async () => {
    const { aluno, token } = await alunoComLink()
    expect(token).toMatch(/^[0-9a-f]{64}$/)
    const t = primeira(await admin<{ token_hash: string }>('select token_hash from public.aluno_token where aluno_id = $1', [aluno]))
    expect(t.token_hash).not.toBe(token)
  })

  it('anônimo com o token vê o treino, nunca a anamnese', async () => {
    const { token } = await alunoComLink()
    const r = await rpc<{ treino: { conteudo: unknown } }>(null, 'treino_por_token', { p_token: token })
    expect(r.treino.conteudo).toEqual({ a: ['remada'] })
    const texto = JSON.stringify(r)
    expect(texto).not.toContain('hernia')
    expect(texto).not.toContain('anamnese')
  })

  it('gerar de novo revoga o anterior; revogar invalida', async () => {
    const c = await alunoComLink()
    const novo = await rpc<string>(c.personal, 'gerar_token_aluno', { p_aluno_id: c.aluno })
    await expect(rpc(null, 'treino_por_token', { p_token: c.token })).rejects.toThrow('token_invalido')
    await expect(rpc(null, 'treino_por_token', { p_token: novo })).resolves.toBeTruthy()

    await rpc(c.gerente, 'revogar_token_aluno', { p_aluno_id: c.aluno })
    await expect(rpc(null, 'treino_por_token', { p_token: novo })).rejects.toThrow('token_invalido')
  })

  it('token inventado não passa', async () => {
    await expect(rpc(null, 'treino_por_token', { p_token: 'a'.repeat(64) })).rejects.toThrow('token_invalido')
    await expect(rpc(null, 'treino_por_token', { p_token: "' or 1=1 --" })).rejects.toThrow('token_invalido')
  })

  it('recepção não gera link', async () => {
    const c = await alunoComLink()
    await expect(rpc(c.recepcao, 'gerar_token_aluno', { p_aluno_id: c.aluno })).rejects.toThrow('sem_permissao')
  })

  it('pedido de ajuste avisa o personal e tem limite de abertos', async () => {
    const c = await alunoComLink()
    for (let i = 0; i < 3; i++) {
      await rpc(null, 'pedir_ajuste_por_token', { p_token: c.token, p_mensagem: `ajuste ${i}` })
    }
    await expect(rpc(null, 'pedir_ajuste_por_token', { p_token: c.token, p_mensagem: 'mais um' }))
      .rejects.toThrow('limite_pedidos_abertos')

    const avisos = await admin(
      `select 1 from public.notificacao where destinatario_usuario_id = $1 and tipo = 'pedido_ajuste'`, [c.personal])
    expect(avisos).toHaveLength(3)

    const pedidos = await como<{ id: string }>(c.personal, 'select id from public.pedido_ajuste')
    expect(pedidos).toHaveLength(3)
    await rpc(c.personal, 'atender_pedido_ajuste', { p_pedido_id: primeira(pedidos).id })
    await expect(rpc(null, 'pedir_ajuste_por_token', { p_token: c.token, p_mensagem: 'agora cabe' })).resolves.toBeTruthy()
  })

  it('anônimo não faz mais nada além do link', async () => {
    await expect(como(null, 'select * from public.aluno')).rejects.toThrow(/permission denied/)
    await expect(rpc(null, 'cadastrar_aluno', {
      p_codigo_externo: 'x', p_nome: 'x', p_telefone: null, p_email: null, p_pre_anamnese: {}, p_aceitou_termo: true,
    })).rejects.toThrow(/permission denied/)
  })
})
