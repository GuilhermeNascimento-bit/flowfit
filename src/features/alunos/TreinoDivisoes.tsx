import { useState } from 'react'
import { ordem } from '../../lib/efeitos'
import { resumoExercicio, type ConteudoTreino } from './treino'

/**
 * Treino em modo leitura, como no app da academia: um botão por divisão (A, B, C…)
 * e os exercícios da divisão escolhida em cartões numerados. Usado pelo aluno e na ficha.
 */
export default function TreinoDivisoes({ treino }: { treino: ConteudoTreino }) {
  const [atual, setAtual] = useState(0)
  const divisao = treino.divisoes[atual] ?? treino.divisoes[0]
  if (!divisao) return <p className="texto-suave">Treino sem exercícios.</p>

  return (
    <div className="pilha">
      {treino.divisoes.length > 1 && (
        <div className="divisoes" role="group" aria-label="Escolher divisão">
          {treino.divisoes.map((d, i) => (
            <button key={d.nome} type="button" className="divisao-botao" aria-pressed={i === atual}
              aria-label={`Treino ${d.nome}, ${d.exercicios.length} exercícios`} onClick={() => setAtual(i)}>
              <span className="divisao-letra">{d.nome}</span>
              <span className="divisao-qtd">{d.exercicios.length} exerc.</span>
            </button>
          ))}
        </div>
      )}
      <div className="pilha" key={divisao.nome}>
        <h3 className="divisao-titulo">Treino {divisao.nome}</h3>
        <ol className="exercicios-app">
          {divisao.exercicios.map((e, i) => (
            <li key={i} className="exercicio" style={ordem(i)}>
              <span className="exercicio-numero numero">{i + 1}</span>
              <span className="exercicio-corpo">
                <strong>{e.nome}</strong>
                <span className="texto-suave">{resumoExercicio(e)}</span>
                {e.observacao && <span className="exercicio-obs">{e.observacao}</span>}
              </span>
            </li>
          ))}
        </ol>
      </div>
      {treino.observacoes && <p className="observacoes"><strong>Observações:</strong> {treino.observacoes}</p>}
    </div>
  )
}
