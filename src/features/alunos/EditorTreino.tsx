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
  // Edita uma divisão por vez (abas A, B, C…), como o personal vê no celular.
  const [atual, setAtual] = useState(0)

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

  const adicionarDivisao = () => {
    setTreino((t) => ({ ...t, divisoes: [...t.divisoes, { nome: letraDivisao(t.divisoes.length), exercicios: [exercicioVazio()] }] }))
    setAtual(treino.divisoes.length)
  }

  const removerDivisao = (i: number) => {
    setTreino((t) => ({ ...t, divisoes: t.divisoes.filter((_, j) => j !== i) }))
    setAtual((a) => Math.max(0, Math.min(a, treino.divisoes.length - 2)))
  }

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

  const i = Math.min(atual, treino.divisoes.length - 1)
  const d = treino.divisoes[i]

  return (
    <form onSubmit={enviar} className="editor-treino">
      <div className="pilha">
        <h3>{titulo}</h3>
        {aviso && <p className="aviso-sensivel">{aviso}</p>}

        <div className="divisoes" role="group" aria-label="Divisões do treino">
          {treino.divisoes.map((dv, j) => (
            <button key={j} type="button" className="divisao-botao" aria-pressed={j === i}
              aria-label={`Editar treino ${dv.nome || j + 1}, ${dv.exercicios.length} exercícios`} onClick={() => setAtual(j)}>
              <span className="divisao-letra">{dv.nome || '?'}</span>
              <span className="divisao-qtd">{dv.exercicios.length} exerc.</span>
            </button>
          ))}
          <button type="button" className="divisao-botao divisao-nova" onClick={adicionarDivisao}>
            <span className="divisao-letra" aria-hidden="true">+</span>
            <span className="divisao-qtd">+ Divisão (treino {letraDivisao(treino.divisoes.length)})</span>
          </button>
        </div>

        {d && (
          <fieldset className="divisao-editor">
            <legend>
              <label>
                Treino{' '}
                <input className="nome-divisao" value={d.nome} maxLength={12} aria-label={`Nome da divisão ${i + 1}`}
                  onChange={(e) => mudarDivisao(i, e.target.value)} />
              </label>
            </legend>

            <ol className="exercicios-editor">
              {d.exercicios.map((ex, k) => (
                <li key={k} className="exercicio-editor">
                  <div className="exercicio-editor-topo">
                    <span className="exercicio-numero numero" aria-hidden="true">{k + 1}</span>
                    <label className="campo exercicio-nome">
                      <span>Exercício {k + 1}</span>
                      <input value={ex.nome} placeholder="Ex.: Agachamento livre"
                        onChange={(e) => mudarExercicio(i, k, 'nome', e.target.value)} />
                    </label>
                    <button type="button" className="botao fantasma botao-icone remover"
                      aria-label={`Remover exercício ${k + 1} do treino ${d.nome}`} title="Remover exercício"
                      onClick={() => removerExercicio(i, k)}>
                      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" fill="none" />
                      </svg>
                    </button>
                  </div>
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
                </li>
              ))}
            </ol>

            <div className="acoes">
              <button type="button" className="botao secundario" onClick={() => adicionarExercicio(i)}>+ Exercício</button>
              {treino.divisoes.length > 1 && (
                <button type="button" className="botao fantasma" onClick={() => removerDivisao(i)}>Remover treino {d.nome}</button>
              )}
            </div>
          </fieldset>
        )}

        <label className="campo">
          <span>Observações gerais</span>
          <textarea value={treino.observacoes} onChange={(e) => setTreino((t) => ({ ...t, observacoes: e.target.value }))} />
        </label>

        {erro && <p className="erro" role="alert">{erro}</p>}
      </div>

      {/* Barra fixa no rodapé: salvar sempre à mão do polegar, mesmo com treino longo. */}
      <div className="barra-salvar">
        <button type="button" className="botao secundario" onClick={aoCancelar} disabled={salvando}>Cancelar</button>
        <button className="botao primario" disabled={salvando}>{salvando ? 'Salvando…' : rotuloSalvar}</button>
      </div>
    </form>
  )
}
