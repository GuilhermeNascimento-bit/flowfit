import type { CSSProperties } from 'react'
import type { Ciclo } from '../features/alunos/status'

/** Progresso do ciclo do treino em barra: "Dia 31 de 60". Sem treino, só o texto. */
export default function BarraCiclo({ ciclo, semTreino = 'Ainda sem treino' }: { ciclo: Ciclo; semTreino?: string }) {
  if (ciclo.dia === null || ciclo.totalDias === null) {
    return <span className="ciclo ciclo-vazio texto-suave">{semTreino}</span>
  }
  return (
    <span className={`ciclo ${ciclo.tom}`}>
      <span className="ciclo-barra" aria-hidden="true">
        <span style={{ '--f': ciclo.fracao } as CSSProperties} />
      </span>
      <span className="ciclo-texto numero">Dia {ciclo.dia} de {ciclo.totalDias}</span>
    </span>
  )
}
