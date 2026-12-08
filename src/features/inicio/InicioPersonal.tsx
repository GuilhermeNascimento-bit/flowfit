import { useMemo } from 'react'
import { Link } from 'react-router'
import Carregando from '../../components/Carregando'
import EstadoErro from '../../components/EstadoErro'
import { Avatar, Badge, BlocoEmBreve, Botao, Card, type TomBadge } from '../../components/pulso'
import { useCarregar } from '../../lib/useCarregar'
import { primeiroNome } from '../aluno/textos'
import { carregarAlunos } from '../alunos/dados'
import { prioridade, statusTreino } from '../alunos/status'
import { useUsuario } from '../auth/sessao'
import { pendenciaPrincipal, saudacao, type TomPendencia } from './textos'

/** Badge do personal (personal.html): Vencido grafite · Anamnese sol claro · "3 dias" menta claro. */
const TOM_PERSONAL: Record<TomPendencia, TomBadge> = { urgente: 'grafite', atencao: 'sol-claro', prazo: 'menta-claro' }

/** Tela inicial do personal: docs/flowfit-referencia/personal.html. */
export default function InicioPersonal() {
  const usuario = useUsuario()
  const lista = useCarregar(carregarAlunos, 'alunos')

  const pendencias = useMemo(() => {
    if (!lista.dados) return []
    const agora = new Date()
    return lista.dados.alunos
      .map((a) => {
        const st = statusTreino(a.treino, lista.dados!.avisoDias, agora)
        return { aluno: a, peso: prioridade(st, a.anamnese), linha: pendenciaPrincipal({ ...a, statusTreino: st }, agora) }
      })
      .filter((p) => p.linha !== null)
      .sort((a, b) => a.peso - b.peso || a.aluno.nome.localeCompare(b.aluno.nome))
  }, [lista.dados])

  if (lista.erro) return <EstadoErro titulo="Não deu para carregar seus alunos" mensagem={lista.erro} aoTentar={lista.recarregar} />

  return (
    <div className="p-tela p-tela-celular">
      <header className="p-cabeca">
        <div className="p-cabeca-texto">
          <span className="p-saudacao">{saudacao()}</span>
          <h1 className="p-titulo-tela">{primeiroNome(usuario.nome)}</h1>
        </div>
        <Avatar nome={usuario.nome} tom="accent" />
      </header>

      {/* Agenda ainda não existe no FlowFit: bloco igual à referência, desativado. */}
      <BlocoEmBreve rotulo="Agenda do dia">
        <Card tom="grafite" tamanho="destaque">
          <span className="p-rotulo-escuro">HOJE</span>
          <span className="p-titulo-card">Agenda do dia</span>
          <span className="p-sub-escuro">Os alunos agendados vão aparecer aqui</span>
          <Botao tamanho="bloco">Ver agenda</Botao>
        </Card>
      </BlocoEmBreve>

      <Card as="section" tamanho="lista" aria-labelledby="titulo-pendencias">
        <h2 id="titulo-pendencias" className="p-titulo-lista">Pendências</h2>
        {!lista.dados && <Carregando texto="Carregando pendências…" />}
        {lista.dados && pendencias.length === 0 && (
          <p className="p-item-detalhe p-linha-vazia">Nenhuma pendência. Todos os seus alunos estão em dia.</p>
        )}
        {pendencias.length > 0 && (
          <ul className="p-lista">
            {pendencias.map(({ aluno, linha }) => (
              <li key={aluno.id}>
                <Link to={`/alunos/${aluno.id}`} className="p-linha">
                  <span className="p-linha-corpo">
                    <span className="p-item-nome">{aluno.nome}</span>
                    <span className="p-item-detalhe">{linha!.detalhe}</span>
                  </span>
                  <Badge tom={TOM_PERSONAL[linha!.tom]}>{linha!.badge}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
