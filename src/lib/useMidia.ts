import { useSyncExternalStore } from 'react'

/** true enquanto a media query casar (ex.: '(min-width: 900px)'). Atualiza ao redimensionar. */
export function useMidia(consulta: string) {
  return useSyncExternalStore(
    (avisar) => {
      const m = window.matchMedia(consulta)
      m.addEventListener('change', avisar)
      return () => m.removeEventListener('change', avisar)
    },
    () => window.matchMedia(consulta).matches,
    () => false,
  )
}

/** Mesmo ponto de quebra do CSS (telas.css): a partir daqui, layout de PC. */
export const PC = '(min-width: 900px)'
