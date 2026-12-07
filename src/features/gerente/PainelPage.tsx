import { useMemo } from 'react'
import { Link } from 'react-router'
import Etiqueta, { type Tom } from '../../components/Etiqueta'
import { descreverVencimento } from '../../lib/datas'
import { useCarregar } from '../../lib/useCarregar'
import Avisos from '../alunos/Avisos'
import { useUsuario } from '../auth/sessao'
import { carregarPainel } from './dados'
import { calcularPendencias, cargaPorPersonal, type AlunoComStatus } from './painel'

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

  if (painel.erro) return <p className="erro" role="alert">{painel.erro}</p>
  if (!painel.dados || !calculo) return <p className="texto-suave" aria-busy="true">Carregando painel…</p>

  const { pendencias: p, carga, personais, nomes } = calculo
  const total = painel.dados.alunos.length

  return (
    <div className="pilha">
      <h1>Painel da equipe</h1>

      <div className="indicadores">
        <Indicador valor={p.contestadas.length} rotulo={["justificativa contestada", "justificativas contestadas"]} tom="perigo" ancora="contestadas" />
        <Indicador valor={p.vencidos.length} rotulo={["treino vencido sem justificativa", "treinos vencidos sem justificativa"]} tom="perigo" ancora="vencidos" />
        <Indicador valor={p.anamnesesAtrasadas.length} rotulo={["anamnese atrasada", "anamneses atrasadas"]} tom="perigo" ancora="anamneses" />
        <Indicador valor={p.semPersonal.length} rotulo={["aluno sem personal", "alunos sem personal"]} tom="alerta" ancora="sem-personal" />
        <Indicador valor={p.vencendo.length} rotulo={["treino vencendo", "treinos vencendo"]} tom="alerta" ancora="vencendo" />
        <Indicador valor={total} rotulo={["aluno ativo", "alunos ativos"]} tom="neutro" />
      </div>

      <Avisos usuarioId={usuario.id} nomes={nomes} />

      <Lista id="contestadas" titulo="Justificativas contestadas pela catraca"
        explicacao="O personal disse que não encontrou o aluno, mas a catraca registrou entrada depois do vencimento."
        alunos={p.contestadas} detalhe={(a) => `${a.personalNome ?? 'sem personal'} · treino ${descreverVencimento(a.treino!.vence_em)}`} />
      <Lista id="vencidos" titulo="Treinos vencidos sem justificativa"
        alunos={p.vencidos} detalhe={(a) => `${a.personalNome ?? 'sem personal'} · ${descreverVencimento(a.treino!.vence_em)}`} />
      <Lista id="anamneses" titulo="Anamneses atrasadas"
        alunos={p.anamnesesAtrasadas} detalhe={(a) => a.personalNome ?? 'sem personal'} />
      <Lista id="sem-personal" titulo="Alunos sem personal"
        explicacao="Abra o aluno para escolher um personal."
        alunos={p.semPersonal} detalhe={() => 'aguardando atribuição'} />
      <Lista id="vencendo" titulo="Treinos vencendo"
        alunos={p.vencendo} detalhe={(a) => `${a.personalNome ?? 'sem personal'} · ${descreverVencimento(a.treino!.vence_em)}`} />

      <section className="pilha" aria-labelledby="titulo-carga">
        <div className="secao-topo">
          <h2 id="titulo-carga">Carga da equipe</h2>
          <Link to="/equipe">Gerenciar equipe</Link>
        </div>
        <ul className="cartao lista">
          {personais.map((u) => {
            const c = carga.get(u.id) ?? { alunos: 0, vencidos: 0, anamnesesAtrasadas: 0 }
            return (
              <li key={u.id} className="linha-equipe">
                <div>
                  <strong>{u.nome}</strong>
                  {!u.disponivel && <> <Etiqueta tom="neutro">indisponível</Etiqueta></>}
                </div>
                <div className="texto-suave lista-detalhe">
                  {c.alunos} {c.alunos === 1 ? 'aluno' : 'alunos'}
                  {c.vencidos > 0 && <> · <span className="texto-perigo">{c.vencidos} vencido{c.vencidos > 1 ? 's' : ''}</span></>}
                  {c.anamnesesAtrasadas > 0 && <> · <span className="texto-perigo">{c.anamnesesAtrasadas} anamnese{c.anamnesesAtrasadas > 1 ? 's' : ''} atrasada{c.anamnesesAtrasadas > 1 ? 's' : ''}</span></>}
                </div>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

function Indicador({ valor, rotulo, tom, ancora }: { valor: number; rotulo: [string, string]; tom: Tom; ancora?: string }) {
  const ativo = valor > 0 && tom !== 'neutro'
  const conteudo = (
    <>
      <span className={`indicador-valor ${ativo ? tom : ''}`}>{valor}</span>
      <span className="indicador-rotulo">{valor === 1 ? rotulo[0] : rotulo[1]}</span>
    </>
  )
  return ancora && valor > 0
    ? <a href={`#${ancora}`} className="cartao indicador">{conteudo}</a>
    : <div className="cartao indicador">{conteudo}</div>
}

function Lista({ id, titulo, explicacao, alunos, detalhe }: {
  id: string
  titulo: string
  explicacao?: string
  alunos: AlunoComStatus[]
  detalhe(a: AlunoComStatus): string
}) {
  if (alunos.length === 0) return null
  return (
    <section id={id} className="pilha" aria-labelledby={`titulo-${id}`}>
      <h2 id={`titulo-${id}`}>{titulo} ({alunos.length})</h2>
      {explicacao && <p className="texto-suave lista-detalhe">{explicacao}</p>}
      <ul className="cartao lista">
        {alunos.map((a) => (
          <li key={a.id}>
            <Link to={`/alunos/${a.id}`}><strong>{a.nome}</strong></Link>
            <div className="texto-suave lista-detalhe">{detalhe(a)}</div>
          </li>
        ))}
      </ul>
    </section>
  )
}
