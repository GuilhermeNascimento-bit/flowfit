import { describe, expect, it } from 'vitest'
import { iniciais, primeiroNome, textoAvisoAluno } from './textos'

const agora = new Date('2026-12-07T15:00:00Z')

describe('textoAvisoAluno', () => {
  it('fala com o aluno e usa as datas do aviso', () => {
    expect(textoAvisoAluno('treino_novo', { vence_em: '2027-02-05T15:00:00Z' }, agora)).toBe('Seu treino novo está pronto. Vale até 05/02/2027.')
    expect(textoAvisoAluno('treino_vencendo', { vence_em: '2026-12-10T15:00:00Z' }, agora))
      .toBe('Seu treino vence em 3 dias. Combine a renovação com seu personal.')
    expect(textoAvisoAluno('treino_vencido', {}, agora)).toBe('Seu treino venceu. Procure seu personal para montar o próximo.')
  })

  it('não quebra com aviso desconhecido ou sem dados', () => {
    expect(textoAvisoAluno('qualquer', null)).toBe('Você tem um aviso novo.')
    expect(textoAvisoAluno('treino_novo', null)).toBe('Seu treino novo está pronto.')
  })
})

describe('primeiroNome', () => {
  it('pega só o primeiro nome', () => {
    expect(primeiroNome('  Joana  Lima ')).toBe('Joana')
  })
})

describe('iniciais', () => {
  it('primeira e última palavra', () => {
    expect(iniciais('Joana Lima')).toBe('JL')
    expect(iniciais('  maria da silva ')).toBe('MS')
    expect(iniciais('Tiago')).toBe('T')
    expect(iniciais('')).toBe('?')
  })
})
