// diashow — Modals for Local Projects (IndexedDB) and Phone Remote / TV Connect (QR + Cast).

import { renderQrSvg } from '../lib/qr'
import type { LanInfo, P2PStatus } from '../lib/sync'
import { listProjects, deleteProject } from '../lib/projects'
import type { ProjectSummary } from '../lib/projects'

export interface ConnectModalCallbacks {
  getLanInfo: () => LanInfo | null
  getP2PStatus: () => P2PStatus
  startP2PHost: () => Promise<string>
  onP2PStatus: (fn: (status: P2PStatus) => void) => () => void
  openAirPlay: () => boolean
  airPlaySupported: boolean
  startWebRtcCast: () => string
  openBeamerWindow: () => void
  openPresenterMode: () => void
}

export class ConnectModal {
  readonly el: HTMLElement
  private currentTvFocus = false
  private currentCastCode?: string

  constructor(private cb: ConnectModalCallbacks) {
    this.el = document.createElement('div')
    this.el.className = 'modal-backdrop'
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.close()
    })
    document.body.appendChild(this.el)

    this.cb.onP2PStatus(() => {
      if (this.el.classList.contains('open')) {
        this.render(this.currentCastCode, this.currentTvFocus)
      }
    })
  }

  open(): void {
    this.currentTvFocus = false
    this.currentCastCode = undefined
    if (!this.cb.getLanInfo()) {
      void this.cb.startP2PHost()
    }
    this.render(undefined, false)
    this.el.classList.add('open')
  }

  /** One-button Cast to TV view: starts WebRTC stream immediately with auto-join TV QR/link. */
  openTvCast(): void {
    const code = this.cb.startWebRtcCast()
    this.currentTvFocus = true
    this.currentCastCode = code
    this.render(code, true)
    this.el.classList.add('open')
  }

  close(): void {
    this.el.classList.remove('open')
  }

  private render(castCode?: string, tvFocus = false): void {
    this.currentTvFocus = tvFocus
    this.currentCastCode = castCode
    const lan = this.cb.getLanInfo()
    const p2p = this.cb.getP2PStatus()
    const baseUrl = `${location.origin}${import.meta.env.BASE_URL || '/diashow/'}`
    const remoteUrl = lan?.urls.remote
      ? lan.urls.remote
      : p2p.roomId
        ? `${baseUrl}?mode=remote&room=${p2p.roomId}`
        : `${baseUrl}?mode=remote`
    const shortTvUrl = lan ? `http://${lan.lanIp}:${lan.port}/tv` : `${location.origin}/tv`

    const statusOnline = Boolean(lan) || p2p.state === 'ready' || p2p.state === 'connected'
    const statusText = lan
      ? `LOCAL LAN ACTIVE (${lan.lanIp}:${lan.port}) — SAME WI-FI ONLY, ZERO CLOUD`
      : p2p.state === 'connected'
        ? `DIRECT WI-FI P2P · ${p2p.peerCount} PHONE${p2p.peerCount === 1 ? '' : 'S'} CONNECTED (ROOM ${p2p.roomId})`
        : p2p.state === 'ready'
          ? `DIRECT WI-FI P2P READY (ROOM ${p2p.roomId}) — CLICKS &amp; PHOTOS STAY LOCAL ON WI-FI`
          : p2p.state === 'error'
            ? `P2P LINK UNAVAILABLE — RUN <code>npm run start</code> FOR OFFLINE WI-FI`
            : `OPENING DIRECT WI-FI P2P LINK…`

    let qrHtml = ''
    if (!tvFocus) {
      try {
        qrHtml = renderQrSvg(remoteUrl, 196)
      } catch {
        qrHtml = `<div class="qr-fallback">${remoteUrl}</div>`
      }
    }

    this.el.innerHTML = `
      <div class="modal-card">
        <div class="drawer-header">
          <div>
            <div class="drawer-eyebrow">${tvFocus ? 'TV &amp; BEAMER OUTPUT' : 'LOCAL WI-FI &amp; DUAL SCREEN'}</div>
            <h2>${tvFocus ? 'Send to TV / Beamer' : 'Handheld Remote &amp; Projector'}</h2>
          </div>
          <button class="icon-btn" data-close>✕</button>
        </div>

        <div class="modal-body">
          <div class="lan-status ${statusOnline ? 'online' : 'offline'}">
            <span class="led"></span>
            ${statusText}
          </div>

          ${
            tvFocus
              ? `<div class="tv-cast-stack">
                  <div class="tv-step-card">
                    <div class="tv-step-head">
                      <span class="tv-step-num">01</span>
                      <div>
                        <div class="tv-step-title">HDMI Cable / Second Screen / Apple TV</div>
                        <div class="tv-step-sub">Best picture quality — zero compression, instant 60fps.</div>
                      </div>
                    </div>
                    <div class="tv-step-actions">
                      <button class="btn-primary tv-big-btn" data-action="beamer">Open Fullscreen Beamer Window</button>
                      ${
                        this.cb.airPlaySupported
                          ? `<button class="btn-ghost tv-big-btn" data-action="airplay">AirPlay to Apple TV</button>`
                          : ''
                      }
                    </div>
                    <div class="tv-chrome-note">
                      On <strong>Chrome / Chromecast</strong>? Open Chrome menu <code>⋮</code> → <strong>Cast, save, and share</strong> → <strong>Cast…</strong> to mirror straight to your TV.
                    </div>
                  </div>

                  <div class="tv-step-card">
                    <div class="tv-step-head">
                      <span class="tv-step-num">02</span>
                      <div>
                        <div class="tv-step-title">Any Smart TV Browser ${castCode ? `<span class="tv-session-pill">${castCode}</span>` : ''}</div>
                        <div class="tv-step-sub">Open this short local address on your TV — auto-connects with no code typing.</div>
                      </div>
                    </div>
                    <div class="short-tv-url">${shortTvUrl}</div>
                    <div class="btn-row">
                      <button class="btn-ghost" data-copy="${shortTvUrl}">Copy Short Link</button>
                      <button class="btn-ghost" data-action="show-remote">Phone Remote QR</button>
                    </div>
                  </div>
                </div>`
              : `<div class="connect-grid">
                  <div class="qr-box">
                    <div class="qr-frame">${qrHtml}</div>
                    <div class="qr-caption">
                      SCAN ON PHONE FOR<br/><strong>REMOTE &amp; GUEST QR</strong>
                    </div>
                  </div>

                  <div class="connect-actions">
                    <div class="link-block">
                      <label>Handheld Remote Link</label>
                      <div class="copy-row">
                        <input readonly value="${remoteUrl}" />
                        <button class="btn-ghost" data-copy="${remoteUrl}">Copy</button>
                      </div>
                    </div>

                    <div class="btn-stack">
                      <button class="btn-primary" data-action="beamer">Send to HDMI TV / Second Screen</button>
                      <button class="btn-ghost" data-action="presenter">Open Presenter Light Table</button>
                      <div class="btn-row">
                        ${
                          this.cb.airPlaySupported
                            ? `<button class="btn-ghost" data-action="airplay">AirPlay (Apple TV)</button>`
                            : ''
                        }
                        <button class="btn-ghost" data-action="cast">Smart TV / Cast Options</button>
                      </div>
                    </div>
                  </div>
                </div>`
          }
        </div>
      </div>
    `

    this.el.querySelector('[data-close]')?.addEventListener('click', () => this.close())
    this.el.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        void navigator.clipboard?.writeText(btn.dataset.copy!)
        btn.textContent = 'Copied'
        setTimeout(() => (btn.textContent = 'Copy'), 1500)
      })
    })
    this.el.querySelector('[data-action="presenter"]')?.addEventListener('click', () => {
      this.close()
      this.cb.openPresenterMode()
    })
    this.el.querySelector('[data-action="beamer"]')?.addEventListener('click', () => {
      this.cb.openBeamerWindow()
    })
    this.el.querySelector('[data-action="airplay"]')?.addEventListener('click', () => {
      this.cb.openAirPlay()
    })
    this.el.querySelector('[data-action="cast"]')?.addEventListener('click', () => {
      const code = this.cb.startWebRtcCast()
      this.render(code, true)
    })
    this.el.querySelector('[data-action="show-remote"]')?.addEventListener('click', () => {
      this.render(undefined, false)
    })
  }
}

export interface ProjectsModalCallbacks {
  getCurrentSlideCount: () => number
  onSaveNewProject: (name: string) => Promise<void>
  onLoadProject: (id: string) => Promise<void>
  onOpenFiles: () => void
  onOpenFolder: () => void
  onLoadDemo: () => Promise<void>
}

export class ProjectsModal {
  readonly el: HTMLElement

  constructor(private cb: ProjectsModalCallbacks) {
    this.el = document.createElement('div')
    this.el.className = 'modal-backdrop'
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.close()
    })
    document.body.appendChild(this.el)
  }

  async open(): Promise<void> {
    this.el.classList.add('open')
    await this.render()
  }

  close(): void {
    this.el.classList.remove('open')
  }

  private async render(): Promise<void> {
    const projects = await listProjects()
    const count = this.cb.getCurrentSlideCount()

    this.el.innerHTML = `
      <div class="modal-card">
        <div class="drawer-header">
          <div>
            <div class="drawer-eyebrow">LOCAL SLIDE TRAYS (INDEXEDDB)</div>
            <h2>Trays &amp; Media</h2>
          </div>
          <button class="icon-btn" data-close>✕</button>
        </div>

        <div class="modal-body">
          <div class="btn-row">
            <button class="btn-primary" data-action="files">+ Load Images</button>
            <button class="btn-ghost" data-action="folder">Load Folder</button>
            <button class="btn-ghost" data-action="demo">Random Unsplash Tray</button>
          </div>

          <form class="save-project-form" id="saveProjectForm">
            <input
              type="text"
              id="projectNameInput"
              placeholder="Save current tray locally (e.g. Italy 1976)..."
              ${count === 0 ? 'disabled' : ''}
            />
            <button type="submit" class="btn-primary" ${count === 0 ? 'disabled' : ''}>
              Save (${count})
            </button>
          </form>

          <div class="section-title" style="margin-top:14px">Saved Local Trays</div>
          <div class="project-list">
            ${
              projects.length === 0
                ? `<div class="empty-hint">No local trays saved yet. Load photos and save a curated tray here.</div>`
                : projects.map((p) => renderProjectRow(p)).join('')
            }
          </div>
        </div>
      </div>
    `

    this.el.querySelector('[data-close]')?.addEventListener('click', () => this.close())
    this.el.querySelector('[data-action="files"]')?.addEventListener('click', () => {
      this.close()
      this.cb.onOpenFiles()
    })
    this.el.querySelector('[data-action="folder"]')?.addEventListener('click', () => {
      this.close()
      this.cb.onOpenFolder()
    })
    this.el.querySelector('[data-action="demo"]')?.addEventListener('click', async () => {
      this.close()
      await this.cb.onLoadDemo()
    })

    const form = this.el.querySelector<HTMLFormElement>('#saveProjectForm')
    form?.addEventListener('submit', async (e) => {
      e.preventDefault()
      const input = this.el.querySelector<HTMLInputElement>('#projectNameInput')
      const name = input?.value.trim()
      if (!name) return
      await this.cb.onSaveNewProject(name)
      await this.render()
    })

    this.el.querySelectorAll<HTMLButtonElement>('[data-load-proj]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await this.cb.onLoadProject(btn.dataset.loadProj!)
        this.close()
      })
    })

    this.el.querySelectorAll<HTMLButtonElement>('[data-del-proj]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Lokales Projekt wirklich löschen?')) return
        await deleteProject(btn.dataset.delProj!)
        await this.render()
      })
    })
  }
}

function renderProjectRow(p: ProjectSummary): string {
  const date = new Date(p.updatedAt).toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  })
  return `
    <div class="project-row">
      <div>
        <div class="project-name">${p.name.replace(/</g, '&lt;')}</div>
        <div class="project-meta">${p.slideCount} Dias · Modell: ${p.preset} · ${date}</div>
      </div>
      <div class="btn-row compact">
        <button class="btn-primary" data-load-proj="${p.id}">Öffnen</button>
        <button class="btn-ghost danger" data-del-proj="${p.id}" title="Löschen">🗑</button>
      </div>
    </div>
  `
}
