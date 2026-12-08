import { afterAll, describe, expect, it } from 'vitest'
import { admin, cadastrar, cenario, como, criarUsuario, personalDo, pool, primeira, rpc } from './helpers/db'

afterAll(() => pool.end())

async function duasAcademias() {
  const a = await cenario(2)
  const b = await cenario(1)
  const alunoA1 = await cadastrar(a.recepcao, 'a1')
  const alunoA2 = await cadastrar(a.recepcao, 'a2')
  const alunoB = await cadastrar(b.recepcao, 'b1')
  for (const aluno of [alunoA1, alunoA2]) {
    await rpc(await personalDo(aluno), 'salvar_treino', { p_aluno_id: aluno, p_conteudo: {}, p_modo: 'renovar' })
  }
  return { a, b, alunoA1, alunoA2, alunoB }
}

const ids = (rows: { id: string }[]) => rows.map((r) => r.id).sort()

describe('RLS e isolamento por academia', () => {
  it('todas as tabelas têm RLS e nenhuma policy é "allow all"', async () => {
    const semRls = await admin(`select relname from pg_class
      where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`)
    expect(semRls).toEqual([])
    const abertas = await admin(`select policyname from pg_policies
      where schemaname = 'public' and (qual = 'true' or with_check = 'true')`)
    expect(abertas).toEqual([])
  })

  it('gerente não vê nada de outra academia', async () => {
    const { a, b, alunoA1, alunoA2 } = await duasAcademias()
    for (const tabela of ['aluno', 'treino', 'usuario', 'auditoria', 'notificacao', 'academia']) {
      const linhas = await como<{ academia_id?: string; id: string }>(b.gerente,
        `select ${tabela === 'academia' ? 'id as academia_id' : 'academia_id'}, id from public.${tabela}`)
      expect(linhas.every((l) => l.academia_id === b.academia), tabela).toBe(true)
    }
    expect(ids(await como(a.gerente, 'select id from public.aluno'))).toEqual([alunoA1, alunoA2].sort())
  })

  it('personal vê só os próprios alunos e treinos; recepção vê alunos mas não treinos', async () => {
    const { a, alunoA1 } = await duasAcademias()
    const p1 = (await personalDo(alunoA1))!
    expect(ids(await como(p1, 'select id from public.aluno'))).toEqual([alunoA1])
    const treinos = await como<{ aluno_id: string }>(p1, 'select aluno_id from public.treino')
    expect(treinos).toEqual([{ aluno_id: alunoA1 }])

    expect(await como(a.recepcao, 'select id from public.aluno')).toHaveLength(2)
    expect(await como(a.recepcao, 'select id from public.treino')).toEqual([])
  })

  it('usuário inativo não vê nada', async () => {
    const { a } = await duasAcademias()
    const exGerente = await criarUsuario(a.academia, 'gerente', { ativo: false })
    expect(await como(exGerente, 'select id from public.aluno')).toEqual([])
    await expect(rpc(exGerente, 'gerar_avisos', {})).rejects.toThrow('usuario_nao_autorizado')
  })

  it('ninguém escreve direto nas tabelas de negócio', async () => {
    const { a, alunoA1 } = await duasAcademias()
    await expect(como(a.gerente, `update public.aluno set nome = 'x' where id = $1`, [alunoA1]))
      .rejects.toThrow(/permission denied/)
    await expect(como(a.gerente, 'delete from public.treino')).rejects.toThrow(/permission denied/)
    await expect(como(a.gerente, 'delete from public.auditoria')).rejects.toThrow(/permission denied/)
  })

  it('gerente não altera usuário nem academia de outra academia', async () => {
    const { a, b } = await duasAcademias()
    await como(b.gerente, `update public.usuario set nome = 'invadido' where id = $1`, [primeira(a.personal)])
    await expect(rpc(b.gerente, 'indisponibilizar_personal', { p_personal_id: primeira(a.personal), p_redistribuir: false }))
      .rejects.toThrow('personal_invalido')
    await como(b.gerente, 'update public.academia set prazo_anamnese_dias = 30 where id = $1', [a.academia])
    const u = primeira(await admin('select nome <> $2 as intacto, disponivel from public.usuario where id = $1', [primeira(a.personal), 'invadido']))
    const ac = primeira(await admin('select prazo_anamnese_dias from public.academia where id = $1', [a.academia]))
    expect(u).toEqual({ intacto: true, disponivel: true })
    expect(ac).toEqual({ prazo_anamnese_dias: 7 })
  })

  it('disponibilidade e ativo só mudam por RPC (nem o gerente faz update direto)', async () => {
    const { a } = await duasAcademias()
    const p = primeira(a.personal)
    await expect(como(a.gerente, 'update public.usuario set disponivel = false where id = $1', [p])).rejects.toThrow(/permission denied/)
    await expect(como(a.gerente, 'update public.usuario set ativo = false where id = $1', [p])).rejects.toThrow(/permission denied/)
    await como(a.gerente, `update public.usuario set nome = 'Novo nome' where id = $1`, [p]) // nome continua editável
    expect(primeira(await admin('select nome from public.usuario where id = $1', [p]))).toEqual({ nome: 'Novo nome' })
  })

  it('personal não muda a própria disponibilidade nem regras da academia', async () => {
    const { a } = await duasAcademias()
    const p = primeira(a.personal)
    await expect(como(p, 'update public.usuario set disponivel = false where id = $1', [p])).rejects.toThrow(/permission denied/)
    await expect(rpc(p, 'indisponibilizar_personal', { p_personal_id: p, p_redistribuir: false })).rejects.toThrow('sem_permissao')
    await como(p, 'update public.academia set prazo_anamnese_dias = 30 where id = $1', [a.academia])
    const u = primeira(await admin('select disponivel from public.usuario where id = $1', [p]))
    const ac = primeira(await admin('select prazo_anamnese_dias from public.academia where id = $1', [a.academia]))
    expect(u).toEqual({ disponivel: true })
    expect(ac).toEqual({ prazo_anamnese_dias: 7 })
  })
})
