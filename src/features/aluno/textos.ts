// Textos que o aluno vê. Falam com ele em segunda pessoa e sem termos internos.
import { descreverVencimento, formatarData } from '../../lib/datas'

type Dados = Record<string, unknown>

export function textoAvisoAluno(tipo: string, dadosJson: unknown, agora: Date = new Date()): string {
  const dados = (dadosJson && typeof dadosJson === 'object' ? dadosJson : {}) as Dados
  const vence = typeof dados.vence_em === 'string' ? dados.vence_em : null
  switch (tipo) {
    case 'treino_novo':
      return vence ? `Seu treino novo está pronto. Vale até ${formatarData(vence)}.` : 'Seu treino novo está pronto.'
    case 'treino_vencendo':
      return vence ? `Seu treino ${descreverVencimento(vence, agora)}. Combine a renovação com seu personal.` : 'Seu treino vence em breve.'
    case 'treino_vencido':
      return 'Seu treino venceu. Procure seu personal para montar o próximo.'
    default:
      return 'Você tem um aviso novo.'
  }
}

export const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? nome

/** Iniciais para o avatar: primeira e última palavra ("Joana Lima" → "JL"). */
export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return '?'
  const primeira = partes[0] ?? ''
  const ultima = partes.length > 1 ? (partes[partes.length - 1] ?? '') : ''
  return (primeira.charAt(0) + ultima.charAt(0)).toUpperCase()
}
