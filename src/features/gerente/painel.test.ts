import { describe, expect, it } from 'vitest'
import type { AlunoLista } from '../alunos/dados'
import { calcularPendencias, cargaPorPersonal, comStatus, validarRegras } from './painel'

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
