import type { AnchorHTMLAttributes, ButtonHTMLAttributes, MouseEvent, ReactNode } from 'react'
import { Link } from 'react-router'
import Icone, { type NomeIcone } from './Icone'

/**
 * Botão da referência (docs/flowfit-referencia). Tamanhos = valores exatos dos HTMLs:
 * grande (14px 24px) · bloco (dentro do card grafite) · bloco-pc · pequeno ("Mensagem")
 * linha (fila da recepção) · alto ("Novo aluno") · medio ("Ler QR").
 * Com `para`, vira um Link do react-router com o mesmo visual.
 */
export type VarianteBotao = 'principal' | 'secundario'
export type TamanhoBotao = 'grande' | 'bloco' | 'bloco-pc' | 'pequeno' | 'linha' | 'alto' | 'medio'

interface Comum {
  variante?: VarianteBotao
  tamanho?: TamanhoBotao
  icone?: NomeIcone
  larguraTotal?: boolean
  className?: string
  children?: ReactNode
}

type PropsBotao = Comum & ButtonHTMLAttributes<HTMLButtonElement> & { para?: undefined }
type PropsLink = Comum & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { para: string; desativado?: boolean }

export type PropsBotaoPulso = PropsBotao | PropsLink

function montarClasse({ variante = 'principal', tamanho = 'grande', larguraTotal, className }: Comum) {
  return ['p-botao', `p-botao-${variante}`, `p-botao-${tamanho}`, larguraTotal && 'p-botao-total', className]
    .filter(Boolean)
    .join(' ')
}

export default function Botao(props: PropsBotaoPulso) {
  if (props.para !== undefined) return <BotaoLink {...props} />
  return <BotaoNormal {...props} />
}

function BotaoNormal({ variante, tamanho, icone, larguraTotal, className, children, type = 'button', ...resto }: PropsBotao) {
  return (
    <button {...resto} type={type} className={montarClasse({ variante, tamanho, larguraTotal, className })}>
      {icone && <Icone nome={icone} tamanho={20} />}
      {children}
    </button>
  )
}

function BotaoLink({ variante, tamanho, icone, larguraTotal, className, children, para, desativado, onClick, ...resto }: PropsLink) {
  // Link desativado: continua no Tab (aria-disabled), mas não navega.
  function aoClicar(e: MouseEvent<HTMLAnchorElement>) {
    if (desativado) {
      e.preventDefault()
      return
    }
    onClick?.(e)
  }
  return (
    <Link
      {...resto}
      to={para}
      className={montarClasse({ variante, tamanho, larguraTotal, className })}
      aria-disabled={desativado || undefined}
      onClick={aoClicar}
    >
      {icone && <Icone nome={icone} tamanho={20} />}
      {children}
    </Link>
  )
}
