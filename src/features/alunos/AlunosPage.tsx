import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import Etiqueta from '../../components/Etiqueta'
import { textoAviso, destinoAviso } from '../../lib/avisos'
import { descreverVencimento, formatarDataHora } from '../../lib/datas'
import { mensagemDeErro } from '../../lib/erros'
import { useCarregar } from '../../lib/useCarregar'
import { useUsuario } from '../auth/sessao'
import { carregarAlunos, carregarAvisos, marcarAvisosLidos, type AlunoLista } from './dados'
import { prioridade, ROTULO_ANAMNESE, ROTULO_TREINO, statusTreino } from './status'

export default function AlunosPage() {
  const usuario = useUsuario()
  const ehGerente = usuario.perfil === 'gerente'
  const lista = useCarregar(carregarAlunos, 'alunos')
  const [busca, setBusca] = useState('')

  const ordenados = useMemo(() => {
    if (!lista.dados) return []
    const agora = new Date()
    const termo = busca.trim().toLowerCase()
    return lista.dados.alunos
      .filter((a) => !termo || a.nome.toLowerCase().includes(termo) || a.codigo.includes(termo))
      .map((a) => ({ ...a, statusTreino: statusTreino(a.treino, lista.dados!.avisoDias, agora) }))
      .sort((a, b) => prioridade(a.statusTreino, a.anamnese) - prioridade(b.statusTreino, b.anamnese) || a.nome.localeCompare(b.nome))
  }, [lista.dados, busca])

  const nomes = useMemo(() => new Map(lista.dados?.alunos.map((a) => [a.id, a.nome])), [lista.dados])

  return (
    <div className="pilha">
      <h1>{ehGerente ? 'Alunos' : 'Meus alunos'}</h1>

      {!ehGerente && <Avisos usuarioId={usuario.id} nomes={nomes} />}

      {lista.erro && <p className="erro" role="alert">{lista.erro}</p>}

      {lista.dados && (
        <>
          <input className="busca" type="search" placeholder="Buscar por nome ou código" aria-label="Buscar aluno"
            value={busca} onChange={(e) => setBusca(e.target.value)} />
          <p className="texto-suave resumo-lista">
            {ordenados.length} {ordenados.length === 1 ? 'aluno' : 'alunos'} · os que precisam de ação aparecem primeiro
          </p>
          {ordenados.length === 0 ? (
            <div className="cartao texto-suave">Nenhum aluno encontrado.</div>
          ) : (
            <ul className="cartoes-alunos">
              {ordenados.map((a) => (
                <li key={a.id}>
                  <CartaoAluno aluno={a} statusTreinoAtual={a.statusTreino} mostrarPersonal={ehGerente} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {lista.carregando && <p className="texto-suave" aria-busy="true">Carregando alunos…</p>}
    </div>
  )
}

function CartaoAluno({ aluno, statusTreinoAtual, mostrarPersonal }: {
  aluno: AlunoLista
  statusTreinoAtual: ReturnType<typeof statusTreino>
  mostrarPersonal: boolean
}) {
  const rotuloTreino = ROTULO_TREINO[statusTreinoAtual]
  const rotuloAnamnese = ROTULO_ANAMNESE[aluno.anamnese]
  return (
    <Link to={`/alunos/${aluno.id}`} className="cartao cartao-aluno">
      <div className="cartao-aluno-topo">
        <strong>{aluno.nome}</strong>
        <span className="texto-suave">cód. {aluno.codigo}</span>
      </div>
      <div className="etiquetas">
        <Etiqueta tom={rotuloTreino.tom}>{rotuloTreino.texto}</Etiqueta>
        <Etiqueta tom={rotuloAnamnese.tom}>{rotuloAnamnese.texto}</Etiqueta>
        {aluno.pedidosAbertos > 0 && (
          <Etiqueta tom="alerta">{aluno.pedidosAbertos} {aluno.pedidosAbertos === 1 ? 'pedido' : 'pedidos'} de ajuste</Etiqueta>
        )}
      </div>
      <div className="texto-suave lista-detalhe">
        {aluno.treino ? `Treino ${descreverVencimento(aluno.treino.vence_em)}` : 'Ainda sem treino'}
        {mostrarPersonal && <> · {aluno.personalNome ?? <strong className="texto-alerta">sem personal</strong>}</>}
      </div>
    </Link>
  )
}

function Avisos({ usuarioId, nomes }: { usuarioId: string; nomes: Map<string, string> }) {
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
