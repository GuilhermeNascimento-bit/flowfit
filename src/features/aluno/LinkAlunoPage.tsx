import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import Anel from '../../components/Anel'
import BarraCiclo from '../../components/BarraCiclo'
import Carregando from '../../components/Carregando'
import Marca from '../../components/Marca'
import { descreverQuando, descreverVencimento, formatarData } from '../../lib/datas'
import { ordem } from '../../lib/efeitos'
import { mensagemDeErro } from '../../lib/erros'
import { supabase } from '../../lib/supabase'
import { useCarregar } from '../../lib/useCarregar'
import { cicloTreino } from '../alunos/status'
import { lerTreino, resumoExercicio, totalExercicios, type ConteudoTreino } from '../alunos/treino'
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
    <div className="app app-celular">
      <header className="topo">
        <Marca />
      </header>
      <main className="conteudo inicio-app">
        {pagina.carregando && !pagina.dados && <Carregando texto="Carregando seu treino…" />}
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
  // O prazo de aviso é da academia e o aluno não o recebe. Mas o servidor só manda o aviso
  // "treino_vencendo" dentro desse prazo: se ele existe para este treino, o anel fica amarelo.
  const vencendo = !!treino && !treino.vencido && avisos.some((a) =>
    a.tipo === 'treino_vencendo' && (a.dados as { vence_em?: unknown } | null)?.vence_em === treino.vence_em)
  const ciclo = treino
    ? cicloTreino({ ...treino, justificativa: null }, treino.vencido ? 'vencido' : vencendo ? 'vencendo' : 'em_dia')
    : null

  return (
    <>
      <header className="saudacao">
        <p className="texto-suave">Seu treino</p>
        <h1>Olá, {primeiroNome(dados.aluno_nome)}!</h1>
      </header>

      {treino && ciclo && conteudo ? (
        <>
          <section className="cartao destaque-ciclo" aria-label="Ciclo do treino">
            <Anel fracao={ciclo.fracao} tom={ciclo.tom} tamanho={84}>
              {ciclo.diasRestantes ?? '!'}
            </Anel>
            <div className="destaque-ciclo-texto">
              <strong>{maiuscula(descreverVencimento(treino.vence_em))}</strong>
              <BarraCiclo ciclo={ciclo} />
              <span className="texto-suave">Desde {formatarData(treino.inicio_em)} · até {formatarData(treino.vence_em)}</span>
            </div>
          </section>
          <TreinoPorDivisao treino={conteudo} />
        </>
      ) : (
        <div className="cartao texto-suave">Seu personal ainda está montando seu treino. Ele aparece aqui assim que estiver pronto.</div>
      )}

      {avisos.length > 0 && (
        <section className="secao-app" aria-labelledby="titulo-avisos">
          <div className="secao-cabeca"><h2 id="titulo-avisos">Avisos</h2></div>
          <ul className="avisos-aluno">
            {avisos.slice(0, 5).map((a, i) => (
              <li key={i} className="cartao" style={ordem(i)}>
                <span>{textoAvisoAluno(a.tipo, a.dados)}</span>
                <time className="texto-suave" dateTime={a.criado_em}>{descreverQuando(a.criado_em)}</time>
              </li>
            ))}
          </ul>
        </section>
      )}

      {treino && <PedirAjuste token={token} />}

      <p className="texto-suave lista-detalhe rodape-aluno">
        Este link é pessoal. Não compartilhe: quem tiver o link vê seu treino.
      </p>
    </>
  )
}

const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Uma aba por divisão (A, B, C…), como no app da academia: o aluno vê só o treino do dia. */
function TreinoPorDivisao({ treino }: { treino: ConteudoTreino }) {
  const [atual, setAtual] = useState(0)
  const divisao = treino.divisoes[atual] ?? treino.divisoes[0]
  if (!divisao) return <div className="cartao texto-suave">Treino sem exercícios.</div>

  return (
    <section className="secao-app" aria-labelledby="titulo-treino">
      <div className="secao-cabeca">
        <h2 id="titulo-treino">Meu treino</h2>
        <span className="texto-suave numero">{totalExercicios(treino)} exercícios</span>
      </div>
      {treino.divisoes.length > 1 && (
        <div className="divisoes" role="group" aria-label="Escolher divisão">
          {treino.divisoes.map((d, i) => (
            <button key={d.nome} type="button" className="divisao-botao" aria-pressed={i === atual}
              aria-label={`Treino ${d.nome}, ${d.exercicios.length} exercícios`} onClick={() => setAtual(i)}>
              <span className="divisao-letra">{d.nome}</span>
              <span className="divisao-qtd">{d.exercicios.length} exerc.</span>
            </button>
          ))}
        </div>
      )}
      <div className="pilha" key={divisao.nome}>
        <h3 className="divisao-titulo">Treino {divisao.nome}</h3>
        <ol className="exercicios-app">
          {divisao.exercicios.map((e, i) => (
            <li key={i} className="cartao exercicio" style={ordem(i)}>
              <span className="exercicio-numero numero">{i + 1}</span>
              <span className="exercicio-corpo">
                <strong>{e.nome}</strong>
                <span className="texto-suave">{resumoExercicio(e)}</span>
                {e.observacao && <span className="exercicio-obs">{e.observacao}</span>}
              </span>
            </li>
          ))}
        </ol>
      </div>
      {treino.observacoes && <p className="cartao observacoes"><strong>Observações:</strong> {treino.observacoes}</p>}
    </section>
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
