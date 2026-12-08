import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import Badge from './Badge'
import { EmBreveContexto } from './emBreveContexto'

const DURACAO_AVISO = 2000

/**
 * Provider do aviso "Em breve": caixa grafite discreta no centro inferior, sem alert nativo.
 * A região role="status" existe sempre, para o leitor de tela anunciar cada aviso.
 */
export function EmBreveProvider({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<{ texto: string; chave: number } | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const avisar = useCallback((rotulo?: string) => {
    window.clearTimeout(timer.current)
    // A chave nova remonta a caixa: reanima e reanuncia mesmo com o mesmo texto.
    setAviso((atual) => ({ texto: rotulo ? `${rotulo}: em breve` : 'Em breve', chave: (atual?.chave ?? 0) + 1 }))
    timer.current = window.setTimeout(() => setAviso(null), DURACAO_AVISO)
  }, [])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <EmBreveContexto.Provider value={avisar}>
      {children}
      <div className="p-aviso-area" role="status" aria-live="polite">
        {aviso && (
          <span key={aviso.chave} className="p-aviso">
            {aviso.texto}
          </span>
        )}
      </div>
    </EmBreveContexto.Provider>
  )
}

interface PropsBloco {
  children: ReactNode
  /** Nome do bloco para leitor de tela (ex.: "Personal externo"). */
  rotulo?: string
  className?: string
  style?: CSSProperties
}

/**
 * Envolve um bloco da referência que ainda não tem função no sistema:
 * fica idêntico, não interativo (inert), com um Badge "Em breve" no canto.
 * Repasse className/style quando o bloco precisa ocupar espaço no pai (ex.: flex: 1.25).
 */
export function BlocoEmBreve({ children, rotulo, className, style }: PropsBloco) {
  return (
    <div
      className={['p-bloco-em-breve', className].filter(Boolean).join(' ')}
      style={style}
      role="group"
      aria-label={rotulo ? `${rotulo} (em breve)` : 'Em breve'}
      aria-disabled="true"
    >
      <div className="p-bloco-em-breve-conteudo" inert>
        {children}
      </div>
      <Badge tom="grafite" tamanho="pequeno" className="p-bloco-em-breve-selo">
        Em breve
      </Badge>
    </div>
  )
}
