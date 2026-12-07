import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { aplicarTema, lerTema } from './lib/tema'
import './styles/tema.css'
import './styles/componentes.css'

// Aplica o tema salvo antes do primeiro render (evita piscar).
aplicarTema(lerTema())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
