import { afterAll, describe, expect, it } from 'vitest'
import { abrirSessao, admin, cadastrar, cenario, como, conectarComoApi, dias, pool, primeira, rpc } from './helpers/db'

afterAll(() => pool.end())

const T0 = '2026-02-01T12:00:00Z'

async function alunoComAnamnese() {
  const c = await cenario(2)
  const aluno = await cadastrar(c.recepcao, 'a1', { agora: T0, preAnamnese: { lesao: 'joelho direito' } })
  const { personal_id } = primeira(await admin<{ personal_id: string }>(
    'select personal_id from public.aluno where id = $1', [aluno]))
  const outroPersonal = c.personal.find((p) => p !== personal_id)!
  return { ...c, aluno, responsavel: personal_id, outroPersonal }
}

describe('anamnese: quem lê', () => {
  it('personal responsável e gerente leem; recepção e outro personal não', async () => {
    const c = await alunoComAnamnese()

    const lida = await rpc<{ pre_anamnese: unknown }>(c.responsavel, 'ler_anamnese', { p_aluno_id: c.aluno })
    expect(lida.pre_anamnese).toEqual({ lesao: 'joelho direito' })
    await expect(rpc(c.gerente, 'ler_anamnese', { p_aluno_id: c.aluno })).resolves.toBeTruthy()

    await expect(rpc(c.recepcao, 'ler_anamnese', { p_aluno_id: c.aluno })).rejects.toThrow('sem_permissao')
    await expect(rpc(c.outroPersonal, 'ler_anamnese', { p_aluno_id: c.aluno })).rejects.toThrow('sem_permissao')
  })

  it('gerente de outra academia não lê', async () => {
    const c = await alunoComAnamnese()
    const outra = await cenario(0)
    await expect(rpc(outra.gerente, 'ler_anamnese', { p_aluno_id: c.aluno })).rejects.toThrow('sem_permissao')
  })

  it('ninguém lê a tabela direto, nem o gerente', async () => {
    const c = await alunoComAnamnese()
    await expect(como(c.gerente, 'select * from public.anamnese')).rejects.toThrow(/permission denied/)
    await expect(como(c.recepcao, 'insert into public.anamnese (aluno_id, academia_id, prazo_em) values ($1, $2, now())',
      [c.aluno, c.academia])).rejects.toThrow(/permission denied/)
  })
})

describe('anamnese: auditoria (regra 6)', () => {
  it('registra leitura e alteração com quem/quando, sem conteúdo de saúde', async () => {
    const c = await alunoComAnamnese()
    await rpc(c.gerente, 'ler_anamnese', { p_aluno_id: c.aluno })
    await rpc(c.responsavel, 'salvar_anamnese', {
      p_aluno_id: c.aluno, p_dados: { pressao: '12x8', medicamentos: 'nenhum' }, p_concluir: true,
    })

    const log = await admin<{ acao: string; usuario_id: string; detalhes: unknown }>(
      `select acao, usuario_id, detalhes from public.auditoria
       where entidade = 'anamnese' and academia_id = $1 order by id`, [c.academia])

    expect(log.map((l) => [l.acao, l.usuario_id])).toEqual([
      ['criar', c.recepcao],
      ['ler', c.gerente],
      ['alterar', c.responsavel],
    ])
    expect(log[2]?.detalhes).toEqual({ campos: ['medicamentos', 'pressao'], concluir: true })

    const texto = JSON.stringify(log)
    expect(texto).not.toContain('joelho')
    expect(texto).not.toContain('12x8')
  })

  it('leitura negada não deixa rastro de leitura', async () => {
    const c = await alunoComAnamnese()
    await expect(rpc(c.recepcao, 'ler_anamnese', { p_aluno_id: c.aluno })).rejects.toThrow()
    const { n } = primeira(await admin<{ n: string }>(
      `select count(*) n from public.auditoria where acao = 'ler' and academia_id = $1`, [c.academia]))
    expect(Number(n)).toBe(0)
  })
})

describe('anamnese: escrita', () => {
  it('só o personal responsável salva', async () => {
    const c = await alunoComAnamnese()
    const args = { p_aluno_id: c.aluno, p_dados: { x: 1 }, p_concluir: true }
    await expect(rpc(c.gerente, 'salvar_anamnese', args)).rejects.toThrow('sem_permissao')
    await expect(rpc(c.outroPersonal, 'salvar_anamnese', args)).rejects.toThrow('sem_permissao')
    await expect(rpc(c.responsavel, 'salvar_anamnese', args)).resolves.not.toThrow()
  })
})

describe('regra 2: prazo da anamnese', () => {
  it('fica atrasada depois do prazo (padrão 7 dias a partir do cadastro)', async () => {
    const c = await alunoComAnamnese()
    const pendencias = (agora: string) =>
      como<{ aluno_id: string; atrasada: boolean }>(c.gerente,
        'select aluno_id, atrasada from public.pendencias_anamnese($1)', [agora])

    expect(await pendencias(dias(T0, 6))).toEqual([{ aluno_id: c.aluno, atrasada: false }])
    expect(await pendencias(dias(T0, 8))).toEqual([{ aluno_id: c.aluno, atrasada: true }])

    const lida = await rpc<{ atrasada: boolean }>(c.gerente, 'ler_anamnese',
      { p_aluno_id: c.aluno, p_agora: dias(T0, 8) })
    expect(lida.atrasada).toBe(true)

    await rpc(c.responsavel, 'salvar_anamnese', { p_aluno_id: c.aluno, p_dados: { ok: true }, p_concluir: true })
    expect(await pendencias(dias(T0, 8))).toEqual([])
  })

  it('respeita o prazo configurado na academia', async () => {
    const c = await cenario(1, { prazo_anamnese_dias: 3 })
    const aluno = await cadastrar(c.recepcao, 'p3', { agora: T0 })
    const r = primeira(await como<{ atrasada: boolean }>(c.gerente,
      'select atrasada from public.pendencias_anamnese($1) where aluno_id = $2', [dias(T0, 4), aluno]))
    expect(r.atrasada).toBe(true)
  })

  it('pela API (sessão authenticator) p_agora é ignorado: ninguém forja a data', async () => {
    const c = await cenario(1)
    const aluno = await cadastrar(c.recepcao, 'agora') // cadastrado "agora" de verdade
    const client = await conectarComoApi()
    try {
      await client.query('begin')
      await client.query(`select set_config('role', 'authenticated', true),
        set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: c.gerente, role: 'authenticated' })])
      const { rows } = await client.query(
        'select atrasada from public.pendencias_anamnese($1) where aluno_id = $2', ['2099-01-01T00:00:00Z', aluno])
      expect(rows).toEqual([{ atrasada: false }])
    } finally {
      await client.query('rollback')
      await client.end()
    }
  })

  it('salvar sem concluir mantém pendente', async () => {
    const c = await alunoComAnamnese()
    await rpc(c.responsavel, 'salvar_anamnese', { p_aluno_id: c.aluno, p_dados: { rascunho: 1 }, p_concluir: false })
    const s = await abrirSessao(c.responsavel)
    const r = await s.query('select aluno_id from public.pendencias_anamnese()')
    await s.commit()
    expect(r).toEqual([{ aluno_id: c.aluno }])
  })
})
