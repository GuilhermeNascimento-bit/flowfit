import { describe, expect, it } from 'vitest'
import type { AlunoLista } from '../alunos/dados'
import { calcularPendencias, cargaPorPersonal, comStatus, diasSemVir, emDiaPorPersonal, resumoPainel, sumidos, validarRegras } from './painel'

const agora = new Date('2026-12-07T12:00:00Z')
const em = (dias: number) => new Date(agora.getTime() + dias * 86_400_000).toISOString()

let n = 0
function aluno(parcial: Partial<AlunoLista>): AlunoLista {
  n += 1
  return {
    id: `a${n}`, nome: `Aluno ${n}`, codigo: String(n), personalId: 'p1', personalNome: 'P1',
    treino: { id: `t${n}`, inicio_em: em(30 - 60), vence_em: em(30), justificativa: null }, pedidosAbertos: 0, anamnese: 'concluida',
    ...parcial,
  }
}

const alunos = comStatus([
  aluno({}), // em dia
  aluno({ treino: { id: 'x', inicio_em: em(-2 - 60), vence_em: em(-2), justificativa: null } }), // vencido
  aluno({ treino: { id: 'y', inicio_em: em(-2 - 60), vence_em: em(-2), justificativa: { status: 'registrada' } } }), // justificado
  aluno({ treino: { id: 'z', inicio_em: em(-2 - 60), vence_em: em(-2), justificativa: { status: 'contestada' } }, personalId: 'p2' }),
  aluno({ anamnese: 'atrasada', treino: null, personalId: null, personalNome: null }),
  aluno({ treino: { id: 'w', inicio_em: em(3 - 60), vence_em: em(3), justificativa: null } }), // vencendo
], 7, agora)

describe('calcularPendencias', () => {
  it('separa cada problema; justificado não é pendência', () => {
    const p = calcularPendencias(alunos)
    expect(p.vencidos.map((a) => a.id)).toEqual([alunos[1]?.id])
    expect(p.contestadas.map((a) => a.id)).toEqual([alunos[3]?.id])
    expect(p.anamnesesAtrasadas).toHaveLength(1)
    expect(p.semPersonal).toHaveLength(1)
    expect(p.semTreino).toHaveLength(1)
    expect(p.vencendo.map((a) => a.id)).toEqual([alunos[5]?.id])
  })
})

describe('cargaPorPersonal', () => {
  it('conta alunos e problemas por personal; ignora quem está sem personal', () => {
    const c = cargaPorPersonal(alunos)
    expect(c.get('p1')).toEqual({ alunos: 4, vencidos: 1, anamnesesAtrasadas: 0 })
    expect(c.get('p2')).toEqual({ alunos: 1, vencidos: 1, anamnesesAtrasadas: 0 })
    expect(c.size).toBe(2)
  })
})

describe('validarRegras', () => {
  const ok = { prazo_anamnese_dias: 7, validade_treino_dias: 60, aviso_vencimento_dias: 7, versao_termo_atual: 'v1' }

  it('aceita o padrão', () => expect(validarRegras(ok)).toEqual({}))

  it('aviso precisa ser menor que a validade', () => {
    expect(validarRegras({ ...ok, aviso_vencimento_dias: 60 })).toHaveProperty('aviso_vencimento_dias')
  })

  it('respeita os limites do banco', () => {
    expect(Object.keys(validarRegras({ ...ok, prazo_anamnese_dias: 0, validade_treino_dias: 400, versao_termo_atual: 'v9' })).sort())
      .toEqual(['prazo_anamnese_dias', 'validade_treino_dias', 'versao_termo_atual'])
    expect(validarRegras({ ...ok, prazo_anamnese_dias: 2.5 })).toHaveProperty('prazo_anamnese_dias')
  })
})

describe('emDiaPorPersonal', () => {
  it('conta só treino não vencido como em dia; ignora aluno sem personal', () => {
    const m = emDiaPorPersonal(alunos)
    // p1: em dia, vencido, justificado, vencendo → 2 de 4
    expect(m.get('p1')).toEqual({ total: 4, emDia: 2, fracao: 0.5 })
    expect(m.get('p2')).toEqual({ total: 1, emDia: 0, fracao: 0 })
    expect([...m.keys()].sort()).toEqual(['p1', 'p2'])
  })
})

describe('diasSemVir / sumidos', () => {
  it('conta do último acesso; sem acesso conta do cadastro', () => {
    expect(diasSemVir(em(-18), em(-100), agora)).toBe(18)
    expect(diasSemVir(null, em(-3), agora)).toBe(3)
    expect(diasSemVir(em(1), em(-3), agora)).toBe(0) // relógio adiantado não dá negativo
  })

  it('15 dias ou mais é sumido', () => {
    const linhas = [
      { id: 'a', ultimo_acesso: em(-15), criado_em: em(-90) },
      { id: 'b', ultimo_acesso: em(-14), criado_em: em(-90) },
      { id: 'c', ultimo_acesso: null, criado_em: em(-20) },
    ]
    expect(sumidos(linhas, 15, agora).map((l) => l.id)).toEqual(['a', 'c'])
  })
})

describe('resumoPainel', () => {
  it('KPIs da visão geral', () => {
    const r = resumoPainel(alunos, [
      { ultimo_acesso: em(-20), criado_em: em(-90) },
      { ultimo_acesso: em(-2), criado_em: em(-90) },
      { ultimo_acesso: null, criado_em: em(-40) },
    ], agora)
    // vencido + contestado; justificado fica de fora
    expect(r.vencidos).toBe(2)
    expect(r.contestadas).toBe(1)
    expect(r.semPersonal).toBe(1)
    expect(r.anamnesesPendentes).toBe(1)
    expect(r.anamnesesAtrasadas).toBe(1)
    expect(r.sumidos).toBe(2)
  })

  it('lista: sem personal primeiro; justificado em dia não aparece; personal no detalhe', () => {
    const r = resumoPainel(alunos, [], agora)
    expect(r.pendencias[0]?.linha.badge).toBe('Sem personal')
    expect(r.pendencias.map((p) => p.aluno.id)).not.toContain(alunos[2]?.id) // justificado
    expect(r.pendencias.map((p) => p.aluno.id)).not.toContain(alunos[0]?.id) // em dia
    const vencido = r.pendencias.find((p) => p.aluno.id === alunos[1]?.id)
    expect(vencido?.linha.detalhe).toBe('Treino vencido há 2 dias · P1')
  })
})
