import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'

export interface OpcaoEscolha<T extends string> {
  valor: T
  rotulo: string
}

interface Props<T extends string> {
  rotulo: string
  valor: T | ''
  opcoes: OpcaoEscolha<T>[]
  aoMudar(valor: T): void
  placeholder?: string
  desabilitado?: boolean
  erro?: string
  dica?: string
  opcional?: boolean
  className?: string
}

/** Tira acentos e caixa para a busca por letra ("e" acha "Emagrecimento" e "É…"). */
const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * Lista de escolha (substitui o select nativo do navegador).
 * Botão com aria-haspopup="listbox"; ao abrir, o foco vai para a lista (aria-activedescendant).
 * Teclado: setas, Home/End, Enter/Espaço escolhem, Esc fecha, digitar letras busca.
 */
export default function Escolha<T extends string>({
  rotulo, valor, opcoes, aoMudar, placeholder = 'Selecione…', desabilitado = false, erro, dica, opcional, className,
}: Props<T>) {
  const id = useId()
  const idRotulo = `${id}-rotulo`
  const idBotao = `${id}-botao`
  const idLista = `${id}-lista`
  const idAjuda = `${id}-ajuda`
  const idOpcao = (i: number) => `${id}-opcao-${i}`

  const [aberto, setAberto] = useState(false)
  const [ativo, setAtivo] = useState(0)
  const [acima, setAcima] = useState(false)
  const raizRef = useRef<HTMLDivElement>(null)
  const botaoRef = useRef<HTMLButtonElement>(null)
  const listaRef = useRef<HTMLUListElement>(null)
  const busca = useRef({ texto: '', ate: 0 })

  const indiceAtual = opcoes.findIndex((o) => o.valor === valor)
  const selecionada = indiceAtual >= 0 ? opcoes[indiceAtual] : undefined

  // Aberta: foco na lista e fecha ao clicar fora.
  useEffect(() => {
    if (!aberto) return
    listaRef.current?.focus({ preventScroll: true })
    function fora(e: PointerEvent) {
      if (raizRef.current && !raizRef.current.contains(e.target as Node)) setAberto(false)
    }
    document.addEventListener('pointerdown', fora)
    return () => document.removeEventListener('pointerdown', fora)
  }, [aberto])

  // A opção destacada sempre visível dentro da lista.
  useEffect(() => {
    if (!aberto) return
    document.getElementById(`${id}-opcao-${ativo}`)?.scrollIntoView({ block: 'nearest' })
  }, [aberto, ativo, id])

  function abrir(destaque = indiceAtual >= 0 ? indiceAtual : 0) {
    if (desabilitado || opcoes.length === 0) return
    // Abre para cima quando falta espaço embaixo (ex.: campo no fim da tela do celular).
    const caixa = botaoRef.current?.getBoundingClientRect()
    if (caixa) {
      const embaixo = window.innerHeight - caixa.bottom
      setAcima(embaixo < 280 && caixa.top > embaixo)
    }
    setAtivo(Math.min(Math.max(destaque, 0), opcoes.length - 1))
    setAberto(true)
  }

  function fechar(focarBotao = true) {
    setAberto(false)
    if (focarBotao) botaoRef.current?.focus()
  }

  function escolher(i: number) {
    const opcao = opcoes[i]
    if (!opcao) return
    if (opcao.valor !== valor) aoMudar(opcao.valor)
    fechar()
  }

  /** Busca por letra: acumula o que foi digitado em menos de 0,5 s. */
  // `agora` vem do timeStamp do evento de teclado (função pura, sem relógio no render).
  function buscarPorLetra(tecla: string, aPartirDe: number, agora: number): number {
    const b = busca.current
    b.texto = agora > b.ate ? tecla : b.texto + tecla
    b.ate = agora + 500
    const alvo = normalizar(b.texto)
    const n = opcoes.length
    // Mesma letra repetida: passa para a próxima opção que começa com ela.
    const inicio = b.texto.length === 1 ? aPartirDe + 1 : aPartirDe
    for (let k = 0; k < n; k++) {
      const i = (inicio + k) % n
      const opcao = opcoes[i]
      if (opcao && normalizar(opcao.rotulo).startsWith(alvo)) return i
    }
    return -1
  }

  const ehLetra = (e: KeyboardEvent) => e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey

  function teclaBotao(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      abrir()
    } else if (ehLetra(e)) {
      const i = buscarPorLetra(e.key, indiceAtual, e.timeStamp)
      if (i >= 0) {
        e.preventDefault()
        abrir(i)
      }
    }
  }

  function teclaLista(e: KeyboardEvent<HTMLUListElement>) {
    const ultimo = opcoes.length - 1
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setAtivo((a) => Math.min(a + 1, ultimo))
        break
      case 'ArrowUp':
        e.preventDefault()
        setAtivo((a) => Math.max(a - 1, 0))
        break
      case 'Home':
      case 'PageUp':
        e.preventDefault()
        setAtivo(0)
        break
      case 'End':
      case 'PageDown':
        e.preventDefault()
        setAtivo(ultimo)
        break
      case 'Enter':
      case ' ':
        e.preventDefault()
        escolher(ativo)
        break
      case 'Escape':
        e.preventDefault()
        fechar()
        break
      case 'Tab':
        fechar(false)
        break
      default:
        if (ehLetra(e)) {
          const i = buscarPorLetra(e.key, ativo, e.timeStamp)
          if (i >= 0) setAtivo(i)
        }
    }
  }

  const classes = ['campo', 'escolha', aberto && 'aberta', acima && 'acima', className].filter(Boolean).join(' ')

  return (
    <div className={classes} ref={raizRef}>
      <span id={idRotulo} className="campo-rotulo" onClick={() => botaoRef.current?.focus()}>
        {rotulo}
        {opcional && <span className="texto-suave"> (opcional)</span>}
      </span>
      <div className="escolha-ancora">
        <button
          ref={botaoRef}
          id={idBotao}
          type="button"
          className="escolha-botao"
          aria-haspopup="listbox"
          aria-expanded={aberto}
          aria-controls={aberto ? idLista : undefined}
          aria-labelledby={`${idRotulo} ${idBotao}`}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro || dica ? idAjuda : undefined}
          disabled={desabilitado}
          onClick={() => (aberto ? fechar() : abrir())}
          onKeyDown={teclaBotao}
        >
          <span className={selecionada ? 'escolha-valor' : 'escolha-valor escolha-placeholder'}>
            {selecionada ? selecionada.rotulo : placeholder}
          </span>
          <svg className="escolha-seta" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        {aberto && (
          <ul
            ref={listaRef}
            id={idLista}
            className="escolha-lista"
            role="listbox"
            tabIndex={-1}
            aria-labelledby={idRotulo}
            aria-activedescendant={idOpcao(ativo)}
            onKeyDown={teclaLista}
            onBlur={(e) => {
              if (!raizRef.current?.contains(e.relatedTarget as Node | null)) setAberto(false)
            }}
          >
            {opcoes.map((o, i) => (
              <li
                key={o.valor === '' ? '__vazio' : o.valor}
                id={idOpcao(i)}
                role="option"
                aria-selected={o.valor === valor}
                className={i === ativo ? 'escolha-opcao ativa' : 'escolha-opcao'}
                style={{ '--i': Math.min(i, 8) } as CSSProperties}
                onPointerMove={() => i !== ativo && setAtivo(i)}
                onClick={() => escolher(i)}
              >
                <span>{o.rotulo}</span>
                <svg className="escolha-check" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </li>
            ))}
          </ul>
        )}
      </div>

      {erro ? (
        <span id={idAjuda} className="campo-erro">{erro}</span>
      ) : dica ? (
        <span id={idAjuda} className="campo-dica">{dica}</span>
      ) : null}
    </div>
  )
}
