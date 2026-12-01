// diashow — unified local sync layer (BroadcastChannel + Local LAN SSE/HTTP).
//
// - Same computer (2 windows: Presenter + Beamer/TV): BroadcastChannel works
//   instantly even offline or on static GitHub Pages.
// - Local Wi-Fi (Phone Remote "Taster" + Guest Queue + Smart TV): Automatically
//   connects to `/diashow/api/events` when running via `npm run dev` or `npm run start`.

import type { Settings } from './settings'

export interface SyncSlideMeta {
  id: string
  name: string
  addedBy?: string
  note?: string
  url?: string
}

export interface SyncState {
  index: number
  total: number
  slideName: string
  nextSlideName: string
  paused: boolean
  lampOn?: boolean
  preset: string
  jammed: boolean
  testCard: boolean
  slides: SyncSlideMeta[]
  settings?: Partial<Settings>
}

export type SyncCommand =
  | { action: 'next' }
  | { action: 'prev' }
  | { action: 'toggle-pause' }
  | { action: 'toggle-lamp' }
  | { action: 'rotate-slide' }
  | { action: 'set-note'; index: number; note: string }
  | { action: 'jump'; index: number }
  | { action: 'move'; from: number; to: number }
  | { action: 'remove'; index: number }
  | { action: 'preset'; preset: string }
  | { action: 'settings'; patch: Partial<Settings> }
  | { action: 'focus-nudge' }
  | { action: 'jam' }
  | { action: 'unjam' }
  | { action: 'toggle-test-card' }
  | { action: 'load-demo' }
  | { action: 'request-state' }

export interface RemoteSlideAdded {
  id: string
  name: string
  addedBy: string
  url: string
  playNext: boolean
}

export interface LanInfo {
  lanIp: string
  port: number
  basePath: string
  clientCount: number
  urls: {
    stage: string
    presenter: string
    remote: string
    cast: string
  }
}

export type SyncEvent =
  | { type: 'state'; payload: SyncState }
  | { type: 'command'; payload: SyncCommand }
  | { type: 'slide-added'; payload: RemoteSlideAdded }
  | { type: 'webrtc-signal'; payload: Record<string, unknown> }

const CHANNEL_NAME = 'diashow-sync-v1'

export class LocalSyncBus {
  private bc: BroadcastChannel | null = null
  private sse: EventSource | null = null
  private listeners = new Set<(ev: SyncEvent) => void>()
  private lanAvailable = false
  private apiBase: string

  constructor() {
    const base = import.meta.env.BASE_URL || '/diashow/'
    this.apiBase = `${base.replace(/\/$/, '')}/api`

    if (typeof BroadcastChannel !== 'undefined') {
      this.bc = new BroadcastChannel(CHANNEL_NAME)
      this.bc.onmessage = (e) => {
        if (e.data && typeof e.data === 'object' && 'type' in e.data) {
          this.emit(e.data as SyncEvent)
        }
      }
    }
  }

  get isLanConnected(): boolean {
    return this.lanAvailable
  }

  on(fn: (ev: SyncEvent) => void): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private emit(ev: SyncEvent): void {
    for (const fn of this.listeners) fn(ev)
  }

  /** Probe local LAN server and connect SSE stream if available. */
  async connectLan(): Promise<LanInfo | null> {
    try {
      const res = await fetch(`${this.apiBase}/lan-info`, { cache: 'no-store' })
      if (!res.ok) return null
      const info = (await res.json()) as LanInfo
      this.lanAvailable = true

      if (!this.sse && typeof EventSource !== 'undefined') {
        this.sse = new EventSource(`${this.apiBase}/events`)
        this.sse.onmessage = (msg) => {
          try {
            const parsed = JSON.parse(msg.data) as SyncEvent
            this.emit(parsed)
          } catch {
            // ignore malformed event
          }
        }
      }
      return info
    } catch {
      this.lanAvailable = false
      return null
    }
  }

  sendCommand(cmd: SyncCommand): void {
    const ev: SyncEvent = { type: 'command', payload: cmd }
    this.bc?.postMessage(ev)
    if (this.lanAvailable) {
      void fetch(`${this.apiBase}/command`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cmd)
      }).catch(() => {})
    }
  }

  publishState(state: SyncState): void {
    const ev: SyncEvent = { type: 'state', payload: state }
    this.bc?.postMessage(ev)
    if (this.lanAvailable) {
      void fetch(`${this.apiBase}/state`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state)
      }).catch(() => {})
    }
  }

  sendSignal(payload: Record<string, unknown>): void {
    const ev: SyncEvent = { type: 'webrtc-signal', payload }
    this.bc?.postMessage(ev)
    if (this.lanAvailable) {
      void fetch(`${this.apiBase}/signal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).catch(() => {})
    }
  }

  /** Upload a photo from a phone/guest into the live local LAN queue. */
  async uploadGuestPhoto(
    file: File,
    addedBy: string,
    playNext = true
  ): Promise<{ ok: boolean; error?: string }> {
    const dataUrl = await resizeImageToDataUrl(file, 1920, 0.88)
    if (this.lanAvailable) {
      const res = await fetch(`${this.apiBase}/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: file.name, dataUrl, addedBy, playNext })
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        return { ok: false, error: (err as { error?: string }).error || 'Upload fehlgeschlagen' }
      }
      return { ok: true }
    }

    // Fallback: BroadcastChannel for same-device tabs
    const id = `local_${Date.now().toString(36)}`
    this.bc?.postMessage({
      type: 'slide-added',
      payload: { id, name: file.name, addedBy, url: dataUrl, playNext }
    } satisfies SyncEvent)
    return { ok: true }
  }

  destroy(): void {
    this.sse?.close()
    this.sse = null
    this.bc?.close()
    this.bc = null
    this.listeners.clear()
  }
}

/** Downscale giant phone camera photos cleanly before sending over LAN. */
async function resizeImageToDataUrl(file: File, maxEdge: number, quality: number): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Bild konnte nicht gelesen werden'))
      el.src = url
    })
    const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.max(1, Math.round(img.naturalWidth * scale))
    const h = Math.max(1, Math.round(img.naturalHeight * scale))
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')!
    ctx.drawImage(img, 0, 0, w, h)
    return c.toDataURL('image/jpeg', quality)
  } finally {
    URL.revokeObjectURL(url)
  }
}
