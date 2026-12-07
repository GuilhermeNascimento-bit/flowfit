// Cálculos do painel do gerente a partir da lista de alunos (funções puras, testáveis).
import type { AlunoLista } from '../alunos/dados'
import { statusTreino, type StatusTreino } from '../alunos/status'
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
