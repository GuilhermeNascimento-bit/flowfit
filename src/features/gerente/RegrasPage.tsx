import { useState, type FormEvent } from 'react'
import Campo from '../../components/Campo'
import { mensagemDeErro } from '../../lib/erros'
import { useCarregar } from '../../lib/useCarregar'
import { TERMOS } from '../recepcao/termos'
import { carregarRegras, salvarRegras } from './dados'
import { validarRegras, type ErrosRegras, type RegrasAcademia } from './painel'

export default function RegrasPage() {
  const regras = useCarregar(carregarRegras, 'regras')
  if (regras.erro) return <p className="erro" role="alert">{regras.erro}</p>
  if (!regras.dados) return <p className="texto-suave" aria-busy="true">Carregando…</p>
  // Depois de salvar, o formulário já mostra os valores gravados: não precisa recarregar.
  return <Formulario inicial={regras.dados} />
}

function Formulario({ inicial }: { inicial: RegrasAcademia & { id: string; nome: string } }) {
  const [form, setForm] = useState<RegrasAcademia>({
    prazo_anamnese_dias: inicial.prazo_anamnese_dias,
    validade_treino_dias: inicial.validade_treino_dias,
    aviso_vencimento_dias: inicial.aviso_vencimento_dias,
    versao_termo_atual: inicial.versao_termo_atual,
  })
  const [erros, setErros] = useState<ErrosRegras>({})
  const [erro, setErro] = useState<string | null>(null)
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  const numero = (campo: keyof RegrasAcademia) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [campo]: e.target.value === '' ? Number.NaN : Number(e.target.value) }))

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setMensagem(null)
    const v = validarRegras(form)
    setErros(v)
    if (Object.keys(v).length > 0) return
    setSalvando(true)
    try {
      await salvarRegras(inicial.id, form)
      setMensagem('Regras salvas.')
    } catch (err) {
      setErro(mensagemDeErro(err))
    } finally {
      setSalvando(false)
    }
  }

  const valor = (n: number) => (Number.isNaN(n) ? '' : n)

  return (
    <form onSubmit={enviar} noValidate className="pilha">
      <h1>Regras da academia</h1>
      <p className="texto-suave">{inicial.nome}</p>

      <fieldset className="cartao secao">
        <legend>Prazos</legend>
        <div className="grade-campos">
          <Campo rotulo="Prazo da anamnese (dias)" erro={erros.prazo_anamnese_dias} dica="Contado a partir do cadastro. Vale para cadastros novos.">
            <input type="number" min={1} max={90} value={valor(form.prazo_anamnese_dias)} onChange={numero('prazo_anamnese_dias')} />
          </Campo>
          <Campo rotulo="Validade do treino (dias)" erro={erros.validade_treino_dias} dica="Vale para treinos montados ou renovados a partir de agora.">
            <input type="number" min={7} max={365} value={valor(form.validade_treino_dias)} onChange={numero('validade_treino_dias')} />
          </Campo>
          <Campo rotulo="Avisar antes do vencimento (dias)" erro={erros.aviso_vencimento_dias} dica="Personal e aluno recebem o aviso.">
            <input type="number" min={0} value={valor(form.aviso_vencimento_dias)} onChange={numero('aviso_vencimento_dias')} />
          </Campo>
        </div>
      </fieldset>

      <fieldset className="cartao secao">
        <legend>Termo de consentimento (LGPD)</legend>
        <Campo rotulo="Versão usada nos novos cadastros" erro={erros.versao_termo_atual}
          dica="Cada aluno guarda a versão que aceitou. Para mudar o texto, crie uma versão nova no código.">
          <select value={form.versao_termo_atual} onChange={(e) => setForm((f) => ({ ...f, versao_termo_atual: e.target.value }))}>
            {Object.keys(TERMOS).map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </Campo>
      </fieldset>

      {erro && <p className="erro" role="alert">{erro}</p>}
      {mensagem && <p className="sucesso-texto" role="status">{mensagem}</p>}
      <button className="botao primario" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar regras'}</button>
    </form>
  )
}
