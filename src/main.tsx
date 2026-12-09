import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import { App } from './App'
import { listenForInstallPrompt } from './pwa/useInstallPrompt'
import { UpdatePrompt } from './components/UpdatePrompt'
import { registerServiceWorker } from './update/useUpdate'

listenForInstallPrompt()
registerServiceWorker()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <UpdatePrompt />
  </StrictMode>,
)
