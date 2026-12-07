import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import Etiqueta from '../../components/Etiqueta'
import Marca from '../../components/Marca'
import { descreverVencimento, formatarData, formatarDataHora } from '../../lib/datas'
import { mensagemDeErro } from '../../lib/erros'
import { supabase } from '../../lib/supabase'
import { useCarregar } from '../../lib/useCarregar'
import { lerTreino } from '../alunos/treino'
import VisualTreino from '../alunos/VisualTreino'
import { primeiroNome, textoAvisoAluno } from './textos'

interface RespostaLink {
  aluno_nome: string
  treino: { id: string; conteudo: unknown; inicio_em: string; vence_em: string; vencido: boolean } | null
  avisos: { tipo: string; dados: unknown; criado_em: string }[]
}

/** Página pública do aluno. O token é a única chave: dá acesso só ao treino e aos avisos dele. */
async function carregar(token: string): Promise<RespostaLink> {
  const { data, error } = await supabase.rpc('treino_por_token', { p_token: token })
  if (error) throw error
  return data as unknown as RespostaLink
}

export default function LinkAlunoPage() {
  const { token = '' } = useParams()
  const pagina = useCarregar(() => carregar(token), token)

  return (
    <div className="app">
      <header className="topo">
        <Marca />
      </header>
      <main className="conteudo pilha">
        {pagina.carregando && !pagina.dados && <p className="texto-suave" aria-busy="true">Carregando seu treino…</p>}
        {pagina.erro && (
          <div className="cartao pilha">
            <h1>Não foi possível abrir</h1>
            <p>{pagina.erro}</p>
          </div>
        )}
        {pagina.dados && <Conteudo token={token} dados={pagina.dados} />}
      </main>
    </div>
  )
}

function Conteudo({ token, dados }: { token: string; dados: RespostaLink }) {
  const { treino, avisos } = dados
  const conteudo = treino ? lerTreino(treino.conteudo) : null

  return (
    <>
      <h1>Olá, {primeiroNome(dados.aluno_nome)}!</h1>

      {avisos.length > 0 && (
        <section className="cartao avisos" aria-labelledby="titulo-avisos">
          <h2 id="titulo-avisos">Avisos</h2>
          <ul className="lista">
            {avisos.slice(0, 5).map((a, i) => (
              <li key={i}>
                {textoAvisoAluno(a.tipo, a.dados)}
                <div className="texto-suave lista-detalhe">{formatarDataHora(a.criado_em)}</div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {treino && conteudo ? (
        <section className="cartao pilha" aria-labelledby="titulo-treino">
          <div className="secao-topo">
            <h2 id="titulo-treino">Seu treino</h2>
            {treino.vencido ? <Etiqueta tom="perigo">vencido</Etiqueta> : <Etiqueta tom="sucesso">em dia</Etiqueta>}
          </div>
          <p className="texto-suave">
            Desde {formatarData(treino.inicio_em)} · {descreverVencimento(treino.vence_em)} ({formatarData(treino.vence_em)})
          </p>
          <VisualTreino treino={conteudo} />
        </section>
      ) : (
        <div className="cartao texto-suave">Seu personal ainda está montando seu treino. Ele aparece aqui assim que estiver pronto.</div>
      )}

      {treino && <PedirAjuste token={token} />}

      <p className="texto-suave lista-detalhe rodape-aluno">
        Este link é pessoal. Não compartilhe: quem tiver o link vê seu treino.
      </p>
    </>
  )
}

function PedirAjuste({ token }: { token: string }) {
  const [mensagem, setMensagem] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviado, setEnviado] = useState(false)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!mensagem.trim()) return setErro('Escreva o que precisa ajustar.')
    setErro(null)
    setEnviando(true)
    try {
      const { error } = await supabase.rpc('pedir_ajuste_por_token', { p_token: token, p_mensagem: mensagem.trim() })
      if (error) throw error
      setEnviado(true)
      setMensagem('')
    } catch (err) {
      setErro(mensagemDeErro(err))
    } finally {
      setEnviando(false)
    }
  }

  if (enviado) {
    return (
      <div className="cartao resultado sucesso" role="status">
        <strong>Pedido enviado ao seu personal.</strong>
        <button className="botao secundario" onClick={() => setEnviado(false)}>Pedir outro ajuste</button>
      </div>
    )
  }

  return (
    <form onSubmit={enviar} className="cartao pilha" aria-labelledby="titulo-ajuste">
      <h2 id="titulo-ajuste">Precisa de algum ajuste?</h2>
      <label className="campo">
        <span>Conte para seu personal</span>
        <textarea value={mensagem} maxLength={1000} onChange={(e) => setMensagem(e.target.value)}
          placeholder="Ex.: o leg press está incomodando o joelho" />
      </label>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <button className="botao primario" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar pedido'}</button>
    </form>
  )
}
