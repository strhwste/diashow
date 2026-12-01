// diashow — application controller: wires the renderer, slide deck, file
// loading, fullscreen, keyboard, and autoplay together.

import type { Settings } from './lib/settings'
import { DEFAULT_SETTINGS } from './lib/settings'
import { SlideDeck } from './lib/slides'
import type { Slide } from './lib/slides'
import { Renderer, ADVANCE_DURATION } from './renderer/render'
import { clamp } from './lib/math'

export class App {
  readonly settings: Settings = { ...DEFAULT_SETTINGS }
  private canvas: HTMLCanvasElement
  private container: HTMLElement
  private renderer: Renderer
  private deck = new SlideDeck()
  private paused = false
  private advance: { from: Slide | null; to: Slide | null; start: number; dir: 1 | -1 } | null = null
  private lastAdvanceTime = 0
  private time = 0
  private lastFrame = 0
  private rafId = 0
  private settingsOpen = false
  private fileInput: HTMLInputElement
  private folderInput: HTMLInputElement

  constructor() {
    const canvas = document.getElementById('stage')
    if (!canvas) throw new Error('#stage canvas not found')
    this.canvas = canvas
    this.container = canvas.parentElement ?? document.body
    this.renderer = new Renderer(canvas)

    // Hidden file inputs (created here so later stages can reuse them).
    this.fileInput = document.createElement('input')
    this.fileInput.type = 'file'
    this.fileInput.accept = 'image/*'
    this.fileInput.multiple = true
    this.fileInput.style.display = 'none'
    this.fileInput.addEventListener('change', () => {
      this.handleFiles(this.fileInput.files)
      this.fileInput.value = ''
    })
    document.body.appendChild(this.fileInput)

    this.folderInput = document.createElement('input')
    this.folderInput.type = 'file'
    // @ts-expect-error — webkitdirectory is non-standard but widely supported.
    this.folderInput.setAttribute('webkitdirectory', '')
    this.folderInput.setAttribute('directory', '')
    this.folderInput.style.display = 'none'
    this.folderInput.addEventListener('change', () => {
      this.handleFiles(this.folderInput.files)
      this.folderInput.value = ''
    })
    document.body.appendChild(this.folderInput)

    this.resize()
    window.addEventListener('resize', () => this.resize())
    window.addEventListener('keydown', (e) => this.onKey(e))
    this.container.addEventListener('click', () => this.openFilePicker())
    this.container.addEventListener('dragover', (e) => {
      e.preventDefault()
      e.dataTransfer!.dropEffect = 'copy'
    })
    this.container.addEventListener('drop', (e) => {
      e.preventDefault()
      if (e.dataTransfer?.files) this.handleFiles(e.dataTransfer.files)
    })

    this.lastFrame = performance.now() / 1000
    this.rafId = requestAnimationFrame((t) => this.frame(t))
  }

  private resize(): void {
    const rect = this.container.getBoundingClientRect()
    this.canvas.width = Math.max(1, Math.floor(rect.width))
    this.canvas.height = Math.max(1, Math.floor(rect.height))
    this.renderer.resize()
  }

  // ------------------------------------------------------------------
  // Files
  // ------------------------------------------------------------------

  openFilePicker(): void {
    this.fileInput.click()
  }

  openFolderPicker(): void {
    this.folderInput.click()
  }

  private async handleFiles(fileList: FileList | null): Promise<void> {
    if (!fileList || fileList.length === 0) return
    const files = Array.from(fileList)
    // First load replaces the deck; later drops append.
    const n = this.deck.length === 0
      ? await this.deck.load(files, this.settings.order)
      : await this.deck.add(files, this.settings.order)
    if (n > 0) {
      this.lastAdvanceTime = this.time
      this.advance = null
    }
  }

  // ------------------------------------------------------------------
  // Navigation
  // ------------------------------------------------------------------

  private startAdvance(dir: 1 | -1): void {
    const from = this.deck.current
    if (dir === 1) this.deck.advance()
    else this.deck.prev()
    const to = this.deck.current
    if (!to) return
    this.advance = { from, to, start: this.time, dir }
    this.lastAdvanceTime = this.time
    void this.deck.ensureLoaded(to)
  }

  next(): void {
    if (this.deck.length === 0) return
    if (this.advance && this.time - this.advance.start < ADVANCE_DURATION * 0.6) return
    this.startAdvance(1)
  }

  prev(): void {
    if (this.deck.length === 0) return
    if (this.advance && this.time - this.advance.start < ADVANCE_DURATION * 0.6) return
    this.startAdvance(-1)
  }

  togglePause(): void {
    this.paused = !this.paused
    this.lastAdvanceTime = this.time
  }

  // ------------------------------------------------------------------
  // Fullscreen
  // ------------------------------------------------------------------

  toggleFullscreen(): void {
    if (document.fullscreenElement) {
      void document.exitFullscreen()
    } else {
      void this.container.requestFullscreen().catch(() => {
        /* ignore — e.g. not allowed from this context */
      })
    }
  }

  // ------------------------------------------------------------------
  // Settings (Stage 4 will build the real drawer; for now a stub)
  // ------------------------------------------------------------------

  toggleSettings(): void {
    this.settingsOpen = !this.settingsOpen
    console.info('[diashow] settings (Stage 4):', this.settingsOpen ? 'open' : 'closed')
  }

  toggleMute(): void {
    // Stage 3 will drive Web Audio; for now just flip the setting.
    this.settings.muted = !this.settings.muted
    console.info('[diashow] mute (Stage 3):', this.settings.muted ? 'on' : 'off')
  }

  // ------------------------------------------------------------------
  // Keyboard
  // ------------------------------------------------------------------

  private onKey(e: KeyboardEvent): void {
    switch (e.key) {
      case ' ':
      case 'Space':
        e.preventDefault()
        this.next()
        break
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
      case 'Escape':
        // Esc closes settings (if open) or exits fullscreen (browser handles
        // fullscreen automatically); we only need to close our stub.
        if (this.settingsOpen) {
          this.settingsOpen = false
          console.info('[diashow] settings (Stage 4): closed')
        }
        break
    }
  }

  // ------------------------------------------------------------------
  // Main loop
  // ------------------------------------------------------------------

  private frame(nowMs: number): void {
    const now = nowMs / 1000
    let dt = now - this.lastFrame
    this.lastFrame = now
    dt = clamp(dt, 0, 0.1) // avoid huge jumps after tab switches
    if (!this.paused) this.time += dt

    // Autoplay: advance after the configured interval (unless mid-advance).
    const busy = this.advance !== null && this.time - this.advance.start < ADVANCE_DURATION
    if (
      this.deck.length > 1 &&
      !this.paused &&
      !busy &&
      this.time - this.lastAdvanceTime >= this.settings.advanceInterval
    ) {
      this.startAdvance(1)
    }

    // Clear finished advances.
    if (this.advance && this.time - this.advance.start >= ADVANCE_DURATION) {
      this.advance = null
    }

    this.renderer.render(this.time, dt, this.settings, this.deck.current, this.paused, this.advance)
    this.rafId = requestAnimationFrame((t) => this.frame(t))
  }

  destroy(): void {
    cancelAnimationFrame(this.rafId)
    this.deck.clear()
  }
}
