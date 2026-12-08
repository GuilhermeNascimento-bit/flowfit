import { useMemo } from 'react'
import { Link } from 'react-router'
import Anel from '../../components/Anel'
import Carregando from '../../components/Carregando'
import EstadoErro from '../../components/EstadoErro'
import EstadoVazio from '../../components/EstadoVazio'
import { descreverVencimento, formatarDiaExtenso } from '../../lib/datas'
import { abrirAluno, ordem } from '../../lib/efeitos'
import { useCarregar } from '../../lib/useCarregar'
import { Contagem } from '../../lib/useContagem'
import Avisos from '../alunos/Avisos'
import { cicloTreino } from '../alunos/status'
import { useUsuario } from '../auth/sessao'
import { carregarPainel } from './dados'
import { calcularPendencias, cargaPorPersonal, type AlunoComStatus } from './painel'

/**
 * Painel do gerente: uma fila do que pede ação, do mais grave ao mais leve.
 * Grupo vazio não aparece; sem pendências, a fila diz isso em uma linha.
 */
export default function PainelPage() {
  const usuario = useUsuario()
  const painel = useCarregar(carregarPainel, 'painel')

  const calculo = useMemo(() => {
    if (!painel.dados) return null
    return {
      pendencias: calcularPendencias(painel.dados.alunos),
      carga: cargaPorPersonal(painel.dados.alunos),
      personais: painel.dados.equipe.filter((u) => u.perfil === 'personal' && u.ativo),
      nomes: new Map(painel.dados.alunos.map((a) => [a.id, a.nome])),
    }
  }, [painel.dados])

  if (painel.erro) return <EstadoErro titulo="Não deu para carregar o painel" mensagem={painel.erro} aoTentar={painel.recarregar} />
  if (!painel.dados || !calculo) return <Carregando texto="Carregando painel…" />

  const { pendencias: p, carga, personais, nomes } = calculo
  const comPersonal = (a: AlunoComStatus) => a.personalNome ?? 'Sem personal'
  const vencimento = (a: AlunoComStatus) => (a.treino ? descreverVencimento(a.treino.vence_em) : '')

  const grupos: Grupo[] = [
    { id: 'contestadas', titulo: 'Contestadas pela catraca', alunos: p.contestadas, lado: vencimento },
    { id: 'vencidos', titulo: 'Treino vencido, sem justificativa', alunos: p.vencidos, lado: vencimento },
    { id: 'anamneses', titulo: 'Anamnese atrasada', alunos: p.anamnesesAtrasadas, lado: () => '' },
    { id: 'sem-personal', titulo: 'Sem personal', alunos: p.semPersonal, lado: () => 'Escolher personal' },
    { id: 'vencendo', titulo: 'Treino vencendo', alunos: p.vencendo, lado: vencimento },
  ].filter((g) => g.alunos.length > 0)

  const maiorCarga = Math.max(1, ...personais.map((u) => carga.get(u.id)?.alunos ?? 0))

  return (
    <div className="painel">
      <header className="painel-topo">
        <h1>Painel</h1>
        <p className="texto-suave">{formatarDiaExtenso(new Date())}</p>
      </header>

      <section className="fila" aria-label="Pendências">
        {grupos.length === 0 && <EstadoVazio comemoracao titulo="Tudo em dia" texto="Nada pendente. Todos os alunos estão com treino e anamnese em dia." />}
        {grupos.map((g, gi) => (
          <section key={g.id} id={g.id} className="fila-grupo" style={ordem(gi, '--g')} aria-labelledby={`titulo-${g.id}`}>
            <h2 id={`titulo-${g.id}`}>
              {g.titulo} <span className="numero texto-suave"><Contagem valor={g.alunos.length} /></span>
            </h2>
            <ul className="linhas-alunos">
              {g.alunos.map((a, i) => {
                const ciclo = cicloTreino(a.treino, a.statusTreino)
                return (
                  <li key={a.id} style={ordem(i)}>
                    <Link to={`/alunos/${a.id}`} className="linha-aluno brilho" viewTransition
                      onClick={(e) => abrirAluno(e.currentTarget)}>
                      <Anel fracao={ciclo.fracao} tom={ciclo.tom} tamanho={36}
                        rotulo={a.treino ? `Treino ${descreverVencimento(a.treino.vence_em)}` : 'Sem treino'}>
                        {ciclo.diasRestantes ?? ''}
                      </Anel>
                      <span className="linha-aluno-corpo">
                        <span className="linha-aluno-nome">{a.nome}</span>
                        <span className={a.personalNome ? 'linha-aluno-detalhe texto-suave' : 'linha-aluno-detalhe texto-alerta'}>
                          {comPersonal(a)}
                        </span>
                      </span>
                      <span className="linha-aluno-lado texto-suave">{g.lado(a)}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </section>

      <aside className="painel-lado">
        <Avisos usuarioId={usuario.id} nomes={nomes} />

        <section className="equipe-resumo" aria-labelledby="titulo-carga">
          <div className="avisos-topo">
            <h2 id="titulo-carga">Equipe</h2>
            <Link to="/equipe" className="link-discreto">Gerenciar</Link>
          </div>
          <ul className="linhas-carga">
            {personais.map((u, i) => {
              const c = carga.get(u.id) ?? { alunos: 0, vencidos: 0, anamnesesAtrasadas: 0 }
              const problemas = c.vencidos + c.anamnesesAtrasadas
              return (
                <li key={u.id} style={ordem(i)}>
                  <span className="carga-nome">
                    {u.nome}
                    {!u.disponivel && <span className="texto-suave"> (indisponível)</span>}
                  </span>
                  <span className="carga-barra" aria-hidden="true">
                    <span style={{ width: `${(c.alunos / maiorCarga) * 100}%` }} />
                  </span>
                  <span className="carga-numero numero"><Contagem valor={c.alunos} /></span>
                  {problemas > 0 && (
                    <span className="carga-problemas texto-perigo">
                      {[c.vencidos > 0 && `${c.vencidos} vencido${c.vencidos > 1 ? 's' : ''}`,
                        c.anamnesesAtrasadas > 0 && `${c.anamnesesAtrasadas} anamnese${c.anamnesesAtrasadas > 1 ? 's' : ''} atrasada${c.anamnesesAtrasadas > 1 ? 's' : ''}`]
                        .filter(Boolean).join(', ')}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
          <p className="texto-suave carga-total"><Contagem valor={painel.dados.alunos.length} /> alunos ativos</p>
        </section>
      </aside>
    </div>
  )
}

interface Grupo {
  id: string
  titulo: string
  alunos: AlunoComStatus[]
  lado(a: AlunoComStatus): string
}
