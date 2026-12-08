/**
 * Logo da Família Pulso (cópia de docs/flowfit-referencia): quadrado na cor do perfil com a onda,
 * seguido de "flow" e "fit". As cores vêm do pulso.css (.p-logo-*), inclusive as exceções
 * sem perfil (accent Grafite) e sobre fundo grafite (lateral).
 */
type TamanhoLogo = 56 | 40 | 36

// Raio do quadrado (no viewBox 56) por tamanho, como na referência.
const RAIO: Record<TamanhoLogo, number> = { 56: 18, 40: 13, 36: 12 }

interface Props {
  tamanho?: TamanhoLogo
  sobreEscuro?: boolean
  className?: string
}

export default function Logo({ tamanho = 36, sobreEscuro = false, className }: Props) {
  const classes = ['p-logo', `p-logo-${tamanho}`, sobreEscuro && 'p-logo-escuro', className].filter(Boolean).join(' ')
  return (
    <span className={classes} role="img" aria-label="Flowfit">
      <svg width={tamanho} height={tamanho} viewBox="0 0 56 56" aria-hidden="true" focusable="false">
        <rect className="p-logo-quadrado" width="56" height="56" rx={RAIO[tamanho]} />
        <path className="p-logo-onda" d="M13 36 C 21 18, 29 46, 43 20" fill="none" strokeWidth="6" strokeLinecap="round" />
      </svg>
      <span className="p-logo-texto" aria-hidden="true">
        <span className="p-logo-flow">flow</span>
        <span className="p-logo-fit">fit</span>
      </span>
    </span>
  )
}
