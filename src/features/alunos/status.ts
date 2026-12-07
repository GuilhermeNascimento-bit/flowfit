import type { Database } from '../../lib/database.types'

// Status do aluno para listas e painéis. Funções puras: recebem `agora` para teste.

export type StatusTreino = 'sem_treino' | 'em_dia' | 'vencendo' | 'vencido' | 'justificado' | 'contestado'
export type StatusAnamnese = 'concluida' | 'pendente' | 'atrasada'

export interface TreinoResumo {
  vence_em: string
  justificativa: { status: 'registrada' | 'contestada' } | null
}

export function statusTreino(treino: TreinoResumo | null, avisoDias: number, agora: Date = new Date()): StatusTreino {
  if (!treino) return 'sem_treino'
  const vence = new Date(treino.vence_em).getTime()
  const t = agora.getTime()
  if (vence <= t) {
    if (treino.justificativa?.status === 'contestada') return 'contestado'
    if (treino.justificativa) return 'justificado'
    return 'vencido'
  }
  if (vence - avisoDias * 86_400_000 <= t) return 'vencendo'
  return 'em_dia'
}

export function statusAnamnese(pendencia: { atrasada: boolean } | undefined): StatusAnamnese {
  if (!pendencia) return 'concluida'
  return pendencia.atrasada ? 'atrasada' : 'pendente'
}

type Tom = 'perigo' | 'alerta' | 'sucesso' | 'neutro'

export const ROTULO_TREINO: Record<StatusTreino, { texto: string; tom: Tom }> = {
  sem_treino: { texto: 'sem treino', tom: 'alerta' },
  em_dia: { texto: 'treino em dia', tom: 'sucesso' },
  vencendo: { texto: 'treino vencendo', tom: 'alerta' },
  vencido: { texto: 'treino vencido', tom: 'perigo' },
  justificado: { texto: 'vencido (justificado)', tom: 'neutro' },
  contestado: { texto: 'justificativa contestada', tom: 'perigo' },
}

export const ROTULO_ANAMNESE: Record<StatusAnamnese, { texto: string; tom: Tom }> = {
  concluida: { texto: 'anamnese ok', tom: 'sucesso' },
  pendente: { texto: 'anamnese pendente', tom: 'alerta' },
  atrasada: { texto: 'anamnese atrasada', tom: 'perigo' },
}

/** Quanto menor, mais urgente. Ordena a lista do personal: o que exige ação primeiro. */
export function prioridade(treino: StatusTreino, anamnese: StatusAnamnese) {
  const pesoTreino: Record<StatusTreino, number> = {
    contestado: 0, vencido: 0, sem_treino: 2, vencendo: 3, justificado: 4, em_dia: 5,
  }
  const pesoAnamnese: Record<StatusAnamnese, number> = { atrasada: 1, pendente: 2, concluida: 9 }
  return Math.min(pesoTreino[treino], pesoAnamnese[anamnese])
}

export type Motivo = Database['public']['Enums']['motivo_justificativa']

export const ROTULO_MOTIVO: Record<Motivo, string> = {
  nao_encontrei_aluno: 'Não encontrei o aluno na academia',
  aluno_afastado: 'Aluno afastado (férias, saúde, viagem)',
  outro: 'Outro motivo',
}
