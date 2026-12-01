import './style.css'
import { App } from './app'
import { mountGuestView, mountRemoteView } from './ui/remoteView'
import { mountPresenterView } from './ui/presenterView'

const params = new URLSearchParams(window.location.search)
const mode = params.get('mode')
const appRoot = document.getElementById('app')

if (mode === 'remote' && appRoot) {
  document.body.classList.add('mode-remote')
  mountRemoteView(appRoot)
} else if (mode === 'guest' && appRoot) {
  document.body.classList.add('mode-remote')
  mountGuestView(appRoot)
} else if (mode === 'presenter' && appRoot) {
  document.body.classList.add('mode-presenter')
  mountPresenterView(appRoot)
} else {
  const canvas = document.getElementById('stage') as HTMLCanvasElement | null
  if (canvas) {
    new App()
  } else {
    console.error('[diashow] CRITICAL ERROR: #stage canvas not found in DOM.')
  }
}

// Register the service worker (PWA, cache-first app shell). Best-effort:
// failures (e.g. unsupported context) must never break the app.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/diashow/sw.js').catch(() => {})
  })
}
