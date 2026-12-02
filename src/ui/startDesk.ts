// diashow — 1970s Slide Archive Desk (Start View).
// Explains the zero-login, zero-copy local folder workflow clearly and presents
// the user's curated slide trays as tactile 1970s plastic magazine boxes.

import {
  deleteProject,
  listProjects,
  renameProject,
  supportsFolderLinking
} from '../lib/projects'
import type { ProjectSummary } from '../lib/projects'
import { projectorRegistry } from '../projectors/registry'
import { getProjectorIllustration } from '../projectors/illustrations'

export interface StartDeskCallbacks {
  getCurrentPreset: () => string
  onSelectPreset: (id: string) => void
  onLinkFolder: () => Promise<void>
  onPickFiles: () => void
  onLoadDemo: () => Promise<void>
  onOpenProject: (id: string, openLightTable: boolean) => Promise<void>
  onResumeStage: () => void
  hasActiveSlides: () => boolean
}

export class StartDesk {
  readonly el: HTMLElement
  private isOpen = false

  constructor(private cb: StartDeskCallbacks) {
    this.el = document.createElement('div')
    this.el.className = 'start-desk'
    this.el.addEventListener('click', (e) => e.stopPropagation())
    document.body.appendChild(this.el)
  }

  get openState(): boolean {
    return this.isOpen
  }

  async open(): Promise<void> {
    this.isOpen = true
    await this.render()
    this.el.classList.add('open')
  }

  close(): void {
    this.isOpen = false
    this.el.classList.remove('open')
  }

  async render(): Promise<void> {
    const projects = await listProjects()
    const canLink = supportsFolderLinking()
    const hasSlides = this.cb.hasActiveSlides()
    const models = projectorRegistry.list()
    const activeModel = projectorRegistry.get(this.cb.getCurrentPreset())

    this.el.innerHTML = `
      <div class="desk-beam-bg" aria-hidden="true">
        <div class="desk-beam-cone"></div>
        <span class="desk-mote m1"></span>
        <span class="desk-mote m2"></span>
        <span class="desk-mote m3"></span>
        <span class="desk-mote m4"></span>
        <span class="desk-mote m5"></span>
      </div>

      <div class="desk-inner">
        <header class="desk-topbar">
          <div class="desk-brand-lockup">
            <img src="/diashow/icon.svg" alt="" class="desk-logo-mark" width="24" height="24" />
            <div class="desk-wordmark">DIASHOW</div>
          </div>
          <div class="desk-top-right">
            <span class="desk-privacy-pill">100% LOCAL · NO LOGIN · ZERO CLOUD</span>
            ${
              hasSlides
                ? `<button class="btn-ghost desk-resume" data-action="resume">Return to Projection ▸</button>`
                : ''
            }
          </div>
        </header>

        <!-- Atmospheric floating projector stage hero (zero boxy borders!) -->
        <section class="desk-hero-stage">
          <div class="hero-projector-wrap">
            <button class="hero-arrow" data-step="-1" title="Previous projector" aria-label="Previous projector">◂</button>
            <div class="hero-machine-stage">
              <div class="hero-illus">${getProjectorIllustration(activeModel.id, activeModel.mechanism)}</div>
              <div class="hero-machine-label">
                <span class="hero-model-name">${escapeHtml(activeModel.name)}</span>
                <span class="hero-model-meta">${escapeHtml(activeModel.manufacturer)} · ${activeModel.year} · ${escapeHtml(activeModel.mechanismLabel)}</span>
              </div>
            </div>
            <button class="hero-arrow" data-step="1" title="Next projector" aria-label="Next projector">▸</button>
          </div>

          <p class="hero-pitch">Turn any local photo folder into a warm 1970s slide evening — on your TV, beamer, or laptop.</p>

          <div class="hero-cta-row">
            ${
              canLink
                ? `<button class="hero-cta primary" data-action="link-folder">
                    <span>+ Link Photo Folder</span>
                    <small>Zero copy · reads directly from disk</small>
                  </button>`
                : `<button class="hero-cta primary" data-action="pick-files">
                    <span>+ Open Photos</span>
                    <small>Stays local · never uploaded</small>
                  </button>`
            }
            <button class="hero-cta" data-action="demo">
              <span>Try 1970s Demo Tray</span>
              <small>6 timeless slides · instant launch</small>
            </button>
            <button class="hero-cta subtle" data-action="pick-files">
              <span>Pick Loose Photos</span>
              <small>or drag &amp; drop anywhere</small>
            </button>
          </div>
        </section>

        ${
          projects.length > 0
            ? `<section class="desk-shelf-clean">
                <div class="desk-kicker">YOUR SLIDE TRAYS</div>
                <div class="tray-shelf-grid">
                  ${projects.map((p) => renderTrayBox(p)).join('')}
                </div>
              </section>`
            : ''
        }

        <section class="desk-notes-strip">
          <div class="desk-note-col">
            <div class="desk-kicker">01 · ZERO-COPY FOLDERS</div>
            <p>Your photos stay on your hard drive — <strong>0 MB copied into browser cache</strong>. Slide order, handwritten notes &amp; projector choice save right into a tiny <code>diashow.json</code> inside your folder.</p>
          </div>
          <div class="desk-note-col">
            <div class="desk-kicker">02 · PHONE CLICKER &amp; GUEST QR</div>
            <p>Turn your phone into a corded 1970s clicker over local Wi-Fi, and flip open the <strong>Guest Upload QR</strong> hatch so friends can drop photos straight into the live tray.</p>
          </div>
          <div class="desk-note-col">
            <div class="desk-kicker">03 · TV / BEAMER + LIGHT TABLE</div>
            <p>Send the clean dark projection to HDMI, Apple TV, or any Smart TV (<code>/tv</code>) while curating upcoming slides and mount notes on your laptop's Light Table.</p>
          </div>
        </section>

        <footer class="desk-footer">
          <div class="desk-footer-links">
            <span>${models.length} CLASSIC 1970S PROJECTORS</span>
            <span class="foot-dot">·</span>
            <a href="https://hackspiel.studio/impressum/" target="_blank" rel="noopener noreferrer">Impressum</a>
            <span class="foot-dot">·</span>
            <button type="button" class="foot-link-btn" id="btnPrivacyToggle">Privacy</button>
          </div>
          <a class="coffee-key compact" href="https://buymeacoffee.com/strhwste" target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 24 24" class="coffee-ico" aria-hidden="true">
              <path d="M4 9H16V15C16 17.8 13.8 20 11 20H9C6.2 20 4 17.8 4 15V9Z" stroke="currentColor" stroke-width="1.8" fill="none"/>
              <path d="M16 10.5H18.5C19.9 10.5 21 11.6 21 13C21 14.4 19.9 15.5 18.5 15.5H16" stroke="currentColor" stroke-width="1.8" fill="none"/>
              <path d="M7.5 4.5C7.5 5.8 8.5 6.2 8.5 7.2M11.5 4.5C11.5 5.8 12.5 6.2 12.5 7.2" stroke="currentColor" stroke-width="1.5" fill="none"/>
            </svg>
            <span>Buy Me A Coffee</span>
          </a>
        </footer>
        <div class="privacy-note-drawer" id="privacyDrawer" style="display:none">
          <strong>Privacy Notice (100% Local):</strong> Diashow uses no cookies, no analytics, no accounts, and never uploads your photos. Folder links and projector preferences stay exclusively in your browser's local storage. Hosted statically via GitHub Pages (which logs standard HTTP access metadata). Clicking <em>Try 1970s Demo Tray</em> loads sample photos from Unsplash; clicking <em>Buy Me A Coffee</em> or <em>Impressum</em> opens external websites.
        </div>
      </div>
    `

    this.el.querySelector('#btnPrivacyToggle')?.addEventListener('click', () => {
      const box = this.el.querySelector<HTMLElement>('#privacyDrawer')
      if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none'
    })

    this.el.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.dataset.step)
        const idx = models.findIndex((m) => m.id === activeModel.id)
        const nextIdx = (idx + delta + models.length) % models.length
        this.cb.onSelectPreset(models[nextIdx].id)
        void this.render()
      })
    })

    this.el.querySelector('[data-action="resume"]')?.addEventListener('click', () => {
      this.close()
      this.cb.onResumeStage()
    })
    this.el.querySelector('[data-action="link-folder"]')?.addEventListener('click', async () => {
      await this.cb.onLinkFolder()
    })
    this.el.querySelectorAll('[data-action="pick-files"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onPickFiles()
      })
    })
    this.el.querySelector('[data-action="demo"]')?.addEventListener('click', async () => {
      this.close()
      await this.cb.onLoadDemo()
    })

    this.el.querySelectorAll<HTMLButtonElement>('[data-open-tray]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.openTray!
        const openLightTable = btn.dataset.lightTable === 'true'
        await this.cb.onOpenProject(id, openLightTable)
      })
    })

    this.el.querySelectorAll<HTMLButtonElement>('[data-del-tray]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await deleteProject(btn.dataset.delTray!)
        await this.render()
      })
    })

    this.el.querySelectorAll<HTMLButtonElement>('[data-rename-tray]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.renameTray!
        const current = btn.dataset.currentName || ''
        const next = window.prompt('Label on slide magazine sticker:', current)
        if (next && next.trim() && next.trim() !== current) {
          await renameProject(id, next.trim())
          await this.render()
        }
      })
    })
  }
}

function renderTrayBox(p: ProjectSummary): string {
  const model = projectorRegistry.get(p.preset)
  const storageTag = p.kind === 'folder-handle' ? 'LINKED · 0 MB CACHE' : 'BROWSER COPY'
  const thumbs = p.previewThumbs.slice(0, 4)

  return `
    <article class="dia-cassette">
      <!-- Top slotted 35mm plastic magazine rail with backlit slide edges peeking out -->
      <div class="cassette-rail">
        <div class="cassette-slots">
          ${
            thumbs.length > 0
              ? thumbs.map((src) => `<div class="cassette-peek"><img src="${src}" alt="" /></div>`).join('')
              : `<span class="cassette-rail-text">50 × 50 MM · UNIVERSAL MAGAZINE</span>`
          }
        </div>
        <button class="tray-del-btn" data-del-tray="${p.id}" title="Remove tray from shelf">✕</button>
      </div>

      <!-- Front molded plastic face with handwritten adhesive paper sticker! -->
      <div class="cassette-front">
        <div class="cassette-sticker">
          <button
            type="button"
            class="sticker-title-btn"
            data-rename-tray="${p.id}"
            data-current-name="${escapeHtml(p.name)}"
            title="Click sticker to rename tray"
          >
            <span class="sticker-title">${escapeHtml(p.name)}</span>
            <span class="sticker-edit-hint">✎</span>
          </button>
          <div class="sticker-sub">${p.slideCount} slides · ${escapeHtml(model.name)}</div>
        </div>
        <div class="cassette-foot">
          <span class="tray-storage-pill ${p.kind === 'folder-handle' ? 'linked' : ''}">${storageTag}</span>
          <div class="cassette-actions">
            <button class="btn-primary" data-open-tray="${p.id}" data-light-table="false">Project</button>
            <button class="btn-ghost" data-open-tray="${p.id}" data-light-table="true" title="Edit order, exclude slides, add mount notes">Edit / Light Table</button>
          </div>
        </div>
      </div>
    </article>
  `
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c)
}
