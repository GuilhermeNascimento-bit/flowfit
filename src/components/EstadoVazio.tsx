import type { ReactNode } from 'react'
import Anel from './Anel'

interface Props {
  titulo: string
  texto?: string
  /** "Tudo em dia": anel verde cheio com check, em vez da anilha vazia. */
  comemoracao?: boolean
  /** Ação opcional (ex.: limpar busca). */
  children?: ReactNode
}

/** Lista vazia com cara de produto: anilha vazia (nada aqui) ou anel cheio (tudo em dia). */
export default function EstadoVazio({ titulo, texto, comemoracao = false, children }: Props) {
  return (
    <div className={comemoracao ? 'estado estado-vazio comemoracao' : 'estado estado-vazio'} role="status">
      {comemoracao ? (
        <Anel fracao={1} tom="sucesso" tamanho={64} espessura={6}>
          <svg className="estado-check" width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Anel>
      ) : (
        <Anel fracao={0} tom="neutro" tamanho={56} espessura={6} />
      )}
      <p className="estado-titulo">{titulo}</p>
      {texto && <p className="estado-texto">{texto}</p>}
      {children}
    </div>
  )
}
