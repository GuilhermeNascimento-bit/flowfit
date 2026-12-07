import { cloneElement, useId, type ReactElement } from 'react'

interface Props {
  rotulo: string
  erro?: string
  dica?: string
  opcional?: boolean
  /** Um único input/select/textarea. Recebe id e atributos de acessibilidade. */
  children: ReactElement<Record<string, unknown>>
}

/** Rótulo + controle + dica/erro, já ligados por id para leitores de tela. */
export default function Campo({ rotulo, erro, dica, opcional, children }: Props) {
  const id = useId()
  const idAjuda = `${id}-ajuda`
  const temAjuda = Boolean(erro || dica)

  return (
    <div className="campo">
      <label htmlFor={id}>
        {rotulo}
        {opcional && <span className="texto-suave"> (opcional)</span>}
      </label>
      {cloneElement(children, {
        id,
        'aria-invalid': erro ? true : undefined,
        'aria-describedby': temAjuda ? idAjuda : undefined,
      })}
      {erro ? (
        <span id={idAjuda} className="campo-erro">{erro}</span>
      ) : dica ? (
        <span id={idAjuda} className="campo-dica">{dica}</span>
      ) : null}
    </div>
  )
}
