import { useState, type FormEvent } from 'react'
import Etiqueta from '../../components/Etiqueta'
import Segmentado, { type OpcaoSegmentada } from '../../components/Segmentado'
import { formatarData, formatarDataHora } from '../../lib/datas'
import { mensagemDeErro } from '../../lib/erros'
import { supabase } from '../../lib/supabase'
import { CAMPOS_ANAMNESE, exibirDadosAnamnese, exibirPreAnamnese, lerDadosAnamnese, limparDadosAnamnese, type DadosAnamnese } from './anamnese'
import { ROTULO_ANAMNESE, type StatusAnamnese } from './status'

interface Props {
  alunoId: string
  status: StatusAnamnese
  prazoEm: string | null
  podeEditar: boolean
  aoSalvar(): void
}

// Mesmos valores do antigo select nativo: '' (não informado), 'sim', 'não'.
type SimNao = '' | 'sim' | 'não'
const SIM_NAO: OpcaoSegmentada<SimNao>[] = [
  { valor: 'sim', rotulo: 'Sim' },
  { valor: 'não', rotulo: 'Não' },
  { valor: '', rotulo: 'Não informado' },
]
const lerSimNao = (v: string | undefined): SimNao => (v === 'sim' || v === 'não' ? v : '')

interface AnamneseLida {
  pre: unknown
  dados: DadosAnamnese
  concluidaEm: string | null
}

export default function SecaoAnamnese({ alunoId, status, prazoEm, podeEditar, aoSalvar }: Props) {
  const [lida, setLida] = useState<AnamneseLida | null>(null)
  const [form, setForm] = useState<DadosAnamnese>({})
  const [abrindo, setAbrindo] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [mensagem, setMensagem] = useState<string | null>(null)
  const rotulo = ROTULO_ANAMNESE[status]

  // Leitura só sob demanda: cada abertura fica registrada na auditoria (LGPD).
  async function abrir() {
    setErro(null)
    setAbrindo(true)
    try {
      const { data, error } = await supabase.rpc('ler_anamnese', { p_aluno_id: alunoId })
      if (error) throw error
      const r = data as { pre_anamnese: unknown; dados: unknown; concluida_em: string | null }
      const dados = lerDadosAnamnese(r.dados)
      setLida({ pre: r.pre_anamnese, dados, concluidaEm: r.concluida_em })
      setForm(dados)
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setAbrindo(false)
    }
  }

  async function salvar(concluir: boolean) {
    setErro(null)
    setMensagem(null)
    const dados = limparDadosAnamnese(form)
    if (Object.keys(dados).length === 0) {
      setErro('Preencha ao menos um campo.')
      return
    }
    setSalvando(true)
    try {
      const { error } = await supabase.rpc('salvar_anamnese', { p_aluno_id: alunoId, p_dados: dados, p_concluir: concluir })
      if (error) throw error
      setMensagem(concluir ? 'Anamnese concluída.' : 'Rascunho salvo.')
      setLida((l) => l && { ...l, dados, concluidaEm: concluir ? l.concluidaEm ?? new Date().toISOString() : l.concluidaEm })
      aoSalvar()
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setSalvando(false)
    }
  }

  function enviar(e: FormEvent) {
    e.preventDefault()
    void salvar(true)
  }

  return (
    <section id="secao-anamnese" className="cartao pilha" aria-labelledby="titulo-anamnese">
      <div className="secao-topo">
        <h2 id="titulo-anamnese" tabIndex={-1}>Anamnese</h2>
        <Etiqueta tom={rotulo.tom}>{rotulo.texto}</Etiqueta>
      </div>
      {status !== 'concluida' && prazoEm && (
        <p className="texto-suave">Prazo: {formatarData(prazoEm)}</p>
      )}

      {!lida && (
        <div className="pilha">
          <p className="texto-suave lista-detalhe">Dado de saúde. Abrir registra seu acesso na auditoria.</p>
          <button className="botao secundario" onClick={() => void abrir()} disabled={abrindo}>
            {abrindo ? 'Abrindo…' : podeEditar && status !== 'concluida' ? 'Abrir e preencher anamnese' : 'Abrir anamnese'}
          </button>
        </div>
      )}

      {erro && <p className="erro" role="alert">{erro}</p>}
      {mensagem && <p className="sucesso-texto" role="status">{mensagem}</p>}

      {lida && (
        <>
          <div>
            <h3>Pré-anamnese (recepção)</h3>
            <dl className="definicoes">
              {exibirPreAnamnese(lida.pre).map((p) => (
                <div key={p.rotulo}><dt>{p.rotulo}</dt><dd>{p.valor}</dd></div>
              ))}
            </dl>
          </div>

          {podeEditar ? (
            <form onSubmit={enviar} className="pilha">
              <h3>Anamnese completa</h3>
              <div className="grade-campos">
                {CAMPOS_ANAMNESE.map((c) => c.tipo === 'sim_nao' ? (
                  <Segmentado key={c.chave} rotulo={c.rotulo} opcoes={SIM_NAO}
                    valor={lerSimNao(form[c.chave])}
                    aoMudar={(v) => setForm((f) => ({ ...f, [c.chave]: v }))} />
                ) : (
                  <label key={c.chave} className={`campo ${c.tipo === 'texto_longo' ? 'campo-largo' : ''}`}>
                    <span>{c.rotulo}</span>
                    {c.tipo === 'texto_longo' ? (
                      <textarea value={form[c.chave] ?? ''} onChange={(e) => setForm((f) => ({ ...f, [c.chave]: e.target.value }))} />
                    ) : (
                      <input value={form[c.chave] ?? ''} onChange={(e) => setForm((f) => ({ ...f, [c.chave]: e.target.value }))} />
                    )}
                  </label>
                ))}
              </div>
              <div className="acoes">
                <button className="botao primario" disabled={salvando}>
                  {lida.concluidaEm ? 'Salvar alterações' : 'Concluir anamnese'}
                </button>
                {!lida.concluidaEm && (
                  <button type="button" className="botao secundario" disabled={salvando} onClick={() => void salvar(false)}>
                    Salvar rascunho
                  </button>
                )}
              </div>
            </form>
          ) : (
            <div>
              <h3>Anamnese completa</h3>
              {Object.keys(lida.dados).length === 0 ? (
                <p className="texto-suave">Ainda não preenchida pelo personal.</p>
              ) : (
                <dl className="definicoes">
                  {exibirDadosAnamnese(lida.dados).map((d) => (
                    <div key={d.rotulo}><dt>{d.rotulo}</dt><dd>{d.valor}</dd></div>
                  ))}
                </dl>
              )}
            </div>
          )}
          {lida.concluidaEm && <p className="texto-suave lista-detalhe">Concluída em {formatarDataHora(lida.concluidaEm)}</p>}
        </>
      )}
    </section>
  )
}
