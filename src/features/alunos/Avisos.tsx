import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { destinoAviso, textoAviso } from '../../lib/avisos'
import { descreverQuando, formatarDataHora } from '../../lib/datas'
import { celebrarEm, ordem, semMovimento } from '../../lib/efeitos'
import { mensagemDeErro } from '../../lib/erros'
import { useCarregar } from '../../lib/useCarregar'
import { carregarAvisos, marcarAvisosLidos } from './dados'

/** Avisos não lidos do usuário logado. Some quando não há nenhum. */
export default function Avisos({ usuarioId, nomes }: { usuarioId: string; nomes: Map<string, string> }) {
  const avisos = useCarregar(() => carregarAvisos(usuarioId), usuarioId)
  const [erro, setErro] = useState<string | null>(null)
  const [saindo, setSaindo] = useState(false)
  const botao = useRef<HTMLButtonElement>(null)

  if (!avisos.dados || avisos.dados.length === 0) return null

  // Marcou tudo como lido: anilhas voam do botão e os avisos saem para a direita.
  async function marcarTodos() {
    setErro(null)
    try {
      await marcarAvisosLidos(avisos.dados!.map((a) => a.id))
      celebrarEm(botao.current)
      setSaindo(true)
      await new Promise((r) => setTimeout(r, semMovimento() ? 0 : 420))
      avisos.recarregar()
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setSaindo(false)
    }
  }

  return (
    <section className={saindo ? 'avisos saindo' : 'avisos'} aria-labelledby="titulo-avisos">
      <div className="avisos-topo">
        <h2 id="titulo-avisos">Avisos <span className="contador numero">{avisos.dados.length}</span></h2>
        <button ref={botao} className="botao fantasma pequeno" onClick={() => void marcarTodos()}>Marcar como lidos</button>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <ul className="linhas-avisos">
        {avisos.dados.map((a, i) => {
          const destino = destinoAviso(a.dados)
          const texto = textoAviso(a.tipo, a.dados, nomes)
          const quando = (
            <time dateTime={a.criado_em} title={formatarDataHora(a.criado_em)}>{descreverQuando(a.criado_em)}</time>
          )
          return (
            <li key={a.id} style={ordem(i)}>
              {destino
                ? <Link to={destino} className="linha-aviso" viewTransition><span>{texto}</span>{quando}</Link>
                : <span className="linha-aviso"><span>{texto}</span>{quando}</span>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
