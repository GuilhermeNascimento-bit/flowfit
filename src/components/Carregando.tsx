/** Carregamento: anilhas entrando na barra, uma de cada vez, e saindo. */
export default function Carregando({ texto = 'Carregando…', compacto = false }: { texto?: string; compacto?: boolean }) {
  return (
    <span className={compacto ? 'carregando compacto' : 'carregando'} role="status" aria-live="polite">
      <span className="carregando-barra" aria-hidden="true">
        <span className="carregando-eixo" />
        <span className="carregando-anilha a1" />
        <span className="carregando-anilha a2" />
        <span className="carregando-anilha a3" />
        <span className="carregando-anilha a4" />
      </span>
      <span className={compacto ? 'sr-only' : 'carregando-texto'}>{texto}</span>
    </span>
  )
}
