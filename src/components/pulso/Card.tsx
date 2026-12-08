import type { HTMLAttributes, ReactNode } from 'react'

/**
 * Card da referência. Tons: branco (borda #E4DFD7) ou grafite (sem borda, foco branco).
 * Tamanhos = padding/raio/gap exatos de cada card dos HTMLs (ver pulso.css).
 */
export type TomCard = 'branco' | 'grafite'
export type TamanhoCard = 'padrao' | 'lista' | 'kpi' | 'kpi-pc' | 'destaque' | 'secao'

interface Props extends HTMLAttributes<HTMLElement> {
  tom?: TomCard
  tamanho?: TamanhoCard
  as?: 'div' | 'section' | 'article'
  /** Conteúdo em linha (ex.: card do personal: avatar + nome + botão). */
  linha?: boolean
  children?: ReactNode
}

export default function Card({ tom = 'branco', tamanho = 'padrao', as: Tag = 'div', linha = false, className, children, ...resto }: Props) {
  const classes = [
    'p-card',
    `p-card-${tom}`,
    `p-card-${tamanho}`,
    tom === 'grafite' && 'p-escuro',
    linha && 'p-card-linha',
    className,
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <Tag {...resto} className={classes}>
      {children}
    </Tag>
  )
}
