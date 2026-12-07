// Datas: o banco guarda UTC; a tela sempre mostra o horário de São Paulo.
export const FUSO = 'America/Sao_Paulo'

const formatoData = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric' })
const formatoDataHora = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
})
const formatoDia = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' })

export const formatarData = (iso: string | Date) => formatoData.format(new Date(iso))

const formatoExtenso = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, weekday: 'long', day: 'numeric', month: 'long' })
/** "segunda-feira, 7 de dezembro" */
export const formatarDiaExtenso = (d: string | Date) => formatoExtenso.format(new Date(d))
export const formatarDataHora = (iso: string | Date) => formatoDataHora.format(new Date(iso)).replace(',', '')

const formatoHora = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit', second: '2-digit' })
/** "18:42:05" no horário de São Paulo. */
export const formatarHora = (iso: string | Date) => formatoHora.format(new Date(iso))

/** Dia do calendário em São Paulo, como número de dias desde 1970 (para comparar datas sem horário). */
function diaEmSaoPaulo(d: Date) {
  const [ano, mes, dia] = formatoDia.format(d).split('-').map(Number) as [number, number, number]
  return Date.UTC(ano, mes - 1, dia) / 86_400_000
}

/** Quantos dias de calendário (em São Paulo) faltam até `alvo`. Negativo = já passou. */
export function diasAte(alvo: string | Date, agora: Date = new Date()) {
  return diaEmSaoPaulo(new Date(alvo)) - diaEmSaoPaulo(agora)
}

const formatoDiaMes = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit' })

/** Quando algo aconteceu, curto: "agora", "há 5 min", "há 3 h", "ontem", "há 4 dias", "02/11". */
export function descreverQuando(iso: string | Date, agora: Date = new Date()) {
  const minutos = Math.floor((agora.getTime() - new Date(iso).getTime()) / 60_000)
  if (minutos < 1) return 'agora'
  if (minutos < 60) return `há ${minutos} min`
  const dias = -diasAte(iso, agora)
  if (dias === 0) return `há ${Math.floor(minutos / 60)} h`
  if (dias === 1) return 'ontem'
  if (dias < 7) return `há ${dias} dias`
  return formatoDiaMes.format(new Date(iso))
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
