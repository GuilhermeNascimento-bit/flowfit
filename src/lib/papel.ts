import { useEffect } from 'react'
import type { Perfil } from './perfil'

/** Perfil visual da Família Pulso: define a cor de destaque (--accent) no <html>. */
export type PapelVisual = Perfil | 'aluno'

/**
 * Aplica `data-role` no <html> enquanto a tela estiver montada.
 * Sem papel (login, 404): remove o atributo e o destaque volta ao Grafite.
 */
export function usePapelVisual(papel: PapelVisual | null) {
  useEffect(() => {
    const html = document.documentElement
    if (papel) html.setAttribute('data-role', papel)
    else html.removeAttribute('data-role')
    return () => html.removeAttribute('data-role')
  }, [papel])
}
