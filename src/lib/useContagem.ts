import { useEffect, useRef, useState } from 'react'
import { semMovimento } from './efeitos'

/** Número que conta até o valor (e recomeça a partir do anterior quando o valor muda). */
export function useContagem(alvo: number, duracao = 700) {
  const [valor, setValor] = useState(() => (semMovimento() ? alvo : 0))
  const anterior = useRef(0)

  useEffect(() => {
    const de = anterior.current
    anterior.current = alvo
    if (semMovimento() || de === alvo) {
      const id = requestAnimationFrame(() => setValor(alvo))
      return () => cancelAnimationFrame(id)
    }
    const inicio = performance.now()
    let id = 0
    const passo = (agora: number) => {
      const t = Math.min(1, (agora - inicio) / duracao)
      const suave = 1 - (1 - t) ** 3
      setValor(Math.round(de + (alvo - de) * suave))
      if (t < 1) id = requestAnimationFrame(passo)
    }
    id = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(id)
  }, [alvo, duracao])

  return valor
}

/** Componente de conveniência: <Contagem valor={8} /> */
export function Contagem({ valor }: { valor: number }) {
  return useContagem(valor)
}
