import type { ReactNode } from 'react'

/** Etiqueta em pílula da referência ("Vencido", "Anamnese", "3 dias", "Sugerido"). */
export type TomBadge = 'grafite' | 'sol-claro' | 'menta-claro' | 'coral-claro' | 'accent'

interface Props {
  tom?: TomBadge
  tamanho?: 'normal' | 'pequeno'
  className?: string
  children: ReactNode
}

export default function Badge({ tom = 'grafite', tamanho = 'normal', className, children }: Props) {
  const classes = ['p-badge', `p-badge-${tom}`, tamanho === 'pequeno' && 'p-badge-pequeno', className].filter(Boolean).join(' ')
  return <span className={classes}>{children}</span>
}
