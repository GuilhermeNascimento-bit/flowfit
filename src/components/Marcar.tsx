import type { ReactNode } from 'react'

interface Props {
  marcado: boolean
  aoMudar(marcado: boolean): void
  /** Rótulo clicável (fica dentro do botão). */
  children: ReactNode
  desabilitado?: boolean
  /** Erro de validação: pinta a borda e avisa o leitor de tela. */
  invalido?: boolean
  /** id do texto de erro/dica ligado ao controle. */
  descritoPor?: string
  className?: string
}

/**
 * Caixa de marcar (substitui o checkbox do navegador): botão com role="checkbox".
 * Espaço alterna (comportamento nativo do botão); Enter é bloqueado, como num checkbox de verdade.
 * O rótulo inteiro é clicável.
 */
export default function Marcar({ marcado, aoMudar, children, desabilitado = false, invalido, descritoPor, className }: Props) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={marcado}
      aria-invalid={invalido || undefined}
      aria-describedby={descritoPor}
      disabled={desabilitado}
      className={['marcar', className].filter(Boolean).join(' ')}
      onClick={() => aoMudar(!marcado)}
      onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
    >
      <span className="marcar-caixa" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 24 24">
          <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="marcar-rotulo">{children}</span>
    </button>
  )
}
