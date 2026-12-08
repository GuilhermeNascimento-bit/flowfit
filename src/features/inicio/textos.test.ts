import { describe, expect, it } from 'vitest'
import { pendenciaPrincipal, saudacao, vencimentoAluno } from './textos'

const agora = new Date('2026-12-08T15:00:00Z') // 12h em São Paulo
const em = (dias: number) => new Date(agora.getTime() + dias * 86_400_000).toISOString()
const base = { statusTreino: 'em_dia' as const, anamnese: 'concluida' as const, pedidosAbertos: 0, treino: { vence_em: em(30) } }

describe('saudacao', () => {
  it('usa o horário de São Paulo', () => {
    expect(saudacao(new Date('2026-12-08T11:00:00Z'))).toBe('Bom dia') // 8h
    expect(saudacao(agora)).toBe('Boa tarde') // 12h
    expect(saudacao(new Date('2026-12-08T22:00:00Z'))).toBe('Boa noite') // 19h
    expect(saudacao(new Date('2026-12-08T06:00:00Z'))).toBe('Boa noite') // 3h
  })
})

describe('pendenciaPrincipal', () => {
  it('aluno em dia não tem pendência', () => {
    expect(pendenciaPrincipal(base, agora)).toBeNull()
  })

  it('vencido vem antes de anamnese, com os dias', () => {
    const r = pendenciaPrincipal({ ...base, statusTreino: 'vencido', anamnese: 'pendente', treino: { vence_em: em(-4) } }, agora)
    expect(r).toEqual({ detalhe: 'Treino vencido há 4 dias', badge: 'Vencido', tom: 'urgente' })
  })

  it('anamnese pendente usa o texto da referência', () => {
    expect(pendenciaPrincipal({ ...base, anamnese: 'pendente' }, agora))
      .toEqual({ detalhe: 'Anamnese ainda não feita', badge: 'Anamnese', tom: 'atencao' })
    expect(pendenciaPrincipal({ ...base, anamnese: 'atrasada' }, agora)?.tom).toBe('urgente')
  })

  it('vencendo mostra os dias no badge (singular e plural)', () => {
    expect(pendenciaPrincipal({ ...base, statusTreino: 'vencendo', treino: { vence_em: em(3) } }, agora))
      .toEqual({ detalhe: 'Treino vence em 3 dias', badge: '3 dias', tom: 'prazo' })
    expect(pendenciaPrincipal({ ...base, statusTreino: 'vencendo', treino: { vence_em: em(1) } }, agora)?.badge).toBe('1 dia')
  })

  it('justificado ainda pede renovação (atenção); pedido de ajuste também é pendência', () => {
    expect(pendenciaPrincipal({ ...base, statusTreino: 'justificado', treino: { vence_em: em(-2) } }, agora))
      .toEqual({ detalhe: 'Treino vencido, já justificado', badge: 'Renovar', tom: 'atencao' })
    expect(pendenciaPrincipal({ ...base, pedidosAbertos: 2 }, agora)?.detalhe).toBe('2 pedidos de ajuste')
  })
})

describe('pendenciaPrincipal: ordem de urgência', () => {
  it('anamnese atrasada (urgente) vence o justificado (atenção)', () => {
    expect(pendenciaPrincipal({ ...base, statusTreino: 'justificado', anamnese: 'atrasada', treino: { vence_em: em(-2) } }, agora)?.badge)
      .toBe('Anamnese')
  })
})

describe('vencimentoAluno', () => {
  it('em dias, hoje ou já vencido', () => {
    expect(vencimentoAluno(em(12), agora)).toEqual({ rotulo: 'Seu treino vence em', valor: '12 dias' })
    expect(vencimentoAluno(em(1), agora)).toEqual({ rotulo: 'Seu treino vence em', valor: '1 dia' })
    expect(vencimentoAluno(em(-3), agora)).toEqual({ rotulo: 'Seu treino venceu', valor: 'há 3 dias' })
  })
})
