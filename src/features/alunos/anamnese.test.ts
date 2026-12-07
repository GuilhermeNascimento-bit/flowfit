import { describe, expect, it } from 'vitest'
import { exibirPreAnamnese, lerDadosAnamnese, limparDadosAnamnese } from './anamnese'

describe('exibirPreAnamnese', () => {
  it('traduz chaves e valores conhecidos', () => {
    expect(exibirPreAnamnese({ objetivo: 'hipertrofia', condicoes: ['diabetes', 'hipertensao'] })).toEqual([
      { rotulo: 'Objetivo', valor: 'Ganho de massa' },
      { rotulo: 'Condições de saúde', valor: 'Diabetes, Pressão alta' },
    ])
  })

  it('mostra chaves desconhecidas (seed antigo / campos novos) de forma legível', () => {
    expect(exibirPreAnamnese({ lesoes: 'nenhuma', ja_treinou: true })).toEqual([
      { rotulo: 'Lesoes', valor: 'nenhuma' },
      { rotulo: 'Ja treinou', valor: 'sim' },
    ])
  })
})

describe('dados da anamnese', () => {
  it('lê números e booleanos como texto e descarta o resto', () => {
    expect(lerDadosAnamnese({ peso_kg: 80, liberado: true, lista: [1], x: null })).toEqual({ peso_kg: '80', liberado: 'true' })
  })

  it('só salva o que foi preenchido', () => {
    expect(limparDadosAnamnese({ a: ' 12x8 ', b: '  ', c: '' })).toEqual({ a: '12x8' })
  })
})
