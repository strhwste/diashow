// diashow — Smartphone Views:
//   1. ?mode=remote — Pure analog 1970s corded clicker for the presenter:
//      minimal glowing Nixie counter, molded embossed bakelite keys, and a
//      discreet "GUEST QR" flap that shows a QR code for guests to upload photos
//      WITHOUT getting slide-control access.
//   2. ?mode=guest  — Dedicated guest photo drop-box (upload-only, no controls!).

import { LocalSyncBus } from '../lib/sync'
import type { LanInfo, SyncState } from '../lib/sync'
import { renderQrSvg } from '../lib/qr'
import { ICONS, renderNixieCounter } from './icons'

export function mountRemoteView(root: HTMLElement): void {
  const sync = new LocalSyncBus()
  let lanInfo: LanInfo | null = null
  let state: SyncState = {
    index: 0,
    total: 0,
    slideName: '',
    nextSlideName: '',
    paused: false,
    lampOn: true,
    preset: 'valenta',
    jammed: false,
    testCard: false,
    slides: []
  }
  let lanConnected = false
  let p2pConnected = false
  let guestDrawerOpen = false
  const p2pRoom = new URLSearchParams(location.search).get('room')?.trim().toUpperCase() || ''

  const vibrate = (ms = 22) => {
    try {
      navigator.vibrate?.(ms)
    } catch {
      // ignore unsupported
    }
  }

  root.innerHTML = `
    <div class="remote-shell">
      <div class="remote-handset">
        <div class="remote-top-plate">
          <div class="remote-brand">
            <span>DIASHOW · MK II</span>
          </div>
          <div class="remote-top-right">
            <span class="remote-status" id="remoteConn">SYNC</span>
            <button class="remote-fs-btn" id="btnRemoteFs" title="Toggle Fullscreen" aria-label="Fullscreen">${ICONS.fullscreen}</button>
          </div>
        </div>

        <!-- Minimal glowing Nixie tube window: 000 / 000 with unlit ghost cathodes -->
        <div class="remote-lcd analog-glow">
          <div class="nixie-main nixie-tubes" id="lcdCounter">${renderNixieCounter(0, 0)}</div>
          <div class="lcd-dots">
            <span class="mini-flag" id="flagAuto">AUTO</span>
            <span class="mini-flag" id="flagLamp">LAMP</span>
          </div>
        </div>

        <div class="taster-rocker">
          <button class="taster-btn taster-next molded-green" id="btnNext" aria-label="Next Slide">
            <span class="molded-symbol">${ICONS.next}</span>
          </button>
          <button class="taster-btn taster-prev molded-dark" id="btnPrev" aria-label="Previous Slide">
            <span class="molded-symbol">${ICONS.prev}</span>
          </button>
        </div>

        <div class="taster-aux">
          <button class="aux-btn molded-dark hw-latch" id="btnPause" title="Auto-Advance" aria-label="Auto-Advance">
            <span class="latch-led"></span>
            <span class="molded-symbol sm">${ICONS.auto}</span>
          </button>
          <button class="aux-btn molded-dark" id="btnFocus" title="Focus Nudge" aria-label="Focus">
            <span class="molded-symbol sm">${ICONS.focus}</span>
          </button>
          <button class="aux-btn molded-dark" id="btnLamp" title="Lamp Standby" aria-label="Lamp">
            <span class="molded-symbol sm">${ICONS.lamp}</span>
          </button>
          <button class="aux-btn molded-dark" id="btnRotate" title="Flip Slide" aria-label="Flip">
            <span class="molded-symbol sm">${ICONS.rotate}</span>
          </button>
        </div>

        <!-- Discreet bottom hatch to reveal Guest Upload QR (so guests only get upload, not control!) -->
        <div class="guest-hatch">
          <button class="hatch-toggle" id="btnGuestQr">GUEST UPLOAD QR ▾</button>
          <div class="guest-qr-panel" id="guestQrPanel" style="display:none">
            <div class="guest-qr-frame" id="guestQrFrame"></div>
            <div class="guest-qr-hint">Friends scan this to drop photos into the tray (upload only — no remote controls).</div>
            <button class="hatch-self-upload" id="btnSelfUpload">+ Or add photo from this phone</button>
            <input type="file" id="selfFileInput" accept="image/*" multiple style="display:none" />
            <div class="upload-status" id="selfUploadStatus"></div>
          </div>
        </div>
      </div>
      <div class="remote-cord" aria-hidden="true"></div>
    </div>
  `

  const lcdCounter = root.querySelector<HTMLElement>('#lcdCounter')!
  const flagAuto = root.querySelector<HTMLElement>('#flagAuto')!
  const flagLamp = root.querySelector<HTMLElement>('#flagLamp')!
  const remoteConn = root.querySelector<HTMLElement>('#remoteConn')!
  const btnPause = root.querySelector<HTMLButtonElement>('#btnPause')!
  const btnLamp = root.querySelector<HTMLButtonElement>('#btnLamp')!
  const btnGuestQr = root.querySelector<HTMLButtonElement>('#btnGuestQr')!
  const guestQrPanel = root.querySelector<HTMLElement>('#guestQrPanel')!
  const guestQrFrame = root.querySelector<HTMLElement>('#guestQrFrame')!
  const selfFileInput = root.querySelector<HTMLInputElement>('#selfFileInput')!
  const selfUploadStatus = root.querySelector<HTMLElement>('#selfUploadStatus')!

  const renderGuestQr = () => {
    const baseUrl = `${location.origin}${import.meta.env.BASE_URL || '/diashow/'}`
    const guestUrl = lanInfo
      ? `http://${lanInfo.lanIp}:${lanInfo.port}${lanInfo.basePath}/?mode=guest`
      : p2pRoom
        ? `${baseUrl}?mode=guest&room=${p2pRoom}`
        : `${baseUrl}?mode=guest`
    try {
      guestQrFrame.innerHTML = renderQrSvg(guestUrl, 168)
    } catch {
      guestQrFrame.textContent = guestUrl
    }
  }

  const updateUi = () => {
    lcdCounter.innerHTML = renderNixieCounter(state.index + 1, state.total)
    flagAuto.classList.toggle('lit', !state.paused)
    flagLamp.classList.toggle('lit', state.lampOn !== false)
    btnPause.classList.toggle('latched', !state.paused)
    btnLamp.classList.toggle('latched-dim', state.lampOn === false)
    const connected = lanConnected || p2pConnected
    remoteConn.textContent = lanConnected ? 'LAN' : p2pConnected ? 'P2P' : p2pRoom ? 'SYNC' : 'LOC'
    remoteConn.classList.toggle('online', connected)
  }

  root.querySelector('#btnNext')!.addEventListener('click', () => {
    vibrate(24)
    sync.sendCommand({ action: 'next' })
  })
  root.querySelector('#btnPrev')!.addEventListener('click', () => {
    vibrate(18)
    sync.sendCommand({ action: 'prev' })
  })
  btnPause.addEventListener('click', () => {
    vibrate(15)
    sync.sendCommand({ action: 'toggle-pause' })
  })
  root.querySelector('#btnFocus')!.addEventListener('click', () => {
    vibrate(12)
    sync.sendCommand({ action: 'focus-nudge' })
  })
  btnLamp.addEventListener('click', () => {
    vibrate(20)
    sync.sendCommand({ action: 'toggle-lamp' })
  })
  root.querySelector('#btnRotate')!.addEventListener('click', () => {
    vibrate(15)
    sync.sendCommand({ action: 'rotate-slide' })
  })

  const btnRemoteFs = root.querySelector<HTMLButtonElement>('#btnRemoteFs')
  if (btnRemoteFs) {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void
    }
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null
      webkitExitFullscreen?: () => Promise<void> | void
    }
    if (!docEl.requestFullscreen && !docEl.webkitRequestFullscreen) {
      btnRemoteFs.style.display = 'none'
    } else {
      btnRemoteFs.addEventListener('click', () => {
        vibrate(12)
        const isFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement)
        if (isFs) {
          void (doc.exitFullscreen?.() ?? doc.webkitExitFullscreen?.())
        } else {
          void (docEl.requestFullscreen?.() ?? docEl.webkitRequestFullscreen?.())
        }
      })
      const syncFsState = () => {
        const isFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement)
        btnRemoteFs.classList.toggle('active', isFs)
      }
      document.addEventListener('fullscreenchange', syncFsState)
      document.addEventListener('webkitfullscreenchange', syncFsState)
    }
  }

  btnGuestQr.addEventListener('click', () => {
    guestDrawerOpen = !guestDrawerOpen
    guestQrPanel.style.display = guestDrawerOpen ? 'flex' : 'none'
    btnGuestQr.textContent = guestDrawerOpen ? 'GUEST UPLOAD QR ▴' : 'GUEST UPLOAD QR ▾'
    if (guestDrawerOpen) renderGuestQr()
  })

  root.querySelector('#btnSelfUpload')!.addEventListener('click', () => selfFileInput.click())
  selfFileInput.addEventListener('change', async () => {
    const files = Array.from(selfFileInput.files || [])
    selfFileInput.value = ''
    if (files.length === 0) return
    let ok = 0
    for (const f of files) {
      selfUploadStatus.textContent = 'SENDING...'
      const res = await sync.uploadGuestPhoto(f, 'Host', true)
      if (res.ok) ok++
    }
    vibrate(25)
    selfUploadStatus.textContent = ok > 0 ? `QUEUED ${ok} SLIDE${ok > 1 ? 'S' : ''}` : 'UPLOAD FAILED'
  })

  sync.on((ev) => {
    if (ev.type === 'state') {
      state = ev.payload
      updateUi()
    }
  })

  sync.onP2PStatus((st) => {
    p2pConnected = st.state === 'connected'
    updateUi()
  })

  void sync.connectLan().then((info) => {
    lanInfo = info
    lanConnected = Boolean(info)
    updateUi()
    if (guestDrawerOpen) renderGuestQr()
    if (lanConnected) {
      sync.sendCommand({ action: 'request-state' })
    } else if (p2pRoom) {
      void sync.connectP2PClient(p2pRoom)
    } else {
      sync.sendCommand({ action: 'request-state' })
    }
  })

  updateUi()
}

/** Upload-only guest screen (?mode=guest) — no projector controls! */
export function mountGuestView(root: HTMLElement): void {
  const sync = new LocalSyncBus()
  let lanConnected = false
  let p2pConnected = false
  const p2pRoom = new URLSearchParams(location.search).get('room')?.trim().toUpperCase() || ''
  let guestName = localStorage.getItem('diashow.guestName') || ''

  const vibrate = (ms = 24) => {
    try {
      navigator.vibrate?.(ms)
    } catch {
      // ignore
    }
  }

  root.innerHTML = `
    <div class="remote-shell">
      <div class="remote-handset">
        <div class="remote-top-plate">
          <div class="remote-brand">
            <span class="pilot-led" id="guestLed"></span>
            <span>DIASHOW · GUEST TRAY</span>
          </div>
          <span class="remote-status" id="guestConn">SYNC</span>
        </div>

        <div class="remote-lcd analog-glow">
          <div class="nixie-main nixie" id="guestCounter">LIVE TRAY</div>
        </div>

        <div class="remote-queue-panel" style="border-top:none;padding-top:0">
          <div class="queue-head">
            <span>DROP A PHOTO INTO THE SLIDE PROJECTOR</span>
          </div>
          <input
            type="text"
            id="guestNameInput"
            class="remote-input"
            placeholder="Your name (optional)"
            maxlength="32"
            value="${guestName.replace(/"/g, '&quot;')}"
          />
          <label class="queue-toggle">
            <input type="checkbox" id="playNextCheck" checked />
            <span>Play as next slide</span>
          </label>
          <input type="file" id="guestFileInput" accept="image/*" multiple style="display:none" />
          <button class="taster-btn taster-next molded-green" id="btnGuestUpload" style="height:84px;font-size:15px">
            + ADD PHOTO TO TRAY
          </button>
          <div class="upload-status" id="uploadStatus"></div>
        </div>
      </div>
    </div>
  `

  const led = root.querySelector<HTMLElement>('#guestLed')!
  const conn = root.querySelector<HTMLElement>('#guestConn')!
  const counter = root.querySelector<HTMLElement>('#guestCounter')!
  const nameInput = root.querySelector<HTMLInputElement>('#guestNameInput')!
  const playNextCheck = root.querySelector<HTMLInputElement>('#playNextCheck')!
  const fileInput = root.querySelector<HTMLInputElement>('#guestFileInput')!
  const uploadStatus = root.querySelector<HTMLElement>('#uploadStatus')!

  root.querySelector('#btnGuestUpload')!.addEventListener('click', () => fileInput.click())
  nameInput.addEventListener('change', () => {
    guestName = nameInput.value.trim()
    localStorage.setItem('diashow.guestName', guestName)
  })

  fileInput.addEventListener('change', async () => {
    const files = Array.from(fileInput.files || [])
    fileInput.value = ''
    if (files.length === 0) return

    const who = nameInput.value.trim() || 'Guest'
    localStorage.setItem('diashow.guestName', who)
    const playNext = playNextCheck.checked

    let okCount = 0
    for (let i = 0; i < files.length; i++) {
      uploadStatus.textContent = `SENDING ${i + 1} / ${files.length}...`
      const res = await sync.uploadGuestPhoto(files[i], who, playNext)
      if (res.ok) okCount++
    }
    vibrate(30)
    uploadStatus.textContent =
      okCount > 0
        ? `ADDED ${okCount} PHOTO${okCount > 1 ? 'S' : ''} TO LIVE TRAY`
        : 'UPLOAD FAILED — CHECK WI-FI'
  })

  sync.on((ev) => {
    if (ev.type === 'state' && ev.payload.total > 0) {
      const cur = String(ev.payload.index + 1).padStart(2, '0')
      const tot = String(ev.payload.total).padStart(2, '0')
      counter.textContent = `${cur} / ${tot}`
    }
  })

  const updateGuestConn = () => {
    const online = lanConnected || p2pConnected
    led.classList.toggle('active', online)
    conn.textContent = lanConnected ? 'LAN' : p2pConnected ? 'P2P' : p2pRoom ? 'SYNC' : 'LOC'
    conn.classList.toggle('online', online)
  }

  sync.onP2PStatus((st) => {
    p2pConnected = st.state === 'connected'
    updateGuestConn()
  })

  void sync.connectLan().then((info) => {
    lanConnected = Boolean(info)
    updateGuestConn()
    if (lanConnected) {
      sync.sendCommand({ action: 'request-state' })
    } else if (p2pRoom) {
      void sync.connectP2PClient(p2pRoom)
    } else {
      sync.sendCommand({ action: 'request-state' })
    }
  })
}
