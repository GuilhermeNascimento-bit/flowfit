// Texto de cada tipo de notificação, para a equipe. (O aluno tem textos próprios na página do link.)

type Dados = Record<string, unknown>

const nome = (dados: Dados, nomes: Map<string, string>) => {
  if (typeof dados.aluno_nome === 'string') return dados.aluno_nome
  if (typeof dados.aluno_id === 'string') return nomes.get(dados.aluno_id) ?? 'um aluno'
  return 'um aluno'
}

/** `nomes` resolve aluno_id => nome para avisos que só guardam o id. */
export function textoAviso(tipo: string, dadosJson: unknown, nomes: Map<string, string> = new Map()): string {
  const dados = (dadosJson && typeof dadosJson === 'object' ? dadosJson : {}) as Dados
  const aluno = nome(dados, nomes)
  switch (tipo) {
    case 'aluno_atribuido': return `Novo aluno: ${aluno}. Faça a anamnese dentro do prazo.`
    case 'aluno_sem_personal': return `Cadastro de ${aluno} ficou sem personal disponível.`
    case 'anamnese_atrasada': return `Anamnese de ${aluno} está atrasada.`
    case 'treino_vencendo': return `Treino de ${aluno} vence em breve.`
    case 'treino_vencido': return `Treino de ${aluno} venceu.`
    case 'aluno_reatribuido': return `${aluno} agora está com outro personal.`
    case 'pedido_ajuste': return `${aluno} pediu ajuste no treino.`
    case 'justificativa_contestada': return `Justificativa contestada: ${aluno} passou na catraca depois do vencimento.`
    default: return 'Novo aviso.'
  }
}

/** Para onde o aviso leva ao ser clicado. */
export function destinoAviso(dadosJson: unknown): string | null {
  const dados = (dadosJson && typeof dadosJson === 'object' ? dadosJson : {}) as Dados
  return typeof dados.aluno_id === 'string' ? `/alunos/${dados.aluno_id}` : null
}
