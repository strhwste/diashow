import './style.css'
import { App } from './app'

const canvas = document.getElementById('stage') as HTMLCanvasElement | null

if (canvas) {
  const app = new App()
  // App is now initialized and running in the background via RAF.
  // No need for an initial paint call here, as App constructor handles the first frame.
  console.log('[diashow] Stage 2 Core Renderer initialized successfully.')
} else {
  console.error('[diashow] CRITICAL ERROR: #stage canvas not found in DOM.')
}

// Register the service worker (PWA, cache-first app shell). Best-effort:
// failures (e.g. unsupported context) must never break the app.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/diashow/sw.js')
      .catch((error) => {
        console.error('[diashow] Service Worker registration failed:', error)
      })
  })
}
