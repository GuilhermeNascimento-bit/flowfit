import { useEffect, useRef, useState, type FormEvent } from 'react'
import Campo from '../../components/Campo'
import Carregando from '../../components/Carregando'
import Escolha from '../../components/Escolha'
import EstadoErro from '../../components/EstadoErro'
import Marcar from '../../components/Marcar'
import { formatarDataHora } from '../../lib/datas'
import { mensagemDeErro } from '../../lib/erros'
import { supabase } from '../../lib/supabase'
import { useUsuario } from '../auth/sessao'
import {
  CONDICOES, EXPERIENCIAS, FORM_VAZIO, montarArgsCadastro, OBJETIVOS, validarCadastro,
  type Condicao, type ErrosForm, type FormCadastro,
} from './formulario'
import { TERMOS } from './termos'

interface AlunoRecente {
  id: string
  nome: string
  codigo_externo: string
  criado_em: string
  personal: { nome: string } | null
}

interface Resultado {
  nome: string
  personalNome: string | null
}

type Objetivo = Exclude<FormCadastro['objetivo'], ''>
type Experiencia = FormCadastro['experiencia']
const OPCOES_OBJETIVO = (Object.entries(OBJETIVOS) as [Objetivo, string][]).map(([valor, rotulo]) => ({ valor, rotulo }))
// Experiência é opcional: "Não informado" ('') deixa desfazer a escolha, como o "Selecione…" do antigo select nativo.
const OPCOES_EXPERIENCIA: { valor: Experiencia; rotulo: string }[] = [
  { valor: '', rotulo: 'Não informado' },
  ...(Object.entries(EXPERIENCIAS) as [Exclude<Experiencia, ''>, string][]).map(([valor, rotulo]) => ({ valor, rotulo })),
]

const SELECT_RECENTE = 'id, nome, codigo_externo, criado_em, personal:usuario!aluno_personal_id_academia_id_fkey(nome)'

export default function CadastroPage() {
  const usuario = useUsuario()
  const [form, setForm] = useState<FormCadastro>(FORM_VAZIO)
  const [erros, setErros] = useState<ErrosForm>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [versaoTermo, setVersaoTermo] = useState<string | null>(null)
  // Sem o termo não dá para cadastrar: o erro aparece no lugar do termo, com "Tentar de novo".
  const [erroTermo, setErroTermo] = useState<string | null>(null)
  const [tentativaTermo, setTentativaTermo] = useState(0)
  const [recentes, setRecentes] = useState<AlunoRecente[]>([])
  const [atualizacao, setAtualizacao] = useState(0)
  const formRef = useRef<HTMLFormElement>(null)

  // Versão atual do termo da academia.
  useEffect(() => {
    let cancelado = false
    supabase.from('academia').select('versao_termo_atual').eq('id', usuario.academiaId).single()
      .then(({ data, error }) => {
        if (cancelado) return
        if (error) setErroTermo(mensagemDeErro(error))
        else setVersaoTermo(data.versao_termo_atual)
      })
    return () => {
      cancelado = true
    }
  }, [usuario.academiaId, tentativaTermo])

  function tentarTermoDeNovo() {
    setErroTermo(null)
    setTentativaTermo((n) => n + 1)
  }

  // Últimos cadastros (recarrega depois de cada cadastro).
  useEffect(() => {
    let cancelado = false
    supabase.from('aluno').select(SELECT_RECENTE).order('criado_em', { ascending: false }).limit(5)
      .then(({ data }) => {
        if (!cancelado && data) setRecentes(data)
      })
    return () => {
      cancelado = true
    }
  }, [atualizacao])

  const textoTermo = versaoTermo ? TERMOS[versaoTermo] : undefined

  function alterar<K extends keyof FormCadastro>(campo: K, valor: FormCadastro[K]) {
    setForm((f) => ({ ...f, [campo]: valor }))
    if (erros[campo]) setErros((e) => ({ ...e, [campo]: undefined }))
  }

  function alternarCondicao(c: Condicao) {
    alterar('condicoes', form.condicoes.includes(c) ? form.condicoes.filter((x) => x !== c) : [...form.condicoes, c])
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErroGeral(null)
    const novosErros = validarCadastro(form)
    setErros(novosErros)
    if (Object.keys(novosErros).length > 0) {
      // Leva o foco ao primeiro campo com erro.
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }

    setEnviando(true)
    try {
      const { data: alunoId, error } = await supabase.rpc('cadastrar_aluno', montarArgsCadastro(form, versaoTermo ?? ''))
      if (error) throw error
      const { data: aluno } = await supabase.from('aluno').select(SELECT_RECENTE).eq('id', alunoId).single()
      setResultado({ nome: aluno?.nome ?? form.nome, personalNome: aluno?.personal?.nome ?? null })
      setForm(FORM_VAZIO)
      setAtualizacao((n) => n + 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (erro) {
      setErroGeral(mensagemDeErro(erro))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="pilha">
      <h1>Cadastrar aluno</h1>

      {resultado && (
        <div className={`cartao resultado ${resultado.personalNome ? 'sucesso' : 'alerta'}`} role="status">
          <strong>Cadastro concluído: {resultado.nome}</strong>
          {resultado.personalNome ? (
            <p>Personal responsável: <strong>{resultado.personalNome}</strong>. O personal já foi avisado, e o prazo da anamnese começou a contar.</p>
          ) : (
            <p>Nenhum personal estava disponível. O gerente foi avisado para atribuir manualmente.</p>
          )}
          <button type="button" className="botao secundario" onClick={() => setResultado(null)}>
            Cadastrar outro aluno
          </button>
        </div>
      )}

      {!resultado && (
        <form ref={formRef} onSubmit={enviar} noValidate className="pilha">
          {erroGeral && <p className="erro" role="alert">{erroGeral}</p>}

          <fieldset className="cartao secao">
            <legend>Dados do aluno</legend>
            <div className="grade-campos">
              <Campo rotulo="Código no sistema da academia" erro={erros.codigo} dica="O mesmo ID do EVO/Pacto. Usado para cruzar com a catraca.">
                <input value={form.codigo} onChange={(e) => alterar('codigo', e.target.value)} autoComplete="off" />
              </Campo>
              <Campo rotulo="Nome completo" erro={erros.nome}>
                <input value={form.nome} onChange={(e) => alterar('nome', e.target.value)} autoComplete="off" />
              </Campo>
              <Campo rotulo="Telefone (WhatsApp)" erro={erros.telefone} opcional>
                <input type="tel" inputMode="tel" value={form.telefone} placeholder="(11) 99999-0000"
                  onChange={(e) => alterar('telefone', e.target.value)} />
              </Campo>
              <Campo rotulo="E-mail" erro={erros.email} opcional>
                <input type="email" inputMode="email" value={form.email} onChange={(e) => alterar('email', e.target.value)} />
              </Campo>
            </div>
          </fieldset>

          <fieldset className="cartao secao">
            <legend>Pré-anamnese</legend>
            <p className="aviso-sensivel">
              Dado de saúde: depois de salvo, só o personal responsável e a gerência conseguem ver.
            </p>
            <div className="grade-campos">
              <Escolha rotulo="Objetivo" erro={erros.objetivo} valor={form.objetivo} opcoes={OPCOES_OBJETIVO}
                aoMudar={(v) => alterar('objetivo', v)} />
              <Escolha rotulo="Experiência com musculação" opcional valor={form.experiencia} opcoes={OPCOES_EXPERIENCIA}
                aoMudar={(v) => alterar('experiencia', v)} />
            </div>

            <div className="campo">
              <span id="rotulo-condicoes">Condições de saúde informadas <span className="texto-suave">(opcional)</span></span>
              <div className="opcoes" role="group" aria-labelledby="rotulo-condicoes">
                {(Object.entries(CONDICOES) as [Condicao, string][]).map(([v, r]) => (
                  <Marcar key={v} marcado={form.condicoes.includes(v)} aoMudar={() => alternarCondicao(v)}>{r}</Marcar>
                ))}
              </div>
            </div>

            <Campo rotulo="Dores ou lesões" opcional>
              <textarea value={form.doresLesoes} onChange={(e) => alterar('doresLesoes', e.target.value)}
                placeholder="Ex.: dor no joelho direito ao agachar" />
            </Campo>
            <Campo rotulo="Medicamentos de uso contínuo" opcional>
              <input value={form.medicamentos} onChange={(e) => alterar('medicamentos', e.target.value)} />
            </Campo>
            <Campo rotulo="Observações" opcional>
              <textarea value={form.observacoes} onChange={(e) => alterar('observacoes', e.target.value)} />
            </Campo>
          </fieldset>

          <fieldset className="cartao secao">
            <legend>Consentimento (LGPD)</legend>
            {textoTermo ? (
              <>
                <p className="termo" tabIndex={0}>{textoTermo}</p>
                <Marcar marcado={form.aceitouTermo} aoMudar={(v) => alterar('aceitouTermo', v)}
                  invalido={Boolean(erros.aceitouTermo)} descritoPor={erros.aceitouTermo ? 'erro-aceite' : undefined}>
                  O aluno leu e aceitou o termo (versão {versaoTermo})
                </Marcar>
                {erros.aceitouTermo && <span id="erro-aceite" className="campo-erro">{erros.aceitouTermo}</span>}
              </>
            ) : versaoTermo ? (
              <p className="erro">O termo "{versaoTermo}" não tem texto cadastrado. Fale com o gerente.</p>
            ) : erroTermo ? (
              <EstadoErro titulo="Não deu para carregar o termo" mensagem={erroTermo} aoTentar={tentarTermoDeNovo} />
            ) : (
              <Carregando texto="Carregando termo…" />
            )}
          </fieldset>

          <button className="botao primario" disabled={enviando || !textoTermo}>
            {enviando ? 'Cadastrando…' : 'Cadastrar e atribuir personal'}
          </button>
        </form>
      )}

      {recentes.length > 0 && (
        <section className="pilha">
          <h2>Últimos cadastros</h2>
          <ul className="lista cartao">
            {recentes.map((a) => (
              <li key={a.id}>
                <div>
                  <strong>{a.nome}</strong>
                  <span className="texto-suave"> · cód. {a.codigo_externo}</span>
                </div>
                <div className="texto-suave lista-detalhe">
                  {formatarDataHora(a.criado_em)} ·{' '}
                  {a.personal ? a.personal.nome : <span className="etiqueta alerta">sem personal</span>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
