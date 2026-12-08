// Consultas e ações do gerente. Toda escrita passa por RPC ou por policy de gerente.
import type { LinhaAcesso } from '../../adapters/catraca/tipos'
import type { Json } from '../../lib/database.types'
import { supabase } from '../../lib/supabase'
import { carregarAlunos } from '../alunos/dados'
import { comStatus, type RegrasAcademia } from './painel'

export interface MembroEquipe {
  id: string
  nome: string
  perfil: 'recepcao' | 'personal' | 'gerente'
  ativo: boolean
  disponivel: boolean
}

export async function carregarEquipe(): Promise<MembroEquipe[]> {
  const { data, error } = await supabase.from('usuario').select('id, nome, perfil, ativo, disponivel').order('nome')
  if (error) throw error
  return data
}

/**
 * Painel: primeiro gera os avisos pendentes (idempotente), depois carrega alunos e equipe.
 * Assim o painel nunca depende do pg_cron ter rodado.
 */
export async function carregarPainel() {
  const { error } = await supabase.rpc('gerar_avisos')
  if (error) throw error
  const [{ alunos, avisoDias }, equipe] = await Promise.all([carregarAlunos(), carregarEquipe()])
  return { alunos: comStatus(alunos, avisoDias), avisoDias, equipe }
}

/** Equipe com a carga de cada um. Só leitura: não gera avisos (isso é do painel). */
export async function carregarEquipeComCarga() {
  const [{ alunos, avisoDias }, equipe] = await Promise.all([carregarAlunos(), carregarEquipe()])
  return { alunos: comStatus(alunos, avisoDias), equipe }
}

/** Volta a receber alunos novos. */
export async function marcarDisponivel(usuarioId: string) {
  const { data, error } = await supabase.from('usuario').update({ disponivel: true }).eq('id', usuarioId).select('id')
  if (error) throw error
  if (data.length === 0) throw new Error('sem_permissao') // RLS filtrou: não é gerente desta academia
}

/**
 * Para de receber alunos novos e, se pedido, redistribui a carteira.
 * Uma RPC só (uma transação): se a redistribuição falhar, nada muda.
 */
export async function indisponibilizarPersonal(personalId: string, redistribuir: boolean) {
  const { data, error } = await supabase.rpc('indisponibilizar_personal', {
    p_personal_id: personalId, p_redistribuir: redistribuir,
  })
  if (error) throw error
  return data
}

export async function reatribuirAluno(alunoId: string, personalId: string) {
  const { error } = await supabase.rpc('reatribuir_aluno', { p_aluno_id: alunoId, p_personal_id: personalId })
  if (error) throw error
}

export async function carregarRegras(): Promise<RegrasAcademia & { id: string; nome: string }> {
  const { data, error } = await supabase
    .from('academia')
    .select('id, nome, prazo_anamnese_dias, validade_treino_dias, aviso_vencimento_dias, versao_termo_atual')
    .single()
  if (error) throw error
  return data
}

export async function salvarRegras(academiaId: string, regras: RegrasAcademia) {
  const { data, error } = await supabase.from('academia').update(regras).eq('id', academiaId).select('id')
  if (error) throw error
  if (data.length === 0) throw new Error('sem_permissao')
}

export interface ResumoImportacao {
  importados: number
  duplicados: number
  sem_aluno: number
  invalidos: number
}

export async function importarAcessos(linhas: LinhaAcesso[]): Promise<ResumoImportacao> {
  const { data, error } = await supabase.rpc('importar_acessos', { p_linhas: linhas as unknown as Json })
  if (error) throw error
  return data as unknown as ResumoImportacao
}

export async function listarAuditoria(entidade: string | null) {
  const { data, error } = await supabase.rpc('listar_auditoria', { p_entidade: entidade ?? undefined, p_limite: 200 })
  if (error) throw error
  return data
}
