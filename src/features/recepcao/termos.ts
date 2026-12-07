// Textos do termo de consentimento, por versão.
// A versão aceita é gravada no aluno (academia.versao_termo_atual no momento do cadastro).
// Mudou o texto? Crie uma versão nova aqui e atualize a academia; nunca edite uma versão antiga.

export const TERMOS: Record<string, string> = {
  v1: `Autorizo a academia a registrar meus dados de contato e as informações de saúde que eu fornecer \
(pré-anamnese e anamnese), com a finalidade exclusiva de montar e acompanhar meu treino. \
Os dados de saúde serão acessados apenas pelo meu personal trainer responsável e pela gerência, \
e todo acesso fica registrado. Posso pedir a qualquer momento a consulta, a correção ou a exclusão \
dos meus dados, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018).`,
}

// Biometria facial (catraca virtual de demonstração). Consentimento à parte, específico e opcional:
// biometria é dado sensível (LGPD art. 11) e o aluno pode entrar sem ela.
export const TERMO_BIOMETRIA = {
  versao: 'biometria-v1',
  texto: `Autorizo a academia a guardar um código numérico gerado a partir do meu rosto (não a foto), com a finalidade exclusiva de liberar minha entrada pela catraca. A comparação é feita no sistema da academia e cada uso fica registrado. É opcional: posso entrar sem biometria e pedir a exclusão a qualquer momento.`,
}
