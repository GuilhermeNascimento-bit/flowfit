import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ligarBrilho } from './lib/efeitos'
import { aplicarTema, lerTema } from './lib/tema'
// Fontes empacotadas no build: funcionam offline (apresentação sem internet).
import '@fontsource/barlow/400.css'
import '@fontsource/barlow/500.css'
import '@fontsource/barlow/600.css'
import '@fontsource/barlow/700.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import './styles/tema.css'
import './styles/componentes.css'
import './styles/efeitos.css'
import './styles/vidro.css'
import './styles/app.css'

// Aplica o tema salvo antes do primeiro render (evita piscar).
aplicarTema(lerTema())
ligarBrilho()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
