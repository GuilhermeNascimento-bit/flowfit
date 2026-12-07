// Vetor do rosto (descriptor do face-api): 128 números. Só isso sai do navegador; a foto nunca.

export const TAMANHO_VETOR = 128

/** Converte o descriptor para enviar ao banco. Arredonda (5 casas bastam) e recusa vetor quebrado. */
export function prepararVetor(descritor: ArrayLike<number>): number[] {
  if (descritor.length !== TAMANHO_VETOR) throw new Error('vetor_invalido')
  const vetor = Array.from(descritor, (x) => Math.round(x * 1e5) / 1e5)
  if (vetor.some((x) => !Number.isFinite(x))) throw new Error('vetor_invalido')
  return vetor
}

/** Média de várias capturas do mesmo rosto: um cadastro mais estável que uma foto só. */
export function mediaVetores(vetores: ArrayLike<number>[]): number[] {
  if (vetores.length === 0) throw new Error('sem_capturas')
  const soma = new Array<number>(TAMANHO_VETOR).fill(0)
  for (const v of vetores) {
    if (v.length !== TAMANHO_VETOR) throw new Error('vetor_invalido')
    for (let i = 0; i < TAMANHO_VETOR; i++) soma[i]! += v[i]!
  }
  return prepararVetor(soma.map((s) => s / vetores.length))
}

/** Distância euclidiana (a mesma que o banco usa): só para mostrar na tela de teste. */
export function distancia(a: ArrayLike<number>, b: ArrayLike<number>): number {
  if (a.length !== b.length) throw new Error('tamanhos_diferentes')
  let s = 0
  for (let i = 0; i < a.length; i++) s += (a[i]! - b[i]!) ** 2
  return Math.sqrt(s)
}
