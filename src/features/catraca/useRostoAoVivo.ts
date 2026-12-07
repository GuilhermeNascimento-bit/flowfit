import { useEffect, useState, type RefObject } from 'react'
import { lerRosto, type Leitura } from './rosto'

/**
 * Lê o rosto da câmera continuamente enquanto `ativo`. Devolve a leitura mais recente
 * (null = nenhum rosto no quadro). Uma leitura por vez, com pausa curta entre elas,
 * para não travar o notebook.
 */
export function useRostoAoVivo(videoRef: RefObject<HTMLVideoElement | null>, ativo: boolean, pausaMs = 250) {
  const [leitura, setLeitura] = useState<Leitura | null>(null)

  useEffect(() => {
    if (!ativo) return
    let parar = false
    async function ciclo() {
      while (!parar) {
        const video = videoRef.current
        let l: Leitura | null
        try {
          l = video ? await lerRosto(video) : null
        } catch {
          l = null
        }
        if (parar) break
        setLeitura(l)
        await new Promise((r) => setTimeout(r, pausaMs))
      }
    }
    void ciclo()
    return () => {
      parar = true
    }
  }, [videoRef, ativo, pausaMs])

  return ativo ? leitura : null
}
