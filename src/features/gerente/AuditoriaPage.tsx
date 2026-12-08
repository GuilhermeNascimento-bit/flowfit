import { useState } from 'react'
import { Link } from 'react-router'
import Carregando from '../../components/Carregando'
import Escolha from '../../components/Escolha'
import EstadoVazio from '../../components/EstadoVazio'
import { formatarDataHora } from '../../lib/datas'
import { useCarregar } from '../../lib/useCarregar'
import { carregarEquipe, listarAuditoria } from './dados'

const ENTIDADES: Record<string, string> = {
  anamnese: 'Anamnese',
  treino: 'Treino',
  justificativa: 'Justificativa',
  aluno: 'Aluno',
  acesso: 'Catraca',
  biometria: 'Biometria',
}

// "Tudo" ('') é a primeira opção, como no antigo select nativo.
const OPCOES_FILTRO = [{ valor: '', rotulo: 'Tudo' }, ...Object.entries(ENTIDADES).map(([valor, rotulo]) => ({ valor, rotulo }))]

const ACOES: Record<string, string> = {
  ler: 'leu',
  criar: 'criou',
  alterar: 'alterou',
  renovar: 'renovou',
  corrigir: 'corrigiu',
  reatribuir: 'reatribuiu',
  importar: 'importou',
  gerar_token: 'gerou link de',
  revogar_token: 'revogou link de',
  cadastrar: 'cadastrou',
  remover: 'apagou',
  reconhecer: 'reconheceu na catraca virtual',
  passagem: 'registrou a entrada pela catraca virtual de',
}

const ROTULO_DETALHE: Record<string, string> = {
  campos: 'campos',
  concluir: 'concluiu',
  motivo: 'motivo',
  status: 'status',
  acessos_no_periodo: 'acessos',
  importados: 'importados',
  duplicados: 'duplicados',
  sem_aluno: 'sem aluno',
  invalidos: 'inválidos',
  de: 'de',
  para: 'para',
  consentimento_versao: 'termo',
  personal_id: 'personal',
  distancia: 'distância',
  segundos_ate_passar: 'segundos até passar',
}

/** Detalhes legíveis. A auditoria nunca guarda conteúdo de saúde, só nomes de campos e metadados. */
function resumirDetalhes(detalhes: unknown, nomes: Map<string, string>): string {
  if (!detalhes || typeof detalhes !== 'object') return ''
  return Object.entries(detalhes as Record<string, unknown>)
    .filter(([k, v]) => k in ROTULO_DETALHE && v !== null && v !== '')
    .map(([k, v]) => {
      const valor = Array.isArray(v) ? v.join(', ')
        : typeof v === 'boolean' ? (v ? 'sim' : 'não')
        : typeof v === 'string' ? nomes.get(v) ?? v
        : String(v)
      return `${ROTULO_DETALHE[k]}: ${valor}`
    })
    .join(' · ')
}

export default function AuditoriaPage() {
  const [entidade, setEntidade] = useState('')
  const registros = useCarregar(() => listarAuditoria(entidade || null), entidade)
  const equipe = useCarregar(carregarEquipe, 'equipe')
  const nomes = new Map((equipe.dados ?? []).map((u) => [u.id, u.nome]))

  return (
    <div className="pilha">
      <h1>Auditoria</h1>
      <p className="texto-suave">
        Toda leitura e alteração de anamnese e toda mudança de treino, justificativa e atribuição ficam registradas.
        Os registros não guardam dados de saúde, só quais campos foram mexidos.
      </p>

      <Escolha className="filtro" rotulo="Filtrar por" valor={entidade} aoMudar={setEntidade} opcoes={OPCOES_FILTRO} />

      {registros.erro && <p className="erro" role="alert">{registros.erro}</p>}
      {registros.dados && registros.dados.length === 0 && (
        <EstadoVazio titulo="Nenhum registro"
          texto={entidade ? `Nada registrado em “${ENTIDADES[entidade] ?? entidade}” ainda.` : 'Ainda não há ações registradas nesta academia.'} />
      )}
      {registros.dados && registros.dados.length > 0 && (
        <ul className="cartao lista auditoria">
          {registros.dados.map((r) => (
            <li key={r.id}>
              <div>
                <strong>{r.usuario_nome ?? 'Sistema / link do aluno'}</strong>{' '}
                {ACOES[r.acao] ?? r.acao} <span className="texto-suave">{(ENTIDADES[r.entidade] ?? r.entidade).toLowerCase()}</span>
                {r.aluno_nome && <> de <Link to={`/alunos/${r.aluno_id}`}>{r.aluno_nome}</Link></>}
              </div>
              <div className="texto-suave lista-detalhe">
                {formatarDataHora(r.criado_em)}
                {resumirDetalhes(r.detalhes, nomes) && <> · {resumirDetalhes(r.detalhes, nomes)}</>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {registros.carregando && <Carregando texto="Carregando registros…" />}
    </div>
  )
}
