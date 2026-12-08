import { useId, type ChangeEvent, type KeyboardEvent } from 'react'

interface Props {
  rotulo: string
  /** NaN = campo vazio (o formulário valida depois). */
  valor: number
  aoMudar(valor: number): void
  min?: number
  max?: number
  passo?: number
  erro?: string
  dica?: string
  /** Unidade mostrada ao lado do número, ex.: "dias". */
  unidade?: string
  desabilitado?: boolean
}

/**
 * Número com botões − e + (substitui o input number e suas setinhas).
 * O campo é texto com teclado numérico; setas ↑/↓ também ajustam (role="spinbutton").
 */
export default function CampoNumero({ rotulo, valor, aoMudar, min, max, passo = 1, erro, dica, unidade, desabilitado = false }: Props) {
  const id = useId()
  const idAjuda = `${id}-ajuda`
  const vazio = Number.isNaN(valor)

  const limitar = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n))
  const podeMenos = !desabilitado && (vazio || min === undefined || valor > min)
  const podeMais = !desabilitado && (vazio || max === undefined || valor < max)

  function somar(delta: number) {
    const base = vazio ? (min ?? 0) : valor
    aoMudar(limitar(vazio ? base : base + delta))
  }

  function digitar(e: ChangeEvent<HTMLInputElement>) {
    const aceitaNegativo = min === undefined || min < 0
    const limpo = e.target.value.replace(aceitaNegativo ? /[^\d-]|(?!^)-/g : /\D/g, '')
    aoMudar(limpo === '' || limpo === '-' ? Number.NaN : Number(limpo))
  }

  function tecla(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowUp') { e.preventDefault(); somar(passo) }
    else if (e.key === 'ArrowDown') { e.preventDefault(); somar(-passo) }
    else if (e.key === 'Home' && min !== undefined) { e.preventDefault(); aoMudar(min) }
    else if (e.key === 'End' && max !== undefined) { e.preventDefault(); aoMudar(max) }
  }

  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <div className={desabilitado ? 'numero-campo desabilitado' : 'numero-campo'} data-invalido={erro ? true : undefined}>
        <button type="button" className="numero-botao" aria-label={`Diminuir ${rotulo}`} disabled={!podeMenos}
          onClick={() => somar(-passo)}>
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 12h12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        </button>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          role="spinbutton"
          aria-valuenow={vazio ? undefined : valor}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro || dica ? idAjuda : undefined}
          disabled={desabilitado}
          value={vazio ? '' : String(valor)}
          onChange={digitar}
          onKeyDown={tecla}
        />
        {unidade && <span className="numero-unidade" aria-hidden="true">{unidade}</span>}
        <button type="button" className="numero-botao" aria-label={`Aumentar ${rotulo}`} disabled={!podeMais}
          onClick={() => somar(passo)}>
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 12h12M12 6v12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      {erro ? (
        <span id={idAjuda} className="campo-erro">{erro}</span>
      ) : dica ? (
        <span id={idAjuda} className="campo-dica">{dica}</span>
      ) : null}
    </div>
  )
}
