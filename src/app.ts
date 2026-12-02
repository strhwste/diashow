// diashow — main Stage application controller:
// wires Renderer, ProjectorAudio, SlideDeck, SettingsDrawer, Local Projects,
// Local LAN / BroadcastChannel Sync, Casting, and Easter Eggs together.

import type { Settings } from './lib/settings'
import { applyProjectorPreset, loadSettings, saveSettings } from './lib/settings'
import { SlideDeck } from './lib/slides'
import { generateDemoSlides } from './lib/demoSlides'
import {
  createProject,
  getProject,
  linkFolderProject,
  openLinkedFolderProject,
  saveProject,
  writeFolderManifest
} from './lib/projects'
import type { LocalProject, StoredSlide, TrayManifest } from './lib/projects'
import { Renderer } from './renderer/render'
import type { AdvanceState, EasterEggState } from './renderer/render'
import { ProjectorAudio } from './audio/engine'
import { projectorRegistry } from './projectors/registry'
import { LocalSyncBus } from './lib/sync'
import type { LanInfo, SyncCommand } from './lib/sync'
import { CastManager } from './lib/casting'
import { SettingsDrawer } from './ui/settingsDrawer'
import { ConnectModal, ProjectsModal } from './ui/modals'
import { StartDesk } from './ui/startDesk'
import { ICONS, formatSlideCounter } from './ui/icons'
import { clamp } from './lib/math'

export class App {
  settings: Settings
  private canvas: HTMLCanvasElement
  private container: HTMLElement
  private renderer: Renderer
  private audio = new ProjectorAudio()
  private deck = new SlideDeck()
  private sync = new LocalSyncBus()
  private cast: CastManager
  private lanInfo: LanInfo | null = null

  private settingsDrawer: SettingsDrawer
  private connectModal: ConnectModal
  private projectsModal: ProjectsModal
  private startDesk: StartDesk
  private activeLinkedProject: LocalProject | null = null
  private excludedNames = new Set<string>()
  private hudEl: HTMLElement
  private toastEl: HTMLElement
  private hudTimer = 0
  private toastTimer = 0

  private paused = false
  private advance: AdvanceState | null = null
  private lastAdvanceTime = 0
  private time = 0
  private lastFrame = 0
  private rafId = 0

  // Easter Eggs & physical projector state
  private eggs: EasterEggState = {
    jammed: false,
    jamTime: 0,
    melt: 0,
    testCard: false,
    focusNudge: 0,
    heatPop: 0,
    lampLevel: 1,
    endOfTrayWall: false
  }
  private lampOn = true
  private slideShownAt = 0
  private heatPopTriggered = false
  private heatHeld = false
  private rapidNextClicks: number[] = []
  private badgeClicks: number[] = []

  private fileInput: HTMLInputElement
  private folderInput: HTMLInputElement

  constructor() {
    const el = document.getElementById('stage')
    if (!el || !(el instanceof HTMLCanvasElement)) throw new Error('#stage canvas not found')
    this.canvas = el
    this.container = el.parentElement ?? document.body
    this.settings = loadSettings()
    this.renderer = new Renderer(el)
    this.cast = new CastManager(el, this.sync)

    this.deck.setOnThumbReady(() => this.publishSyncState())

    // Hidden file & folder pickers
    this.fileInput = document.createElement('input')
    this.fileInput.type = 'file'
    this.fileInput.accept = 'image/*'
    this.fileInput.multiple = true
    this.fileInput.style.display = 'none'
    this.fileInput.addEventListener('change', () => {
      void this.handleFiles(this.fileInput.files)
      this.fileInput.value = ''
    })
    document.body.appendChild(this.fileInput)

    this.folderInput = document.createElement('input')
    this.folderInput.type = 'file'
    this.folderInput.setAttribute('webkitdirectory', '')
    this.folderInput.setAttribute('directory', '')
    this.folderInput.style.display = 'none'
    this.folderInput.addEventListener('change', () => {
      void this.handleFiles(this.folderInput.files)
      this.folderInput.value = ''
    })
    document.body.appendChild(this.folderInput)

    // UI overlays
    this.settingsDrawer = new SettingsDrawer({
      getSettings: () => this.settings,
      onChange: (next, presetChanged) => this.applySettings(next, presetChanged),
      onTestAdvanceSound: () => this.audio.playAdvance(this.settings),
      onLoadCustomAdvanceSound: async (file) => {
        await this.audio.loadCustomAdvanceSound(file, this.settings)
        this.showToast(`WECHSEL-SOUND GELADEN: ${file.name}`)
      },
      onClearCustomAdvanceSound: () => {
        this.audio.clearCustomAdvanceSound()
        this.showToast('SYNTHESE-WECHSLER AKTIV')
      },
      hasCustomAdvanceSound: () => this.audio.hasCustomAdvanceSound,
      onClose: () => {}
    })

    const baseUrl = `${location.origin}${import.meta.env.BASE_URL || '/diashow/'}`
    this.connectModal = new ConnectModal({
      getLanInfo: () => this.lanInfo,
      getP2PStatus: () => this.sync.getP2PStatus(),
      startP2PHost: () => this.sync.startP2PHost(),
      onP2PStatus: (fn) => this.sync.onP2PStatus(fn),
      openAirPlay: () => this.cast.openAirPlay(),
      airPlaySupported: this.cast.airPlaySupported,
      startWebRtcCast: () => this.cast.startWebRtcCast(),
      openBeamerWindow: () => {
        window.open(`${baseUrl}?mode=stage`, 'diashow-beamer', 'width=1280,height=800')
      },
      openPresenterMode: () => {
        window.open(`${baseUrl}?mode=presenter`, 'diashow-presenter', 'width=1360,height=860')
      }
    })

    this.projectsModal = new ProjectsModal({
      getCurrentSlideCount: () => this.deck.length,
      onSaveNewProject: async (name) => this.saveCurrentAsProject(name),
      onLoadProject: async (id) => this.loadLocalProject(id),
      onOpenFiles: () => this.openFilePicker(),
      onOpenFolder: () => this.openFolderPicker(),
      onLoadDemo: async () => this.loadDemoMagazine()
    })

    this.startDesk = new StartDesk({
      getCurrentPreset: () => this.settings.preset,
      onSelectPreset: (id) => {
        this.applySettings(applyProjectorPreset(this.settings, id), true)
        if (this.settingsDrawer.openState) this.settingsDrawer.render()
      },
      onLinkFolder: async () => this.linkAndOpenFolder(),
      onPickFiles: () => this.openFilePicker(),
      onLoadDemo: async () => this.loadDemoMagazine(),
      onOpenProject: async (id, openLightTable) => {
        if (openLightTable) {
          location.href = `${baseUrl}?mode=presenter&project=${encodeURIComponent(id)}`
          return
        }
        await this.loadLocalProject(id)
        this.startDesk.close()
      },
      onResumeStage: () => this.wakeHud(),
      hasActiveSlides: () => this.deck.length > 0
    })

    const params = new URLSearchParams(location.search)
    const modeParam = params.get('mode')
    const projectParam = params.get('project')
    if (projectParam) {
      void this.loadLocalProject(projectParam)
    } else if (params.get('demo') === '1') {
      void this.loadDemoMagazine()
    } else if (modeParam !== 'stage') {
      void this.startDesk.open()
    }

    this.toastEl = document.createElement('div')
    this.toastEl.className = 'stage-toast'
    document.body.appendChild(this.toastEl)

    this.hudEl = this.buildStageHud()
    document.body.appendChild(this.hudEl)

    // Events
    this.resize()
    window.addEventListener('resize', () => this.resize())
    window.addEventListener('keydown', (e) => this.onKeyDown(e))
    window.addEventListener('keyup', (e) => this.onKeyUp(e))
    window.addEventListener('pointermove', () => this.wakeHud())

    this.canvas.addEventListener('click', () => {
      this.audio.ensureStarted(this.settings)
      if (this.eggs.jammed) {
        this.unjamSlide()
        return
      }
      if (this.deck.length === 0 && !this.eggs.testCard) {
        void this.startDesk.open()
      } else {
        this.wakeHud()
      }
    })

    window.addEventListener('dragover', (e) => {
      e.preventDefault()
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
    })
    window.addEventListener('drop', (e) => {
      e.preventDefault()
      this.audio.ensureStarted(this.settings)
      if (e.dataTransfer?.files) void this.handleFiles(e.dataTransfer.files)
    })

    // Sync listener (BroadcastChannel + Local LAN SSE)
    this.sync.on((ev) => {
      if (ev.type === 'command') {
        this.handleSyncCommand(ev.payload)
      } else if (ev.type === 'slide-added') {
        void this.handleRemoteSlideAdded(ev.payload)
      }
    })
    void this.sync.connectLan().then((info) => {
      this.lanInfo = info
      this.publishSyncState()
    })

    this.wakeHud()
    this.updateHud()
    this.lastFrame = performance.now() / 1000
    this.rafId = requestAnimationFrame((t) => this.frame(t))
  }

  private buildStageHud(): HTMLElement {
    const hud = document.createElement('div')
    hud.className = 'stage-hud'
    hud.addEventListener('click', (e) => e.stopPropagation())
    hud.innerHTML = `
      <div class="hud-left">
        <button class="hud-badge" id="hudModelBadge" data-tip="PROJECTOR MODEL (5× FOR TEST SLIDE)"></button>
        <span class="hud-counter nixie" id="hudCounter">000 / 000</span>
      </div>
      <div class="hud-center">
        <button class="hud-btn hw-key" id="hudPrev" data-tip="PREVIOUS SLIDE (←)" aria-label="Previous">${ICONS.prev}</button>
        <button class="hud-btn hw-key hw-latch" id="hudPause" data-tip="AUTO-ADVANCE: ON (P)" aria-label="Auto-Advance Toggle">
          <span class="latch-led"></span>
          ${ICONS.auto}
        </button>
        <button class="hud-btn hw-key" id="hudNext" data-tip="NEXT SLIDE (SPACE / →)" aria-label="Next">${ICONS.next}</button>
      </div>
      <div class="hud-right">
        <button class="hud-btn hw-key" id="hudCast" data-tip="CAST TO TV" aria-label="Cast to TV">${ICONS.cast}</button>
        <button class="hud-btn hw-key" id="hudLamp" data-tip="LAMP STANDBY (L)" aria-label="Lamp Standby">${ICONS.lamp}</button>
        <button class="hud-btn hw-key" id="hudDemo" data-tip="LOAD 6 RANDOM PHOTOS" aria-label="Random Tray">${ICONS.random}</button>
        <button class="hud-btn hw-key" id="hudProjects" data-tip="LOCAL TRAYS & FILES" aria-label="Trays">${ICONS.tray}</button>
        <button class="hud-btn hw-key" id="hudConnect" data-tip="PHONE REMOTE & 2-SCREEN" aria-label="Phone Remote">${ICONS.remote}</button>
        <button class="hud-btn hw-key" id="hudMute" data-tip="AUDIO MUTE (M)" aria-label="Mute">${ICONS.soundOn}</button>
        <button class="hud-btn hw-key" id="hudSettings" data-tip="PROJECTOR CONSOLE (S)" aria-label="Console">${ICONS.sliders}</button>
        <button class="hud-btn hw-key" id="hudFs" data-tip="FULLSCREEN (F)" aria-label="Fullscreen">${ICONS.fullscreen}</button>
      </div>
    `

    hud.querySelector('#hudModelBadge')!.addEventListener('click', () => {
      const now = performance.now()
      this.badgeClicks = this.badgeClicks.filter((t) => now - t < 1800)
      this.badgeClicks.push(now)
      if (this.badgeClicks.length >= 5) {
        this.badgeClicks = []
        this.toggleTestCard()
      }
    })

    hud.querySelector('#hudPrev')!.addEventListener('click', () => this.prev())
    hud.querySelector('#hudNext')!.addEventListener('click', () => this.next())
    hud.querySelector('#hudPause')!.addEventListener('click', () => this.togglePause())
    hud.querySelector('#hudCast')!.addEventListener('click', () => this.oneClickCastToTv())
    hud.querySelector('#hudLamp')!.addEventListener('click', () => this.toggleLamp())
    hud.querySelector('#hudDemo')!.addEventListener('click', () => void this.loadDemoMagazine())
    hud.querySelector('#hudProjects')!.addEventListener('click', () => void this.startDesk.open())
    hud.querySelector('#hudConnect')!.addEventListener('click', () => this.connectModal.open())
    hud.querySelector('#hudMute')!.addEventListener('click', () => this.toggleMute())
    hud.querySelector('#hudSettings')!.addEventListener('click', () => this.toggleSettings())
    hud.querySelector('#hudFs')!.addEventListener('click', () => this.toggleFullscreen())

    return hud
  }

  private wakeHud(): void {
    this.hudEl.classList.add('visible')
    window.clearTimeout(this.hudTimer)
    if (this.deck.length > 0 && !this.settingsDrawer.openState) {
      this.hudTimer = window.setTimeout(() => {
        this.hudEl.classList.remove('visible')
      }, 3200)
    }
  }

  private updateHud(): void {
    const model = projectorRegistry.get(this.settings.preset)
    const badge = this.hudEl.querySelector<HTMLElement>('#hudModelBadge')
    const counter = this.hudEl.querySelector<HTMLElement>('#hudCounter')
    const pauseBtn = this.hudEl.querySelector('#hudPause')
    const muteBtn = this.hudEl.querySelector('#hudMute')
    const lampBtn = this.hudEl.querySelector('#hudLamp')

    this.hudEl.dataset.model = model.id
    if (badge) {
      badge.dataset.model = model.id
      badge.textContent = model.name
    }
    if (counter) {
      counter.textContent = formatSlideCounter(this.deck.index + 1, this.deck.length)
    }
    if (pauseBtn) {
      // Latching switch: pressed down (latched) = auto-advance ON, popped up = manual hold
      pauseBtn.classList.toggle('latched', !this.paused)
      pauseBtn.setAttribute('data-tip', this.paused ? 'AUTO-ADVANCE: OFF (P)' : 'AUTO-ADVANCE: ON (P)')
    }
    if (muteBtn) {
      muteBtn.innerHTML = this.settings.muted ? ICONS.soundOff : ICONS.soundOn
      muteBtn.classList.toggle('latched', this.settings.muted)
      muteBtn.setAttribute('data-tip', this.settings.muted ? 'AUDIO: MUTED (M)' : 'AUDIO: ON (M)')
    }
    if (lampBtn) {
      lampBtn.classList.toggle('lamp-off', !this.lampOn)
      lampBtn.setAttribute('data-tip', this.lampOn ? 'LAMP: ON · STANDBY (L)' : 'LAMP: STANDBY · TURN ON (L)')
    }
  }

  /** One-button smart Cast to TV: native AirPlay (Safari) / Chromecast (Chrome), or instant TV QR modal. */
  private oneClickCastToTv(): void {
    void this.cast.openNativeCast().then((handled) => {
      if (!handled) this.connectModal.openTvCast()
    })
  }

  private showToast(_msg: string): void {
    // Intentionally silent on the presentation stage — never distract viewers with UI banners!
    void _msg
    void this.toastEl
    void this.toastTimer
  }

  private resize(): void {
    const rect = this.container.getBoundingClientRect()
    // Cap DPR to 1.25 so laptops stay cool and 35mm film grain looks authentic
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25)
    this.canvas.width = Math.max(1, Math.floor(rect.width * dpr))
    this.canvas.height = Math.max(1, Math.floor(rect.height * dpr))
    this.renderer.resize()
  }

  // ------------------------------------------------------------------
  // Settings & Presets
  // ------------------------------------------------------------------

  private applySettings(next: Settings, presetChanged = false): void {
    const orderChanged = next.order !== this.settings.order
    this.settings = next
    saveSettings(this.settings)
    this.audio.update(this.settings)
    if (orderChanged) {
      this.deck.reorderMode(this.settings.order)
    }
    if (presetChanged) {
      const m = projectorRegistry.get(this.settings.preset)
      this.showToast(`PROJECTOR: ${m.name} (${m.mechanismLabel})`)
    }
    this.updateHud()
    this.publishSyncState()
  }

  // ------------------------------------------------------------------
  // Files, Demo Magazine & Local Projects
  // ------------------------------------------------------------------

  openFilePicker(): void {
    this.fileInput.click()
  }

  openFolderPicker(): void {
    this.folderInput.click()
  }

  private async handleFiles(fileList: FileList | null): Promise<void> {
    if (!fileList || fileList.length === 0) return
    this.audio.ensureStarted(this.settings)
    const files = Array.from(fileList)
    const n =
      this.deck.length === 0
        ? await this.deck.load(files, this.settings.order)
        : await this.deck.add(files, this.settings.order)
    if (n > 0) {
      this.startDesk.close()
      this.eggs.testCard = false
      this.eggs.endOfTrayWall = false
      this.lastAdvanceTime = this.time
      this.slideShownAt = this.time
      this.heatPopTriggered = false
      this.advance = null
      this.showToast(`LOADED ${n} SLIDE${n > 1 ? 'S' : ''} INTO TRAY`)
      this.updateHud()
      this.publishSyncState()
      this.wakeHud()
    } else {
      this.showToast('NO SUPPORTED IMAGE FILES FOUND')
    }
  }

  async loadDemoMagazine(): Promise<void> {
    this.audio.ensureStarted(this.settings)
    this.showToast('LOADING RANDOM UNSPLASH TRAY...')
    const demos = await generateDemoSlides()
    await this.deck.loadBlobs(demos)
    this.eggs.testCard = false
    this.eggs.jammed = false
    this.eggs.endOfTrayWall = false
    this.lastAdvanceTime = this.time
    this.slideShownAt = this.time
    this.heatPopTriggered = false
    this.advance = null
    this.showToast(`RANDOM TRAY READY (${demos.length} SLIDES)`)
    this.updateHud()
    this.publishSyncState()
    this.wakeHud()
  }

  private async saveCurrentAsProject(name: string): Promise<void> {
    const stored: StoredSlide[] = []
    for (const s of this.deck.all) {
      let blob = s.blob
      if (!blob) {
        try {
          const res = await fetch(s.url)
          blob = await res.blob()
        } catch {
          continue
        }
      }
      stored.push({ id: s.id, name: s.name, blob, addedBy: s.addedBy, note: s.note })
    }
    if (stored.length === 0) return
    await createProject(name, stored, this.settings)
    this.showToast(`TRAY SAVED LOCALLY: "${name}" (${stored.length} SLIDES)`)
  }

  private async linkAndOpenFolder(): Promise<void> {
    const res = await linkFolderProject(this.settings)
    if (!res) return
    const baseUrl = `${location.origin}${import.meta.env.BASE_URL || '/diashow/'}`
    location.href = `${baseUrl}?mode=presenter&project=${encodeURIComponent(res.project.id)}`
  }

  private async loadFilesWithManifest(files: File[], manifest: TrayManifest | null): Promise<void> {
    if (manifest?.settings) {
      const base = manifest.preset
        ? applyProjectorPreset(this.settings, manifest.preset)
        : this.settings
      this.applySettings({ ...base, ...manifest.settings }, true)
    } else if (manifest?.preset) {
      this.applySettings(applyProjectorPreset(this.settings, manifest.preset), true)
    }

    this.excludedNames = new Set(manifest?.excluded ?? [])
    let ordered = files.filter((f) => !this.excludedNames.has(f.name))
    if (manifest?.order && manifest.order.length > 0) {
      const idxMap = new Map(manifest.order.map((name, i) => [name, i]))
      ordered = [...ordered].sort((a, b) => {
        const ia = idxMap.get(a.name) ?? 1e9
        const ib = idxMap.get(b.name) ?? 1e9
        if (ia !== ib) return ia - ib
        return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
      })
    }
    await this.deck.load(ordered, 'filename')
    if (manifest) {
      for (const s of this.deck.all) {
        if (manifest.notes?.[s.name]) s.note = manifest.notes[s.name]
        if (manifest.orientations?.[s.name]) s.orientation = manifest.orientations[s.name]
        if (manifest.fitModes?.[s.name]) s.fitMode = manifest.fitModes[s.name]
      }
    }
    this.eggs.testCard = false
    this.eggs.jammed = false
    this.eggs.endOfTrayWall = false
    this.lastAdvanceTime = this.time
    this.slideShownAt = this.time
    this.heatPopTriggered = false
    this.advance = null
    this.updateHud()
    this.publishSyncState()
    this.wakeHud()
  }

  private syncActiveFolderManifest(): void {
    const proj = this.activeLinkedProject
    if (!proj || proj.kind !== 'folder-handle') return
    const notes: Record<string, string> = {}
    const orientations: Record<string, 'normal' | 'upside-down' | 'mirrored'> = {}
    const fitModes: Record<string, 'mask' | 'cover'> = {}
    for (const s of this.deck.all) {
      if (s.note) notes[s.name] = s.note
      if (s.orientation && s.orientation !== 'normal') orientations[s.name] = s.orientation
      if (s.fitMode) fitModes[s.name] = s.fitMode
    }
    const manifest: TrayManifest = {
      version: 1,
      name: proj.name,
      preset: this.settings.preset,
      order: this.deck.all.map((s) => s.name),
      excluded: Array.from(this.excludedNames),
      notes,
      orientations,
      fitModes,
      settings: { ...this.settings },
      updatedAt: Date.now()
    }
    proj.manifest = manifest
    proj.settings = { ...this.settings }
    proj.slideCount = this.deck.length
    void saveProject(proj)
    if (proj.dirHandle) {
      void writeFolderManifest(proj.dirHandle, manifest)
    }
  }

  private async loadLocalProject(id: string): Promise<void> {
    const proj = await getProject(id)
    if (!proj) return
    this.audio.ensureStarted(this.settings)
    if (proj.settings) {
      this.applySettings({ ...this.settings, ...proj.settings })
    }
    if (proj.kind === 'folder-handle' && proj.dirHandle) {
      const opened = await openLinkedFolderProject(proj)
      if (!opened) {
        this.showFolderUnlockPrompt(proj)
        return
      }
      this.activeLinkedProject = proj
      await this.loadFilesWithManifest(opened.files, opened.manifest)
      return
    }
    this.activeLinkedProject = null
    await this.deck.loadBlobs(proj.slides)
    for (const s of this.deck.all) {
      const savedFit = proj.manifest?.fitModes?.[s.name] ?? proj.slides.find((x) => x.name === s.name)?.fitMode
      if (savedFit) s.fitMode = savedFit
    }
    this.eggs.testCard = false
    this.eggs.jammed = false
    this.eggs.endOfTrayWall = false
    this.lastAdvanceTime = this.time
    this.slideShownAt = this.time
    this.heatPopTriggered = false
    this.advance = null
    this.showToast(`TRAY LOADED: "${proj.name}" (${proj.slides.length} SLIDES)`)
    this.updateHud()
    this.publishSyncState()
  }

  /** When a linked folder is opened via URL/reload, Chrome needs 1 user click to re-confirm read permission. */
  private showFolderUnlockPrompt(proj: LocalProject): void {
    const existing = document.getElementById('folderUnlockOverlay')
    existing?.remove()
    const overlay = document.createElement('div')
    overlay.id = 'folderUnlockOverlay'
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;background:rgba(12,11,9,0.92);backdrop-filter:blur(6px);padding:24px;'
    overlay.innerHTML = `
      <div style="max-width:440px;width:100%;text-align:center;display:flex;flex-direction:column;align-items:center;gap:14px;">
        <div style="font-family:var(--font-mono);font-size:11px;letter-spacing:0.18em;color:#ffa638;">LOCAL DIA-MAGAZIN READY</div>
        <div style="font-size:24px;font-weight:700;color:#f0e8d8;">${proj.name.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</div>
        <p style="margin:0;font-size:14px;line-height:1.55;color:#a89f90;">Click once to unlock your local photo folder &amp; power on the projector lamp.</p>
        <div style="display:flex;gap:10px;margin-top:6px;">
          <button class="btn-primary" id="btnUnlockFolder" style="padding:12px 22px;font-weight:700;">▶ Power On &amp; Unlock Tray</button>
          <button class="btn-ghost" id="btnUnlockBack">Start Screen</button>
        </div>
      </div>
    `
    document.body.appendChild(overlay)
    overlay.querySelector('#btnUnlockFolder')?.addEventListener('click', async () => {
      this.audio.ensureStarted(this.settings)
      const opened = await openLinkedFolderProject(proj)
      if (!opened) return
      overlay.remove()
      this.activeLinkedProject = proj
      await this.loadFilesWithManifest(opened.files, opened.manifest)
    })
    overlay.querySelector('#btnUnlockBack')?.addEventListener('click', () => {
      overlay.remove()
      void this.startDesk.open()
    })
  }

  private async handleRemoteSlideAdded(payload: {
    id: string
    name: string
    addedBy: string
    url: string
    playNext: boolean
  }): Promise<void> {
    await this.deck.enqueueRemote(payload, payload.playNext)
    this.showToast(`NEW SLIDE QUEUED BY ${payload.addedBy.toUpperCase()}`)
    this.updateHud()
    this.publishSyncState()
  }

  // ------------------------------------------------------------------
  // Navigation & Easter Eggs
  // ------------------------------------------------------------------

  private startAdvance(dir: 1 | -1): void {
    const model = projectorRegistry.get(this.settings.preset)

    // Leaving the empty white-wall end-of-tray state
    if (this.eggs.endOfTrayWall) {
      this.eggs.endOfTrayWall = false
      if (dir === 1) {
        this.deck.jumpTo(0)
      }
      const to = this.deck.current
      if (!to) return
      this.advance = { from: null, to, start: this.time, duration: model.transition.duration, dir }
      this.lastAdvanceTime = this.time
      this.audio.playAdvance(this.settings)
      void this.deck.ensureLoaded(to)
      this.updateHud()
      this.publishSyncState()
      return
    }

    // Reaching the end of the magazine when 'white-wall' mode is active
    if (
      dir === 1 &&
      this.settings.endOfTray === 'white-wall' &&
      this.deck.length > 0 &&
      this.deck.index === this.deck.length - 1
    ) {
      const from = this.deck.current
      this.eggs.endOfTrayWall = true
      this.advance = { from, to: null, start: this.time, duration: model.transition.duration, dir: 1 }
      this.lastAdvanceTime = this.time
      this.audio.playAdvance(this.settings)
      this.updateHud()
      this.publishSyncState()
      return
    }

    const from = this.deck.current
    if (dir === 1) this.deck.advance()
    else this.deck.prev()
    const to = this.deck.current
    if (!to) return

    this.advance = {
      from,
      to,
      start: this.time,
      duration: model.transition.duration,
      dir
    }
    this.lastAdvanceTime = this.time
    this.slideShownAt = this.time
    this.heatPopTriggered = false
    this.audio.playAdvance(this.settings)
    void this.deck.ensureLoaded(to)
    this.updateHud()
    this.publishSyncState()
  }

  next(): void {
    this.audio.ensureStarted(this.settings)
    if (this.eggs.jammed) {
      this.unjamSlide()
      return
    }
    if (this.deck.length === 0) return

    // Easter Egg: clicking Next 6× rapidly triggers a nostalgic mechanical slide jam!
    const now = performance.now()
    this.rapidNextClicks = this.rapidNextClicks.filter((t) => now - t < 1600)
    this.rapidNextClicks.push(now)
    if (this.rapidNextClicks.length >= 6) {
      this.rapidNextClicks = []
      this.triggerJam()
      return
    }

    if (this.advance && this.time - this.advance.start < this.advance.duration * 0.55) return
    this.startAdvance(1)
  }

  prev(): void {
    this.audio.ensureStarted(this.settings)
    if (this.eggs.jammed) {
      this.unjamSlide()
      return
    }
    if (this.deck.length === 0) return
    if (this.advance && this.time - this.advance.start < this.advance.duration * 0.55) return
    this.startAdvance(-1)
  }

  jumpTo(index: number): void {
    this.audio.ensureStarted(this.settings)
    if (this.deck.length === 0) return
    const from = this.deck.current
    const to = this.deck.jumpTo(index)
    if (!to) return
    const model = projectorRegistry.get(this.settings.preset)
    this.advance = { from, to, start: this.time, duration: model.transition.duration, dir: 1 }
    this.lastAdvanceTime = this.time
    this.audio.playAdvance(this.settings)
    void this.deck.ensureLoaded(to)
    this.updateHud()
    this.publishSyncState()
  }

  togglePause(): void {
    this.audio.ensureStarted(this.settings)
    this.paused = !this.paused
    this.lastAdvanceTime = this.time
    this.updateHud()
    this.publishSyncState()
  }

  toggleLamp(): void {
    this.lampOn = !this.lampOn
    this.audio.playLampSwitch(this.settings)
    this.showToast(this.lampOn ? 'LAMP ON' : 'LAMP STANDBY · FAN COOLING')
    this.updateHud()
    this.publishSyncState()
  }

  rotateCurrentSlide(): void {
    const cur = this.deck.current
    if (!cur) return
    const nextMap = {
      normal: 'upside-down',
      'upside-down': 'mirrored',
      mirrored: 'normal'
    } as const
    cur.orientation = nextMap[cur.orientation ?? 'normal']
    const label =
      cur.orientation === 'upside-down'
        ? 'UPSIDE DOWN (R TO FIX)'
        : cur.orientation === 'mirrored'
          ? 'MIRRORED BACKWARDS (R TO FIX)'
          : 'NORMAL ORIENTATION'
    this.showToast(`SLIDE MOUNT: ${label}`)
  }

  triggerJam(): void {
    if (this.deck.length === 0) return
    this.eggs.jammed = true
    this.eggs.jamTime = 0
    this.advance = null
    this.audio.playJamRattle(this.settings)
    this.showToast('SLIDE JAMMED · PRESS SPACE TO TAP CHASSIS')
    this.publishSyncState()
  }

  unjamSlide(): void {
    if (!this.eggs.jammed) return
    this.eggs.jammed = false
    this.eggs.jamTime = 0
    this.audio.playUnjamSlap(this.settings)
    this.lastAdvanceTime = this.time
    this.showToast('SLIDE SEATED IN GATE')
    this.publishSyncState()
  }

  toggleTestCard(): void {
    this.audio.ensureStarted(this.settings)
    this.eggs.testCard = !this.eggs.testCard
    this.showToast(this.eggs.testCard ? 'DIN 108 FOCUS TEST SLIDE (T TO EXIT)' : 'TEST SLIDE OFF')
    this.publishSyncState()
  }

  triggerFocusNudge(): void {
    this.eggs.focusNudge = 1
    this.showToast('LENS FOCUS ADJUSTED')
  }

  // ------------------------------------------------------------------
  // Sync protocol
  // ------------------------------------------------------------------

  private handleSyncCommand(cmd: SyncCommand): void {
    switch (cmd.action) {
      case 'next':
        this.next()
        break
      case 'prev':
        this.prev()
        break
      case 'toggle-pause':
        this.togglePause()
        break
      case 'toggle-lamp':
        this.toggleLamp()
        break
      case 'rotate-slide':
        this.rotateCurrentSlide()
        this.syncActiveFolderManifest()
        break
      case 'set-note': {
        const s = this.deck.all[cmd.index]
        if (s) {
          s.note = cmd.note
          this.publishSyncState()
          this.syncActiveFolderManifest()
        }
        break
      }
      case 'jump':
        this.jumpTo(cmd.index)
        break
      case 'move':
        this.deck.move(cmd.from, cmd.to)
        this.updateHud()
        this.publishSyncState()
        this.syncActiveFolderManifest()
        break
      case 'remove': {
        const removed = this.deck.all[cmd.index]
        if (removed) this.excludedNames.add(removed.name)
        this.deck.removeAt(cmd.index)
        this.updateHud()
        this.publishSyncState()
        this.syncActiveFolderManifest()
        break
      }
      case 'preset':
        this.applySettings(applyProjectorPreset(this.settings, cmd.preset), true)
        if (this.settingsDrawer.openState) this.settingsDrawer.render()
        break
      case 'settings':
        this.applySettings({ ...this.settings, ...cmd.patch })
        if (this.settingsDrawer.openState) this.settingsDrawer.render()
        break
      case 'focus-nudge':
        this.triggerFocusNudge()
        break
      case 'jam':
        this.triggerJam()
        break
      case 'unjam':
        this.unjamSlide()
        break
      case 'toggle-test-card':
        this.toggleTestCard()
        break
      case 'load-demo':
        void this.loadDemoMagazine()
        break
      case 'request-state':
        this.publishSyncState()
        break
    }
  }

  private publishSyncState(): void {
    this.sync.publishState({
      index: this.deck.index,
      total: this.deck.length,
      slideName: this.deck.current?.name ?? '',
      nextSlideName: this.deck.nextSlide?.name ?? '',
      paused: this.paused,
      lampOn: this.lampOn,
      preset: this.settings.preset,
      jammed: this.eggs.jammed,
      testCard: this.eggs.testCard,
      settings: {
        volume: this.settings.volume,
        fanVolume: this.settings.fanVolume,
        advanceVolume: this.settings.advanceVolume,
        muted: this.settings.muted
      },
      slides: this.deck.all.map((s) => ({
        id: s.id,
        name: s.name,
        addedBy: s.addedBy,
        note: s.note,
        // Use small JPEG thumbnail data URL so Presenter Light Table & Remote always show previews!
        url: s.thumbUrl ?? (s.url.startsWith('blob:') ? undefined : s.url)
      }))
    })
  }

  // ------------------------------------------------------------------
  // Fullscreen, Settings, Mute
  // ------------------------------------------------------------------

  toggleFullscreen(): void {
    if (document.fullscreenElement) {
      void document.exitFullscreen()
    } else {
      void this.container.requestFullscreen().catch(() => {})
    }
  }

  toggleSettings(): void {
    this.audio.ensureStarted(this.settings)
    this.settingsDrawer.toggle()
  }

  toggleMute(): void {
    this.audio.ensureStarted(this.settings)
    this.applySettings({ ...this.settings, muted: !this.settings.muted })
    if (this.settingsDrawer.openState) this.settingsDrawer.render()
  }

  // ------------------------------------------------------------------
  // Keyboard
  // ------------------------------------------------------------------

  private onKeyDown(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
      return
    }

    switch (e.key) {
      case ' ':
      case 'Space':
      case 'ArrowRight':
        e.preventDefault()
        this.next()
        break
      case 'ArrowLeft':
        e.preventDefault()
        this.prev()
        break
      case 'f':
      case 'F':
        e.preventDefault()
        this.toggleFullscreen()
        break
      case 's':
      case 'S':
        e.preventDefault()
        this.toggleSettings()
        break
      case 'm':
      case 'M':
        e.preventDefault()
        this.toggleMute()
        break
      case 'p':
      case 'P':
        e.preventDefault()
        this.togglePause()
        break
      case 'j':
      case 'J':
        e.preventDefault()
        if (this.eggs.jammed) this.unjamSlide()
        else this.triggerJam()
        break
      case 'h':
      case 'H':
        this.heatHeld = true
        break
      case 't':
      case 'T':
        e.preventDefault()
        this.toggleTestCard()
        break
      case 'l':
      case 'L':
        e.preventDefault()
        this.toggleLamp()
        break
      case 'r':
      case 'R':
        e.preventDefault()
        this.rotateCurrentSlide()
        break
      case 'Escape':
        if (this.settingsDrawer.openState) this.settingsDrawer.close()
        this.connectModal.close()
        this.projectsModal.close()
        break
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    if (e.key === 'h' || e.key === 'H') {
      this.heatHeld = false
    }
  }

  // ------------------------------------------------------------------
  // Main loop
  // ------------------------------------------------------------------

  private frame(nowMs: number): void {
    const now = nowMs / 1000
    const rawDt = now - this.lastFrame
    const targetLamp = this.lampOn ? 1 : 0
    const curLamp = this.eggs.lampLevel ?? 1
    const lampMoving = Math.abs(curLamp - targetLamp) > 0.005
    const needsHighFps = Boolean(
      this.advance ||
        this.eggs.jammed ||
        this.heatHeld ||
        this.eggs.melt > 0 ||
        this.eggs.focusNudge > 0 ||
        (this.eggs.heatPop ?? 0) > 0 ||
        lampMoving
    )
    // Run at 24fps when displaying a static slide (keeps laptop completely cool!),
    // and automatically ramp to full 60fps during mechanical slide transitions.
    if (!needsHighFps && rawDt < 1 / 24) {
      this.rafId = requestAnimationFrame((t) => this.frame(t))
      return
    }
    this.lastFrame = now
    const dt = clamp(rawDt, 0, 0.1)

    this.time += dt

    // Smooth halogen filament warm-up / cool-down for Lamp Standby (L)
    if (lampMoving) {
      const speed = this.lampOn ? 2.4 : 1.35
      this.eggs.lampLevel = clamp(curLamp + (this.lampOn ? 1 : -1) * dt * speed, 0, 1)
    }
    void this.slideShownAt
    void this.heatPopTriggered

    // Update Easter Eggs
    if (this.eggs.jammed) {
      this.eggs.jamTime += dt
    }
    if (this.heatHeld && (this.deck.length > 0 || this.eggs.testCard)) {
      this.eggs.melt = clamp(this.eggs.melt + dt * 0.28, 0, 1)
    } else if (this.eggs.melt > 0) {
      this.eggs.melt = clamp(this.eggs.melt - dt * 0.55, 0, 1)
    }
    if (this.eggs.focusNudge > 0) {
      this.eggs.focusNudge = clamp(this.eggs.focusNudge - dt * 2.2, 0, 1)
    }

    // Autoplay
    const busy = this.advance !== null && this.time - this.advance.start < this.advance.duration
    if (
      this.deck.length > 1 &&
      !this.paused &&
      !busy &&
      !this.eggs.jammed &&
      !this.eggs.testCard &&
      !this.eggs.endOfTrayWall &&
      this.time - this.lastAdvanceTime >= this.settings.advanceInterval
    ) {
      this.startAdvance(1)
    }

    if (this.advance && this.time - this.advance.start >= this.advance.duration) {
      this.advance = null
    }

    this.renderer.render(
      this.time,
      dt,
      this.settings,
      this.deck.current,
      this.paused,
      this.advance,
      this.eggs
    )
    this.rafId = requestAnimationFrame((t) => this.frame(t))
  }

  destroy(): void {
    cancelAnimationFrame(this.rafId)
    this.audio.destroy()
    this.cast.destroy()
    this.sync.destroy()
    this.deck.clear()
  }
}
