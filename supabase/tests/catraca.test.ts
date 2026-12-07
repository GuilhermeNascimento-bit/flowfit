import { afterAll, describe, expect, it } from 'vitest'
import { admin, cadastrar, cenario, pool, primeira, rpc } from './helpers/db'

afterAll(() => pool.end())

describe('importação de acessos da catraca', () => {
  it('é idempotente e devolve o resumo', async () => {
    const c = await cenario(1)
    await cadastrar(c.recepcao, 'A')
    await cadastrar(c.recepcao, 'B')

    const linhas = [
      { codigo_aluno: 'A', data_hora: '2026-06-01T08:00:00-03:00' },
      { codigo_aluno: 'A', data_hora: '2026-06-01T11:00:00Z' }, // mesmo instante => duplicado
      { codigo_aluno: 'B', data_hora: '2026-06-02 07:30' },
      { codigo_aluno: 'X', data_hora: '2026-06-02 07:30' }, // sem aluno
      { codigo_aluno: 'A', data_hora: 'ontem' }, // inválido
      { codigo_aluno: '', data_hora: '2026-06-02 07:30' }, // inválido
    ]
    const r1 = await rpc(c.gerente, 'importar_acessos', { p_linhas: linhas })
    expect(r1).toEqual({ importados: 2, duplicados: 1, sem_aluno: 1, invalidos: 2 })

    const r2 = await rpc(c.gerente, 'importar_acessos', { p_linhas: linhas })
    expect(r2).toEqual({ importados: 0, duplicados: 3, sem_aluno: 1, invalidos: 2 })

    const log = await admin(`select acao from public.auditoria where entidade = 'acesso' and academia_id = $1`, [c.academia])
    expect(log).toHaveLength(2)
  })

  it('hora sem fuso é horário de São Paulo', async () => {
    const c = await cenario(1)
    const aluno = await cadastrar(c.recepcao, 'A')
    await rpc(c.gerente, 'importar_acessos', { p_linhas: [{ codigo_aluno: 'A', data_hora: '2026-06-01 08:00' }] })
    const a = primeira(await admin<{ data_hora: Date }>('select data_hora from public.acesso where aluno_id = $1', [aluno]))
    expect(a.data_hora.toISOString()).toBe('2026-06-01T11:00:00.000Z')
  })

  it('não casa com aluno de outra academia', async () => {
    const a = await cenario(1)
    const b = await cenario(1)
    await cadastrar(b.recepcao, 'MESMO')
    const r = await rpc(a.gerente, 'importar_acessos', {
      p_linhas: [{ codigo_aluno: 'MESMO', data_hora: '2026-06-01 08:00' }],
    })
    expect(r).toMatchObject({ importados: 0, sem_aluno: 1 })
  })

  it('só o gerente importa', async () => {
    const c = await cenario(1)
    await expect(rpc(primeira(c.personal), 'importar_acessos', { p_linhas: [] })).rejects.toThrow('sem_permissao')
    await expect(rpc(c.recepcao, 'importar_acessos', { p_linhas: [] })).rejects.toThrow('sem_permissao')
  })
})
