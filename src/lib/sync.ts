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

export interface P2PStatus {
  state: 'idle' | 'connecting' | 'ready' | 'connected' | 'error'
  roomId: string | null
  peerCount: number
  error?: string
}

type PeerInstance = import('peerjs').Peer
type PeerDataConn = import('peerjs').DataConnection

const CHANNEL_NAME = 'diashow-sync-v1'
const ROOM_STORAGE_KEY = 'diashow.p2p.roomId'
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function getOrCreateRoomId(): string {
  try {
    const saved = sessionStorage.getItem(ROOM_STORAGE_KEY)
    if (saved && /^[A-Z2-9]{6}$/.test(saved)) return saved
  } catch {
    // ignore storage errors
  }
  let id = ''
  for (let i = 0; i < 6; i++) {
    id += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)]
  }
  try {
    sessionStorage.setItem(ROOM_STORAGE_KEY, id)
  } catch {
    // ignore
  }
  return id
}

/** Strip bulky data: URLs before sending state snapshots over P2P DataChannels. */
function compactStateForPhone(state: SyncState): SyncState {
  return {
    ...state,
    slides: state.slides.map((s) => ({
      id: s.id,
      name: s.name,
      addedBy: s.addedBy,
      note: s.note
    }))
  }
}

export class LocalSyncBus {
  private bc: BroadcastChannel | null = null
  private sse: EventSource | null = null
  private listeners = new Set<(ev: SyncEvent) => void>()
  private p2pListeners = new Set<(status: P2PStatus) => void>()
  private lanAvailable = false
  private apiBase: string

  // Direct WebRTC DataChannel P2P bridge (works on static GitHub Pages with zero server)
  private peer: PeerInstance | null = null
  private p2pHostConns = new Set<PeerDataConn>()
  private p2pClientConn: PeerDataConn | null = null
  private lastPublishedState: SyncState | null = null
  private p2pStatus: P2PStatus = { state: 'idle', roomId: null, peerCount: 0 }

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

  get isP2PConnected(): boolean {
    return this.p2pStatus.state === 'connected'
  }

  getP2PStatus(): P2PStatus {
    return { ...this.p2pStatus }
  }

  onP2PStatus(fn: (status: P2PStatus) => void): () => void {
    this.p2pListeners.add(fn)
    return () => this.p2pListeners.delete(fn)
  }

  private setP2PStatus(patch: Partial<P2PStatus>): void {
    this.p2pStatus = { ...this.p2pStatus, ...patch }
    const snap = this.getP2PStatus()
    for (const fn of this.p2pListeners) fn(snap)
  }

  on(fn: (ev: SyncEvent) => void): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private emit(ev: SyncEvent): void {
    for (const fn of this.listeners) fn(ev)
  }

  /**
   * Start a WebRTC P2P host on this projector tab so phones can connect directly
   * over local Wi-Fi even when diashow is hosted statically on GitHub Pages.
   */
  async startP2PHost(): Promise<string> {
    if (this.peer && !this.peer.destroyed && this.p2pStatus.roomId) {
      return this.p2pStatus.roomId
    }
    const roomId = getOrCreateRoomId()
    this.setP2PStatus({ state: 'connecting', roomId, peerCount: 0, error: undefined })

    try {
      const { Peer } = await import('peerjs')
      const peer = new Peer(`diashow-${roomId}`, { debug: 0 })
      this.peer = peer

      peer.on('open', () => {
        this.setP2PStatus({
          state: this.p2pHostConns.size > 0 ? 'connected' : 'ready',
          roomId,
          peerCount: this.p2pHostConns.size
        })
      })

      peer.on('connection', (conn) => {
        conn.on('open', () => {
          this.p2pHostConns.add(conn)
          this.setP2PStatus({
            state: 'connected',
            roomId,
            peerCount: this.p2pHostConns.size
          })
          if (this.lastPublishedState) {
            conn.send({
              type: 'state',
              payload: compactStateForPhone(this.lastPublishedState)
            } satisfies SyncEvent)
          }
        })

        conn.on('data', (raw) => {
          if (raw && typeof raw === 'object' && 'type' in raw) {
            this.emit(raw as SyncEvent)
          }
        })

        const removeConn = () => {
          this.p2pHostConns.delete(conn)
          this.setP2PStatus({
            state: this.p2pHostConns.size > 0 ? 'connected' : 'ready',
            roomId,
            peerCount: this.p2pHostConns.size
          })
        }
        conn.on('close', removeConn)
        conn.on('error', removeConn)
      })

      peer.on('error', (err) => {
        // If room ID is taken (e.g. quick tab reload), retry once with a fresh room code
        if (err.type === 'unavailable-id') {
          try {
            sessionStorage.removeItem(ROOM_STORAGE_KEY)
          } catch {
            // ignore
          }
          peer.destroy()
          this.peer = null
          void this.startP2PHost()
          return
        }
        this.setP2PStatus({ state: 'error', roomId, error: err.message || err.type })
      })
    } catch (err) {
      this.setP2PStatus({
        state: 'error',
        roomId,
        error: err instanceof Error ? err.message : 'WebRTC unavailable'
      })
    }

    return roomId
  }

  /** Connect a phone clicker or guest upload page directly to a P2P projector host. */
  async connectP2PClient(roomId: string): Promise<boolean> {
    const cleanRoom = roomId.trim().toUpperCase()
    if (!cleanRoom) return false
    this.setP2PStatus({ state: 'connecting', roomId: cleanRoom, peerCount: 0, error: undefined })

    try {
      const { Peer } = await import('peerjs')
      return await new Promise<boolean>((resolve) => {
        const peer = new Peer({ debug: 0 })
        this.peer = peer
        let settled = false
        const finish = (ok: boolean) => {
          if (settled) return
          settled = true
          resolve(ok)
        }

        const timeout = setTimeout(() => {
          if (!settled) {
            this.setP2PStatus({ state: 'error', roomId: cleanRoom, error: 'Connection timed out' })
            finish(false)
          }
        }, 12000)

        peer.on('open', () => {
          const conn = peer.connect(`diashow-${cleanRoom}`, { reliable: true })
          this.p2pClientConn = conn

          conn.on('open', () => {
            clearTimeout(timeout)
            this.setP2PStatus({ state: 'connected', roomId: cleanRoom, peerCount: 1 })
            conn.send({
              type: 'command',
              payload: { action: 'request-state' }
            } satisfies SyncEvent)
            finish(true)
          })

          conn.on('data', (raw) => {
            if (raw && typeof raw === 'object' && 'type' in raw) {
              this.emit(raw as SyncEvent)
            }
          })

          const onClose = () => {
            this.p2pClientConn = null
            this.setP2PStatus({ state: 'idle', roomId: cleanRoom, peerCount: 0 })
          }
          conn.on('close', onClose)
          conn.on('error', () => {
            clearTimeout(timeout)
            this.setP2PStatus({ state: 'error', roomId: cleanRoom, error: 'Disconnected' })
            finish(false)
          })
        })

        peer.on('error', (err) => {
          clearTimeout(timeout)
          this.setP2PStatus({ state: 'error', roomId: cleanRoom, error: err.message || err.type })
          finish(false)
        })
      })
    } catch (err) {
      this.setP2PStatus({
        state: 'error',
        roomId: cleanRoom,
        error: err instanceof Error ? err.message : 'WebRTC unavailable'
      })
      return false
    }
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
    if (this.p2pClientConn?.open) {
      this.p2pClientConn.send(ev)
    }
  }

  publishState(state: SyncState): void {
    this.lastPublishedState = state
    const ev: SyncEvent = { type: 'state', payload: state }
    this.bc?.postMessage(ev)
    if (this.lanAvailable) {
      void fetch(`${this.apiBase}/state`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state)
      }).catch(() => {})
    }
    if (this.p2pHostConns.size > 0) {
      const compactEv: SyncEvent = { type: 'state', payload: compactStateForPhone(state) }
      for (const conn of this.p2pHostConns) {
        if (conn.open) conn.send(compactEv)
      }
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

  /** Upload a photo from a phone/guest into the live local LAN or WebRTC P2P queue. */
  async uploadGuestPhoto(
    file: File,
    addedBy: string,
    playNext = true
  ): Promise<{ ok: boolean; error?: string }> {
    const dataUrl = await resizeImageToDataUrl(
      file,
      this.lanAvailable ? 1920 : 1600,
      this.lanAvailable ? 0.88 : 0.84
    )
    if (this.lanAvailable) {
      const res = await fetch(`${this.apiBase}/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: file.name, dataUrl, addedBy, playNext })
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        return { ok: false, error: (err as { error?: string }).error || 'Upload failed' }
      }
      return { ok: true }
    }

    const id = `p2p_${Date.now().toString(36)}`
    const slideEv: SyncEvent = {
      type: 'slide-added',
      payload: { id, name: file.name, addedBy, url: dataUrl, playNext }
    }

    if (this.p2pClientConn?.open) {
      this.p2pClientConn.send(slideEv)
      return { ok: true }
    }

    // Fallback: BroadcastChannel for same-device tabs
    this.bc?.postMessage(slideEv)
    return { ok: true }
  }

  destroy(): void {
    this.sse?.close()
    this.sse = null
    this.bc?.close()
    this.bc = null
    this.p2pClientConn?.close()
    this.p2pClientConn = null
    for (const c of this.p2pHostConns) c.close()
    this.p2pHostConns.clear()
    this.peer?.destroy()
    this.peer = null
    this.listeners.clear()
    this.p2pListeners.clear()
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
