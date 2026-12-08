import { useEffect, useRef, useState } from 'react'
import { mensagemDeErro } from '../../lib/erros'
import { supabase } from '../../lib/supabase'
import { linkWhatsApp } from './link'

interface Props {
  alunoId: string
  alunoNome: string
  telefone: string | null
}

export default function SecaoLink({ alunoId, alunoNome, telefone }: Props) {
  const [url, setUrl] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [confirmarRevogar, setConfirmarRevogar] = useState(false)
  const confirmarRef = useRef<HTMLButtonElement>(null)
  const revogarRef = useRef<HTMLButtonElement>(null)

  // O botão clicado some ao pedir confirmação: o foco vai para o "Confirmar" (teclado não se perde).
  useEffect(() => {
    if (confirmarRevogar) confirmarRef.current?.focus()
  }, [confirmarRevogar])

  function cancelarRevogar() {
    setConfirmarRevogar(false)
    requestAnimationFrame(() => revogarRef.current?.focus())
  }

  async function gerar() {
    setErro(null)
    setAviso(null)
    setOcupado(true)
    try {
      const { data, error } = await supabase.rpc('gerar_token_aluno', { p_aluno_id: alunoId })
      if (error) throw error
      setUrl(`${window.location.origin}/t/${data}`)
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setOcupado(false)
    }
  }

  // Confirmação em duas etapas na própria tela (mesmo padrão de "Apagar rosto" na biometria).
  async function revogar() {
    setErro(null)
    setOcupado(true)
    try {
      const { error } = await supabase.rpc('revogar_token_aluno', { p_aluno_id: alunoId })
      if (error) throw error
      setUrl(null)
      setConfirmarRevogar(false)
      setAviso('Link revogado.')
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setOcupado(false)
    }
  }

  async function copiar() {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setAviso('Link copiado.')
    } catch {
      setAviso('Não deu para copiar automaticamente. Selecione o link e copie.')
    }
  }

  return (
    <section className="cartao pilha" aria-labelledby="titulo-link">
      <h2 id="titulo-link">Link do aluno</h2>
      <p className="texto-suave lista-detalhe">
        O aluno vê o treino e os avisos por este link, sem senha. Gerar um novo invalida o anterior.
      </p>

      {url && (
        <div className="pilha">
          <input className="link-gerado" readOnly value={url} aria-label="Link do aluno" onFocus={(e) => e.target.select()} />
          <div className="acoes">
            <button className="botao secundario" onClick={() => void copiar()}>Copiar</button>
            {telefone && (
              <a className="botao primario" href={linkWhatsApp(telefone, alunoNome, url)} target="_blank" rel="noreferrer">
                Enviar no WhatsApp
              </a>
            )}
          </div>
          <p className="texto-suave lista-detalhe">Por segurança o link só aparece agora. Se perder, gere outro.</p>
        </div>
      )}

      {erro && <p className="erro" role="alert">{erro}</p>}
      {aviso && <p className="sucesso-texto" role="status">{aviso}</p>}

      {confirmarRevogar ? (
        <div className="pilha confirmacao" role="group" aria-labelledby="pergunta-revogar">
          <p id="pergunta-revogar" className="aviso-sensivel">Revogar o link? O aluno deixa de ver o treino até receber um link novo.</p>
          <div className="acoes">
            <button type="button" className="botao perigo" disabled={ocupado} onClick={() => void revogar()} ref={confirmarRef}>
              {ocupado ? 'Revogando…' : 'Confirmar: revogar link'}
            </button>
            <button type="button" className="botao fantasma" disabled={ocupado} onClick={cancelarRevogar}>Cancelar</button>
          </div>
        </div>
      ) : (
        <div className="acoes">
          <button className="botao secundario" onClick={() => void gerar()} disabled={ocupado}>
            {url ? 'Gerar outro link' : 'Gerar link'}
          </button>
          <button className="botao fantasma" ref={revogarRef} onClick={() => setConfirmarRevogar(true)} disabled={ocupado}>Revogar link</button>
        </div>
      )}
    </section>
  )
}
