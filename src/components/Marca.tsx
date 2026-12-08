/**
 * Logotipo da Família Pulso: quadrado arredondado na cor do perfil com uma onda grafite,
 * seguido de "flow" (grafite) e "fit" (cor do perfil). As cores vêm do CSS (.marca-*).
 * Para leitores de tela é uma imagem só, chamada "Flowfit".
 */
export default function Marca({ tamanho = 26 }: { tamanho?: number }) {
  return (
    <span className="marca" role="img" aria-label="Flowfit">
      <svg width={tamanho} height={tamanho} viewBox="0 0 26 26" aria-hidden="true" focusable="false">
        <rect className="marca-fundo" x="0" y="0" width="26" height="26" rx="7" />
        <path
          className="marca-onda"
          d="M5 14.5c2.2 0 2.2-5 4.4-5s2.2 7 4.4 7 2.2-7 4.4-7 2.2 5 3.8 5"
          fill="none"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="marca-nome" aria-hidden="true">
        <span className="marca-flow">flow</span>
        <span className="marca-fit">fit</span>
      </span>
    </span>
  )
}
