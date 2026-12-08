import { useId, useRef, type KeyboardEvent } from 'react'

export interface OpcaoSegmentada<T extends string> {
  valor: T
  rotulo: string
}

interface Props<T extends string> {
  rotulo: string
  valor: T
  /** De 2 a 4 opções curtas. Mais que isso, use Escolha. */
  opcoes: OpcaoSegmentada<T>[]
  aoMudar(valor: T): void
  desabilitado?: boolean
  className?: string
}

/**
 * Botões segmentados (substitui radio do navegador): role="radiogroup" com role="radio".
 * Só a opção marcada entra no Tab; as setas trocam a escolha (como um radio nativo).
 */
export default function Segmentado<T extends string>({ rotulo, valor, opcoes, aoMudar, desabilitado = false, className }: Props<T>) {
  const id = useId()
  const botoes = useRef<(HTMLButtonElement | null)[]>([])
  const marcada = opcoes.findIndex((o) => o.valor === valor)
  // Nada marcado: a primeira opção recebe o Tab.
  const focavel = marcada >= 0 ? marcada : 0

  function ir(i: number) {
    const n = opcoes.length
    const alvo = ((i % n) + n) % n
    const opcao = opcoes[alvo]
    if (!opcao) return
    if (opcao.valor !== valor) aoMudar(opcao.valor)
    botoes.current[alvo]?.focus()
  }

  function tecla(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const mapa: Record<string, number | undefined> = {
      ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: opcoes.length - 1,
    }
    const destino = mapa[e.key]
    if (destino === undefined) return
    e.preventDefault()
    ir(destino)
  }

  return (
    <div className={['campo', className].filter(Boolean).join(' ')}>
      <span id={`${id}-rotulo`} className="campo-rotulo">{rotulo}</span>
      <div className="segmentado" role="radiogroup" aria-labelledby={`${id}-rotulo`} aria-disabled={desabilitado || undefined}>
        {opcoes.map((o, i) => {
          const ativo = o.valor === valor
          return (
            <button
              key={o.valor === '' ? '__vazio' : o.valor}
              ref={(el) => {
                botoes.current[i] = el
              }}
              type="button"
              role="radio"
              aria-checked={ativo}
              tabIndex={i === focavel ? 0 : -1}
              className="segmento"
              disabled={desabilitado}
              onClick={() => ir(i)}
              onKeyDown={(e) => tecla(e, i)}
            >
              {o.rotulo}
            </button>
          )
        })}
      </div>
    </div>
  )
}
