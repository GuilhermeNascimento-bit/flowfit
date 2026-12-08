import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
// Fontes da Família Pulso, empacotadas no build: funcionam offline (apresentação sem internet).
import '@fontsource/archivo/600.css'
import '@fontsource/archivo/800.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import './styles/tokens.css'
import './styles/tema.css'
import './styles/componentes.css'
import './styles/efeitos.css'
import './styles/app.css'
// Componentes base da referência (prefixo p-): carrega por último.
import './styles/pulso.css'
import './styles/telas.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
