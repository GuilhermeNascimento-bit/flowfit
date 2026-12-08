// Dados novos que as telas da referência visual usam (migration visual_pulso).
import { afterAll, describe, expect, it } from 'vitest'
import { admin, cadastrar, cenario, como, criarAcademia, criarUsuario, personalDo, pool, primeira, rpc } from './helpers/db'

const SQL = 'select * from public.ultimos_acessos()'

afterAll(() => pool.end())

describe('link do aluno: nome do personal', () => {
  it('traz só o nome do personal, sem id nem anamnese', async () => {
    const c = await cenario(1)
    const aluno = await cadastrar(c.recepcao, 'v1', { preAnamnese: { cirurgia: 'hernia' } })
    const personal = (await personalDo(aluno))!
    const token = await rpc<string>(c.gerente, 'gerar_token_aluno', { p_aluno_id: aluno })
    const { nome } = primeira(await admin<{ nome: string }>('select nome from public.usuario where id = $1', [personal]))

    const r = await rpc<Record<string, unknown>>(null, 'treino_por_token', { p_token: token })
    expect(r.personal_nome).toBe(nome)
    expect(Object.keys(r).sort()).toEqual(['aluno_nome', 'avisos', 'personal_nome', 'treino'])
    const texto = JSON.stringify(r)
    expect(texto).not.toContain(personal)
    expect(texto).not.toContain('hernia')
  })

  it('personal desligado (inativo) não aparece no link', async () => {
    const c = await cenario(1)
    const aluno = await cadastrar(c.recepcao, 'v2')
    const personal = (await personalDo(aluno))!
    const token = await rpc<string>(c.gerente, 'gerar_token_aluno', { p_aluno_id: aluno })
    await admin('update public.usuario set ativo = false where id = $1', [personal])
    const r = await rpc<Record<string, unknown>>(null, 'treino_por_token', { p_token: token })
    expect(r.personal_nome).toBeNull()
  })
})

describe('ultimos_acessos', () => {
  it('gerente e recepção veem o último acesso; aluno sem acesso vem nulo com a data do cadastro', async () => {
    const c = await cenario(1)
    const comAcesso = await cadastrar(c.recepcao, 'u1')
    const semAcesso = await cadastrar(c.recepcao, 'u2')
    await admin(
      `insert into public.acesso (academia_id, aluno_id, data_hora) values ($1, $2, '2026-11-01T10:00:00Z'), ($1, $2, '2026-11-20T10:00:00Z')`,
      [c.academia, comAcesso])

    for (const quem of [c.gerente, c.recepcao]) {
      const linhas = await como<{ aluno_id: string; criado_em: Date; ultimo_acesso: Date | null }>(quem, SQL)
      const mapa = new Map(linhas.map((l) => [l.aluno_id, l]))
      expect(mapa.get(comAcesso)!.ultimo_acesso!.toISOString()).toBe('2026-11-20T10:00:00.000Z')
      expect(mapa.get(semAcesso)!.ultimo_acesso).toBeNull()
      expect(mapa.get(semAcesso)!.criado_em).toBeTruthy()
    }
  })

  it('personal e anônimo não executam; outra academia não aparece', async () => {
    const c = await cenario(1)
    await expect(como(c.personal[0]!, SQL)).rejects.toThrow('sem_permissao')
    await expect(como(null, SQL)).rejects.toThrow(/permission denied/)

    // Aluno da outra academia não aparece para esta recepção, e vice-versa.
    const outra = await criarAcademia()
    const recepcaoOutra = await criarUsuario(outra, 'recepcao')
    await criarUsuario(outra, 'personal')
    const deFora = await cadastrar(recepcaoOutra, 'iso-fora')
    const daqui = await cadastrar(c.recepcao, 'iso1')
    const ids = async (quem: string) => (await como<{ aluno_id: string }>(quem, SQL)).map((l) => l.aluno_id)
    expect(await ids(c.recepcao)).toEqual([daqui])
    expect(await ids(recepcaoOutra)).toEqual([deFora])
  })

  it('aluno inativo some do resultado', async () => {
    const c = await cenario(1)
    const ativo = await cadastrar(c.recepcao, 'in1')
    const inativo = await cadastrar(c.recepcao, 'in2')
    await admin(`update public.aluno set status = 'inativo' where id = $1`, [inativo])
    const linhas = await como<{ aluno_id: string }>(c.gerente, SQL)
    expect(linhas.map((l) => l.aluno_id)).toEqual([ativo])
  })
})
