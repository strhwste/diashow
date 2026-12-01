// diashow — Casting support (SPEC Stage 5):
//   1. Canvas -> MediaStream -> hidden AirPlay-capable <video> (iOS/macOS Safari -> Apple TV)
//   2. WebRTC peer connection to `/diashow/cast/` receiver page over local LAN signaling

import type { LocalSyncBus } from './sync'

interface CastVideoElement extends HTMLVideoElement {
  webkitShowPlaybackTargetPicker?: () => void
}

export class CastManager {
  private video: CastVideoElement
  private stream: MediaStream | null = null
  private pc: RTCPeerConnection | null = null
  private sessionCode = ''
  private unsub: (() => void) | null = null

  constructor(
    private canvas: HTMLCanvasElement,
    private sync: LocalSyncBus
  ) {
    this.video = document.createElement('video') as CastVideoElement
    this.video.muted = true
    this.video.playsInline = true
    this.video.setAttribute('x-webkit-airplay', 'allow')
    this.video.style.cssText =
      'position:fixed;width:1px;height:1px;opacity:0.001;pointer-events:none;bottom:0;right:0;'
    document.body.appendChild(this.video)
  }

  get code(): string {
    return this.sessionCode
  }

  get airPlaySupported(): boolean {
    return typeof this.video.webkitShowPlaybackTargetPicker === 'function'
  }

  private ensureStream(): MediaStream {
    if (!this.stream) {
      this.stream = this.canvas.captureStream(30)
      this.video.srcObject = this.stream
      void this.video.play().catch(() => {})
    }
    return this.stream
  }

  /** Trigger native Safari AirPlay picker (Apple TV). */
  openAirPlay(): boolean {
    this.ensureStream()
    if (typeof this.video.webkitShowPlaybackTargetPicker === 'function') {
      this.video.webkitShowPlaybackTargetPicker()
      return true
    }
    return false
  }

  /**
   * One-button native TV cast:
   *  - Safari/Apple -> native AirPlay picker
   *  - Chrome/Edge  -> native W3C Remote Playback / Chromecast prompt
   * Returns true if a native OS/browser picker handled it, false to fall back to TV QR modal.
   */
  async openNativeCast(): Promise<boolean> {
    this.ensureStream()
    if (typeof this.video.webkitShowPlaybackTargetPicker === 'function') {
      this.video.webkitShowPlaybackTargetPicker()
      return true
    }
    if (this.video.remote && typeof this.video.remote.prompt === 'function') {
      try {
        await this.video.remote.prompt()
        return true
      } catch {
        // User cancelled or no Chromecast device available -> fall back to TV QR modal
        return false
      }
    }
    return false
  }

  /** Start a WebRTC cast session with a 4-char code for `/diashow/cast/`. */
  startWebRtcCast(): string {
    this.stopWebRtcCast()
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    this.sessionCode = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')

    const stream = this.ensureStream()
    // Register active cast code immediately on the LAN hub so http://<IP>:<PORT>/tv auto-joins
    this.sync.sendSignal({ code: this.sessionCode, kind: 'sender-ready' })
    this.unsub = this.sync.on((ev) => {
      if (ev.type !== 'webrtc-signal') return
      const msg = ev.payload
      if (msg.code !== this.sessionCode) return

      if (msg.kind === 'receiver-ready') {
        void this.createOffer(stream)
      } else if (msg.kind === 'answer' && this.pc && msg.sdp) {
        void this.pc.setRemoteDescription(msg.sdp as RTCSessionDescriptionInit)
      } else if (msg.kind === 'ice' && this.pc && msg.candidate) {
        void this.pc.addIceCandidate(msg.candidate as RTCIceCandidateInit).catch(() => {})
      }
    })

    return this.sessionCode
  }

  private async createOffer(stream: MediaStream): Promise<void> {
    this.pc?.close()
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    })
    this.pc = pc

    for (const track of stream.getTracks()) {
      pc.addTrack(track, stream)
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.sync.sendSignal({
          code: this.sessionCode,
          kind: 'ice-host',
          candidate: e.candidate.toJSON()
        })
      }
    }

    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    this.sync.sendSignal({
      code: this.sessionCode,
      kind: 'offer',
      sdp: pc.localDescription?.toJSON()
    })
  }

  stopWebRtcCast(): void {
    this.unsub?.()
    this.unsub = null
    this.pc?.close()
    this.pc = null
  }

  destroy(): void {
    this.stopWebRtcCast()
    this.video.remove()
  }
}
