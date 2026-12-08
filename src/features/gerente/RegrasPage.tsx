import { useState, type FormEvent } from 'react'
import CampoNumero from '../../components/CampoNumero'
import Carregando from '../../components/Carregando'
import Escolha from '../../components/Escolha'
import EstadoErro from '../../components/EstadoErro'
import { mensagemDeErro } from '../../lib/erros'
import { useCarregar } from '../../lib/useCarregar'
import { TERMOS } from '../recepcao/termos'
import { carregarRegras, salvarRegras } from './dados'
import { validarRegras, type ErrosRegras, type RegrasAcademia } from './painel'

const OPCOES_TERMO = Object.keys(TERMOS).map((v) => ({ valor: v, rotulo: v }))

export default function RegrasPage() {
  const regras = useCarregar(carregarRegras, 'regras')
  if (regras.erro) return <EstadoErro titulo="Não deu para carregar as regras" mensagem={regras.erro} aoTentar={regras.recarregar} />
  if (!regras.dados) return <Carregando texto="Carregando regras…" />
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

  // Campo vazio continua virando NaN (o validarRegras acusa), como antes.
  const numero = (campo: Exclude<keyof RegrasAcademia, 'versao_termo_atual'>) => (n: number) => setForm((f) => ({ ...f, [campo]: n }))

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

  return (
    <form onSubmit={enviar} noValidate className="pilha">
      <h1>Regras da academia</h1>
      <p className="texto-suave">{inicial.nome}</p>

      <fieldset className="cartao secao">
        <legend>Prazos</legend>
        <div className="grade-campos">
          <CampoNumero rotulo="Prazo da anamnese (dias)" erro={erros.prazo_anamnese_dias} dica="Contado a partir do cadastro. Vale para cadastros novos."
            min={1} max={90} unidade="dias" valor={form.prazo_anamnese_dias} aoMudar={numero('prazo_anamnese_dias')} />
          <CampoNumero rotulo="Validade do treino (dias)" erro={erros.validade_treino_dias} dica="Vale para treinos montados ou renovados a partir de agora."
            min={7} max={365} unidade="dias" valor={form.validade_treino_dias} aoMudar={numero('validade_treino_dias')} />
          <CampoNumero rotulo="Avisar antes do vencimento (dias)" erro={erros.aviso_vencimento_dias} dica="Personal e aluno recebem o aviso."
            min={0} unidade="dias" valor={form.aviso_vencimento_dias} aoMudar={numero('aviso_vencimento_dias')} />
        </div>
      </fieldset>

      <fieldset className="cartao secao">
        <legend>Termo de consentimento (LGPD)</legend>
        <Escolha rotulo="Versão usada nos novos cadastros" erro={erros.versao_termo_atual}
          dica="Cada aluno guarda a versão que aceitou. Para mudar o texto, crie uma versão nova no código."
          valor={form.versao_termo_atual} opcoes={OPCOES_TERMO}
          aoMudar={(v) => setForm((f) => ({ ...f, versao_termo_atual: v }))} />
      </fieldset>

      {erro && <p className="erro" role="alert">{erro}</p>}
      {mensagem && <p className="sucesso-texto" role="status">{mensagem}</p>}
      <button className="botao primario" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar regras'}</button>
    </form>
  )
}
