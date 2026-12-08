import { useState } from 'react'
import { Link } from 'react-router'
import { destinoAviso, textoAviso } from '../../lib/avisos'
import { descreverQuando, formatarDataHora } from '../../lib/datas'
import { Badge, Botao, Card } from '../../components/pulso'
import { semMovimento } from '../../lib/efeitos'
import { mensagemDeErro } from '../../lib/erros'
import { useCarregar } from '../../lib/useCarregar'
import { carregarAvisos, marcarAvisosLidos } from './dados'

/** Avisos não lidos do usuário logado. Some quando não há nenhum. */
export default function Avisos({ usuarioId, nomes }: { usuarioId: string; nomes: Map<string, string> }) {
  const avisos = useCarregar(() => carregarAvisos(usuarioId), usuarioId)
  const [erro, setErro] = useState<string | null>(null)
  const [saindo, setSaindo] = useState(false)

  if (avisos.erro) {
    return (
      <Card tamanho="lista" role="alert">
        <span className="p-titulo-lista">Avisos</span>
        <span className="p-item-detalhe">Não deu para carregar os avisos. {avisos.erro}</span>
        <Botao variante="secundario" tamanho="pequeno" onClick={avisos.recarregar}>Tentar de novo</Botao>
      </Card>
    )
  }
  if (!avisos.dados || avisos.dados.length === 0) return null

  // Marcou tudo como lido: os avisos somem com um fade curto (≤ 200 ms) antes de recarregar.
  async function marcarTodos() {
    setErro(null)
    try {
      await marcarAvisosLidos(avisos.dados!.map((a) => a.id))
      setSaindo(true)
      await new Promise((r) => setTimeout(r, semMovimento() ? 0 : 160))
      avisos.recarregar()
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setSaindo(false)
    }
  }

  return (
    <Card as="section" tamanho="lista" className={saindo ? 'p-avisos saindo' : 'p-avisos'} aria-labelledby="titulo-avisos">
      <div className="p-secao-cabeca">
        <h2 id="titulo-avisos" className="p-titulo-lista">Avisos <Badge tom="grafite">{avisos.dados.length}</Badge></h2>
        <Botao variante="secundario" tamanho="pequeno" onClick={() => void marcarTodos()}>Marcar como lidos</Botao>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <ul className="p-lista">
        {avisos.dados.map((a) => {
          const destino = destinoAviso(a.dados)
          const texto = textoAviso(a.tipo, a.dados, nomes)
          const conteudo = (
            <span className="p-linha-corpo">
              <span className="p-item-nome p-aviso-texto">{texto}</span>
              <time className="p-item-detalhe" dateTime={a.criado_em} title={formatarDataHora(a.criado_em)}>{descreverQuando(a.criado_em)}</time>
            </span>
          )
          return (
            <li key={a.id}>
              {destino
                ? <Link to={destino} className="p-linha" viewTransition>{conteudo}</Link>
                : <span className="p-linha">{conteudo}</span>}
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
