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
