// Traduz erros do Supabase/RPCs para mensagens em pt-BR para a tela.
// As RPCs levantam códigos curtos (ex.: 'sem_permissao'); aqui viram texto.

const MENSAGENS: Record<string, string> = {
  sem_permissao: 'Você não tem permissão para fazer isso.',
  usuario_nao_autorizado: 'Seu acesso está desativado. Fale com o gerente da academia.',
  consentimento_obrigatorio: 'O aluno precisa aceitar o termo de consentimento.',
  codigo_aluno_duplicado: 'Já existe um aluno com esse código na academia.',
  pre_anamnese_invalida: 'Pré-anamnese inválida.',
  dados_anamnese_invalidos: 'Preencha a anamnese antes de salvar.',
  modo_invalido: 'Operação inválida.',
  conteudo_treino_invalido: 'O treino precisa ter ao menos um exercício.',
  sem_treino_ativo: 'Este aluno ainda não tem treino ativo.',
  treino_nao_ativo: 'Este treino já foi substituído por outro.',
  treino_nao_vencido: 'Este treino ainda não venceu.',
  treino_ja_justificado: 'Este treino já tem justificativa.',
  linhas_invalidas: 'Arquivo inválido.',
  arquivo_grande_demais: 'Arquivo grande demais (máximo de 50 mil linhas).',
  token_invalido: 'Link inválido ou expirado. Peça um novo ao seu personal.',
  mensagem_invalida: 'Escreva uma mensagem de até 1000 caracteres.',
  limite_pedidos_abertos: 'Você já tem 3 pedidos em aberto. Aguarde o personal responder.',
  vetor_invalido: 'Leitura do rosto inválida. Tente capturar de novo.',
  aluno_nao_encontrado: 'Aluno não encontrado nesta academia.',
  personal_invalido: 'Escolha um personal ativo desta academia.',
  nenhum_personal_disponivel: 'Não há outro personal disponível para receber os alunos.',
  personal_indisponivel: 'Este personal está indisponível. Escolha um personal disponível.',
  liberacao_nao_encontrada: 'Essa liberação não existe mais. Coloque o rosto de novo.',
  data_hora_invalida: 'Data e hora inválidas no arquivo.',
  termo_desatualizado: 'O termo mudou enquanto a tela estava aberta. Recarregue a página e peça o aceite de novo.',
  'Invalid login credentials': 'E-mail ou senha incorretos.',
  'Email not confirmed': 'E-mail ainda não confirmado.',
}

export const MENSAGEM_PADRAO = 'Algo deu errado. Tente de novo.'
export const MENSAGEM_SEM_CONEXAO = 'Sem conexão com o servidor. Verifique sua internet.'

export function mensagemDeErro(erro: unknown): string {
  if (erro == null) return MENSAGEM_PADRAO
  const texto =
    typeof erro === 'string'
      ? erro
      : typeof erro === 'object' && 'message' in erro && typeof erro.message === 'string'
        ? erro.message
        : ''

  // hasOwn: "constructor", "toString" etc. não podem virar mensagem.
  if (Object.hasOwn(MENSAGENS, texto)) return MENSAGENS[texto] as string
  if (/failed to fetch|networkerror|fetch failed/i.test(texto)) return MENSAGEM_SEM_CONEXAO
  return MENSAGEM_PADRAO
}
