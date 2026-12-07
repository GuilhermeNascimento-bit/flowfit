// Datas: o banco guarda UTC; a tela sempre mostra o horário de São Paulo.
export const FUSO = 'America/Sao_Paulo'

const formatoData = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric' })
const formatoDataHora = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
})
const formatoDia = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' })

export const formatarData = (iso: string | Date) => formatoData.format(new Date(iso))
export const formatarDataHora = (iso: string | Date) => formatoDataHora.format(new Date(iso)).replace(',', '')

/** Dia do calendário em São Paulo, como número de dias desde 1970 (para comparar datas sem horário). */
function diaEmSaoPaulo(d: Date) {
  const [ano, mes, dia] = formatoDia.format(d).split('-').map(Number) as [number, number, number]
  return Date.UTC(ano, mes - 1, dia) / 86_400_000
}

/** Quantos dias de calendário (em São Paulo) faltam até `alvo`. Negativo = já passou. */
export function diasAte(alvo: string | Date, agora: Date = new Date()) {
  return diaEmSaoPaulo(new Date(alvo)) - diaEmSaoPaulo(agora)
}

/** "vence hoje", "vence em 3 dias", "venceu há 2 dias"... */
export function descreverVencimento(venceEm: string | Date, agora: Date = new Date()) {
  const d = diasAte(venceEm, agora)
  if (d === 0) return new Date(venceEm) <= agora ? 'venceu hoje' : 'vence hoje'
  if (d === 1) return 'vence amanhã'
  if (d > 1) return `vence em ${d} dias`
  if (d === -1) return 'venceu ontem'
  return `venceu há ${-d} dias`
}
