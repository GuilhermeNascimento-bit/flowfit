import { Link, useParams } from 'react-router'
import Anel from '../../components/Anel'
import type { Tom } from '../../components/Etiqueta'
import Carregando from '../../components/Carregando'
import EstadoErro from '../../components/EstadoErro'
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
import { iniciais } from '../aluno/textos'
import { cicloTreino, ROTULO_ANAMNESE, ROTULO_TREINO, statusTreino, type StatusAnamnese } from './status'

/** Ficha do aluno. Personal responsável edita; gerente vê tudo e gera link. Quem decide de verdade são as RPCs. */
export default function AlunoPage() {
  const { id = '' } = useParams()
  const usuario = useUsuario()
  const ficha = useCarregar(() => carregarFicha(id), id)

  if (ficha.erro) return <EstadoErro titulo="Não deu para abrir a ficha" mensagem={ficha.erro} aoTentar={ficha.recarregar} />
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
  const status = statusTreino(treinoAtivo, avisoDias)
  const ciclo = cicloTreino(treinoAtivo, status)
  const abertos = pedidos.filter((p) => p.status === 'aberto').length

  return (
    // key: trocou de aluno, as seções começam do zero (anamnese aberta, formulários etc.).
    <div className="pilha ficha" key={aluno.id}>
      <Link to="/alunos" className="voltar" viewTransition onClick={() => marcarNavegacao('tras')}>← Alunos</Link>
      <header className="cartao ficha-topo inclina">
        <div className="ficha-titulo">
          {/* Mesmos nomes de transição do cartão clicado na lista: o anel e o nome "voam" até aqui. */}
          <span className="ficha-anel">
            <Anel fracao={ciclo.fracao} tom={ciclo.tom} tamanho={72} espessura={5}
              rotulo={treinoAtivo ? `Treino ${descreverVencimento(treinoAtivo.vence_em)}` : 'Sem treino'}>
              {iniciais(aluno.nome)}
            </Anel>
          </span>
          <div className="ficha-identidade">
            <h1 className="ficha-nome">{aluno.nome}</h1>
            <p className="texto-suave">
              cód. <span className="numero">{aluno.codigo}</span> · desde {formatarData(aluno.criadoEm)}
            </p>
            <p className="texto-suave">Personal: {aluno.personalNome ?? <strong className="texto-alerta">sem personal</strong>}</p>
          </div>
        </div>
        {aluno.telefone && (
          <div className="acoes-rapidas">
            <a className="pilula" href={`tel:${aluno.telefone}`}>Ligar · {formatarTelefone(aluno.telefone)}</a>
          </div>
        )}
      </header>

      <nav className="resumo-ficha" aria-label="Resumo do aluno">
        <BlocoResumo alvo="secao-treino" rotulo="Treino" tom={ROTULO_TREINO[status].tom}
          valor={ciclo.dia ? `Dia ${ciclo.dia} de ${ciclo.totalDias}` : 'Sem treino'} detalhe={maiuscula(ROTULO_TREINO[status].texto)} />
        <BlocoResumo alvo="secao-anamnese" rotulo="Anamnese" tom={ROTULO_ANAMNESE[anamnese.status].tom}
          valor={ANAMNESE_CURTA[anamnese.status]} />
        <BlocoResumo alvo="secao-pedidos" rotulo="Pedidos" tom={abertos > 0 ? 'info' : 'neutro'}
          valor={abertos === 0 ? 'Nenhum aberto' : abertos === 1 ? '1 aberto' : `${abertos} abertos`} />
      </nav>

      {ehGerente && <SecaoResponsavel alunoId={aluno.id} personalAtual={aluno.personalId} aoMudar={ficha.recarregar} />}
      <SecaoTreino alunoId={aluno.id} treinos={treinos} avisoDias={avisoDias} podeEditar={ehResponsavel} aoMudar={ficha.recarregar} />
      <SecaoPedidos pedidos={pedidos} podeAtender={ehResponsavel || ehGerente} aoMudar={ficha.recarregar} />
      <SecaoAnamnese alunoId={aluno.id} status={anamnese.status} prazoEm={anamnese.prazoEm} podeEditar={ehResponsavel} aoSalvar={ficha.recarregar} />
      {(ehResponsavel || ehGerente) && <SecaoLink alunoId={aluno.id} alunoNome={aluno.nome} telefone={aluno.telefone} />}
    </div>
  )
}

const ANAMNESE_CURTA: Record<StatusAnamnese, string> = { concluida: 'Concluída', pendente: 'Pendente', atrasada: 'Atrasada' }
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Bloco do resumo: leva até a seção (rola e põe o foco no título). */
function BlocoResumo({ alvo, rotulo, valor, detalhe, tom }: { alvo: string; rotulo: string; valor: string; detalhe?: string; tom: Tom }) {
  function ir() {
    const secao = document.getElementById(alvo)
    if (!secao) return
    secao.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
    secao.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
  }
  return (
    <button type="button" className={`bloco-resumo ${tom}`} onClick={ir}>
      <span className="bloco-rotulo">{rotulo}</span>
      <span className="bloco-valor">{valor}</span>
      {detalhe && <span className="bloco-detalhe">{detalhe}</span>}
    </button>
  )
}

function formatarTelefone(t: string) {
  const m = t.match(/^(\d{2})(\d{4,5})(\d{4})$/)
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : t
}
