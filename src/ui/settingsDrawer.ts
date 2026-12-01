// diashow — retro-industrial Settings Drawer (Braun / Leitz 1970s aesthetic).

import type {
  AspectMode,
  EndOfTrayMode,
  FilmEmulsion,
  FitMode,
  FrameStyle,
  OrderMode,
  Settings
} from '../lib/settings'
import { applyProjectorPreset } from '../lib/settings'
import { projectorRegistry } from '../projectors/registry'
import { getProjectorIllustration } from '../projectors/illustrations'

export interface SettingsDrawerCallbacks {
  getSettings: () => Settings
  onChange: (next: Settings, presetChanged?: boolean) => void
  onTestAdvanceSound: () => void
  onLoadCustomAdvanceSound: (file: File) => Promise<void>
  onClearCustomAdvanceSound: () => void
  hasCustomAdvanceSound: () => boolean
  onClose: () => void
}

export class SettingsDrawer {
  readonly el: HTMLElement
  private isOpen = false

  constructor(private cb: SettingsDrawerCallbacks) {
    this.el = document.createElement('aside')
    this.el.className = 'drawer'
    this.el.setAttribute('aria-label', 'Projektor-Einstellungen')
    this.el.addEventListener('click', (e) => e.stopPropagation())
    document.body.appendChild(this.el)
    this.render()
  }

  get openState(): boolean {
    return this.isOpen
  }

  open(): void {
    this.isOpen = true
    this.render()
    this.el.classList.add('open')
  }

  close(): void {
    this.isOpen = false
    this.el.classList.remove('open')
    this.cb.onClose()
  }

  toggle(): void {
    if (this.isOpen) this.close()
    else this.open()
  }

  render(): void {
    const prevScroll = this.el.querySelector('.drawer-body')?.scrollTop ?? 0
    const s = this.cb.getSettings()
    const models = projectorRegistry.list()
    const currentModel = projectorRegistry.get(s.preset)

    this.el.innerHTML = `
      <div class="drawer-header">
        <div>
          <div class="drawer-eyebrow">OPTICAL INSTRUMENT CONSOLE</div>
          <h2>Projector Controls</h2>
        </div>
        <button class="icon-btn" data-action="close" title="Close (Esc)">✕</button>
      </div>

      <div class="drawer-body">
        <section class="panel-section">
          <div class="section-title">01 · Projector Model</div>
          <div class="model-grid">
            ${models
              .map(
                (m) => `
              <button class="model-card ${m.id === s.preset ? 'active' : ''}" data-preset="${m.id}">
                <div class="model-illus">${getProjectorIllustration(m.id, m.mechanism)}</div>
                <div class="model-info">
                  <div class="model-top">
                    <span class="model-name">${escapeHtml(m.name)}</span>
                    <span class="model-badge">${escapeHtml(mechanismShortLabel(m.mechanism))}</span>
                  </div>
                  <div class="model-meta">${escapeHtml(m.manufacturer)} · ${m.year}</div>
                </div>
              </button>
            `
              )
              .join('')}
          </div>
          <p class="model-tagline">${escapeHtml(currentModel.tagline)}</p>
          <div class="btn-row compact">
            <button class="btn-ghost" data-action="export-model">Export JSON</button>
            <button class="btn-ghost" data-action="import-model">+ Import Model</button>
          </div>
        </section>

        <section class="panel-section">
          <div class="section-title">02 · Acoustics &amp; Motor</div>
          ${slider('volume', 'Master Level', s.volume, 0, 1, 0.01, `${Math.round(s.volume * 100)}%`)}
          ${slider('fanVolume', 'Fan &amp; Transformer Hum', s.fanVolume, 0, 1, 0.01, `${Math.round(s.fanVolume * 100)}%`)}
          ${slider('advanceVolume', 'Slide Changer', s.advanceVolume, 0, 1, 0.01, `${Math.round(s.advanceVolume * 100)}%`)}
          <div class="btn-row compact">
            <button class="btn-ghost ${s.muted ? 'active' : ''}" data-action="toggle-mute">
              ${s.muted ? 'Audio: Off (M)' : 'Audio: On (M)'}
            </button>
            <button class="btn-ghost" data-action="test-clunk">Test Changer</button>
            <button class="btn-ghost" data-action="load-sound">
              ${this.cb.hasCustomAdvanceSound() ? 'Replace Sample' : '+ Custom Sample'}
            </button>
            ${
              this.cb.hasCustomAdvanceSound()
                ? `<button class="btn-ghost danger" data-action="clear-sound">Default Audio</button>`
                : ''
            }
          </div>
          <input type="file" id="customSoundInput" accept="audio/*" style="display:none" />
        </section>

        <section class="panel-section">
          <div class="section-title">03 · Optics, Lamp &amp; 35mm Film</div>
          ${slider('temperature', 'Color Temp', s.temperature, 2600, 3600, 20, `${Math.round(s.temperature)} K`)}
          ${slider('brightness', 'Lamp Output', s.brightness, 0.35, 1.2, 0.01, `${Math.round(s.brightness * 100)}%`)}
          ${slider('grain', 'Film Grain', s.grain, 0, 1, 0.01, `${Math.round(s.grain * 100)}%`)}
          ${slider('grainSize', 'Grain Scale', s.grainSize, 0, 1, 0.01, s.grainSize < 0.35 ? 'ISO 64' : s.grainSize < 0.7 ? 'ISO 200' : 'ISO 400')}
          ${slider('dust', 'Beam Dust', s.dust, 0, 1, 0.01, `${Math.round(s.dust * 100)}%`)}
          ${slider('hairs', 'Slide Fibers', s.hairs, 0, 1, 0.01, `${Math.round(s.hairs * 100)}%`)}
          ${slider('wobble', 'Focus Drift', s.wobble, 0, 1, 0.01, `${Math.round(s.wobble * 100)}%`)}
          ${slider('flicker', 'Lamp Flicker', s.flicker, 0, 1, 0.01, `${Math.round(s.flicker * 100)}%`)}
          ${slider('vignette', 'Lens Vignette', s.vignette, 0, 1, 0.01, `${Math.round(s.vignette * 100)}%`)}
          ${slider('vignetteRadius', 'Vignette Spread', s.vignetteRadius ?? 0.35, 0, 1, 0.01, (s.vignetteRadius ?? 0.35) < 0.3 ? 'Corners' : (s.vignetteRadius ?? 0.35) < 0.7 ? 'Medium' : 'Wide')}
          ${slider('chromaticAberration', 'Chromatic Aberration', s.chromaticAberration, 0, 1, 0.01, `${Math.round(s.chromaticAberration * 100)}%`)}
          ${slider('screenTexture', 'Beaded Screen', s.screenTexture, 0, 1, 0.01, s.screenTexture <= 0.01 ? 'Off' : `${Math.round(s.screenTexture * 100)}%`)}

          <div class="control-group">
            <label>Film Emulsion</label>
            <div class="seg-group four">
              ${segBtn('emulsion', 'original', 'Off', s.emulsion)}
              ${segBtn('emulsion', 'kodachrome', 'Kodachrome', s.emulsion)}
              ${segBtn('emulsion', 'agfachrome', 'Agfa CT18', s.emulsion)}
              ${segBtn('emulsion', 'ektachrome', 'Ektachrome', s.emulsion)}
            </div>
          </div>
        </section>

        <section class="panel-section">
          <div class="section-title">04 · Transport &amp; Mask</div>
          ${slider('advanceInterval', 'Interval', s.advanceInterval, 2, 20, 1, `${s.advanceInterval} s`)}

          <div class="control-group">
            <label>End of Tray</label>
            <div class="seg-group two">
              ${segBtn('endOfTray', 'white-wall', 'Empty Lamp Wall', s.endOfTray)}
              ${segBtn('endOfTray', 'loop', 'Loop Tray', s.endOfTray)}
            </div>
          </div>

          <div class="control-group">
            <label>Order</label>
            <div class="seg-group">
              ${segBtn('order', 'filename', 'Sequence', s.order)}
              ${segBtn('order', 'shuffle', 'Shuffle', s.order)}
              ${segBtn('order', 'reverse', 'Reverse', s.order)}
            </div>
          </div>

          <div class="control-group">
            <label>Surround</label>
            <div class="seg-group">
              ${segBtn('frameStyle', 'black', 'Projector Black', s.frameStyle)}
              ${segBtn('frameStyle', 'bezel', 'Wood', s.frameStyle)}
              ${segBtn('frameStyle', 'none', 'None', s.frameStyle)}
            </div>
          </div>

          <div class="control-group">
            <label>Gate Aspect</label>
            <div class="seg-group">
              ${segBtn('aspect', '4:3', '4:3', s.aspect)}
              ${segBtn('aspect', '16:9', '16:9', s.aspect)}
              ${segBtn('aspect', 'square', '1:1', s.aspect)}
            </div>
          </div>

          <div class="control-group">
            <label>Mixed Aspect Ratios</label>
            <div class="seg-group two">
              ${segBtn('fitMode', 'mask', 'Black Mask (No Crop)', s.fitMode ?? 'mask')}
              ${segBtn('fitMode', 'cover', 'Fill &amp; Crop', s.fitMode ?? 'mask')}
            </div>
          </div>
        </section>

        <section class="panel-section shortcuts-box">
          <div class="section-title">05 · Controls &amp; Easter Eggs</div>
          <div class="shortcut-grid">
            <span><kbd>Space</kbd> / <kbd>→</kbd></span><span>Next slide</span>
            <span><kbd>←</kbd></span><span>Previous slide</span>
            <span><kbd>P</kbd> / <kbd>L</kbd></span><span>Auto-Hold / Lamp Standby</span>
            <span><kbd>F</kbd> / <kbd>S</kbd> / <kbd>M</kbd></span><span>Fullscreen / Console / Mute</span>
            <span><kbd>R</kbd></span><span>Flip slide (upside-down / mirror)</span>
            <span><kbd>J</kbd></span><span>Trigger mechanical slide jam</span>
            <span><kbd>H</kbd> hold</span><span>250W lamp overheat melt</span>
            <span><kbd>T</kbd></span><span>DIN 108 focus test slide</span>
          </div>
        </section>
        <section class="panel-section">
          <div class="section-title">05 · Support</div>
          <a class="coffee-key" href="https://buymeacoffee.com/strhwste" target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 24 24" class="coffee-ico" aria-hidden="true">
              <path d="M4 9H16V15C16 17.8 13.8 20 11 20H9C6.2 20 4 17.8 4 15V9Z" stroke="currentColor" stroke-width="1.8" fill="none"/>
              <path d="M16 10.5H18.5C19.9 10.5 21 11.6 21 13C21 14.4 19.9 15.5 18.5 15.5H16" stroke="currentColor" stroke-width="1.8" fill="none"/>
              <path d="M7.5 4.5C7.5 5.8 8.5 6.2 8.5 7.2M11.5 4.5C11.5 5.8 12.5 6.2 12.5 7.2" stroke="currentColor" stroke-width="1.5" fill="none"/>
            </svg>
            <span>Buy Me A Coffee</span>
          </a>
        </section>
      </div>
    `

    this.bindEvents()
    const nextBody = this.el.querySelector('.drawer-body')
    if (nextBody) nextBody.scrollTop = prevScroll
  }

  private bindEvents(): void {
    this.el.querySelector('[data-action="close"]')?.addEventListener('click', () => this.close())

    this.el.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.preset!
        const next = applyProjectorPreset(this.cb.getSettings(), id)
        this.cb.onChange(next, true)
        this.render()
      })
    })

    this.el.querySelector('[data-action="toggle-mute"]')?.addEventListener('click', () => {
      const cur = this.cb.getSettings()
      this.cb.onChange({ ...cur, muted: !cur.muted })
      this.render()
    })

    this.el.querySelector('[data-action="test-clunk"]')?.addEventListener('click', () => {
      this.cb.onTestAdvanceSound()
    })

    const soundInput = this.el.querySelector<HTMLInputElement>('#customSoundInput')
    this.el.querySelector('[data-action="load-sound"]')?.addEventListener('click', () => {
      soundInput?.click()
    })
    soundInput?.addEventListener('change', async () => {
      const f = soundInput.files?.[0]
      soundInput.value = ''
      if (!f) return
      await this.cb.onLoadCustomAdvanceSound(f)
      this.render()
    })
    this.el.querySelector('[data-action="clear-sound"]')?.addEventListener('click', () => {
      this.cb.onClearCustomAdvanceSound()
      this.render()
    })

    this.el.querySelector('[data-action="export-model"]')?.addEventListener('click', () => {
      const json = projectorRegistry.exportJson(this.cb.getSettings().preset)
      void navigator.clipboard?.writeText(json)
      alert('Current projector model copied to clipboard as JSON.')
    })

    this.el.querySelector('[data-action="import-model"]')?.addEventListener('click', () => {
      const raw = prompt('Paste a custom projector model JSON (e.g. an edited exported model):')
      if (!raw) return
      try {
        const added = projectorRegistry.importJson(raw)
        const next = applyProjectorPreset(this.cb.getSettings(), added.id)
        this.cb.onChange(next, true)
        this.render()
      } catch (err) {
        alert(`Import failed: ${err instanceof Error ? err.message : String(err)}`)
      }
    })

    this.el.querySelectorAll<HTMLInputElement>('input[type="range"]').forEach((input) => {
      input.addEventListener('input', () => {
        const key = input.dataset.key as keyof Settings
        const val = Number(input.value)
        const cur = this.cb.getSettings()
        const next = { ...cur, [key]: val } as Settings
        this.cb.onChange(next)
        const valEl = input.parentElement?.querySelector('.slider-val')
        if (valEl) valEl.textContent = formatSliderValue(key, val)
      })
    })

    this.el.querySelectorAll<HTMLButtonElement>('[data-seg-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.segKey as
          | 'order'
          | 'frameStyle'
          | 'aspect'
          | 'fitMode'
          | 'emulsion'
          | 'endOfTray'
        const val = btn.dataset.segVal!
        const cur = this.cb.getSettings()
        const next: Settings = {
          ...cur,
          [key]: val as OrderMode & FrameStyle & AspectMode & FitMode & FilmEmulsion & EndOfTrayMode
        }
        this.cb.onChange(next)
        this.render()
      })
    })
  }
}

function slider(
  key: keyof Settings,
  label: string,
  val: number,
  min: number,
  max: number,
  step: number,
  display: string
): string {
  return `
    <div class="slider-row">
      <div class="slider-head">
        <label for="set-${key}">${label}</label>
        <span class="slider-val">${display}</span>
      </div>
      <input id="set-${key}" type="range" data-key="${key}" min="${min}" max="${max}" step="${step}" value="${val}" />
    </div>
  `
}

function segBtn(key: string, val: string, label: string, current: string): string {
  return `<button class="seg-btn ${current === val ? 'active' : ''}" data-seg-key="${key}" data-seg-val="${val}">${label}</button>`
}

function formatSliderValue(key: keyof Settings, val: number): string {
  if (key === 'temperature') return `${Math.round(val)} K`
  if (key === 'advanceInterval') return `${Math.round(val)} s`
  if (key === 'screenTexture') return val <= 0.01 ? 'Off' : `${Math.round(val * 100)}%`
  if (key === 'vignetteRadius') return val < 0.3 ? 'Corners' : val < 0.7 ? 'Medium' : 'Wide'
  if (key === 'grainSize') {
    return val < 0.35 ? 'ISO 64' : val < 0.7 ? 'ISO 200' : 'ISO 400'
  }
  return `${Math.round(val * 100)}%`
}

function mechanismShortLabel(m: string): string {
  if (m === 'carousel') return 'Carousel'
  if (m === 'rotary') return 'Rotary'
  if (m === 'dissolve') return 'Dissolve'
  if (m === 'stack') return 'Stack'
  return 'Linear'
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
