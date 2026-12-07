/** Logotipo: uma anilha com o ciclo quase completo, mais o nome. */
export default function Marca({ tamanho = 26 }: { tamanho?: number }) {
  return (
    <span className="marca">
      <svg width={tamanho} height={tamanho} viewBox="0 0 26 26" aria-hidden="true">
        <circle cx="13" cy="13" r="9.5" fill="none" stroke="var(--anilha-trilho)" strokeWidth="5" />
        <circle
          cx="13" cy="13" r="9.5" fill="none" stroke="var(--anilha-amarela)" strokeWidth="5"
          strokeDasharray="44.8 59.7" strokeLinecap="round" transform="rotate(-90 13 13)"
        />
      </svg>
      <span className="marca-nome">Flowfit</span>
    </span>
  )
}
