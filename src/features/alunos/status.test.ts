import { describe, expect, it } from 'vitest'
import { cicloTreino, pendenciasAluno, prioridade, statusAnamnese, statusTreino } from './status'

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

describe('cicloTreino (anel)', () => {
  it('sem treino: anel vazio e neutro', () => {
    expect(cicloTreino(null, 'sem_treino', agora)).toEqual({ fracao: 0, tom: 'neutro', diasRestantes: null, dia: null, totalDias: null })
  })
  it('meio do ciclo de 60 dias: metade, verde, 30 dias', () => {
    const t = { inicio_em: em(-30), vence_em: em(30), justificativa: null }
    expect(cicloTreino(t, 'em_dia', agora)).toEqual({ fracao: 0.5, tom: 'sucesso', diasRestantes: 30, dia: 31, totalDias: 60 })
  })
  it('vencido: anel cheio, vermelho, sem dias restantes', () => {
    const t = { inicio_em: em(-65), vence_em: em(-5), justificativa: null }
    expect(cicloTreino(t, 'vencido', agora)).toEqual({ fracao: 1, tom: 'perigo', diasRestantes: null, dia: 60, totalDias: 60 })
  })
})

describe('cicloTreino (dia do ciclo)', () => {
  it('primeiro dia é o dia 1', () => {
    const t = { inicio_em: em(-0.2), vence_em: em(59.8), justificativa: null }
    expect(cicloTreino(t, 'em_dia', agora)).toMatchObject({ dia: 1, totalDias: 60 })
  })
})

describe('pendenciasAluno (só o que pede ação)', () => {
  it('aluno em dia não mostra nada', () => {
    expect(pendenciasAluno('em_dia', 'concluida', 0)).toEqual([])
  })
  it('ordena do mais grave ao mais leve', () => {
    expect(pendenciasAluno('vencendo', 'atrasada', 1).map((p) => p.texto))
      .toEqual(['Anamnese atrasada', 'Treino vencendo', 'Pediu ajuste'])
  })
  it('contestada vem antes de tudo e plural nos pedidos', () => {
    expect(pendenciasAluno('contestado', 'pendente', 2).map((p) => p.texto))
      .toEqual(['Contestada pela catraca', 'Anamnese pendente', '2 pedidos de ajuste'])
  })
})
