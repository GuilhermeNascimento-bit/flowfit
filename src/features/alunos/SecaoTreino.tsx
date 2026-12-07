import { useState, type FormEvent } from 'react'
import BarraCiclo from '../../components/BarraCiclo'
import Etiqueta from '../../components/Etiqueta'
import { descreverVencimento, formatarData } from '../../lib/datas'
import { mensagemDeErro } from '../../lib/erros'
import { supabase } from '../../lib/supabase'
import type { Database } from '../../lib/database.types'
import type { TreinoCompleto } from './dados'
import EditorTreino from './EditorTreino'
import { cicloTreino, ROTULO_MOTIVO, ROTULO_TREINO, statusTreino, type Motivo } from './status'
import { lerTreino, totalExercicios, treinoVazio, type ConteudoTreino } from './treino'
import TreinoDivisoes from './TreinoDivisoes'
import VisualTreino from './VisualTreino'

interface Props {
  alunoId: string
  treinos: TreinoCompleto[]
  avisoDias: number
  podeEditar: boolean
  aoMudar(): void
}

type Modo = null | 'renovar' | 'corrigir'

export default function SecaoTreino({ alunoId, treinos, avisoDias, podeEditar, aoMudar }: Props) {
  const [modo, setModo] = useState<Modo>(null)
  const ativo = treinos.find((t) => t.ativo) ?? null
  const historico = treinos.filter((t) => !t.ativo)
  const status = statusTreino(ativo, avisoDias)
  const rotulo = ROTULO_TREINO[status]
  const conteudoAtivo = ativo ? lerTreino(ativo.conteudo) : null

  async function salvar(conteudo: ConteudoTreino) {
    const { error } = await supabase.rpc('salvar_treino', {
      p_aluno_id: alunoId,
      p_conteudo: conteudo as unknown as Database['public']['Functions']['salvar_treino']['Args']['p_conteudo'],
      p_modo: modo === 'corrigir' ? 'corrigir' : 'renovar',
    })
    if (error) throw error
    setModo(null)
    aoMudar()
  }

  // Abre o editor e leva a tela até ele (no celular o botão pode estar longe do topo da seção).
  function abrirEditor(m: Exclude<Modo, null>) {
    setModo(m)
    requestAnimationFrame(() => {
      const secao = document.getElementById('secao-treino')
      secao?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
      secao?.querySelector<HTMLElement>('.exercicio-nome input')?.focus({ preventScroll: true })
    })
  }

  if (modo) {
    return (
      <section id="secao-treino" className="cartao">
        <EditorTreino
          inicial={conteudoAtivo && conteudoAtivo.divisoes.length > 0 ? conteudoAtivo : treinoVazio()}
          titulo={modo === 'corrigir' ? 'Corrigir treino atual' : ativo ? 'Renovar treino (novo ciclo)' : 'Montar primeiro treino'}
          rotuloSalvar={modo === 'corrigir' ? 'Salvar correção' : 'Salvar e iniciar ciclo'}
          aviso={modo === 'corrigir'
            ? `A correção mantém o vencimento atual (${ativo ? formatarData(ativo.vence_em) : ''}).`
            : ativo ? 'O treino atual vai para o histórico e começa um ciclo novo.' : undefined}
          aoSalvar={salvar}
          aoCancelar={() => setModo(null)}
        />
      </section>
    )
  }

  return (
    <section id="secao-treino" className="cartao pilha" aria-labelledby="titulo-treino">
      <div className="secao-topo">
        <h2 id="titulo-treino" tabIndex={-1}>Treino</h2>
        <Etiqueta tom={rotulo.tom}>{rotulo.texto}</Etiqueta>
      </div>

      {ativo && conteudoAtivo ? (
        <>
          <div className="treino-resumo">
            <BarraCiclo ciclo={cicloTreino(ativo, status)} />
            <p className="texto-suave">
              Início {formatarData(ativo.inicio_em)} · vence {formatarData(ativo.vence_em)} ({descreverVencimento(ativo.vence_em)})
              · {totalExercicios(conteudoAtivo)} exercícios
            </p>
          </div>

          {(status === 'vencido' || status === 'justificado' || status === 'contestado') && (
            <Justificativa treino={ativo} podeJustificar={podeEditar && status === 'vencido'} aoMudar={aoMudar} />
          )}

          <TreinoDivisoes treino={conteudoAtivo} />

          {podeEditar && (
            <div className="acoes">
              <button className="botao primario" onClick={() => abrirEditor('renovar')}>Renovar treino</button>
              <button className="botao secundario" onClick={() => abrirEditor('corrigir')}>Corrigir</button>
            </div>
          )}
        </>
      ) : (
        <>
          <p className="texto-suave">Este aluno ainda não tem treino.</p>
          {podeEditar && <button className="botao primario" onClick={() => abrirEditor('renovar')}>Montar primeiro treino</button>}
        </>
      )}

      {historico.length > 0 && (
        <details className="historico">
          <summary>Histórico ({historico.length} {historico.length === 1 ? 'treino anterior' : 'treinos anteriores'})</summary>
          <ul className="lista">
            {historico.map((t) => (
              <li key={t.id}>
                <details>
                  <summary>
                    {formatarData(t.inicio_em)} a {formatarData(t.encerrado_em ?? t.vence_em)}
                    {t.personalNome && <span className="texto-suave"> · {t.personalNome}</span>}
                    {t.justificativa && <span className="texto-suave"> · justificado</span>}
                  </summary>
                  <VisualTreino treino={lerTreino(t.conteudo)} />
                </details>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

function Justificativa({ treino, podeJustificar, aoMudar }: { treino: TreinoCompleto; podeJustificar: boolean; aoMudar(): void }) {
  const [motivo, setMotivo] = useState<Motivo | ''>('')
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const j = treino.justificativa

  if (j) {
    return (
      <div className={`resultado cartao ${j.status === 'contestada' ? 'alerta' : 'sucesso'}`}>
        <strong>Justificativa: {ROTULO_MOTIVO[j.motivo]}</strong>
        {j.texto && <p>{j.texto}</p>}
        {j.status === 'contestada' ? (
          <p>
            <Etiqueta tom="perigo">contestada</Etiqueta> A catraca registrou {j.acessos_no_periodo}{' '}
            {j.acessos_no_periodo === 1 ? 'entrada' : 'entradas'} depois do vencimento. O gerente foi avisado.
          </p>
        ) : (
          <p className="texto-suave lista-detalhe">Registrada em {formatarData(j.criado_em)}. O aluno continua recebendo o aviso de vencimento.</p>
        )}
      </div>
    )
  }

  if (!podeJustificar) return null

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!motivo) return setErro('Escolha o motivo.')
    if (motivo === 'outro' && !texto.trim()) return setErro('Descreva o motivo.')
    setErro(null)
    setEnviando(true)
    try {
      const { error } = await supabase.rpc('justificar_treino_vencido', {
        p_treino_id: treino.id, p_motivo: motivo, p_texto: texto.trim(),
      })
      if (error) throw error
      aoMudar()
    } catch (err) {
      setErro(mensagemDeErro(err))
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={enviar} className="cartao pilha justificativa">
      <strong>Treino vencido. Não conseguiu renovar? Justifique.</strong>
      <label className="campo">
        <span>Motivo</span>
        <select value={motivo} onChange={(e) => setMotivo(e.target.value as Motivo | '')}>
          <option value="">Selecione…</option>
          {Object.entries(ROTULO_MOTIVO).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
        </select>
      </label>
      {motivo === 'nao_encontrei_aluno' && (
        <p className="aviso-sensivel">O sistema confere a catraca: se o aluno entrou na academia depois do vencimento, a justificativa vai como contestada para o gerente.</p>
      )}
      <label className="campo">
        <span>Detalhes {motivo !== 'outro' && <span className="texto-suave">(opcional)</span>}</span>
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} />
      </label>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <button className="botao secundario" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar justificativa'}</button>
    </form>
  )
}
