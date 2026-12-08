import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import Anel from '../../components/Anel'
import BarraCiclo from '../../components/BarraCiclo'
import Carregando from '../../components/Carregando'
import Etiqueta from '../../components/Etiqueta'
import EstadoVazio from '../../components/EstadoVazio'
import { descreverVencimento, formatarDiaExtenso } from '../../lib/datas'
import { abrirAluno, ordem } from '../../lib/efeitos'
import { Contagem } from '../../lib/useContagem'
import { useCarregar } from '../../lib/useCarregar'
import { iniciais, primeiroNome } from '../aluno/textos'
import { useUsuario } from '../auth/sessao'
import Avisos from './Avisos'
import { carregarAlunos, type AlunoLista } from './dados'
import { cicloTreino, pendenciasAluno, prioridade, statusTreino, type StatusTreino } from './status'

type AlunoComStatus = AlunoLista & { statusTreino: StatusTreino }

/** Lista ordenada por urgência (mais grave primeiro), filtrada pela busca. */
function useAlunosOrdenados(dados: { alunos: AlunoLista[]; avisoDias: number } | null | undefined, busca: string): AlunoComStatus[] {
  return useMemo(() => {
    if (!dados) return []
    const agora = new Date()
    const termo = busca.trim().toLowerCase()
    return dados.alunos
      .filter((a) => !termo || a.nome.toLowerCase().includes(termo) || a.codigo.includes(termo))
      .map((a) => ({ ...a, statusTreino: statusTreino(a.treino, dados.avisoDias, agora) }))
      .sort((a, b) => prioridade(a.statusTreino, a.anamnese) - prioridade(b.statusTreino, b.anamnese) || a.nome.localeCompare(b.nome))
  }, [dados, busca])
}

export default function AlunosPage() {
  const usuario = useUsuario()
  return usuario.perfil === 'gerente' ? <ListaGerente /> : <InicioPersonal />
}

/** Gerente (desktop): lista densa com personal de cada aluno. */
function ListaGerente() {
  const lista = useCarregar(carregarAlunos, 'alunos')
  const [busca, setBusca] = useState('')
  const ordenados = useAlunosOrdenados(lista.dados, busca)

  return (
    <div className="pilha">
      <div className="titulo-pagina">
        <h1>Alunos</h1>
        {lista.dados && <span className="titulo-contagem numero"><Contagem valor={lista.dados.alunos.length} /></span>}
      </div>

      {lista.erro && <p className="erro" role="alert">{lista.erro}</p>}

      {lista.dados && (
        <>
          <input className="busca" type="search" placeholder="Buscar por nome ou código" aria-label="Buscar aluno"
            value={busca} onChange={(e) => setBusca(e.target.value)} />
          {ordenados.length === 0 ? (
            busca
              ? <EstadoVazio titulo={`Ninguém com “${busca.trim()}”`} texto="Confira o nome ou o código do aluno." />
              : <EstadoVazio titulo="Nenhum aluno ativo" texto="Os alunos cadastrados pela recepção aparecem aqui." />
          ) : (
            <ul className="linhas-alunos">
              {ordenados.map((a, i) => (
                <li key={a.id} style={ordem(i)}>
                  <LinhaAluno aluno={a} status={a.statusTreino} mostrarPersonal />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {lista.carregando && <Carregando texto="Carregando alunos…" />}
    </div>
  )
}

type Filtro = 'todos' | 'pendentes' | 'em-dia'
const FILTROS: { valor: Filtro; rotulo: string }[] = [
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'pendentes', rotulo: 'Pendentes' },
  { valor: 'em-dia', rotulo: 'Em dia' },
]

/** Personal (celular): tela de app. Quem precisa de atenção em destaque, avisos, e os alunos em cartões. */
function InicioPersonal() {
  const usuario = useUsuario()
  const lista = useCarregar(carregarAlunos, 'alunos')
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const todos = useAlunosOrdenados(lista.dados, busca)
  const nomes = useMemo(() => new Map(lista.dados?.alunos.map((a) => [a.id, a.nome])), [lista.dados])

  const comPendencias = todos.map((a) => ({ ...a, pendencias: pendenciasAluno(a.statusTreino, a.anamnese, a.pedidosAbertos) }))
  const urgentes = comPendencias.filter((a) => a.pendencias.length > 0)
  const contagem: Record<Filtro, number> = {
    todos: comPendencias.length,
    pendentes: urgentes.length,
    'em-dia': comPendencias.length - urgentes.length,
  }
  const visiveis = comPendencias.filter((a) =>
    filtro === 'todos' ? true : filtro === 'pendentes' ? a.pendencias.length > 0 : a.pendencias.length === 0)

  return (
    <div className="inicio-app">
      <header className="saudacao">
        <p className="texto-suave">Olá, {primeiroNome(usuario.nome)} · {formatarDiaExtenso(new Date())}</p>
        <div className="titulo-pagina">
          <h1>Meus alunos</h1>
          {lista.dados && <span className="titulo-contagem numero"><Contagem valor={lista.dados.alunos.length} /></span>}
        </div>
      </header>

      {lista.erro && <p className="erro" role="alert">{lista.erro}</p>}

      {!busca && urgentes.length > 0 && (
        <section className="secao-app" aria-labelledby="titulo-atencao">
          <div className="secao-cabeca">
            <h2 id="titulo-atencao">Precisam de você</h2>
          </div>
          <ul className="fila-rostos">
            {urgentes.map((a, i) => {
              const ciclo = cicloTreino(a.treino, a.statusTreino)
              const motivo = a.pendencias[0]!
              return (
                <li key={a.id} style={ordem(i)}>
                  <Link to={`/alunos/${a.id}`} className="rosto" viewTransition onClick={(e) => abrirAluno(e.currentTarget)}
                    aria-label={`${a.nome}: ${motivo.texto}`}>
                    <Anel fracao={ciclo.tom === 'neutro' ? 1 : ciclo.fracao} tom={motivo.tom} tamanho={64} espessura={4}>
                      {iniciais(a.nome)}
                    </Anel>
                    <span className="rosto-nome">{primeiroNome(a.nome)}</span>
                    <span className={`rosto-motivo texto-${motivo.tom}`}>{motivo.texto}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <Avisos usuarioId={usuario.id} nomes={nomes} />

      {lista.dados && (
        <section className="secao-app" aria-label="Alunos">
          <div className="abas" role="group" aria-label="Filtrar alunos">
            {FILTROS.map((f) => (
              <button key={f.valor} type="button" className="aba" aria-pressed={filtro === f.valor} onClick={() => setFiltro(f.valor)}>
                {f.rotulo} <span className="numero aba-contagem">{contagem[f.valor]}</span>
              </button>
            ))}
          </div>
          <input className="busca" type="search" placeholder="Buscar por nome ou código" aria-label="Buscar aluno"
            value={busca} onChange={(e) => setBusca(e.target.value)} />
          {visiveis.length === 0 ? (
            busca ? <EstadoVazio titulo={`Ninguém com “${busca.trim()}”`} texto="Confira o nome ou o código do aluno." />
              : filtro === 'pendentes' && contagem.todos > 0
                ? <EstadoVazio comemoracao titulo="Tudo em dia" texto="Nenhuma pendência nos seus alunos." />
                : <EstadoVazio titulo="Nenhum aluno aqui" texto={filtro === 'em-dia' ? 'Quem resolver as pendências aparece nesta aba.' : 'Quando um aluno for atribuído a você, ele aparece aqui.'} />
          ) : (
            <ul className="cartoes-alunos">
              {visiveis.map((a, i) => (
                <li key={a.id} style={ordem(i)}>
                  <CartaoAluno aluno={a} status={a.statusTreino} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {lista.carregando && <Carregando texto="Carregando alunos…" />}
    </div>
  )
}

function CartaoAluno({ aluno, status }: { aluno: AlunoLista; status: StatusTreino }) {
  const ciclo = cicloTreino(aluno.treino, status)
  const pendencias = pendenciasAluno(status, aluno.anamnese, aluno.pedidosAbertos)
  return (
    <Link to={`/alunos/${aluno.id}`} className="linha-aluno cartao-aluno" viewTransition
      onClick={(e) => abrirAluno(e.currentTarget)}>
      <Anel fracao={ciclo.fracao} tom={ciclo.tom} tamanho={48} espessura={4}>{iniciais(aluno.nome)}</Anel>
      <span className="linha-aluno-corpo">
        <span className="cartao-aluno-topo">
          <span className="linha-aluno-nome">{aluno.nome}</span>
          <span className="numero texto-suave">{aluno.codigo}</span>
        </span>
        <BarraCiclo ciclo={ciclo} />
        {pendencias.length > 0 && (
          <span className="linha-aluno-detalhe">
            {pendencias.map((p) => <Etiqueta key={p.texto} tom={p.tom}>{p.texto}</Etiqueta>)}
          </span>
        )}
      </span>
      <Seta />
    </Link>
  )
}

function Seta() {
  return (
    <svg className="seta" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function LinhaAluno({ aluno, status, mostrarPersonal }: {
  aluno: AlunoLista
  status: StatusTreino
  mostrarPersonal: boolean
}) {
  const ciclo = cicloTreino(aluno.treino, status)
  const pendencias = pendenciasAluno(status, aluno.anamnese, aluno.pedidosAbertos)
  const vencimento = aluno.treino ? `Treino ${descreverVencimento(aluno.treino.vence_em)}` : 'Ainda sem treino'

  return (
    <Link to={`/alunos/${aluno.id}`} className="linha-aluno brilho" viewTransition
      onClick={(e) => abrirAluno(e.currentTarget)}>
      <Anel fracao={ciclo.fracao} tom={ciclo.tom} tamanho={40} rotulo={vencimento}>
        {ciclo.diasRestantes ?? ''}
      </Anel>
      <span className="linha-aluno-corpo">
        <span className="linha-aluno-nome">{aluno.nome}</span>
        <span className="linha-aluno-detalhe">
          {pendencias.map((p) => <Etiqueta key={p.texto} tom={p.tom}>{p.texto}</Etiqueta>)}
          {/* O prazo só some quando não há treino (a etiqueta "Sem treino" já diz tudo). */}
          {aluno.treino && <span className="texto-suave">{descreverVencimento(aluno.treino.vence_em)}</span>}
          {!aluno.treino && pendencias.length === 0 && <span className="texto-suave">{vencimento}</span>}
        </span>
      </span>
      <span className="linha-aluno-lado">
        <span className="numero texto-suave">{aluno.codigo}</span>
        {mostrarPersonal && (aluno.personalNome
          ? <span className="texto-suave">{aluno.personalNome}</span>
          : <span className="texto-alerta">Sem personal</span>)}
      </span>
    </Link>
  )
}
