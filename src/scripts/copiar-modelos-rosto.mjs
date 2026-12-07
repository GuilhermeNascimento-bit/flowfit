// Copia os modelos de reconhecimento facial (face-api) da dependência para src/publico,
// de onde o Vite os serve. Ficam fora do git (são binários grandes); rodam antes do dev e do build.
import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const origem = join(raiz, 'node_modules', '@vladmandic', 'face-api', 'model')
const destino = join(raiz, 'src', 'publico', 'modelos-rosto')
const MODELOS = ['tiny_face_detector_model', 'face_landmark_68_tiny_model', 'face_recognition_model']

if (!existsSync(origem)) {
  console.error('Modelos do face-api não encontrados. Rode npm install.')
  process.exit(1)
}
mkdirSync(destino, { recursive: true })
let n = 0
for (const arquivo of readdirSync(origem)) {
  if (MODELOS.some((m) => arquivo.startsWith(`${m}.`) || arquivo.startsWith(`${m}-`))) {
    cpSync(join(origem, arquivo), join(destino, arquivo))
    n++
  }
}
console.log(`modelos de rosto: ${n} arquivos em src/publico/modelos-rosto`)
