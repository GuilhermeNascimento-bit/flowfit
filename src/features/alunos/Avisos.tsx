import { useState } from 'react'
import { Link } from 'react-router'
import { destinoAviso, textoAviso } from '../../lib/avisos'
import { formatarDataHora } from '../../lib/datas'
import { mensagemDeErro } from '../../lib/erros'
import { useCarregar } from '../../lib/useCarregar'
import { carregarAvisos, marcarAvisosLidos } from './dados'

/** Avisos não lidos do usuário logado. Some quando não há nenhum. */
export default function Avisos({ usuarioId, nomes }: { usuarioId: string; nomes: Map<string, string> }) {
  const avisos = useCarregar(() => carregarAvisos(usuarioId), usuarioId)
  const [erro, setErro] = useState<string | null>(null)

  if (!avisos.dados || avisos.dados.length === 0) return null

  async function marcarTodos() {
    setErro(null)
    try {
      await marcarAvisosLidos(avisos.dados!.map((a) => a.id))
      avisos.recarregar()
    } catch (e) {
      setErro(mensagemDeErro(e))
    }
  }

  return (
    <section className="cartao avisos" aria-labelledby="titulo-avisos">
      <div className="avisos-topo">
        <h2 id="titulo-avisos">Avisos ({avisos.dados.length})</h2>
        <button className="botao fantasma" onClick={() => void marcarTodos()}>Marcar como lidos</button>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <ul className="lista">
        {avisos.dados.map((a) => {
          const destino = destinoAviso(a.dados)
          const texto = textoAviso(a.tipo, a.dados, nomes)
          return (
            <li key={a.id}>
              {destino ? <Link to={destino}>{texto}</Link> : texto}
              <div className="texto-suave lista-detalhe">{formatarDataHora(a.criado_em)}</div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
