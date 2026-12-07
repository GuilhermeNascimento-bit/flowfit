// Reconhecimento facial no navegador (face-api + TensorFlow.js). Carregado sob demanda:
// só quem abre a biometria ou a catraca virtual baixa a biblioteca e os modelos.
import { prepararVetor } from './vetor'

type FaceApi = typeof import('@vladmandic/face-api')

let carregando: Promise<FaceApi> | null = null

/** Biblioteca + modelos (detector leve, pontos do rosto, reconhecimento). Uma vez por página. */
export function carregarReconhecimento(): Promise<FaceApi> {
  carregando ??= (async () => {
    const faceapi = await import('@vladmandic/face-api')
    const base = `${import.meta.env.BASE_URL}modelos-rosto`
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(base),
      faceapi.nets.faceLandmark68TinyNet.loadFromUri(base),
      faceapi.nets.faceRecognitionNet.loadFromUri(base),
    ])
    return faceapi
  })()
  // Se falhar (ex.: modelos ausentes), a próxima tentativa recomeça do zero.
  carregando.catch(() => { carregando = null })
  return carregando
}

export interface Leitura {
  vetor: number[]
  /** Caixa do rosto no vídeo (px do vídeo), para desenhar a moldura. */
  caixa: { x: number; y: number; largura: number; altura: number }
  confianca: number
}

/** Lê o maior rosto do quadro atual do vídeo. null = nenhum rosto. */
export async function lerRosto(video: HTMLVideoElement): Promise<Leitura | null> {
  const faceapi = await carregarReconhecimento()
  if (video.readyState < 2 || video.videoWidth === 0) return null
  const r = await faceapi
    .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }))
    .withFaceLandmarks(true)
    .withFaceDescriptor()
  if (!r) return null
  const b = r.detection.box
  return {
    vetor: prepararVetor(r.descriptor),
    caixa: { x: b.x, y: b.y, largura: b.width, altura: b.height },
    confianca: r.detection.score,
  }
}

export type ErroCamera = 'negada' | 'sem_camera' | 'indisponivel'

/** Abre a câmera frontal. A imagem fica só no navegador. */
export async function abrirCamera(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw erroCamera('indisponivel')
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false,
    })
  } catch (e) {
    const nome = (e as DOMException).name
    if (nome === 'NotAllowedError' || nome === 'SecurityError') throw erroCamera('negada')
    if (nome === 'NotFoundError' || nome === 'OverconstrainedError') throw erroCamera('sem_camera')
    throw erroCamera('indisponivel')
  }
}

export function fecharCamera(stream: MediaStream | null) {
  stream?.getTracks().forEach((t) => t.stop())
}

function erroCamera(tipo: ErroCamera) {
  return Object.assign(new Error(tipo), { tipo })
}

export const MENSAGEM_CAMERA: Record<ErroCamera, string> = {
  negada: 'O navegador bloqueou a câmera. Libere o acesso no cadeado da barra de endereço e tente de novo.',
  sem_camera: 'Nenhuma câmera encontrada neste computador.',
  indisponivel: 'Este navegador não oferece câmera aqui. Use o Chrome ou o Edge em http://localhost.',
}

export function mensagemCamera(e: unknown): string {
  const tipo = (e as { tipo?: ErroCamera }).tipo
  return tipo ? MENSAGEM_CAMERA[tipo] : 'Não foi possível abrir a câmera.'
}
