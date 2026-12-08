import { gerarIniciais } from './iniciais'

/**
 * Avatar redondo com iniciais (referência: "AL", "RS", "CD").
 * Decorativo por padrão (o nome costuma estar ao lado); senão vira uma imagem com o nome.
 */
interface Props {
  nome?: string
  iniciais?: string
  tamanho?: 44 | 40 | 36
  tom?: 'branco' | 'accent' | 'areia'
  decorativo?: boolean
  className?: string
}

export default function Avatar({ nome = '', iniciais, tamanho = 44, tom = 'areia', decorativo = true, className }: Props) {
  const texto = iniciais ?? gerarIniciais(nome)
  const classes = ['p-avatar', `p-avatar-${tamanho}`, `p-avatar-${tom}`, className].filter(Boolean).join(' ')
  const acessivel = decorativo || !nome ? { 'aria-hidden': true as const } : { role: 'img' as const, 'aria-label': nome }
  return (
    <span className={classes} {...acessivel}>
      {texto}
    </span>
  )
}
