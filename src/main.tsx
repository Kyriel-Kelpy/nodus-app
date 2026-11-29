import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App'
import { applyTheme, readStoredTheme } from './utils/theme'

// Filet de sécurité : le script de index.html a déjà appliqué le thème avant le premier rendu.
applyTheme(readStoredTheme())

if (import.meta.env.DEV) {
  void import('./services/database/devTools')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)