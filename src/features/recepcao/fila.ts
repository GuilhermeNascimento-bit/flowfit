// Regras da tela inicial da recepção (funções puras, testáveis sem Supabase).
import { diasSemVir } from '../gerente/painel'

export interface AlunoRecepcao {
  id: string
  nome: string
  codigo: string
  telefone: string | null
  personalId: string | null
  personalNome: string | null
  criadoEm: string
  ultimoAcesso: string | null
}

export interface PersonalCarga {
  id: string
  nome: string
  alunos: number
}

/** Personais disponíveis com quantos alunos ativos têm, do menos ao mais carregado. */
export function cargaDisponiveis(alunos: Pick<AlunoRecepcao, 'personalId'>[], personais: { id: string; nome: string }[]): PersonalCarga[] {
  const conta = new Map<string, number>()
  for (const a of alunos) if (a.personalId) conta.set(a.personalId, (conta.get(a.personalId) ?? 0) + 1)
  return personais
    .map((p) => ({ id: p.id, nome: p.nome, alunos: conta.get(p.id) ?? 0 }))
    .sort((a, b) => a.alunos - b.alunos || a.nome.localeCompare(b.nome))
}

export type ItemFila =
  | { tipo: 'sem_personal'; aluno: AlunoRecepcao }
  | { tipo: 'sumido'; aluno: AlunoRecepcao; dias: number }

/**
 * Fila de pendências da recepção: primeiro quem está sem personal (do cadastro mais antigo),
 * depois quem não vem há 15 dias ou mais (do sumido há mais tempo).
 */
export function filaRecepcao(alunos: AlunoRecepcao[], agora: Date = new Date(), diasSumido = 15): ItemFila[] {
  const semPersonal = alunos
    .filter((a) => !a.personalId)
    .sort((a, b) => a.criadoEm.localeCompare(b.criadoEm))
    .map((aluno) => ({ tipo: 'sem_personal' as const, aluno }))
  const sumidos = alunos
    .filter((a) => a.personalId)
    .map((aluno) => ({ tipo: 'sumido' as const, aluno, dias: diasSemVir(aluno.ultimoAcesso, aluno.criadoEm, agora) }))
    .filter((i) => i.dias >= diasSumido)
    .sort((a, b) => b.dias - a.dias)
  return [...semPersonal, ...sumidos]
}

const soDigitos = (s: string) => s.replace(/\D/g, '')

/** Busca do balcão: nome (sem acento), código ou telefone (só dígitos). */
export function buscarAlunos<T extends Pick<AlunoRecepcao, 'nome' | 'codigo' | 'telefone'>>(alunos: T[], termo: string): T[] {
  const t = semAcento(termo.trim().toLowerCase())
  if (!t) return []
  const digitos = soDigitos(t)
  return alunos.filter((a) =>
    semAcento(a.nome.toLowerCase()).includes(t)
    || a.codigo.toLowerCase().includes(t)
    || (digitos.length >= 3 && !!a.telefone && soDigitos(a.telefone).includes(digitos)))
}

function semAcento(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '')
}
