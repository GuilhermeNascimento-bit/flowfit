import { useEffect, useEffectEvent, useState, type RefObject } from 'react'
import Carregando from '../../components/Carregando'
import { abrirCamera, carregarReconhecimento, fecharCamera, mensagemCamera } from './rosto'

export type EstadoCamera = 'abrindo' | 'pronta' | 'erro'

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>
  /** Moldura do rosto encontrado, em px do vídeo (null = sem moldura). */
  moldura?: { x: number; y: number; largura: number; altura: number } | null
  tom?: 'neutro' | 'sucesso' | 'perigo'
  aoMudar?(estado: EstadoCamera): void
}

/**
 * Câmera ao vivo para a biometria. Abre ao montar e fecha ao sair da tela.
 * O vídeo é espelhado (como um espelho), e a moldura acompanha.
 */
export default function Camera({ videoRef, moldura, tom = 'neutro', aoMudar }: Props) {
  const [estado, setEstado] = useState<EstadoCamera>('abrindo')
  const [erro, setErro] = useState<string | null>(null)
  const [tamanho, setTamanho] = useState({ largura: 640, altura: 480 })
  const avisar = useEffectEvent((e: EstadoCamera) => aoMudar?.(e))

  useEffect(() => {
    let stream: MediaStream | null = null
    let cancelado = false
    const mudar = (e: EstadoCamera) => {
      if (cancelado) return
      setEstado(e)
      avisar(e)
    }
    const camera = abrirCamera()
    // Se a câmera abrir mas o reconhecimento falhar, a câmera não pode ficar ligada.
    camera.then((s) => { stream = s }, () => {})
    Promise.all([camera, carregarReconhecimento()])
      .then(async ([s]) => {
        stream = s
        if (cancelado) return fecharCamera(s)
        const video = videoRef.current
        if (!video) return
        video.srcObject = s
        await video.play()
        setTamanho({ largura: video.videoWidth || 640, altura: video.videoHeight || 480 })
        mudar('pronta')
      })
      .catch((e: unknown) => {
        if (cancelado) return
        setErro(e instanceof Error && 'tipo' in e ? mensagemCamera(e) : 'Não foi possível carregar o reconhecimento facial.')
        mudar('erro')
      })
    return () => {
      cancelado = true
      fecharCamera(stream)
    }
  }, [videoRef])

  const { largura, altura } = tamanho

  return (
    <div className={`camera ${estado}`}>
      <video ref={videoRef} muted playsInline aria-label="Imagem da câmera" />
      {moldura && estado === 'pronta' && (
        <span
          className={`camera-moldura ${tom}`}
          aria-hidden="true"
          style={{
            // Vídeo espelhado: a moldura também (x conta da direita).
            right: `${(moldura.x / largura) * 100}%`,
            top: `${(moldura.y / altura) * 100}%`,
            width: `${(moldura.largura / largura) * 100}%`,
            height: `${(moldura.altura / altura) * 100}%`,
          }}
        />
      )}
      {estado === 'abrindo' && (
        <div className="camera-aviso"><Carregando texto="Abrindo a câmera e o reconhecimento…" /></div>
      )}
      {estado === 'erro' && (
        <div className="camera-aviso" role="alert"><p>{erro}</p></div>
      )}
    </div>
  )
}
