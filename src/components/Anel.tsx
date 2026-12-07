import type { Tom } from './Etiqueta'

interface Props {
  /** Quanto do ciclo já passou, de 0 a 1. Valores fora do intervalo são ajustados. */
  fracao: number
  tom: Tom
  /** Diâmetro em px. */
  tamanho?: number
  /** Texto para leitores de tela, ex.: "Treino: 52 de 60 dias". Sem ele o anel é decorativo. */
  rotulo?: string
  /** Conteúdo no centro (ex.: dias restantes). */
  children?: React.ReactNode
  /** Largura do traço em px. Padrão: 1/8 do diâmetro (anilha grossa); avatares usam traço fino. */
  espessura?: number
}

/**
 * Anel do ciclo, inspirado numa anilha: o arco enche conforme o ciclo passa
 * e a cor diz o status (vermelha = vencido, amarela = vencendo, verde = em dia).
 */
export default function Anel({ fracao, tom, tamanho = 44, rotulo, children, espessura: traco }: Props) {
  const espessura = traco ?? Math.max(4, Math.round(tamanho / 8))
  const raio = (tamanho - espessura) / 2
  const circunferencia = 2 * Math.PI * raio
  const cheio = Math.min(1, Math.max(0, fracao))

  return (
    <span
      className={`anel ${tom}`}
      style={{ width: tamanho, height: tamanho }}
      role={rotulo ? 'img' : undefined}
      aria-label={rotulo}
      aria-hidden={rotulo ? undefined : true}
    >
      <svg width={tamanho} height={tamanho} viewBox={`0 0 ${tamanho} ${tamanho}`}>
        <circle className="anel-trilho" cx={tamanho / 2} cy={tamanho / 2} r={raio} strokeWidth={espessura} fill="none" />
        <circle
          className="anel-arco"
          cx={tamanho / 2}
          cy={tamanho / 2}
          r={raio}
          strokeWidth={espessura}
          fill="none"
          strokeLinecap={cheio > 0 && cheio < 1 ? 'round' : 'butt'}
          strokeDasharray={`${circunferencia * cheio} ${circunferencia}`}
          transform={`rotate(-90 ${tamanho / 2} ${tamanho / 2})`}
        />
      </svg>
      {children !== undefined && <span className="anel-centro">{children}</span>}
    </span>
  )
}
