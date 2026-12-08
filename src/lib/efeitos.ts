// Movimento da Família Pulso: só transform e opacity, até 200 ms. "Reduzir movimento" desliga tudo (tema.css).
import type { CSSProperties } from 'react'

/** Posição do item numa lista: o CSS pode usar --i (hoje sem cascata animada). */
export const ordem = (i: number, nome = '--i') => ({ [nome]: i }) as CSSProperties

export const semMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Transições de tela -----------------------------------------------------------------------

export type DirecaoNavegacao = 'frente' | 'tras' | 'lado'

/**
 * Marca o tipo da próxima navegação (frente = lista → ficha, tras = voltar, lado = trocar de aba).
 * Fica no <html> só enquanto a transição roda. Hoje todas usam o mesmo fade curto (efeitos.css).
 */
export function marcarNavegacao(direcao: DirecaoNavegacao) {
  const html = document.documentElement
  html.dataset.nav = direcao
  window.clearTimeout(Number(html.dataset.navTimer))
  html.dataset.navTimer = String(window.setTimeout(() => {
    delete html.dataset.nav
    delete html.dataset.navTimer
  }, 400))
}
