import type { Tom } from '../../components/Etiqueta'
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

/** Dados do anel do ciclo: quanto do treino já passou, a cor e os dias que faltam. */
const DIA = 86_400_000

export interface Ciclo {
  fracao: number
  tom: Tom
  diasRestantes: number | null
  /** Dia atual do ciclo (1 a totalDias); null sem treino. */
  dia: number | null
  totalDias: number | null
}

export function cicloTreino(
  treino: (TreinoResumo & { inicio_em: string }) | null,
  status: StatusTreino,
  agora: Date = new Date(),
): Ciclo {
  if (!treino) return { fracao: 0, tom: 'neutro', diasRestantes: null, dia: null, totalDias: null }
  const inicio = new Date(treino.inicio_em).getTime()
  const fim = new Date(treino.vence_em).getTime()
  const fracao = fim > inicio ? (agora.getTime() - inicio) / (fim - inicio) : 1
  const restantes = Math.ceil((fim - agora.getTime()) / DIA)
  const totalDias = Math.max(1, Math.round((fim - inicio) / DIA))
  return {
    fracao: Math.min(1, Math.max(0, fracao)),
    tom: ROTULO_TREINO[status].tom,
    diasRestantes: restantes > 0 ? restantes : null,
    // "Dia 31 de 60": o 1º dia do ciclo é o dia 1; depois do vencimento fica no último.
    dia: Math.min(totalDias, Math.max(1, Math.floor((agora.getTime() - inicio) / DIA) + 1)),
    totalDias,
  }
}

export interface Pendencia {
  texto: string
  tom: Tom
}

/** Só o que pede ação, do mais grave ao mais leve. Lista vazia = aluno em dia. */
export function pendenciasAluno(
  treino: StatusTreino,
  anamnese: StatusAnamnese,
  pedidosAbertos: number,
): Pendencia[] {
  const lista: Pendencia[] = []
  const textoTreino: Partial<Record<StatusTreino, Pendencia>> = {
    contestado: { texto: 'Contestada pela catraca', tom: 'perigo' },
    vencido: { texto: 'Treino vencido', tom: 'perigo' },
    sem_treino: { texto: 'Sem treino', tom: 'alerta' },
    vencendo: { texto: 'Treino vencendo', tom: 'alerta' },
    justificado: { texto: 'Vencido, justificado', tom: 'neutro' },
  }
  const t = textoTreino[treino]
  if (t) lista.push(t)
  if (anamnese === 'atrasada') lista.push({ texto: 'Anamnese atrasada', tom: 'perigo' })
  if (anamnese === 'pendente') lista.push({ texto: 'Anamnese pendente', tom: 'alerta' })
  if (pedidosAbertos > 0) {
    lista.push({ texto: pedidosAbertos === 1 ? 'Pediu ajuste' : `${pedidosAbertos} pedidos de ajuste`, tom: 'info' })
  }
  const peso: Record<Tom, number> = { perigo: 0, alerta: 1, info: 2, neutro: 3, sucesso: 4 }
  return lista.sort((a, b) => peso[a.tom] - peso[b.tom])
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
