// Formulário de cadastro da recepção: validação e montagem do que vai para a RPC.
// Regra de ouro: nada de saúde vai para a tabela `aluno`; tudo isso é pré-anamnese.

export const OBJETIVOS = {
  emagrecimento: 'Emagrecimento',
  hipertrofia: 'Ganho de massa',
  condicionamento: 'Condicionamento físico',
  saude: 'Saúde e qualidade de vida',
  reabilitacao: 'Reabilitação',
  outro: 'Outro',
} as const

export const EXPERIENCIAS = {
  nunca: 'Nunca treinou',
  iniciante: 'Menos de 6 meses',
  intermediario: '6 meses a 2 anos',
  avancado: 'Mais de 2 anos',
} as const

export const CONDICOES = {
  hipertensao: 'Pressão alta',
  diabetes: 'Diabetes',
  cardiaca: 'Problema cardíaco',
  respiratoria: 'Asma / problema respiratório',
  gestante: 'Gestante',
} as const

export type Condicao = keyof typeof CONDICOES

export interface FormCadastro {
  codigo: string
  nome: string
  telefone: string
  email: string
  objetivo: keyof typeof OBJETIVOS | ''
  experiencia: keyof typeof EXPERIENCIAS | ''
  condicoes: Condicao[]
  doresLesoes: string
  medicamentos: string
  observacoes: string
  aceitouTermo: boolean
}

export const FORM_VAZIO: FormCadastro = {
  codigo: '',
  nome: '',
  telefone: '',
  email: '',
  objetivo: '',
  experiencia: '',
  condicoes: [],
  doresLesoes: '',
  medicamentos: '',
  observacoes: '',
  aceitouTermo: false,
}

export type ErrosForm = Partial<Record<keyof FormCadastro, string>>

/** Só os dígitos. Aceita DDD com ou sem +55. */
export function normalizarTelefone(telefone: string) {
  const digitos = telefone.replace(/\D/g, '')
  return digitos.length > 11 && digitos.startsWith('55') ? digitos.slice(2) : digitos
}

export function validarCadastro(f: FormCadastro): ErrosForm {
  const erros: ErrosForm = {}
  if (!f.codigo.trim()) erros.codigo = 'Informe o código do aluno no sistema da academia.'
  if (f.nome.trim().length < 3) erros.nome = 'Informe o nome completo.'
  if (f.telefone.trim()) {
    const n = normalizarTelefone(f.telefone).length
    if (n < 10 || n > 11) erros.telefone = 'Telefone com DDD, ex.: (11) 99999-0000.'
  }
  if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) {
    erros.email = 'E-mail inválido.'
  }
  if (!f.objetivo) erros.objetivo = 'Escolha o objetivo.'
  if (!f.aceitouTermo) erros.aceitouTermo = 'O aluno precisa aceitar o termo para ser cadastrado.'
  return erros
}

/** Pré-anamnese só com o que foi preenchido. */
export function montarPreAnamnese(f: FormCadastro) {
  const pre: Record<string, string | string[]> = {}
  if (f.objetivo) pre.objetivo = f.objetivo
  if (f.experiencia) pre.experiencia = f.experiencia
  if (f.condicoes.length > 0) pre.condicoes = [...f.condicoes].sort()
  if (f.doresLesoes.trim()) pre.dores_lesoes = f.doresLesoes.trim()
  if (f.medicamentos.trim()) pre.medicamentos = f.medicamentos.trim()
  if (f.observacoes.trim()) pre.observacoes = f.observacoes.trim()
  return pre
}

/**
 * Argumentos da RPC cadastrar_aluno. Campos opcionais vazios vão como '' (a RPC grava null).
 * `versaoTermo` é a versão do texto que a tela mostrou: a RPC recusa se não for a vigente.
 */
export function montarArgsCadastro(f: FormCadastro, versaoTermo: string) {
  return {
    p_codigo_externo: f.codigo.trim(),
    p_nome: f.nome.trim().replace(/\s+/g, ' '),
    p_telefone: f.telefone.trim() ? normalizarTelefone(f.telefone) : '',
    p_email: f.email.trim().toLowerCase(),
    p_pre_anamnese: montarPreAnamnese(f),
    p_aceitou_termo: f.aceitouTermo,
    p_versao_termo: versaoTermo,
  }
}
