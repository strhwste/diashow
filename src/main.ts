// diashow — a digital diaprojector
// Stage 1: scaffold. The full canvas renderer, audio, settings, and casting
// are added in later stages. This entry point provides a minimal, working
// canvas stage plus PWA (service worker) bootstrap.

import './style.css'

const canvas = document.getElementById('stage') as HTMLCanvasElement | null

function resize() {
  if (!canvas) return
  const parent = canvas.parentElement
  if (!parent) return
  const rect = parent.getBoundingClientRect()
  canvas.width = Math.max(1, Math.floor(rect.width))
  canvas.height = Math.max(1, Math.floor(rect.height))
  paintPlaceholder()
}

function paintPlaceholder() {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { width: w, height: h } = canvas
  // Warm, dark projector-room background.
  ctx.fillStyle = '#0d0a07'
  ctx.fillRect(0, 0, w, h)

  // A centered, warm "screen" rectangle as a placeholder until the real
  // renderer lands in Stage 2.
  const pad = Math.min(w, h) * 0.14
  const sw = w - pad * 2
  const sh = h - pad * 2
  const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(sw, sh) * 0.1, w / 2, h / 2, Math.max(sw, sh) * 0.7)
  grad.addColorStop(0, '#2a2013')
  grad.addColorStop(1, '#0d0a07')
  ctx.fillStyle = grad
  ctx.fillRect(pad, pad, sw, sh)

  ctx.fillStyle = 'rgba(255, 220, 170, 0.55)'
  ctx.font = `${Math.max(12, Math.floor(Math.min(w, h) * 0.03))}px system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('diashow — drop images or press S to open settings', w / 2, h / 2)
}

if (canvas) {
  resize()
  window.addEventListener('resize', resize)
}

// Register the service worker (PWA, cache-first app shell). Best-effort:
// failures (e.g. unsupported context) must never break the app.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/diashow/sw.js')
      .catch(() => {
        /* ignore */
      })
  })
}
