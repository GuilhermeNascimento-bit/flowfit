import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import Carregando from '../../components/Carregando'
import { Avatar, BarraProgresso, Botao, Card, NavInferior, useEmBreve, type ItemNav } from '../../components/pulso'
import { descreverQuando, formatarData } from '../../lib/datas'
import { mensagemDeErro } from '../../lib/erros'
import { usePapelVisual } from '../../lib/papel'
import { supabase } from '../../lib/supabase'
import { useCarregar } from '../../lib/useCarregar'
import { cicloTreino } from '../alunos/status'
import { lerTreino, resumoExercicio, totalExercicios, type ConteudoTreino } from '../alunos/treino'
import { vencimentoAluno } from '../inicio/textos'
import { primeiroNome, textoAvisoAluno } from './textos'

interface RespostaLink {
  aluno_nome: string
  personal_nome: string | null
  treino: { id: string; conteudo: unknown; inicio_em: string; vence_em: string; vencido: boolean } | null
  avisos: { tipo: string; dados: unknown; criado_em: string }[]
}

/** Página pública do aluno. O token é a única chave: dá acesso só ao treino e aos avisos dele. */
async function carregar(token: string): Promise<RespostaLink> {
  const { data, error } = await supabase.rpc('treino_por_token', { p_token: token })
  if (error) throw error
  return data as unknown as RespostaLink
}

/** Tela inicial do aluno: docs/flowfit-referencia/aluno.html. */
export default function LinkAlunoPage() {
  usePapelVisual('aluno') // link do aluno: destaque Coral
  const { token = '' } = useParams()
  const pagina = useCarregar(() => carregar(token), token)

  // Só "Início" existe; as outras abas da referência ficam iguais e avisam "Em breve".
  const nav: ItemNav[] = [
    { rotulo: 'Início', icone: 'inicio', para: `/t/${token}`, exato: true },
    { rotulo: 'Treinos', icone: 'treinos', emBreve: true },
    { rotulo: 'Evolução', icone: 'evolucao', emBreve: true },
    { rotulo: 'Perfil', icone: 'perfil', emBreve: true },
  ]

  return (
    <div className="p-app p-app-celular">
      <main id="conteudo" className="p-app-conteudo">
        {pagina.carregando && !pagina.dados && <Carregando texto="Carregando seu treino…" />}
        {pagina.erro && (
          <Card tamanho="padrao" role="alert">
            <h1 className="p-titulo-lista">Não foi possível abrir</h1>
            <p className="p-item-detalhe">{pagina.erro}</p>
            <Botao variante="secundario" tamanho="pequeno" onClick={pagina.recarregar}>Tentar de novo</Botao>
          </Card>
        )}
        {pagina.dados && <Conteudo token={token} dados={pagina.dados} />}
      </main>
      <div className="p-app-nav">
        <NavInferior itens={nav} />
      </div>
    </div>
  )
}

function Conteudo({ token, dados }: { token: string; dados: RespostaLink }) {
  const { treino, avisos } = dados
  const conteudo = treino ? lerTreino(treino.conteudo) : null
  const [escrevendo, setEscrevendo] = useState(false)
  const avisar = useEmBreve()

  return (
    <div className="p-tela p-tela-celular">
      <header className="p-cabeca">
        <div className="p-cabeca-texto">
          <span className="p-saudacao">Bora treinar hoje?</span>
          <h1 className="p-titulo-tela">Olá, {primeiroNome(dados.aluno_nome)}</h1>
        </div>
        <Avatar nome={dados.aluno_nome} tom="branco" />
      </header>

      {treino && conteudo ? (
        <>
          <Card as="section" tom="grafite" tamanho="destaque" aria-label="Seu treino">
            <span className="p-rotulo-escuro">SEU TREINO · ATÉ {formatarData(treino.vence_em)}</span>
            <span className="p-titulo-card">{tituloTreino(conteudo)}</span>
            <span className="p-sub-escuro">
              {totalExercicios(conteudo)} exercícios · {conteudo.divisoes.length} {conteudo.divisoes.length === 1 ? 'divisão' : 'divisões'}
            </span>
            {/* Registrar o treino feito ainda não existe: mesmo botão, avisa "Em breve". */}
            <Botao tamanho="bloco" aria-label="Iniciar treino (em breve)" onClick={() => avisar('Iniciar treino')}>
              Iniciar treino
            </Botao>
          </Card>
          <CardVencimento treino={treino} />
        </>
      ) : (
        <Card tamanho="padrao">
          <span className="p-titulo-lista">Seu treino está a caminho</span>
          <span className="p-nota">Seu personal ainda está montando seu treino. Ele aparece aqui assim que estiver pronto.</span>
        </Card>
      )}

      <Card tamanho="lista" linha>
        <Avatar nome={dados.personal_nome ?? '?'} tom="accent" />
        <div className="p-linha-corpo">
          <span className="p-titulo-lista">{dados.personal_nome ?? 'Personal a definir'}</span>
          <span className="p-item-detalhe">Seu personal</span>
        </div>
        {treino && dados.personal_nome && (
          <Botao variante="secundario" tamanho="pequeno" aria-expanded={escrevendo} aria-controls={escrevendo ? 'pedido-ajuste' : undefined}
            onClick={() => setEscrevendo((v) => !v)}>
            Mensagem
          </Botao>
        )}
      </Card>

      {escrevendo && treino && <PedirAjuste token={token} aoFechar={() => setEscrevendo(false)} />}

      {conteudo && <MeuTreino treino={conteudo} />}

      {avisos.length > 0 && (
        <Card as="section" tamanho="lista" aria-labelledby="titulo-avisos">
          <h2 id="titulo-avisos" className="p-titulo-lista">Avisos</h2>
          <ul className="p-lista">
            {avisos.slice(0, 5).map((a, i) => (
              <li key={i} className="p-linha">
                <span className="p-linha-corpo">
                  <span className="p-item-nome p-aviso-texto">{textoAvisoAluno(a.tipo, a.dados)}</span>
                  <time className="p-item-detalhe" dateTime={a.criado_em}>{descreverQuando(a.criado_em)}</time>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <p className="p-nota p-rodape-aluno">Este link é pessoal. Não compartilhe: quem tiver o link vê seu treino.</p>
    </div>
  )
}

/** "Treino A" ou "Treino A, B e C". */
function tituloTreino(t: ConteudoTreino) {
  const nomes = t.divisoes.map((d) => d.nome)
  if (nomes.length <= 1) return `Treino ${nomes[0] ?? ''}`.trim()
  return `Treino ${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
}

function CardVencimento({ treino }: { treino: NonNullable<RespostaLink['treino']> }) {
  const v = vencimentoAluno(treino.vence_em)
  const ciclo = cicloTreino({ ...treino, justificativa: null }, treino.vencido ? 'vencido' : 'em_dia')
  return (
    <Card tamanho="padrao">
      <div className="p-vence">
        <span className="p-vence-rotulo">{v.rotulo}</span>
        <span className="p-vence-valor">{v.valor}</span>
      </div>
      <BarraProgresso fracao={ciclo.fracao} rotulo="Quanto do ciclo do treino já passou" />
      <span className="p-nota">
        {treino.vencido
          ? 'Seu personal já foi avisado para montar o próximo ciclo.'
          : `Treino de ${formatarData(treino.inicio_em)} até ${formatarData(treino.vence_em)}.`}
      </span>
    </Card>
  )
}

/** Exercícios por divisão. Não existe na referência: segue o padrão de card + linhas. */
function MeuTreino({ treino }: { treino: ConteudoTreino }) {
  const [atual, setAtual] = useState(0)
  const divisao = treino.divisoes[atual] ?? treino.divisoes[0]
  return (
    <Card as="section" tamanho="padrao" aria-labelledby="titulo-treino">
      <div className="p-secao-cabeca">
        <h2 id="titulo-treino" className="p-titulo-lista">Meu treino</h2>
        <span className="p-item-detalhe">{totalExercicios(treino)} exercícios</span>
      </div>
      {treino.divisoes.length > 1 && (
        <div className="p-divisoes" role="group" aria-label="Escolher divisão">
          {treino.divisoes.map((d, i) => (
            <Botao key={d.nome} variante={i === atual ? 'principal' : 'secundario'} tamanho="pequeno"
              aria-pressed={i === atual} onClick={() => setAtual(i)}>
              Treino {d.nome}
            </Botao>
          ))}
        </div>
      )}
      {!divisao || divisao.exercicios.length === 0
        ? <p className="p-item-detalhe">Treino sem exercícios.</p>
        : (
          <ol className="p-lista" key={divisao.nome}>
            {divisao.exercicios.map((e, i) => (
              <li key={i} className="p-linha p-exercicio">
                <Avatar iniciais={String(i + 1)} tamanho={36} />
                <span className="p-linha-corpo">
                  <span className="p-item-nome">{e.nome}</span>
                  <span className="p-item-detalhe">{resumoExercicio(e)}</span>
                  {e.observacao && <span className="p-nota">{e.observacao}</span>}
                </span>
              </li>
            ))}
          </ol>
        )}
      {treino.observacoes && <p className="p-nota"><strong>Observações:</strong> {treino.observacoes}</p>}
    </Card>
  )
}

function PedirAjuste({ token, aoFechar }: { token: string; aoFechar(): void }) {
  const [mensagem, setMensagem] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviado, setEnviado] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const campo = useRef<HTMLTextAreaElement>(null)
  const enviandoRef = useRef(false) // trava contra clique duplo (lição: useRef, não state)

  useEffect(() => { campo.current?.focus() }, [])

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (enviandoRef.current) return
    if (!mensagem.trim()) return setErro('Escreva o que precisa ajustar.')
    setErro(null)
    enviandoRef.current = true
    setEnviando(true)
    try {
      const { error } = await supabase.rpc('pedir_ajuste_por_token', { p_token: token, p_mensagem: mensagem.trim() })
      if (error) throw error
      setEnviado(true)
      setMensagem('')
    } catch (err) {
      setErro(mensagemDeErro(err))
    } finally {
      enviandoRef.current = false
      setEnviando(false)
    }
  }

  if (enviado) {
    return (
      <Card tamanho="padrao" id="pedido-ajuste" role="status">
        <span className="p-titulo-lista">Mensagem enviada ao seu personal.</span>
        <div className="p-acoes">
          <Botao variante="secundario" tamanho="pequeno" onClick={() => setEnviado(false)}>Enviar outra</Botao>
          <Botao variante="secundario" tamanho="pequeno" onClick={aoFechar}>Fechar</Botao>
        </div>
      </Card>
    )
  }

  return (
    <Card as="section" tamanho="padrao" id="pedido-ajuste" aria-labelledby="titulo-ajuste">
      <form onSubmit={enviar} className="p-form">
        <h2 id="titulo-ajuste" className="p-titulo-lista">Mensagem para o personal</h2>
        <label className="p-campo">
          <span className="p-item-detalhe">Conte o que precisa ajustar no treino. Questões de saúde, fale direto com seu personal.</span>
          <textarea ref={campo} className="p-campo-texto" value={mensagem} maxLength={1000}
            onChange={(e) => setMensagem(e.target.value)} placeholder="Ex.: trocar um exercício por outro" />
        </label>
        {erro && <p className="p-erro" role="alert">{erro}</p>}
        <div className="p-acoes">
          <Botao tamanho="pequeno" type="submit" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar'}</Botao>
          <Botao variante="secundario" tamanho="pequeno" onClick={aoFechar}>Cancelar</Botao>
        </div>
      </form>
    </Card>
  )
}
