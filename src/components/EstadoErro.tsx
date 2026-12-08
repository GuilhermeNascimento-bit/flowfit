import { useEffect, useState } from 'react'
import Carregando from './Carregando'

interface Props {
  mensagem: string
  titulo?: string
  /** Sem ele, não aparece o botão "Tentar de novo". */
  aoTentar?(): void
}

/** Erro de tela inteira: anilha rachada, o que aconteceu e como tentar de novo. */
export default function EstadoErro({ mensagem, titulo = 'Não deu para carregar', aoTentar }: Props) {
  const [tentando, setTentando] = useState(false)

  // Se carregar, este componente some; se falhar de novo, o botão volta depois de um instante.
  useEffect(() => {
    if (!tentando) return
    const espera = window.setTimeout(() => setTentando(false), 1500)
    return () => window.clearTimeout(espera)
  }, [tentando])

  function tentar() {
    if (!aoTentar) return
    setTentando(true)
    aoTentar()
  }

  return (
    <div className="estado estado-erro">
      <svg className="estado-icone" width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="26" fill="none" stroke="currentColor" strokeWidth="9" />
        <circle cx="32" cy="32" r="6" fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.6" />
        {/* Rachadura atravessando a anilha. */}
        <path className="estado-racha" d="M30 2l5 10-6 5 6 5" />
        <path className="estado-racha" d="M34 62l-5-9 6-5-5-5" />
      </svg>
      <div className="estado-corpo" role="alert">
        <h2 className="estado-titulo">{titulo}</h2>
        <p className="estado-texto">{mensagem}</p>
      </div>
      {aoTentar && (
        <button type="button" className="botao secundario" onClick={tentar} disabled={tentando}>
          {tentando ? <Carregando texto="Tentando de novo…" compacto /> : 'Tentar de novo'}
        </button>
      )}
    </div>
  )
}
