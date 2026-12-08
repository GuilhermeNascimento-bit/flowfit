/**
 * Número mostrado direto, sem contagem animada (Família Pulso: nada de animação em tudo).
 * Mantém a mesma API de antes para as telas não mudarem.
 */
export function useContagem(alvo: number) {
  return alvo
}

/** Componente de conveniência: <Contagem valor={8} /> */
export function Contagem({ valor }: { valor: number }) {
  return valor
}
