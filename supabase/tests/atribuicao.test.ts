import { afterAll, describe, expect, it } from 'vitest'
import { abrirSessao, admin, cadastrar, cenario, criarUsuario, personalDo, pool, primeira, rpc } from './helpers/db'

afterAll(() => pool.end())

describe('regra 1: atribuição justa', () => {
  it('vai para quem tem menos alunos; empate fica com quem recebeu há mais tempo', async () => {
    const { recepcao, personal: [a, b] } = await cenario(2)

    const x1 = await cadastrar(recepcao, 'x1', { agora: '2026-01-01T10:00:00Z' })
    const x2 = await cadastrar(recepcao, 'x2', { agora: '2026-01-01T11:00:00Z' })
    // Agora os dois têm 1 aluno; A recebeu às 10h, B às 11h => A.
    const x3 = await cadastrar(recepcao, 'x3', { agora: '2026-01-01T12:00:00Z' })
    // A tem 2, B tem 1 => B.
    const x4 = await cadastrar(recepcao, 'x4', { agora: '2026-01-01T13:00:00Z' })

    expect(await personalDo(x1)).toBe(a)
    expect(await personalDo(x2)).toBe(b)
    expect(await personalDo(x3)).toBe(a)
    expect(await personalDo(x4)).toBe(b)
  })

  it('ignora personal indisponível ou inativo', async () => {
    const c = await cenario(0)
    const indisponivel = await criarUsuario(c.academia, 'personal', { disponivel: false })
    const inativo = await criarUsuario(c.academia, 'personal', { ativo: false })
    const ok = await criarUsuario(c.academia, 'personal')

    for (const cod of ['a', 'b', 'c']) {
      const aluno = await cadastrar(c.recepcao, cod)
      const p = await personalDo(aluno)
      expect(p).toBe(ok)
      expect([indisponivel, inativo]).not.toContain(p)
    }
  })

  it('aluno inativo não conta na carga do personal', async () => {
    const { recepcao, personal: [a, b] } = await cenario(2)
    const x1 = await cadastrar(recepcao, 'x1', { agora: '2026-01-01T10:00:00Z' }) // A
    await cadastrar(recepcao, 'x2', { agora: '2026-01-01T11:00:00Z' }) // B
    await admin(`update public.aluno set status = 'inativo' where id = $1`, [x1])

    // A tem 0 ativos, B tem 1 => A.
    const x3 = await cadastrar(recepcao, 'x3', { agora: '2026-01-01T12:00:00Z' })
    expect(await personalDo(x3)).toBe(a)
    expect(a).not.toBe(b)
  })

  it('sem personal disponível: salva sem personal e avisa o gerente', async () => {
    const { recepcao, gerente } = await cenario(0)
    const aluno = await cadastrar(recepcao, 'sozinho')

    expect(await personalDo(aluno)).toBeNull()
    const avisos = await admin(
      `select tipo from public.notificacao where destinatario_usuario_id = $1`, [gerente])
    expect(avisos).toEqual([{ tipo: 'aluno_sem_personal' }])
  })

  it('cadastros simultâneos não caem no mesmo personal', async () => {
    const c = await cenario(2)
    const recepcao2 = await criarUsuario(c.academia, 'recepcao')

    const s1 = await abrirSessao(c.recepcao)
    const s2 = await abrirSessao(recepcao2)
    const args = (cod: string) => ({
      p_codigo_externo: cod, p_nome: cod, p_telefone: null, p_email: null,
      p_pre_anamnese: {}, p_aceitou_termo: true, p_versao_termo: 'v1',
    })

    const aluno1 = await s1.rpc<string>('cadastrar_aluno', args('sim1'))
    // s1 ainda não fez commit e segura o lock da academia: s2 precisa esperar.
    let s2Terminou = false
    const promessa2 = s2.rpc<string>('cadastrar_aluno', args('sim2')).then((id) => {
      s2Terminou = true
      return id
    })
    await new Promise((r) => setTimeout(r, 300))
    expect(s2Terminou).toBe(false)

    await s1.commit()
    const aluno2 = await promessa2
    await s2.commit()

    const p1 = await personalDo(aluno1)
    const p2 = await personalDo(aluno2)
    expect(new Set([p1, p2])).toEqual(new Set(c.personal))
  })
})

describe('cadastro do aluno', () => {
  it('exige consentimento e grava data + versão do termo', async () => {
    const { recepcao, academia } = await cenario(1)
    await admin(`update public.academia set versao_termo_atual = 'v3' where id = $1`, [academia])

    await expect(rpc(recepcao, 'cadastrar_aluno', {
      p_codigo_externo: 'semtermo', p_nome: 'X', p_telefone: null, p_email: null,
      p_pre_anamnese: {}, p_aceitou_termo: false, p_versao_termo: 'v3',
    })).rejects.toThrow('consentimento_obrigatorio')
    // Aceitou um texto antigo (a tela estava aberta quando a versão mudou): recusa.
    await expect(rpc(recepcao, 'cadastrar_aluno', {
      p_codigo_externo: 'antigo', p_nome: 'X', p_telefone: null, p_email: null,
      p_pre_anamnese: {}, p_aceitou_termo: true, p_versao_termo: 'v1',
    })).rejects.toThrow('termo_desatualizado')

    const aluno = await cadastrar(recepcao, 'comtermo', { agora: '2026-03-01T12:00:00Z' })
    const a = primeira(await admin<{ consentimento_versao: string; consentimento_em: Date }>(
      'select consentimento_versao, consentimento_em from public.aluno where id = $1', [aluno]))
    expect(a.consentimento_versao).toBe('v3')
    expect(a.consentimento_em.toISOString()).toBe('2026-03-01T12:00:00.000Z')
  })

  it('personal não cadastra aluno', async () => {
    const p = primeira((await cenario(1)).personal)
    await expect(cadastrar(p, 'x')).rejects.toThrow('sem_permissao')
  })

  it('código do aluno não repete na mesma academia', async () => {
    const { recepcao } = await cenario(1)
    await cadastrar(recepcao, 'dup')
    await expect(cadastrar(recepcao, 'dup')).rejects.toThrow('codigo_aluno_duplicado')
  })
})
