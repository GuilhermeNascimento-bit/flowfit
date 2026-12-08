/**
 * Carregamento discreto: três pontos que acendem uma vez (opacity, curto) e ficam.
 * Sem loop (Família Pulso); o texto e o role="status" dizem o que está acontecendo.
 */
export default function Carregando({ texto = 'Carregando…', compacto = false }: { texto?: string; compacto?: boolean }) {
  return (
    <span className={compacto ? 'carregando compacto' : 'carregando'} role="status" aria-live="polite">
      <span className="carregando-pontos" aria-hidden="true">
        <span className="carregando-ponto" />
        <span className="carregando-ponto" />
        <span className="carregando-ponto" />
      </span>
      <span className={compacto ? 'sr-only' : 'carregando-texto'}>{texto}</span>
    </span>
  )
}
