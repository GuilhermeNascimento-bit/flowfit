// Iniciais do avatar: primeira letra do primeiro e do último nome ("Ana Lima" → "AL").
export function gerarIniciais(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean)
  const primeira = partes.at(0)?.charAt(0) ?? ''
  const ultima = partes.length > 1 ? (partes.at(-1)?.charAt(0) ?? '') : ''
  return (primeira + ultima).toLocaleUpperCase('pt-BR')
}
