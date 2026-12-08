// Textos das telas iniciais (referência visual em docs/flowfit-referencia). Funções puras: recebem `agora`.
import { diasAte, FUSO } from '../../lib/datas'
import type { StatusAnamnese, StatusTreino } from '../alunos/status'

const formatoHora = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: 'numeric', hourCycle: 'h23' })

/** "Bom dia" até 11h59, "Boa tarde" até 17h59, depois "Boa noite" (horário de São Paulo). */
export function saudacao(agora: Date = new Date()) {
  const hora = Number(formatoHora.format(agora))
  if (hora >= 5 && hora < 12) return 'Bom dia'
  if (hora >= 12 && hora < 18) return 'Boa tarde'
  return 'Boa noite'
}

/** Peso visual do badge: urgente = grafite; atenção = sol claro; prazo = cor clara do perfil. */
export type TomPendencia = 'urgente' | 'atencao' | 'prazo'

export interface LinhaPendencia {
  detalhe: string
  badge: string
  tom: TomPendencia
}

interface AlunoPendencia {
  statusTreino: StatusTreino
  anamnese: StatusAnamnese
  pedidosAbertos: number
  treino: { vence_em: string } | null
}

const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios)

/**
 * A pendência mais urgente do aluno, no formato da linha da referência
 * ("Bruno Alves · Treino vencido há 4 dias · [Vencido]"). Null = aluno em dia.
 */
export function pendenciaPrincipal(a: AlunoPendencia, agora: Date = new Date()): LinhaPendencia | null {
  const dias = a.treino ? diasAte(a.treino.vence_em, agora) : 0
  if (a.statusTreino === 'contestado') {
    return { detalhe: 'Contestada pela catraca', badge: 'Contestada', tom: 'urgente' }
  }
  if (a.statusTreino === 'vencido') {
    const detalhe = dias >= 0 ? 'Treino venceu hoje' : `Treino vencido há ${-dias} ${plural(-dias, 'dia', 'dias')}`
    return { detalhe, badge: 'Vencido', tom: 'urgente' }
  }
  if (a.anamnese === 'atrasada') return { detalhe: 'Anamnese atrasada', badge: 'Anamnese', tom: 'urgente' }
  if (a.statusTreino === 'justificado') {
    return { detalhe: 'Treino vencido, já justificado', badge: 'Renovar', tom: 'atencao' }
  }
  if (a.anamnese === 'pendente') return { detalhe: 'Anamnese ainda não feita', badge: 'Anamnese', tom: 'atencao' }
  if (a.statusTreino === 'sem_treino') return { detalhe: 'Ainda sem treino', badge: 'Sem treino', tom: 'atencao' }
  if (a.statusTreino === 'vencendo') {
    if (dias <= 0) return { detalhe: 'Treino vence hoje', badge: 'Hoje', tom: 'prazo' }
    return { detalhe: `Treino vence em ${dias} ${plural(dias, 'dia', 'dias')}`, badge: `${dias} ${plural(dias, 'dia', 'dias')}`, tom: 'prazo' }
  }
  if (a.pedidosAbertos > 0) {
    return { detalhe: plural(a.pedidosAbertos, 'Pediu ajuste no treino', `${a.pedidosAbertos} pedidos de ajuste`), badge: 'Ajuste', tom: 'prazo' }
  }
  return null
}

/** Card do aluno: "Seu treino vence em" + valor ("12 dias", "hoje", "venceu"). */
export function vencimentoAluno(venceEm: string, agora: Date = new Date()): { rotulo: string; valor: string } {
  const d = diasAte(venceEm, agora)
  if (new Date(venceEm) <= agora) {
    return { rotulo: 'Seu treino venceu', valor: d === 0 ? 'hoje' : `há ${-d} ${plural(-d, 'dia', 'dias')}` }
  }
  if (d <= 0) return { rotulo: 'Seu treino vence', valor: 'hoje' }
  return { rotulo: 'Seu treino vence em', valor: `${d} ${plural(d, 'dia', 'dias')}` }
}
