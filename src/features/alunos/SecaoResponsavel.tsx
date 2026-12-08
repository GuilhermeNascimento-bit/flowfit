import { useState } from 'react'
import { mensagemDeErro } from '../../lib/erros'
import { useCarregar } from '../../lib/useCarregar'
import { carregarEquipe, reatribuirAluno } from '../gerente/dados'

interface Props {
  alunoId: string
  personalAtual: string | null
  aoMudar(): void
}

/** Gerente escolhe o personal do aluno (decisão do produto: escolha manual, auditada). */
export default function SecaoResponsavel({ alunoId, personalAtual, aoMudar }: Props) {
  const equipe = useCarregar(carregarEquipe, 'equipe')
  const [escolhido, setEscolhido] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  // Só personal disponível recebe aluno (decisão do dono: ninguém fica com quem está de férias).
  const personais = (equipe.dados ?? []).filter((u) => u.perfil === 'personal' && u.ativo && u.disponivel && u.id !== personalAtual)

  async function salvar() {
    if (!escolhido) return
    setErro(null)
    setSalvando(true)
    try {
      await reatribuirAluno(alunoId, escolhido)
      setEscolhido('')
      aoMudar()
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className="cartao pilha" aria-labelledby="titulo-responsavel">
      <h2 id="titulo-responsavel">{personalAtual ? 'Trocar personal' : 'Escolher personal'}</h2>
      <div className="linha-form">
        <label className="campo">
          <span>Novo personal</span>
          <select value={escolhido} onChange={(e) => setEscolhido(e.target.value)}>
            <option value="">Selecione…</option>
            {personais.map((u) => (
              <option key={u.id} value={u.id}>{u.nome}</option>
            ))}
          </select>
        </label>
        <button className="botao primario" disabled={!escolhido || salvando} onClick={() => void salvar()}>
          {salvando ? 'Salvando…' : 'Confirmar'}
        </button>
      </div>
      <p className="texto-suave lista-detalhe">O novo personal é avisado e a troca fica na auditoria. O prazo da anamnese não muda.</p>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </section>
  )
}
