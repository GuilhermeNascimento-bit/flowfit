import { describe, expect, it } from 'vitest'
import { distancia, mediaVetores, prepararVetor, TAMANHO_VETOR } from './vetor'

const cheio = (x: number) => new Array(TAMANHO_VETOR).fill(x)

describe('prepararVetor', () => {
  it('aceita 128 números e arredonda em 5 casas', () => {
    const v = prepararVetor(new Float32Array(TAMANHO_VETOR).fill(0.123456789))
    expect(v).toHaveLength(128)
    expect(v[0]).toBe(0.12346)
  })
  it('recusa tamanho errado ou número inválido', () => {
    expect(() => prepararVetor([1, 2, 3])).toThrow('vetor_invalido')
    expect(() => prepararVetor([...cheio(0).slice(1), Number.NaN])).toThrow('vetor_invalido')
  })
})

describe('mediaVetores', () => {
  it('faz a média posição a posição', () => {
    expect(mediaVetores([cheio(0.1), cheio(0.3)])[5]).toBe(0.2)
  })
  it('exige ao menos uma captura', () => {
    expect(() => mediaVetores([])).toThrow('sem_capturas')
  })
})

describe('distancia', () => {
  it('euclidiana', () => {
    expect(distancia([0, 0], [3, 4])).toBe(5)
    expect(distancia(cheio(0.1), cheio(0.1))).toBe(0)
  })
})
