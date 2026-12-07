import { useState, type FormEvent } from 'react'
import { mensagemDeErro } from '../../lib/erros'
import { exercicioVazio, letraDivisao, limparTreino, validarTreino, type ConteudoTreino, type Exercicio } from './treino'

interface Props {
  inicial: ConteudoTreino
  titulo: string
  rotuloSalvar: string
  aviso?: string
  aoSalvar(conteudo: ConteudoTreino): Promise<void>
  aoCancelar(): void
}

/** Montagem do treino: divisões (A, B, C...) com exercícios. Mobile-first: cada exercício é um bloco. */
export default function EditorTreino({ inicial, titulo, rotuloSalvar, aviso, aoSalvar, aoCancelar }: Props) {
  const [treino, setTreino] = useState(inicial)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  const mudarDivisao = (i: number, nome: string) =>
    setTreino((t) => ({ ...t, divisoes: t.divisoes.map((d, j) => (j === i ? { ...d, nome } : d)) }))

  const mudarExercicio = (i: number, k: number, campo: keyof Exercicio, valor: string) =>
    setTreino((t) => ({
      ...t,
      divisoes: t.divisoes.map((d, j) => (j !== i ? d : {
        ...d,
        exercicios: d.exercicios.map((e, l) => (l === k ? { ...e, [campo]: valor } : e)),
      })),
    }))

  const adicionarExercicio = (i: number) =>
    setTreino((t) => ({
      ...t,
      divisoes: t.divisoes.map((d, j) => (j === i ? { ...d, exercicios: [...d.exercicios, exercicioVazio()] } : d)),
    }))

  const removerExercicio = (i: number, k: number) =>
    setTreino((t) => ({
      ...t,
      divisoes: t.divisoes.map((d, j) => (j === i ? { ...d, exercicios: d.exercicios.filter((_, l) => l !== k) } : d)),
    }))

  const adicionarDivisao = () =>
    setTreino((t) => ({ ...t, divisoes: [...t.divisoes, { nome: letraDivisao(t.divisoes.length), exercicios: [exercicioVazio()] }] }))

  const removerDivisao = (i: number) =>
    setTreino((t) => ({ ...t, divisoes: t.divisoes.filter((_, j) => j !== i) }))

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const problema = validarTreino(treino)
    setErro(problema)
    if (problema) return
    setSalvando(true)
    try {
      await aoSalvar(limparTreino(treino))
    } catch (err) {
      setErro(mensagemDeErro(err))
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={enviar} className="pilha editor-treino">
      <h3>{titulo}</h3>
      {aviso && <p className="aviso-sensivel">{aviso}</p>}

      {treino.divisoes.map((d, i) => (
        <fieldset key={i} className="divisao-editor">
          <legend>
            <label>
              Treino{' '}
              <input className="nome-divisao" value={d.nome} maxLength={12} aria-label={`Nome da divisão ${i + 1}`}
                onChange={(e) => mudarDivisao(i, e.target.value)} />
            </label>
          </legend>

          {d.exercicios.map((ex, k) => (
            <div key={k} className="exercicio-editor">
              <label className="campo exercicio-nome">
                <span>Exercício {k + 1}</span>
                <input value={ex.nome} placeholder="Ex.: Agachamento livre"
                  onChange={(e) => mudarExercicio(i, k, 'nome', e.target.value)} />
              </label>
              <div className="exercicio-numeros">
                <label className="campo"><span>Séries</span>
                  <input value={ex.series} inputMode="numeric" onChange={(e) => mudarExercicio(i, k, 'series', e.target.value)} />
                </label>
                <label className="campo"><span>Repetições</span>
                  <input value={ex.repeticoes} onChange={(e) => mudarExercicio(i, k, 'repeticoes', e.target.value)} />
                </label>
                <label className="campo"><span>Carga</span>
                  <input value={ex.carga} placeholder="20kg" onChange={(e) => mudarExercicio(i, k, 'carga', e.target.value)} />
                </label>
                <label className="campo"><span>Descanso</span>
                  <input value={ex.descanso} onChange={(e) => mudarExercicio(i, k, 'descanso', e.target.value)} />
                </label>
              </div>
              <label className="campo"><span>Observação</span>
                <input value={ex.observacao} onChange={(e) => mudarExercicio(i, k, 'observacao', e.target.value)} />
              </label>
              <button type="button" className="botao fantasma remover"
                aria-label={`Remover exercício ${k + 1} do treino ${d.nome}`}
                onClick={() => removerExercicio(i, k)}>Remover exercício</button>
            </div>
          ))}

          <div className="acoes">
            <button type="button" className="botao secundario" onClick={() => adicionarExercicio(i)}>+ Exercício</button>
            {treino.divisoes.length > 1 && (
              <button type="button" className="botao fantasma" onClick={() => removerDivisao(i)}>Remover treino {d.nome}</button>
            )}
          </div>
        </fieldset>
      ))}

      <button type="button" className="botao secundario" onClick={adicionarDivisao}>+ Divisão (treino {letraDivisao(treino.divisoes.length)})</button>

      <label className="campo">
        <span>Observações gerais</span>
        <textarea value={treino.observacoes} onChange={(e) => setTreino((t) => ({ ...t, observacoes: e.target.value }))} />
      </label>

      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="acoes">
        <button className="botao primario" disabled={salvando}>{salvando ? 'Salvando…' : rotuloSalvar}</button>
        <button type="button" className="botao secundario" onClick={aoCancelar} disabled={salvando}>Cancelar</button>
      </div>
    </form>
  )
}
