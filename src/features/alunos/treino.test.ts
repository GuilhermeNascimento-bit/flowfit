import { describe, expect, it } from 'vitest'
import { exercicioVazio, lerTreino, limparTreino, resumoExercicio, totalExercicios, treinoVazio, validarTreino } from './treino'

describe('lerTreino', () => {
  it('lê o formato com divisões', () => {
    const t = lerTreino({ divisoes: [{ nome: 'A', exercicios: [{ nome: 'Supino', series: 4, repeticoes: '8' }] }], observacoes: 'x' })
    expect(t.divisoes[0]?.exercicios[0]).toMatchObject({ nome: 'Supino', series: '4', repeticoes: '8', carga: '' })
    expect(t.observacoes).toBe('x')
  })

  it('aceita o formato antigo (lista solta de exercícios) como divisão A', () => {
    const t = lerTreino({ exercicios: [{ nome: 'Leg press', series: 3, repeticoes: '12' }] })
    expect(t.divisoes).toHaveLength(1)
    expect(t.divisoes[0]?.nome).toBe('A')
  })

  it('não quebra com lixo', () => {
    expect(lerTreino(null)).toEqual({ divisoes: [], observacoes: '' })
    expect(lerTreino([1, 2])).toEqual({ divisoes: [], observacoes: '' })
    expect(lerTreino({ divisoes: [null] }).divisoes[0]).toEqual({ nome: 'A', exercicios: [] })
  })
})

describe('limparTreino e validarTreino', () => {
  it('treino vazio não pode ser salvo', () => {
    expect(validarTreino(treinoVazio())).toBe('Adicione ao menos um exercício.')
  })

  it('descarta exercício sem nome e divisão vazia', () => {
    const t = {
      divisoes: [
        { nome: ' A ', exercicios: [{ ...exercicioVazio(), nome: ' Remada ' }, exercicioVazio()] },
        { nome: 'B', exercicios: [exercicioVazio()] },
      ],
      observacoes: ' ',
    }
    const limpo = limparTreino(t)
    expect(limpo.divisoes).toHaveLength(1)
    expect(limpo.divisoes[0]?.nome).toBe('A')
    expect(limpo.divisoes[0]?.exercicios.map((e) => e.nome)).toEqual(['Remada'])
    expect(validarTreino(t)).toBeNull()
  })

  it('não aceita divisões com nome repetido', () => {
    const ex = { ...exercicioVazio(), nome: 'Supino' }
    expect(validarTreino({ divisoes: [{ nome: 'A', exercicios: [ex] }, { nome: 'a', exercicios: [ex] }], observacoes: '' }))
      .toBe('Há divisões com o mesmo nome.')
  })
})

describe('resumos', () => {
  it('monta a linha do exercício', () => {
    expect(resumoExercicio({ ...exercicioVazio(), nome: 'x', series: '4', repeticoes: '10', carga: '20kg' })).toBe('4 x 10 · 20kg · 60s')
    expect(resumoExercicio({ ...exercicioVazio(), series: '', repeticoes: '20 min', descanso: '' })).toBe('20 min')
  })

  it('conta exercícios de todas as divisões', () => {
    const ex = exercicioVazio()
    expect(totalExercicios({ divisoes: [{ nome: 'A', exercicios: [ex, ex] }, { nome: 'B', exercicios: [ex] }], observacoes: '' })).toBe(3)
  })
})
