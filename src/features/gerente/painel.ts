// Cálculos do painel do gerente a partir da lista de alunos (funções puras, testáveis).
import type { AlunoLista } from '../alunos/dados'
import { prioridade, statusTreino, type StatusTreino } from '../alunos/status'
import { pendenciaPrincipal, type LinhaPendencia } from '../inicio/textos'
import { TERMOS } from '../recepcao/termos'

export interface AlunoComStatus extends AlunoLista {
  statusTreino: StatusTreino
}

export interface Pendencias {
  contestadas: AlunoComStatus[]
  vencidos: AlunoComStatus[] // vencidos SEM justificativa
  anamnesesAtrasadas: AlunoComStatus[]
  semPersonal: AlunoComStatus[]
  vencendo: AlunoComStatus[]
  semTreino: AlunoComStatus[]
}

export function comStatus(alunos: AlunoLista[], avisoDias: number, agora = new Date()): AlunoComStatus[] {
  return alunos.map((a) => ({ ...a, statusTreino: statusTreino(a.treino, avisoDias, agora) }))
}

export function calcularPendencias(alunos: AlunoComStatus[]): Pendencias {
  return {
    contestadas: alunos.filter((a) => a.statusTreino === 'contestado'),
    vencidos: alunos.filter((a) => a.statusTreino === 'vencido'),
    anamnesesAtrasadas: alunos.filter((a) => a.anamnese === 'atrasada'),
    semPersonal: alunos.filter((a) => !a.personalId),
    vencendo: alunos.filter((a) => a.statusTreino === 'vencendo'),
    semTreino: alunos.filter((a) => a.statusTreino === 'sem_treino'),
  }
}

export interface CargaPersonal {
  alunos: number
  vencidos: number
  anamnesesAtrasadas: number
}

/** Carga e problemas por personal (alunos ativos). */
export function cargaPorPersonal(alunos: AlunoComStatus[]): Map<string, CargaPersonal> {
  const carga = new Map<string, CargaPersonal>()
  for (const a of alunos) {
    if (!a.personalId) continue
    const c = carga.get(a.personalId) ?? { alunos: 0, vencidos: 0, anamnesesAtrasadas: 0 }
    c.alunos += 1
    if (a.statusTreino === 'vencido' || a.statusTreino === 'contestado') c.vencidos += 1
    if (a.anamnese === 'atrasada') c.anamnesesAtrasadas += 1
    carga.set(a.personalId, c)
  }
  return carga
}

// Regras da academia ----------------------------------------------------------

export interface RegrasAcademia {
  prazo_anamnese_dias: number
  validade_treino_dias: number
  aviso_vencimento_dias: number
  versao_termo_atual: string
}

export type ErrosRegras = Partial<Record<keyof RegrasAcademia, string>>

const inteiro = (n: number) => Number.isInteger(n)

/** Mesmas regras dos `check` da tabela academia, com mensagem para a tela. */
export function validarRegras(r: RegrasAcademia): ErrosRegras {
  const erros: ErrosRegras = {}
  if (!inteiro(r.prazo_anamnese_dias) || r.prazo_anamnese_dias < 1 || r.prazo_anamnese_dias > 90) {
    erros.prazo_anamnese_dias = 'Entre 1 e 90 dias.'
  }
  if (!inteiro(r.validade_treino_dias) || r.validade_treino_dias < 7 || r.validade_treino_dias > 365) {
    erros.validade_treino_dias = 'Entre 7 e 365 dias.'
  }
  if (!inteiro(r.aviso_vencimento_dias) || r.aviso_vencimento_dias < 0) {
    erros.aviso_vencimento_dias = 'Um número de dias (0 ou mais).'
  } else if (r.aviso_vencimento_dias >= r.validade_treino_dias) {
    erros.aviso_vencimento_dias = 'Precisa ser menor que a validade do treino.'
  }
  if (!TERMOS[r.versao_termo_atual]) erros.versao_termo_atual = 'Versão sem texto cadastrado.'
  return erros
}

// Telas da referência visual ---------------------------------------------------

export interface LinhaPainel {
  aluno: AlunoComStatus
  linha: LinhaPendencia
}

/**
 * Pendência da linha do gerente. Sem personal vem antes de tudo.
 * Justificado não entra: o gerente já foi informado pela justificativa (mesma regra de calcularPendencias).
 */
export function pendenciaGerente(a: AlunoComStatus, agora: Date = new Date()): LinhaPendencia | null {
  if (!a.personalId) return { detalhe: 'Precisa de um personal', badge: 'Sem personal', tom: 'urgente' }
  if (a.statusTreino === 'justificado' && a.anamnese === 'concluida' && a.pedidosAbertos === 0) return null
  const p = pendenciaPrincipal(a.statusTreino === 'justificado' ? { ...a, statusTreino: 'em_dia' } : a, agora)
  return p && { ...p, detalhe: a.personalNome ? `${p.detalhe} · ${a.personalNome}` : p.detalhe }
}

/** Números e lista da visão geral do gerente (gerente.html). */
export function resumoPainel(
  alunos: AlunoComStatus[],
  acessos: { ultimo_acesso: string | null; criado_em: string }[],
  agora: Date = new Date(),
) {
  const pendencias: LinhaPainel[] = alunos
    .map((a) => ({ aluno: a, linha: pendenciaGerente(a, agora), peso: a.personalId ? prioridade(a.statusTreino, a.anamnese) : -1 }))
    .filter((p): p is LinhaPainel & { peso: number } => p.linha !== null)
    .sort((a, b) => a.peso - b.peso || a.aluno.nome.localeCompare(b.aluno.nome))
  return {
    /** Treino vencido sem justificativa aceita: vencido + contestado pela catraca. */
    vencidos: alunos.filter((a) => a.statusTreino === 'vencido' || a.statusTreino === 'contestado').length,
    contestadas: alunos.filter((a) => a.statusTreino === 'contestado').length,
    semPersonal: alunos.filter((a) => !a.personalId).length,
    anamnesesPendentes: alunos.filter((a) => a.anamnese !== 'concluida').length,
    anamnesesAtrasadas: alunos.filter((a) => a.anamnese === 'atrasada').length,
    sumidos: sumidos(acessos, 15, agora).length,
    pendencias: pendencias.map(({ aluno, linha }) => ({ aluno, linha })),
  }
}

/** Treino "em dia" = treino ativo que ainda não venceu (em dia ou vencendo). */
const EM_DIA: ReadonlySet<string> = new Set(['em_dia', 'vencendo'])

export interface EmDiaPersonal {
  total: number
  emDia: number
  /** 0 a 1; null quando o personal não tem alunos. */
  fracao: number | null
}

/** "Treinos em dia por personal": proporção dos alunos de cada personal com treino em dia. */
export function emDiaPorPersonal(alunos: AlunoComStatus[]): Map<string, EmDiaPersonal> {
  const mapa = new Map<string, EmDiaPersonal>()
  for (const a of alunos) {
    if (!a.personalId) continue
    const e = mapa.get(a.personalId) ?? { total: 0, emDia: 0, fracao: null }
    e.total += 1
    if (EM_DIA.has(a.statusTreino)) e.emDia += 1
    e.fracao = e.emDia / e.total
    mapa.set(a.personalId, e)
  }
  return mapa
}

const DIA_MS = 86_400_000

/** Dias inteiros desde o último acesso na catraca (sem acesso: desde o cadastro). */
export function diasSemVir(ultimoAcesso: string | null, criadoEm: string, agora: Date = new Date()) {
  const desde = new Date(ultimoAcesso ?? criadoEm).getTime()
  return Math.max(0, Math.floor((agora.getTime() - desde) / DIA_MS))
}

/** Alunos que não vêm há `dias` ou mais ("Sumidos há 15+ dias"). */
export function sumidos<T extends { ultimo_acesso: string | null; criado_em: string }>(
  linhas: T[], dias = 15, agora: Date = new Date(),
): T[] {
  return linhas.filter((l) => diasSemVir(l.ultimo_acesso, l.criado_em, agora) >= dias)
}
