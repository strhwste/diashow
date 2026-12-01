// diashow — Two-Screen Presenter Cockpit (?mode=presenter).
//
// Controls the Stage / Beamer window in real time via BroadcastChannel (same PC)
// AND Local LAN SSE (TV / Smart TV / Phone Remote). Shows current & next slide,
// full reorderable magazine queue, projector selector, independent fan/advance
// audio mixer, and a live scannable QR code for phone remotes & guest uploads.

import { LocalSyncBus } from '../lib/sync'
import type { LanInfo, SyncState } from '../lib/sync'
import { renderQrSvg } from '../lib/qr'
import { projectorRegistry } from '../projectors/registry'
import { loadSettings } from '../lib/settings'
import { ICONS } from './icons'

export function mountPresenterView(root: HTMLElement): void {
  const sync = new LocalSyncBus()
  let lanInfo: LanInfo | null = null
  let state: SyncState = {
    index: 0,
    total: 0,
    slideName: '',
    nextSlideName: '',
    paused: false,
    lampOn: true,
    preset: loadSettings().preset,
    jammed: false,
    testCard: false,
    slides: []
  }
  const localSettings = loadSettings()

  const baseUrl = `${location.origin}${import.meta.env.BASE_URL || '/diashow/'}`

  const render = () => {
    const models = projectorRegistry.list()
    const currentSlide = state.slides[state.index]
    const nextSlide = state.total > 1 ? state.slides[(state.index + 1) % state.total] : null
    const remoteUrl = lanInfo?.urls.remote ?? `${baseUrl}?mode=remote`
    let qrSvg = ''
    try {
      qrSvg = renderQrSvg(remoteUrl, 168)
    } catch {
      qrSvg = ''
    }

    const fanVol = Math.round((state.settings?.fanVolume ?? localSettings.fanVolume) * 100)
    const advVol = Math.round((state.settings?.advanceVolume ?? localSettings.advanceVolume) * 100)
    const masterVol = Math.round((state.settings?.volume ?? localSettings.volume) * 100)
    const curPad = String(state.index + 1).padStart(2, '0')
    const totPad = String(state.total).padStart(2, '0')

    root.innerHTML = `
      <div class="presenter-shell">
        <header class="presenter-header">
          <div class="presenter-brand">
            <span class="pilot-led ${lanInfo ? 'active' : ''}"></span>
            <div>
              <div class="drawer-eyebrow">DUAL-SCREEN LIGHT TABLE</div>
              <h1>diashow Presenter</h1>
            </div>
          </div>
          <div class="presenter-head-actions">
            <button class="btn-primary" id="btnOpenBeamer">OPEN PROJECTOR WINDOW</button>
            <button class="btn-ghost" id="btnLoadDemo">RANDOM TRAY</button>
            <a class="btn-ghost" href="${baseUrl}?mode=stage">STAGE</a>
          </div>
        </header>

        <div class="presenter-grid">
          <main class="presenter-main">
            <div class="preview-pair">
              <div class="preview-card current">
                <div class="preview-label">ON SCREEN · <span class="nixie">${state.total > 0 ? `${curPad} / ${totPad}` : '00 / 00'}</span></div>
                <div class="preview-frame">
                  ${
                    currentSlide?.url
                      ? `<img src="${currentSlide.url}" alt="" />`
                      : `<div class="preview-empty">${state.slideName || 'NO SLIDES LOADED'}</div>`
                  }
                </div>
                <div class="preview-name">${escapeHtml(currentSlide?.note || state.slideName || '—')}</div>
              </div>

              <div class="preview-card next">
                <div class="preview-label">UP NEXT IN TRAY</div>
                <div class="preview-frame">
                  ${
                    nextSlide?.url
                      ? `<img src="${nextSlide.url}" alt="" />`
                      : `<div class="preview-empty">${state.nextSlideName || '—'}</div>`
                  }
                </div>
                <div class="preview-name">${escapeHtml(nextSlide?.note || state.nextSlideName || '—')}</div>
              </div>
            </div>

            <div class="transport-bar">
              <button class="btn-ghost hw-key large" id="pPrev" title="Previous">${ICONS.prev}</button>
              <button class="btn-primary hw-key large" id="pPause" title="Auto / Hold">${state.paused ? ICONS.play : ICONS.pause}</button>
              <button class="btn-primary hw-key large" id="pNext" title="Next">${ICONS.next}</button>
              <button class="btn-ghost hw-key" id="pLamp" title="Lamp Standby (L)">${ICONS.lamp}</button>
              <button class="btn-ghost hw-key" id="pRotate" title="Flip Slide (R)">${ICONS.rotate}</button>
              <button class="btn-ghost hw-key" id="pFocus" title="Focus Nudge">${ICONS.focus}</button>
              <button class="btn-ghost" id="pTest">${state.testCard ? 'TEST: ON' : 'TEST SLIDE'}</button>
              <button class="btn-ghost" id="pJam">${state.jammed ? 'UNJAM' : 'JAM'}</button>
            </div>

            <section class="queue-section">
              <div class="queue-section-head">
                <div class="section-title">SLIDE LIGHT TABLE (${state.slides.length} SLIDES)</div>
                <div class="queue-hint">CLICK THUMB = JUMP · CLICK LABEL = HANDWRITTEN MOUNT NOTE</div>
              </div>
              <div class="filmstrip">
                ${
                  state.slides.length === 0
                    ? `<div class="empty-hint">Tray is empty. Open the Projector Window and drop images, or click RANDOM TRAY above.</div>`
                    : state.slides
                        .map(
                          (sl, i) => `
                    <div class="strip-item ${i === state.index ? 'active' : ''} ${sl.addedBy ? 'guest' : ''}">
                      <button class="strip-thumb" data-jump="${i}" title="Jump to slide ${i + 1}">
                        ${sl.url ? `<img src="${sl.url}" alt="" />` : `<span>${String(i + 1).padStart(2, '0')}</span>`}
                        <span class="strip-num">${String(i + 1).padStart(2, '0')}</span>
                        ${sl.addedBy ? `<span class="guest-tag">GUEST: ${escapeHtml(sl.addedBy)}</span>` : ''}
                      </button>
                      <button class="mount-note" data-edit-note="${i}" title="Write note on slide mount">
                        ${escapeHtml(sl.note || sl.name)}
                      </button>
                      <div class="strip-controls">
                        <button data-move-left="${i}" title="Move left">◄</button>
                        <button data-move-right="${i}" title="Move right">►</button>
                        <button data-remove="${i}" title="Remove">✕</button>
                      </div>
                    </div>
                  `
                        )
                        .join('')
                }
              </div>
            </section>
          </main>

          <aside class="presenter-side">
            <section class="side-card">
              <div class="section-title">PROJECTOR MODEL</div>
              <select id="pModelSelect" class="retro-select">
                ${models
                  .map(
                    (m) =>
                      `<option value="${m.id}" ${m.id === state.preset ? 'selected' : ''}>${escapeHtml(m.name)} (${m.year})</option>`
                  )
                  .join('')}
              </select>
            </section>

            <section class="side-card">
              <div class="section-title">AUDIO MIXER</div>
              <div class="slider-row">
                <div class="slider-head"><label>MASTER</label><span class="slider-val nixie">${masterVol}%</span></div>
                <input type="range" id="pMasterVol" min="0" max="1" step="0.01" value="${masterVol / 100}" />
              </div>
              <div class="slider-row">
                <div class="slider-head"><label>FAN & HUM</label><span class="slider-val nixie">${fanVol}%</span></div>
                <input type="range" id="pFanVol" min="0" max="1" step="0.01" value="${fanVol / 100}" />
              </div>
              <div class="slider-row">
                <div class="slider-head"><label>CHANGER</label><span class="slider-val nixie">${advVol}%</span></div>
                <input type="range" id="pAdvVol" min="0" max="1" step="0.01" value="${advVol / 100}" />
              </div>
            </section>

            <section class="side-card qr-side">
              <div class="section-title">HANDHELD REMOTE & GUESTS</div>
              <div class="qr-frame small">${qrSvg}</div>
              <div class="qr-url-text">${remoteUrl}</div>
              <div class="lan-mini ${lanInfo ? 'online' : ''}">
                ${lanInfo ? `LAN ACTIVE (${lanInfo.lanIp}:${lanInfo.port})` : 'RUN npm run start FOR WI-FI PHONES'}
              </div>
            </section>
          </aside>
        </div>
      </div>
    `

    bindEvents()
  }

  const bindEvents = () => {
    root.querySelector('#btnOpenBeamer')?.addEventListener('click', () => {
      const target = state.total > 0 ? `${baseUrl}?mode=stage` : `${baseUrl}`
      window.open(target, 'diashow-beamer', 'width=1280,height=800')
    })
    root.querySelector('#btnLoadDemo')?.addEventListener('click', () => {
      if (state.total === 0) {
        window.open(`${baseUrl}?mode=stage&demo=1`, 'diashow-beamer', 'width=1280,height=800')
      }
      sync.sendCommand({ action: 'load-demo' })
    })
    root.querySelector('#pPrev')?.addEventListener('click', () => sync.sendCommand({ action: 'prev' }))
    root.querySelector('#pNext')?.addEventListener('click', () => sync.sendCommand({ action: 'next' }))
    root.querySelector('#pPause')?.addEventListener('click', () => sync.sendCommand({ action: 'toggle-pause' }))
    root.querySelector('#pLamp')?.addEventListener('click', () => sync.sendCommand({ action: 'toggle-lamp' }))
    root.querySelector('#pRotate')?.addEventListener('click', () => sync.sendCommand({ action: 'rotate-slide' }))
    root.querySelector('#pFocus')?.addEventListener('click', () => sync.sendCommand({ action: 'focus-nudge' }))
    root.querySelector('#pTest')?.addEventListener('click', () => sync.sendCommand({ action: 'toggle-test-card' }))
    root.querySelector('#pJam')?.addEventListener('click', () =>
      sync.sendCommand({ action: state.jammed ? 'unjam' : 'jam' })
    )

    root.querySelector<HTMLSelectElement>('#pModelSelect')?.addEventListener('change', (e) => {
      sync.sendCommand({ action: 'preset', preset: (e.target as HTMLSelectElement).value })
    })

    const bindVol = (id: string, key: 'volume' | 'fanVolume' | 'advanceVolume') => {
      const el = root.querySelector<HTMLInputElement>(id)
      el?.addEventListener('input', () => {
        const v = Number(el.value)
        const lbl = el.parentElement?.querySelector('.slider-val')
        if (lbl) lbl.textContent = `${Math.round(v * 100)}%`
        sync.sendCommand({ action: 'settings', patch: { [key]: v } })
      })
    }
    bindVol('#pMasterVol', 'volume')
    bindVol('#pFanVol', 'fanVolume')
    bindVol('#pAdvVol', 'advanceVolume')

    root.querySelectorAll<HTMLButtonElement>('[data-jump]').forEach((b) => {
      b.addEventListener('click', () => sync.sendCommand({ action: 'jump', index: Number(b.dataset.jump) }))
    })
    root.querySelectorAll<HTMLButtonElement>('[data-edit-note]').forEach((b) => {
      b.addEventListener('click', () => {
        const idx = Number(b.dataset.editNote)
        const existing = state.slides[idx]?.note ?? ''
        const note = prompt('Handwritten note on slide mount (e.g. "Lake Garda 1976"):', existing)
        if (note !== null) {
          sync.sendCommand({ action: 'set-note', index: idx, note: note.trim() })
        }
      })
    })
    root.querySelectorAll<HTMLButtonElement>('[data-move-left]').forEach((b) => {
      const i = Number(b.dataset.moveLeft)
      b.addEventListener('click', () => {
        if (i > 0) sync.sendCommand({ action: 'move', from: i, to: i - 1 })
      })
    })
    root.querySelectorAll<HTMLButtonElement>('[data-move-right]').forEach((b) => {
      const i = Number(b.dataset.moveRight)
      b.addEventListener('click', () => {
        if (i < state.slides.length - 1) sync.sendCommand({ action: 'move', from: i, to: i + 1 })
      })
    })
    root.querySelectorAll<HTMLButtonElement>('[data-remove]').forEach((b) => {
      b.addEventListener('click', () => sync.sendCommand({ action: 'remove', index: Number(b.dataset.remove) }))
    })
  }

  sync.on((ev) => {
    if (ev.type === 'state') {
      state = ev.payload
      render()
    }
  })

  void sync.connectLan().then((info) => {
    lanInfo = info
    render()
    sync.sendCommand({ action: 'request-state' })
  })

  render()
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
