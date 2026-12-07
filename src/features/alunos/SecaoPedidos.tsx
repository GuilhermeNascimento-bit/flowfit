import { useState } from 'react'
import Etiqueta from '../../components/Etiqueta'
import { formatarDataHora } from '../../lib/datas'
import { mensagemDeErro } from '../../lib/erros'
import { supabase } from '../../lib/supabase'
import type { PedidoAjuste } from './dados'

interface Props {
  pedidos: PedidoAjuste[]
  podeAtender: boolean
  aoMudar(): void
}

export default function SecaoPedidos({ pedidos, podeAtender, aoMudar }: Props) {
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)

  if (pedidos.length === 0) return null

  async function atender(id: string) {
    setErro(null)
    setOcupado(id)
    try {
      const { error } = await supabase.rpc('atender_pedido_ajuste', { p_pedido_id: id })
      if (error) throw error
      aoMudar()
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setOcupado(null)
    }
  }

  const abertos = pedidos.filter((p) => p.status === 'aberto').length

  return (
    <section id="secao-pedidos" className="cartao pilha" aria-labelledby="titulo-pedidos">
      <div className="secao-topo">
        <h2 id="titulo-pedidos" tabIndex={-1}>Pedidos de ajuste</h2>
        {abertos > 0 && <Etiqueta tom="alerta">{abertos} em aberto</Etiqueta>}
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <ul className="lista">
        {pedidos.map((p) => (
          <li key={p.id} className="pedido">
            <p>“{p.mensagem}”</p>
            <div className="texto-suave lista-detalhe">
              {formatarDataHora(p.criado_em)}
              {p.status === 'atendido' && p.atendido_em && <> · atendido em {formatarDataHora(p.atendido_em)}</>}
            </div>
            {p.status === 'aberto' && podeAtender && (
              <button className="botao secundario" disabled={ocupado === p.id} onClick={() => void atender(p.id)}>
                Marcar como atendido
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
