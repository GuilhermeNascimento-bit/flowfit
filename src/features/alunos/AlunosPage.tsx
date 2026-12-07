import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import Anel from '../../components/Anel'
import Carregando from '../../components/Carregando'
import Etiqueta from '../../components/Etiqueta'
import { descreverVencimento } from '../../lib/datas'
import { abrirAluno, ordem } from '../../lib/efeitos'
import { Contagem } from '../../lib/useContagem'
import { useCarregar } from '../../lib/useCarregar'
import { useUsuario } from '../auth/sessao'
import Avisos from './Avisos'
import { carregarAlunos, type AlunoLista } from './dados'
import { cicloTreino, pendenciasAluno, prioridade, statusTreino, type StatusTreino } from './status'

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
      <div className="titulo-pagina">
        <h1>{ehGerente ? 'Alunos' : 'Meus alunos'}</h1>
        {lista.dados && <span className="titulo-contagem numero"><Contagem valor={lista.dados.alunos.length} /></span>}
      </div>

      {!ehGerente && <Avisos usuarioId={usuario.id} nomes={nomes} />}

      {lista.erro && <p className="erro" role="alert">{lista.erro}</p>}

      {lista.dados && (
        <>
          <input className="busca" type="search" placeholder="Buscar por nome ou código" aria-label="Buscar aluno"
            value={busca} onChange={(e) => setBusca(e.target.value)} />
          {ordenados.length === 0 ? (
            <p className="vazio">{busca ? `Ninguém com “${busca.trim()}”.` : 'Nenhum aluno ativo.'}</p>
          ) : (
            <ul className="linhas-alunos">
              {ordenados.map((a, i) => (
                <li key={a.id} style={ordem(i)}>
                  <LinhaAluno aluno={a} status={a.statusTreino} mostrarPersonal={ehGerente} />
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
