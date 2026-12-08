// Tela inicial da recepção (referência: docs/flowfit-referencia/recepcao-desktop.html).
// Só a carga de dados; as regras (fila, busca, carga) ficam em fila.ts, sem Supabase, para testar.
// Recepção lê alunos e equipe da própria academia (RLS) e o último acesso pela RPC ultimos_acessos.
import { supabase } from '../../lib/supabase'
import { cargaDisponiveis, type AlunoRecepcao } from './fila'

export async function carregarInicioRecepcao() {
  const [alunosRes, equipeRes, acessosRes] = await Promise.all([
    supabase
      .from('aluno')
      .select('id, nome, codigo_externo, telefone, personal_id, criado_em, personal:usuario!aluno_personal_id_academia_id_fkey(nome)')
      .eq('status', 'ativo')
      .order('nome'),
    supabase.from('usuario').select('id, nome, perfil, ativo, disponivel').eq('perfil', 'personal').order('nome'),
    supabase.rpc('ultimos_acessos'),
  ])
  if (alunosRes.error) throw alunosRes.error
  if (equipeRes.error) throw equipeRes.error
  if (acessosRes.error) throw acessosRes.error

  const ultimo = new Map(acessosRes.data.map((l) => [l.aluno_id, l.ultimo_acesso as string | null]))
  const alunos: AlunoRecepcao[] = alunosRes.data.map((a) => ({
    id: a.id,
    nome: a.nome,
    codigo: a.codigo_externo,
    telefone: a.telefone,
    personalId: a.personal_id,
    personalNome: a.personal?.nome ?? null,
    criadoEm: a.criado_em,
    ultimoAcesso: ultimo.get(a.id) ?? null,
  }))
  const disponiveis = equipeRes.data.filter((u) => u.ativo && u.disponivel)
  return { alunos, personais: cargaDisponiveis(alunos, disponiveis) }
}

