import { resumoExercicio, type ConteudoTreino } from './treino'

/** Treino em modo leitura: uma tabela simples por divisão. Usado pelo personal e pelo aluno. */
export default function VisualTreino({ treino }: { treino: ConteudoTreino }) {
  if (treino.divisoes.length === 0) return <p className="texto-suave">Treino sem exercícios.</p>
  return (
    <div className="pilha">
      {treino.divisoes.map((d) => (
        <section key={d.nome} className="divisao">
          <h3>Treino {d.nome}</h3>
          <ol className="exercicios">
            {d.exercicios.map((e, i) => (
              <li key={i}>
                <strong>{e.nome}</strong>
                <span className="texto-suave"> {resumoExercicio(e)}</span>
                {e.observacao && <div className="lista-detalhe texto-suave">{e.observacao}</div>}
              </li>
            ))}
          </ol>
        </section>
      ))}
      {treino.observacoes && <p className="observacoes"><strong>Observações:</strong> {treino.observacoes}</p>}
    </div>
  )
}
