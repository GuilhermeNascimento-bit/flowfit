import { Link, useParams } from 'react-router'
import Anel from '../../components/Anel'
import Carregando from '../../components/Carregando'
import { marcarNavegacao } from '../../lib/efeitos'
import { useUsuario } from '../auth/sessao'
import { descreverVencimento, formatarData } from '../../lib/datas'
import { useCarregar } from '../../lib/useCarregar'
import { carregarFicha } from './dados'
import SecaoAnamnese from './SecaoAnamnese'
import SecaoLink from './SecaoLink'
import SecaoPedidos from './SecaoPedidos'
import SecaoResponsavel from './SecaoResponsavel'
import SecaoTreino from './SecaoTreino'
import { cicloTreino, statusTreino } from './status'

/** Ficha do aluno. Personal responsável edita; gerente vê tudo e gera link. Quem decide de verdade são as RPCs. */
export default function AlunoPage() {
  const { id = '' } = useParams()
  const usuario = useUsuario()
  const ficha = useCarregar(() => carregarFicha(id), id)

  if (ficha.erro) return <p className="erro" role="alert">{ficha.erro}</p>
  if (!ficha.dados) {
    if (ficha.carregando) return <Carregando texto="Carregando ficha…" />
    return (
      <div className="cartao pilha">
        <h1>Aluno não encontrado</h1>
        <p className="texto-suave">O cadastro não existe ou não está sob sua responsabilidade.</p>
        <Link to="/alunos">Voltar para a lista</Link>
      </div>
    )
  }

  const { aluno, treinos, pedidos, anamnese, avisoDias } = ficha.dados
  const ehResponsavel = usuario.perfil === 'personal' && aluno.personalId === usuario.id
  const ehGerente = usuario.perfil === 'gerente'
  const treinoAtivo = treinos.find((t) => t.ativo) ?? null
  const ciclo = cicloTreino(treinoAtivo, statusTreino(treinoAtivo, avisoDias))

  return (
    <div className="pilha">
      <Link to="/alunos" className="voltar" viewTransition onClick={() => marcarNavegacao('tras')}>← Alunos</Link>
      <header className="cartao ficha-topo inclina">
        <div className="ficha-titulo">
          {/* Mesmos nomes de transição da linha clicada na lista: o anel e o nome "voam" até aqui. */}
          <span className="ficha-anel">
            <Anel fracao={ciclo.fracao} tom={ciclo.tom} tamanho={56}
              rotulo={treinoAtivo ? `Treino ${descreverVencimento(treinoAtivo.vence_em)}` : 'Sem treino'}>
              {ciclo.diasRestantes ?? ''}
            </Anel>
          </span>
          <h1 className="ficha-nome">{aluno.nome}</h1>
        </div>
        <p className="texto-suave">
          cód. {aluno.codigo}
          {aluno.telefone && <> · <a href={`tel:${aluno.telefone}`}>{formatarTelefone(aluno.telefone)}</a></>}
          {' '}· desde {formatarData(aluno.criadoEm)}
        </p>
        <p className="texto-suave">Personal: {aluno.personalNome ?? <strong className="texto-alerta">sem personal</strong>}</p>
      </header>

      {ehGerente && <SecaoResponsavel alunoId={aluno.id} personalAtual={aluno.personalId} aoMudar={ficha.recarregar} />}
      <SecaoTreino alunoId={aluno.id} treinos={treinos} avisoDias={avisoDias} podeEditar={ehResponsavel} aoMudar={ficha.recarregar} />
      <SecaoPedidos pedidos={pedidos} podeAtender={ehResponsavel || ehGerente} aoMudar={ficha.recarregar} />
      <SecaoAnamnese alunoId={aluno.id} status={anamnese.status} prazoEm={anamnese.prazoEm} podeEditar={ehResponsavel} aoSalvar={ficha.recarregar} />
      {(ehResponsavel || ehGerente) && <SecaoLink alunoId={aluno.id} alunoNome={aluno.nome} telefone={aluno.telefone} />}
    </div>
  )
}

function formatarTelefone(t: string) {
  const m = t.match(/^(\d{2})(\d{4,5})(\d{4})$/)
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : t
}
