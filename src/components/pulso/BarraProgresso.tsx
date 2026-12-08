/**
 * Barra de progresso da referência: trilho #E4DFD7 e preenchimento chapado.
 * Com `rotulo` é um progressbar acessível; sem ele é decorativa (o número já está ao lado).
 */
interface Props {
  /** De 0 a 1. */
  fracao: number
  espessura?: 8 | 6
  tom?: 'accent' | 'grafite'
  rotulo?: string
  className?: string
}

export default function BarraProgresso({ fracao, espessura = 8, tom = 'accent', rotulo, className }: Props) {
  const valor = Math.min(1, Math.max(0, Number.isFinite(fracao) ? fracao : 0))
  const porcento = Math.round(valor * 100)
  const classes = ['p-barra', `p-barra-${espessura}`, `p-barra-${tom}`, className].filter(Boolean).join(' ')
  const acessivel = rotulo
    ? { role: 'progressbar' as const, 'aria-label': rotulo, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': porcento }
    : { 'aria-hidden': true as const }
  return (
    <div className={classes} {...acessivel}>
      <div className="p-barra-preenchimento" style={{ width: `${valor * 100}%` }} />
    </div>
  )
}
