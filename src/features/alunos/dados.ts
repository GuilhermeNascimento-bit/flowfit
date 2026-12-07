// Consultas do personal/gerente sobre alunos. O RLS decide o que cada um enxerga:
// personal só recebe os próprios alunos; gerente recebe a academia toda.
import { supabase } from '../../lib/supabase'
import type { Database } from '../../lib/database.types'
import { statusAnamnese, type StatusAnamnese, type TreinoResumo } from './status'

type Justificativa = Database['public']['Tables']['justificativa']['Row']

export interface AlunoLista {
  id: string
  nome: string
  codigo: string
  personalId: string | null
  personalNome: string | null
  treino: (TreinoResumo & { id: string; inicio_em: string }) | null
  pedidosAbertos: number
  anamnese: StatusAnamnese
}

const PERSONAL = 'personal:usuario!aluno_personal_id_academia_id_fkey(nome)'

async function avisoVencimentoDias() {
  const { data, error } = await supabase.from('academia').select('aviso_vencimento_dias').single()
  if (error) throw error
  return data.aviso_vencimento_dias
}

/** Anamneses não concluídas visíveis para o usuário (sem conteúdo de saúde; não audita). */
async function pendenciasAnamnese() {
  const { data, error } = await supabase.rpc('pendencias_anamnese')
  if (error) throw error
  return new Map(data.map((p) => [p.aluno_id, p]))
}

export async function carregarAlunos() {
  const [alunosRes, pendencias, avisoDias] = await Promise.all([
    supabase
      .from('aluno')
      .select(`id, nome, codigo_externo, personal_id, ${PERSONAL}, treino(id, inicio_em, vence_em, justificativa(status)), pedido_ajuste(status)`)
      .eq('status', 'ativo')
      .eq('treino.ativo', true)
      .order('nome'),
    pendenciasAnamnese(),
    avisoVencimentoDias(),
  ])
  if (alunosRes.error) throw alunosRes.error

  const alunos: AlunoLista[] = alunosRes.data.map((a) => {
    const t = a.treino[0]
    return {
      id: a.id,
      nome: a.nome,
      codigo: a.codigo_externo,
      personalId: a.personal_id,
      personalNome: a.personal?.nome ?? null,
      treino: t ? { id: t.id, inicio_em: t.inicio_em, vence_em: t.vence_em, justificativa: t.justificativa[0] ?? null } : null,
      pedidosAbertos: a.pedido_ajuste.filter((p) => p.status === 'aberto').length,
      anamnese: statusAnamnese(pendencias.get(a.id)),
    }
  })
  return { alunos, avisoDias }
}

export interface TreinoCompleto {
  id: string
  conteudo: unknown
  inicio_em: string
  vence_em: string
  ativo: boolean
  encerrado_em: string | null
  atualizado_em: string | null
  personalNome: string | null
  justificativa: Pick<Justificativa, 'id' | 'motivo' | 'texto' | 'status' | 'acessos_no_periodo' | 'criado_em'> | null
}

export interface PedidoAjuste {
  id: string
  mensagem: string
  status: 'aberto' | 'atendido'
  criado_em: string
  atendido_em: string | null
}

export interface FichaAluno {
  aluno: {
    id: string
    nome: string
    codigo: string
    telefone: string | null
    email: string | null
    personalId: string | null
    personalNome: string | null
    criadoEm: string
  }
  treinos: TreinoCompleto[]
  pedidos: PedidoAjuste[]
  anamnese: { status: StatusAnamnese; prazoEm: string | null }
  avisoDias: number
}

/** Ficha do aluno. Não lê a anamnese (isso é auditado e só acontece quando o usuário pede). */
export async function carregarFicha(alunoId: string): Promise<FichaAluno | null> {
  const [alunoRes, treinosRes, pedidosRes, pendencias, avisoDias] = await Promise.all([
    supabase.from('aluno')
      .select(`id, nome, codigo_externo, telefone, email, personal_id, criado_em, ${PERSONAL}`)
      .eq('id', alunoId).maybeSingle(),
    supabase.from('treino')
      .select('id, conteudo, inicio_em, vence_em, ativo, encerrado_em, atualizado_em, personal:usuario!treino_personal_id_academia_id_fkey(nome), justificativa(id, motivo, texto, status, acessos_no_periodo, criado_em)')
      .eq('aluno_id', alunoId).order('inicio_em', { ascending: false }),
    supabase.from('pedido_ajuste')
      .select('id, mensagem, status, criado_em, atendido_em')
      .eq('aluno_id', alunoId).order('criado_em', { ascending: false }),
    pendenciasAnamnese(),
    avisoVencimentoDias(),
  ])
  if (alunoRes.error) throw alunoRes.error
  if (treinosRes.error) throw treinosRes.error
  if (pedidosRes.error) throw pedidosRes.error
  const a = alunoRes.data
  if (!a) return null

  const pendencia = pendencias.get(a.id)
  return {
    aluno: {
      id: a.id,
      nome: a.nome,
      codigo: a.codigo_externo,
      telefone: a.telefone,
      email: a.email,
      personalId: a.personal_id,
      personalNome: a.personal?.nome ?? null,
      criadoEm: a.criado_em,
    },
    treinos: treinosRes.data.map((t) => ({
      id: t.id,
      conteudo: t.conteudo,
      inicio_em: t.inicio_em,
      vence_em: t.vence_em,
      ativo: t.ativo,
      encerrado_em: t.encerrado_em,
      atualizado_em: t.atualizado_em,
      personalNome: t.personal?.nome ?? null,
      justificativa: t.justificativa[0] ?? null,
    })),
    pedidos: pedidosRes.data,
    anamnese: { status: statusAnamnese(pendencia), prazoEm: pendencia?.prazo_em ?? null },
    avisoDias,
  }
}

/** Avisos não lidos do próprio usuário. */
export async function carregarAvisos(usuarioId: string) {
  const { data, error } = await supabase
    .from('notificacao')
    .select('id, tipo, dados, criado_em')
    .eq('destinatario_usuario_id', usuarioId)
    .is('lida_em', null)
    .order('criado_em', { ascending: false })
    .limit(20)
  if (error) throw error
  return data
}

export async function marcarAvisosLidos(ids: string[]) {
  const { error } = await supabase.from('notificacao').update({ lida_em: new Date().toISOString() }).in('id', ids)
  if (error) throw error
}
