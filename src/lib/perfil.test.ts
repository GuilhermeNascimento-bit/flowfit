import { describe, expect, it } from 'vitest'
import { MENU, ROTA_INICIAL, podeAcessar } from './perfil'

describe('rotas por perfil', () => {
  it('a rota inicial de cada perfil está no menu dele', () => {
    for (const [perfil, rota] of Object.entries(ROTA_INICIAL)) {
      expect(podeAcessar(perfil as keyof typeof MENU, rota)).toBe(true)
    }
  })

  it('recepção só cadastra; personal só vê alunos', () => {
    expect(podeAcessar('recepcao', '/painel')).toBe(false)
    expect(podeAcessar('recepcao', '/alunos')).toBe(false)
    expect(podeAcessar('personal', '/painel')).toBe(false)
    expect(podeAcessar('personal', '/alunos/123')).toBe(true)
    expect(podeAcessar('gerente', '/inicio')).toBe(false)
  })

  it('não confunde prefixo parecido', () => {
    expect(podeAcessar('personal', '/alunosx')).toBe(false)
  })
})
