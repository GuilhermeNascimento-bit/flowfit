import { describe, expect, it } from 'vitest'
import { prioridade, statusAnamnese, statusTreino } from './status'

const agora = new Date('2026-12-07T12:00:00Z')
const em = (dias: number) => new Date(agora.getTime() + dias * 86_400_000).toISOString()

describe('statusTreino (aviso 7 dias antes)', () => {
  it.each([
    [null, 'sem_treino'],
    [{ vence_em: em(30), justificativa: null }, 'em_dia'],
    [{ vence_em: em(7.5), justificativa: null }, 'em_dia'],
    [{ vence_em: em(7), justificativa: null }, 'vencendo'],
    [{ vence_em: em(0.1), justificativa: null }, 'vencendo'],
    [{ vence_em: em(0), justificativa: null }, 'vencido'],
    [{ vence_em: em(-3), justificativa: { status: 'registrada' as const } }, 'justificado'],
    [{ vence_em: em(-3), justificativa: { status: 'contestada' as const } }, 'contestado'],
  ])('%j => %s', (treino, esperado) => {
    expect(statusTreino(treino, 7, agora)).toBe(esperado)
  })

  it('respeita o aviso configurado na academia', () => {
    expect(statusTreino({ vence_em: em(10), justificativa: null }, 14, agora)).toBe('vencendo')
  })
})

describe('statusAnamnese', () => {
  it('sem pendência = concluída', () => {
    expect(statusAnamnese(undefined)).toBe('concluida')
    expect(statusAnamnese({ atrasada: false })).toBe('pendente')
    expect(statusAnamnese({ atrasada: true })).toBe('atrasada')
  })
})

describe('prioridade', () => {
  it('vencido e anamnese atrasada vêm antes de tudo que está em dia', () => {
    const lista = [
      ['em_dia', 'concluida'],
      ['vencendo', 'concluida'],
      ['em_dia', 'atrasada'],
      ['vencido', 'concluida'],
      ['sem_treino', 'pendente'],
    ] as const
    const ordenada = [...lista].sort((a, b) => prioridade(a[0], a[1]) - prioridade(b[0], b[1]))
    expect(ordenada[0]).toEqual(['vencido', 'concluida'])
    expect(ordenada[1]).toEqual(['em_dia', 'atrasada'])
    expect(ordenada.at(-1)).toEqual(['em_dia', 'concluida'])
  })
})
