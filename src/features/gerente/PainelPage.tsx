import { useMemo } from 'react'
import { Link } from 'react-router'
import Carregando from '../../components/Carregando'
import EstadoErro from '../../components/EstadoErro'
import { Avatar, Badge, BarraProgresso, Card, type TomBadge } from '../../components/pulso'
import { useCarregar } from '../../lib/useCarregar'
import { PC, useMidia } from '../../lib/useMidia'
import Avisos from '../alunos/Avisos'
import { useUsuario } from '../auth/sessao'
import type { TomPendencia } from '../inicio/textos'
import { carregarPainel } from './dados'
import { emDiaPorPersonal, resumoPainel } from './painel'

/** Gerente não tem cor clara própria na referência: prazo usa o mesmo sol claro da atenção. */
const TOM_GERENTE: Record<TomPendencia, TomBadge> = { urgente: 'grafite', atencao: 'sol-claro', prazo: 'sol-claro' }
const MAX_PENDENCIAS = 8

/**
 * Visão geral do gerente: docs/flowfit-referencia/gerente.html (celular).
 * No PC: menu lateral + os mesmos números e barras no padrão da recepcao-desktop.html.
 */
export default function PainelPage() {
  const usuario = useUsuario()
  const painel = useCarregar(carregarPainel, 'painel')
  const pc = useMidia(PC)

  const calculo = useMemo(() => {
    if (!painel.dados) return null
    const { alunos, equipe, acessos } = painel.dados
    return {
      ...resumoPainel(alunos, acessos),
      emDia: emDiaPorPersonal(alunos),
      personais: equipe.filter((u) => u.perfil === 'personal' && u.ativo),
      nomes: new Map(alunos.map((a) => [a.id, a.nome])),
    }
  }, [painel.dados])

  if (painel.erro) return <EstadoErro titulo="Não deu para carregar o painel" mensagem={painel.erro} aoTentar={painel.recarregar} />
  if (!calculo) return <Carregando texto="Carregando painel…" />

  const kpis = [
    { numero: calculo.vencidos, rotulo: 'Treinos vencidos',
      detalhe: calculo.contestadas > 0 ? `${calculo.contestadas} contestado${calculo.contestadas > 1 ? 's' : ''} pela catraca` : 'Personal precisa renovar' },
    { numero: calculo.semPersonal, rotulo: 'Alunos sem personal', detalhe: 'Escolha um personal disponível' },
    { numero: calculo.anamnesesPendentes, rotulo: 'Anamneses pendentes',
      detalhe: calculo.anamnesesAtrasadas > 0 ? `${calculo.anamnesesAtrasadas} atrasada${calculo.anamnesesAtrasadas > 1 ? 's' : ''}` : 'Nenhuma atrasada' },
    { numero: calculo.sumidos, rotulo: 'Sumidos há 15+ dias', detalhe: 'Sem entrar na catraca' },
  ]

  const emDia = (
    <Card as="section" tamanho={pc ? 'secao' : 'padrao'} className="p-em-dia" aria-labelledby="titulo-em-dia">
      <div className="p-secao-cabeca p-secao-cabeca-base">
        <h2 id="titulo-em-dia" className={pc ? 'p-titulo-secao' : 'p-titulo-lista'}>Treinos em dia por personal</h2>
      </div>
      {calculo.personais.length === 0 && <p className="p-item-detalhe">Nenhum personal ativo.</p>}
      {calculo.personais.map((u) => {
        const e = calculo.emDia.get(u.id)
        const fracao = e?.fracao ?? null
        return (
          <div key={u.id} className="p-em-dia-linha">
            <div className="p-em-dia-texto">
              <span className="p-em-dia-nome">{u.nome}{!u.disponivel && <span className="p-em-dia-obs"> · indisponível</span>}</span>
              <span className="p-em-dia-valor">{fracao === null ? 'sem alunos' : `${Math.round(fracao * 100)}%`}</span>
            </div>
            <BarraProgresso fracao={fracao ?? 0} rotulo={`${u.nome}: treinos em dia`} />
          </div>
        )
      })}
    </Card>
  )

  const pendencias = (
    <Card as="section" tamanho={pc ? 'secao' : 'lista'} className="p-fila" aria-labelledby="titulo-pendencias">
      <div className="p-secao-cabeca">
        <h2 id="titulo-pendencias" className={pc ? 'p-titulo-secao' : 'p-titulo-lista'}>Pendências</h2>
        <span className={pc ? 'p-item-detalhe-pc' : 'p-item-detalhe'}>
          {calculo.pendencias.length} {calculo.pendencias.length === 1 ? 'aluno' : 'alunos'}
        </span>
      </div>
      {calculo.pendencias.length === 0 && (
        <p className="p-item-detalhe p-linha-vazia">Tudo em dia: nenhum aluno com treino ou anamnese pendente.</p>
      )}
      <ul className="p-lista">
        {calculo.pendencias.slice(0, MAX_PENDENCIAS).map(({ aluno, linha }) => (
          <li key={aluno.id}>
            <Link to={`/alunos/${aluno.id}`} className={pc ? 'p-linha p-linha-pc p-linha-fila' : 'p-linha'}>
              {pc && <Avatar nome={aluno.nome} tamanho={40} />}
              <span className="p-linha-corpo">
                <span className={pc ? 'p-item-nome-pc' : 'p-item-nome'}>{aluno.nome}</span>
                <span className={pc ? 'p-item-detalhe-pc' : 'p-item-detalhe'}>{linha.detalhe}</span>
              </span>
              <Badge tom={TOM_GERENTE[linha.tom]}>{linha.badge}</Badge>
            </Link>
          </li>
        ))}
      </ul>
      {calculo.pendencias.length > MAX_PENDENCIAS && (
        <Link to="/alunos" className="p-link-mais">Ver todos os {calculo.pendencias.length} alunos com pendência</Link>
      )}
    </Card>
  )

  if (!pc) {
    return (
      <div className="p-tela p-tela-celular">
        <header className="p-cabeca">
          <div className="p-cabeca-texto">
            <span className="p-saudacao">{usuario.academiaNome}</span>
            <h1 className="p-titulo-tela">Visão geral</h1>
          </div>
          <Avatar nome={usuario.nome} tom="accent" />
        </header>
        <div className="p-kpis p-kpis-2">
          {kpis.map((k) => (
            <Card key={k.rotulo} tamanho="kpi">
              <span className="p-kpi-numero">{k.numero}</span>
              <span className="p-kpi-rotulo">{k.rotulo}</span>
            </Card>
          ))}
        </div>
        {emDia}
        {pendencias}
        <Avisos usuarioId={usuario.id} nomes={calculo.nomes} />
      </div>
    )
  }

  return (
    <div className="p-tela p-tela-pc">
      <header className="p-cabeca">
        <div className="p-cabeca-texto">
          <span className="p-saudacao">{usuario.academiaNome}</span>
          <h1 className="p-titulo-tela-pc">Visão geral</h1>
        </div>
        <Avatar nome={usuario.nome} tom="accent" />
      </header>
      <div className="p-kpis p-kpis-4">
        {kpis.map((k) => (
          <Card key={k.rotulo} tamanho="kpi-pc">
            <span className="p-kpi-rotulo-pc">{k.rotulo}</span>
            <span className="p-kpi-numero-pc">{k.numero}</span>
            <span className="p-kpi-detalhe-pc">{k.detalhe}</span>
          </Card>
        ))}
      </div>
      <div className="p-recepcao-colunas">
        {pendencias}
        <div className="p-recepcao-lado">
          {emDia}
          <Avisos usuarioId={usuario.id} nomes={calculo.nomes} />
        </div>
      </div>
    </div>
  )
}
