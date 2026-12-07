import { useState } from 'react'
import { Link } from 'react-router'
import { destinoAviso, textoAviso } from '../../lib/avisos'
import { descreverQuando, formatarDataHora } from '../../lib/datas'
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
    <section className="avisos" aria-labelledby="titulo-avisos">
      <div className="avisos-topo">
        <h2 id="titulo-avisos">Avisos <span className="contador numero">{avisos.dados.length}</span></h2>
        <button className="botao fantasma pequeno" onClick={() => void marcarTodos()}>Marcar como lidos</button>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <ul className="linhas-avisos">
        {avisos.dados.map((a) => {
          const destino = destinoAviso(a.dados)
          const texto = textoAviso(a.tipo, a.dados, nomes)
          const quando = (
            <time dateTime={a.criado_em} title={formatarDataHora(a.criado_em)}>{descreverQuando(a.criado_em)}</time>
          )
          return (
            <li key={a.id}>
              {destino
                ? <Link to={destino} className="linha-aviso"><span>{texto}</span>{quando}</Link>
                : <span className="linha-aviso"><span>{texto}</span>{quando}</span>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
