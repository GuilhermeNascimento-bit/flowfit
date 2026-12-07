import { describe, expect, it } from 'vitest'
import { destinoAviso, textoAviso } from './avisos'

describe('textoAviso', () => {
  it('usa o nome que vem no aviso', () => {
    expect(textoAviso('aluno_atribuido', { aluno_id: 'x', aluno_nome: 'Joana' })).toBe('Novo aluno: Joana. Faça a anamnese dentro do prazo.')
  })

  it('resolve o nome pelo id quando o aviso só tem o id', () => {
    expect(textoAviso('treino_vencido', { aluno_id: 'x' }, new Map([['x', 'Marcos']]))).toBe('Treino de Marcos venceu.')
  })

  it('não quebra com tipo ou dados desconhecidos', () => {
    expect(textoAviso('treino_vencido', null)).toBe('Treino de um aluno venceu.')
    expect(textoAviso('tipo_novo', {})).toBe('Novo aviso.')
  })
})

describe('destinoAviso', () => {
  it('leva à ficha do aluno quando há aluno_id', () => {
    expect(destinoAviso({ aluno_id: 'abc' })).toBe('/alunos/abc')
    expect(destinoAviso({})).toBeNull()
  })
})
