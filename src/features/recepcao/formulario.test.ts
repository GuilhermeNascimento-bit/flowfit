import { describe, expect, it } from 'vitest'
import { FORM_VAZIO, montarArgsCadastro, montarPreAnamnese, normalizarTelefone, validarCadastro, type FormCadastro } from './formulario'

const valido: FormCadastro = {
  ...FORM_VAZIO,
  codigo: ' 4521 ',
  nome: '  Maria   da Silva ',
  objetivo: 'saude',
  aceitouTermo: true,
}

describe('validarCadastro', () => {
  it('aceita o mínimo: código, nome, objetivo e termo', () => {
    expect(validarCadastro(valido)).toEqual({})
  })

  it('não cadastra sem consentimento', () => {
    expect(validarCadastro({ ...valido, aceitouTermo: false })).toHaveProperty('aceitouTermo')
  })

  it('aponta cada campo obrigatório que falta', () => {
    expect(Object.keys(validarCadastro(FORM_VAZIO)).sort()).toEqual(['aceitouTermo', 'codigo', 'nome', 'objetivo'])
  })

  it('valida telefone e e-mail só quando preenchidos', () => {
    expect(validarCadastro({ ...valido, telefone: '9999-0000' })).toHaveProperty('telefone')
    expect(validarCadastro({ ...valido, telefone: '(11) 99999-0000' })).toEqual({})
    expect(validarCadastro({ ...valido, email: 'maria@' })).toHaveProperty('email')
    expect(validarCadastro({ ...valido, email: 'maria@email.com' })).toEqual({})
  })
})

describe('normalizarTelefone', () => {
  it.each([
    ['(11) 99999-0000', '11999990000'],
    ['+55 11 99999-0000', '11999990000'],
    ['11 3333-4444', '1133334444'],
  ])('%s => %s', (entrada, saida) => expect(normalizarTelefone(entrada)).toBe(saida))
})

describe('montarPreAnamnese', () => {
  it('leva só o que foi preenchido', () => {
    expect(montarPreAnamnese(valido)).toEqual({ objetivo: 'saude' })
  })

  it('inclui condições ordenadas e textos sem espaços extras', () => {
    const pre = montarPreAnamnese({
      ...valido,
      condicoes: ['diabetes', 'hipertensao'],
      doresLesoes: ' joelho direito ',
      medicamentos: '   ',
    })
    expect(pre).toEqual({ objetivo: 'saude', condicoes: ['diabetes', 'hipertensao'], dores_lesoes: 'joelho direito' })
  })
})

describe('montarArgsCadastro', () => {
  it('limpa os campos e nunca põe dado de saúde fora da pré-anamnese', () => {
    const args = montarArgsCadastro({ ...valido, telefone: '(11) 99999-0000', email: ' Maria@Email.com ', doresLesoes: 'lombar' }, 'v1')
    expect(args).toEqual({
      p_codigo_externo: '4521',
      p_nome: 'Maria da Silva',
      p_telefone: '11999990000',
      p_email: 'maria@email.com',
      p_pre_anamnese: { objetivo: 'saude', dores_lesoes: 'lombar' },
      p_aceitou_termo: true,
      p_versao_termo: 'v1',
    })
  })
})
