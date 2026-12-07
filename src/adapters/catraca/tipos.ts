// Contrato de qualquer fonte de acessos da catraca (CSV hoje; API do EVO ou webhook depois).
// A tela e a RPC `importar_acessos` só conhecem este formato.

/** Uma passagem na catraca. data_hora em ISO 8601; sem fuso = horário de São Paulo. */
export interface LinhaAcesso {
  codigo_aluno: string
  data_hora: string
}

export interface LinhaIgnorada {
  linha: number
  motivo: string
}

export interface LeituraCatraca {
  linhas: LinhaAcesso[]
  ignoradas: LinhaIgnorada[]
}

export interface AdaptadorCatraca {
  nome: string
  ler(entrada: string): LeituraCatraca
}
