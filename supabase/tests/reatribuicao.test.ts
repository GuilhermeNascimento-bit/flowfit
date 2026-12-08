import { afterAll, describe, expect, it } from 'vitest'
import { admin, cadastrar, cenario, criarUsuario, personalDo, pool, primeira, rpc } from './helpers/db'

afterAll(() => pool.end())

describe('reatribuir aluno (gerente escolhe)', () => {
  it('troca o personal, audita e avisa o novo e o antigo', async () => {
    const c = await cenario(2)
    const aluno = await cadastrar(c.recepcao, 'r1')
    const antigo = (await personalDo(aluno))!
    const novo = c.personal.find((p) => p !== antigo)!

    await rpc(c.gerente, 'reatribuir_aluno', { p_aluno_id: aluno, p_personal_id: novo })

    expect(await personalDo(aluno)).toBe(novo)
    const log = primeira(await admin<{ usuario_id: string; detalhes: unknown }>(
      `select usuario_id, detalhes from public.auditoria where acao = 'reatribuir' and entidade_id = $1`, [aluno]))
    expect(log).toEqual({ usuario_id: c.gerente, detalhes: { de: antigo, para: novo, motivo: 'manual' } })

    const avisos = await admin<{ destinatario_usuario_id: string; tipo: string }>(
      `select destinatario_usuario_id, tipo from public.notificacao
       where dados->>'aluno_id' = $1 and tipo in ('aluno_atribuido', 'aluno_reatribuido') order by criado_em, tipo`, [aluno])
    expect(avisos).toContainEqual({ destinatario_usuario_id: novo, tipo: 'aluno_atribuido' })
    expect(avisos).toContainEqual({ destinatario_usuario_id: antigo, tipo: 'aluno_reatribuido' })
  })

  it('aluno sem personal pode receber um', async () => {
    const c = await cenario(0)
    const aluno = await cadastrar(c.recepcao, 'semp')
    const p = await criarUsuario(c.academia, 'personal')
    await rpc(c.gerente, 'reatribuir_aluno', { p_aluno_id: aluno, p_personal_id: p })
    expect(await personalDo(aluno)).toBe(p)
  })

  it('não aceita personal indisponível (férias): o aluno não fica sem atendimento', async () => {
    const c = await cenario(1)
    const aluno = await cadastrar(c.recepcao, 'ferias')
    const atual = (await personalDo(aluno))!
    const deFerias = await criarUsuario(c.academia, 'personal', { disponivel: false })
    await expect(rpc(c.gerente, 'reatribuir_aluno', { p_aluno_id: aluno, p_personal_id: deFerias }))
      .rejects.toThrow('personal_indisponivel')
    expect(await personalDo(aluno)).toBe(atual)
    expect(await admin(`select 1 from public.auditoria where acao = 'reatribuir' and entidade_id = $1`, [aluno])).toHaveLength(0)
  })

  it('não aceita personal de outra academia, nem pedido de quem não é gerente', async () => {
    const a = await cenario(1)
    const b = await cenario(1)
    const aluno = await cadastrar(a.recepcao, 'x')
    await expect(rpc(a.gerente, 'reatribuir_aluno', { p_aluno_id: aluno, p_personal_id: primeira(b.personal) }))
      .rejects.toThrow('personal_invalido')
    await expect(rpc(primeira(a.personal), 'reatribuir_aluno', { p_aluno_id: aluno, p_personal_id: primeira(a.personal) }))
      .rejects.toThrow('sem_permissao')
    await expect(rpc(b.gerente, 'reatribuir_aluno', { p_aluno_id: aluno, p_personal_id: primeira(b.personal) }))
      .rejects.toThrow('sem_permissao')
  })
})

describe('redistribuir alunos de um personal (regra justa)', () => {
  it('espalha a carteira entre os disponíveis, equilibrando a carga', async () => {
    const c = await cenario(0)
    const saindo = await criarUsuario(c.academia, 'personal')
    const alunos: string[] = []
    for (let i = 0; i < 4; i++) alunos.push(await cadastrar(c.recepcao, `s${i}`))
    const p1 = await criarUsuario(c.academia, 'personal')
    const p2 = await criarUsuario(c.academia, 'personal')
    // p1 já tem 1 aluno; p2 nenhum.
    await admin(`update public.aluno set personal_id = $1 where id = $2`, [p1, primeira(alunos)])

    await admin(`update public.usuario set disponivel = false where id = $1`, [saindo])
    const n = await rpc<number>(c.gerente, 'redistribuir_alunos', { p_personal_id: saindo })
    expect(n).toBe(3)

    const carga = await admin<{ personal_id: string; n: string }>(
      `select personal_id, count(*) n from public.aluno where academia_id = $1 group by 1`, [c.academia])
    const porPersonal = Object.fromEntries(carga.map((r) => [r.personal_id, Number(r.n)]))
    expect(porPersonal[saindo]).toBeUndefined()
    expect(porPersonal[p1]).toBe(2)
    expect(porPersonal[p2]).toBe(2)
  })

  it('sem ninguém disponível, não muda nada', async () => {
    const c = await cenario(1)
    const unico = primeira(c.personal)
    const aluno = await cadastrar(c.recepcao, 'fica')
    await expect(rpc(c.gerente, 'redistribuir_alunos', { p_personal_id: unico })).rejects.toThrow('nenhum_personal_disponivel')
    expect(await personalDo(aluno)).toBe(unico)
  })

  it('só o gerente redistribui', async () => {
    const c = await cenario(2)
    await expect(rpc(c.recepcao, 'redistribuir_alunos', { p_personal_id: primeira(c.personal) })).rejects.toThrow('sem_permissao')
  })
})

describe('indisponibilizar personal (tudo numa transação)', () => {
  const disponivel = async (id: string) =>
    primeira(await admin<{ disponivel: boolean }>('select disponivel from public.usuario where id = $1', [id])).disponivel

  it('manter a carteira: só fica indisponível, alunos continuam com ele', async () => {
    const c = await cenario(1)
    const p = primeira(c.personal)
    const aluno = await cadastrar(c.recepcao, 'm1')
    expect(await rpc<number>(c.gerente, 'indisponibilizar_personal', { p_personal_id: p, p_redistribuir: false })).toBe(0)
    expect(await disponivel(p)).toBe(false)
    expect(await personalDo(aluno)).toBe(p)
    expect(await admin(`select 1 from public.auditoria where acao = 'indisponibilizar' and entidade_id = $1`, [p])).toHaveLength(1)
  })

  it('redistribuir: fica indisponível e a carteira vai para os disponíveis', async () => {
    const c = await cenario(0)
    const saindo = await criarUsuario(c.academia, 'personal')
    const aluno = await cadastrar(c.recepcao, 'r1')
    const outro = await criarUsuario(c.academia, 'personal')
    expect(await rpc<number>(c.gerente, 'indisponibilizar_personal', { p_personal_id: saindo, p_redistribuir: true })).toBe(1)
    expect(await disponivel(saindo)).toBe(false)
    expect(await personalDo(aluno)).toBe(outro)
  })

  it('redistribuição falhou: nada muda, o personal continua disponível', async () => {
    const c = await cenario(1)
    const unico = primeira(c.personal)
    const aluno = await cadastrar(c.recepcao, 'f1')
    await expect(rpc(c.gerente, 'indisponibilizar_personal', { p_personal_id: unico, p_redistribuir: true }))
      .rejects.toThrow('nenhum_personal_disponivel')
    expect(await disponivel(unico)).toBe(true)
    expect(await personalDo(aluno)).toBe(unico)
    expect(await admin(`select 1 from public.auditoria where acao = 'indisponibilizar' and entidade_id = $1`, [unico])).toHaveLength(0)
  })

  it('voltar a ficar disponível: só por RPC do gerente, auditado', async () => {
    const a = await cenario(1)
    const b = await cenario(1)
    const p = await criarUsuario(a.academia, 'personal', { disponivel: false })
    await expect(rpc(a.recepcao, 'disponibilizar_personal', { p_personal_id: p })).rejects.toThrow('sem_permissao')
    await expect(rpc(b.gerente, 'disponibilizar_personal', { p_personal_id: p })).rejects.toThrow('personal_invalido')
    await rpc(a.gerente, 'disponibilizar_personal', { p_personal_id: p })
    expect(await disponivel(p)).toBe(true)
    expect(await admin(`select 1 from public.auditoria where acao = 'disponibilizar' and entidade_id = $1`, [p])).toHaveLength(1)
    const inativo = await criarUsuario(a.academia, 'personal', { ativo: false, disponivel: false })
    await expect(rpc(a.gerente, 'disponibilizar_personal', { p_personal_id: inativo })).rejects.toThrow('personal_invalido')
  })

  it('só o gerente, e só personal da própria academia', async () => {
    const a = await cenario(1)
    const b = await cenario(1)
    await expect(rpc(a.recepcao, 'indisponibilizar_personal', { p_personal_id: primeira(a.personal), p_redistribuir: false }))
      .rejects.toThrow('sem_permissao')
    await expect(rpc(a.gerente, 'indisponibilizar_personal', { p_personal_id: primeira(b.personal), p_redistribuir: false }))
      .rejects.toThrow('personal_invalido')
    await expect(rpc(a.gerente, 'indisponibilizar_personal', { p_personal_id: a.recepcao, p_redistribuir: false }))
      .rejects.toThrow('personal_invalido')
  })
})

describe('listar_auditoria', () => {
  it('mostra quem leu a anamnese de qual aluno, só para o gerente, sem conteúdo', async () => {
    const { como } = await import('./helpers/db')
    const c = await cenario(1)
    const aluno = await cadastrar(c.recepcao, 'aud', { nome: 'Bia Auditada', preAnamnese: { dores_lesoes: 'lombar' } })
    await rpc(c.gerente, 'ler_anamnese', { p_aluno_id: aluno })

    const linhas = await como<{ acao: string; entidade: string; aluno_nome: string; usuario_nome: string }>(c.gerente,
      `select acao, entidade, aluno_nome, usuario_nome from public.listar_auditoria('anamnese')`)
    expect(linhas.map((l) => [l.acao, l.aluno_nome])).toEqual([['ler', 'Bia Auditada'], ['criar', 'Bia Auditada']])
    expect(JSON.stringify(linhas)).not.toContain('lombar')

    await expect(como(primeira(c.personal), `select * from public.listar_auditoria()`)).rejects.toThrow('sem_permissao')
  })
})
