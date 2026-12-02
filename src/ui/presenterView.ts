// diashow — 1970s Preparation Light Table / Leuchtpult (?mode=presenter).
//
// Designed for curating & preparing a Dia-Magazin BEFORE the slide evening:
//   - Load any saved tray or link a local photo folder directly
//   - Inspect all slides laid out as 5x5cm cream mounts on a warm 5000K backlit surface
//   - Rename the tray, reorder slides, hide/restore shots, write handwritten mount notes,
//     and choose the projector model — auto-saved to diashow.json + IndexedDB
//   - Launch full-screen projection ("START PROJECTION") or open a 2nd Screen window
//     with the exact curated tray loaded and ready.

import { LocalSyncBus } from '../lib/sync'
import type { SyncState } from '../lib/sync'
import { projectorRegistry } from '../projectors/registry'
import { loadSettings, applyProjectorPreset, saveSettings } from '../lib/settings'
import type { AspectMode, EndOfTrayMode, FilmEmulsion, FitMode, Settings } from '../lib/settings'
import {
  listProjects,
  getProject,
  saveProject,
  openLinkedFolderProject,
  linkFolderProject,
  writeFolderManifest,
  supportsFolderLinking
} from '../lib/projects'
import type { LocalProject, ProjectSummary, TrayManifest } from '../lib/projects'
import { ICONS } from './icons'

interface TableSlide {
  name: string
  url: string
  note: string
  excluded: boolean
  /** undefined = inherit tray default, 'mask' = black tape (no crop), 'cover' = fill & crop */
  fitMode?: FitMode
}

export function mountPresenterView(root: HTMLElement): void {
  const sync = new LocalSyncBus()
  const baseUrl = `${location.origin}${import.meta.env.BASE_URL || '/diashow/'}`

  let projects: ProjectSummary[] = []
  let activeProject: LocalProject | null = null
  let traySettings: Settings = loadSettings()
  let slides: TableSlide[] = []
  let objectUrls: string[] = []
  let saveStatus = ''
  let loading = false
  let settingsOpen = false
  let liveState: SyncState | null = null

  const clearObjectUrls = () => {
    for (const u of objectUrls) URL.revokeObjectURL(u)
    objectUrls = []
  }

  const buildManifest = (): TrayManifest => {
    const order = slides.map((s) => s.name)
    const excluded = slides.filter((s) => s.excluded).map((s) => s.name)
    const notes: Record<string, string> = {}
    const fitModes: Record<string, FitMode> = {}
    for (const s of slides) {
      if (s.note.trim()) notes[s.name] = s.note.trim()
      if (s.fitMode) fitModes[s.name] = s.fitMode
    }
    return {
      version: 1,
      name: activeProject?.name || 'Untitled Tray',
      preset: traySettings.preset,
      order,
      excluded,
      notes,
      orientations: activeProject?.manifest?.orientations ?? {},
      fitModes,
      settings: { ...traySettings },
      updatedAt: Date.now()
    }
  }

  const persistChanges = async () => {
    if (!activeProject) return
    saveStatus = 'SAVING…'
    updateSaveBadge()

    const manifest = buildManifest()
    activeProject.manifest = manifest
    activeProject.settings = { ...traySettings }
    activeProject.updatedAt = manifest.updatedAt
    activeProject.slideCount = slides.filter((s) => !s.excluded).length

    if (activeProject.kind !== 'folder-handle' && activeProject.slides.length > 0) {
      const byName = new Map(activeProject.slides.map((s) => [s.name, s]))
      activeProject.slides = slides
        .filter((s) => !s.excluded)
        .map((s) => {
          const orig = byName.get(s.name)
          return orig ? { ...orig, note: s.note || undefined, fitMode: s.fitMode } : null
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
    }

    saveSettings(traySettings)
    await saveProject(activeProject)

    let wroteDisk = false
    if (activeProject.kind === 'folder-handle' && activeProject.dirHandle) {
      wroteDisk = await writeFolderManifest(activeProject.dirHandle, manifest)
    }

    projects = await listProjects()
    saveStatus = wroteDisk ? 'SAVED TO DIASHOW.JSON' : 'SAVED LOCALLY'
    updateSaveBadge()
  }

  const updateSaveBadge = () => {
    const el = root.querySelector<HTMLElement>('#ltSaveStatus')
    if (el) el.textContent = saveStatus
  }

  const loadTrayById = async (id: string) => {
    loading = true
    saveStatus = ''
    render()

    clearObjectUrls()
    const proj = await getProject(id)
    if (!proj) {
      activeProject = null
      slides = []
      loading = false
      render()
      return
    }

    activeProject = proj
    const manifest = proj.manifest
    traySettings = {
      ...loadSettings(),
      ...(proj.settings ?? {}),
      ...(manifest?.settings ?? {})
    }
    if (manifest?.preset && !manifest.settings?.preset) {
      traySettings.preset = manifest.preset
    }

    if (proj.kind === 'folder-handle' && proj.dirHandle) {
      const opened = await openLinkedFolderProject(proj)
      if (!opened) {
        slides = []
        loading = false
        saveStatus = 'FOLDER PERMISSION NEEDED'
        render()
        return
      }
      const m = opened.manifest ?? manifest
      if (m) {
        activeProject.manifest = m
        if (m.settings) {
          traySettings = { ...traySettings, ...m.settings }
        } else if (m.preset) {
          traySettings = { ...traySettings, preset: m.preset }
        }
      }
      const excludedSet = new Set(m?.excluded ?? [])
      const notesMap = m?.notes ?? {}
      const fitMap = m?.fitModes ?? {}
      const orderMap = new Map((m?.order ?? []).map((name, i) => [name, i]))

      const sortedFiles = [...opened.files].sort((a, b) => {
        const ia = orderMap.has(a.name) ? orderMap.get(a.name)! : Number.MAX_SAFE_INTEGER
        const ib = orderMap.has(b.name) ? orderMap.get(b.name)! : Number.MAX_SAFE_INTEGER
        if (ia !== ib) return ia - ib
        return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
      })

      slides = sortedFiles.map((f) => {
        const url = URL.createObjectURL(f)
        objectUrls.push(url)
        return {
          name: f.name,
          url,
          note: notesMap[f.name] ?? '',
          excluded: excludedSet.has(f.name),
          fitMode: fitMap[f.name]
        }
      })
    } else {
      const notesMap = manifest?.notes ?? {}
      const fitMap = manifest?.fitModes ?? {}
      const excludedSet = new Set(manifest?.excluded ?? [])
      slides = (proj.slides ?? []).map((s) => {
        const url = URL.createObjectURL(s.blob)
        objectUrls.push(url)
        return {
          name: s.name,
          url,
          note: s.note ?? notesMap[s.name] ?? '',
          excluded: excludedSet.has(s.name),
          fitMode: s.fitMode ?? fitMap[s.name]
        }
      })
    }

    const url = new URL(location.href)
    url.searchParams.set('mode', 'presenter')
    url.searchParams.set('project', proj.id)
    history.replaceState(null, '', url.toString())

    loading = false
    render()
  }

  const render = () => {
    const models = projectorRegistry.list()
    const includedCount = slides.filter((s) => !s.excluded).length
    const hiddenCount = slides.length - includedCount
    const globalFit = traySettings.fitMode ?? 'mask'

    root.innerHTML = `
      <div class="lt-shell">
        <header class="lt-header">
          <div class="lt-header-left">
            <a class="btn-ghost lt-back" href="${baseUrl}">← TRAYS</a>
            <div class="lt-title-block">
              <div class="lt-eyebrow">LIGHT TABLE · PREPARE &amp; CURATE</div>
              ${
                activeProject
                  ? `<button class="lt-tray-title" id="ltRenameBtn" title="Click to rename this tray">
                      <span>${escapeHtml(activeProject.name)}</span>
                      <span class="lt-edit-hint">✎</span>
                    </button>`
                  : `<div class="lt-tray-title static">Select or Link a Dia-Magazin</div>`
              }
            </div>
          </div>

          <div class="lt-header-right">
            <span class="lt-save-status" id="ltSaveStatus">${escapeHtml(saveStatus)}</span>
            ${
              activeProject
                ? `<select id="ltModelSelect" class="retro-select lt-model-select" title="Projector model for this tray">
                    ${models
                      .map(
                        (m) =>
                          `<option value="${m.id}" ${m.id === traySettings.preset ? 'selected' : ''}>${escapeHtml(m.name)}</option>`
                      )
                      .join('')}
                  </select>
                  <button class="btn-ghost ${settingsOpen ? 'lt-active-btn' : ''}" id="ltToggleSettings" title="Configure projector optics, global crop & playback for this tray">⚙ OPTICS &amp; CROP</button>
                  <button class="btn-ghost" id="ltOpenSecondScreen" title="Open projection in a separate window for a 2nd monitor or TV">2ND SCREEN</button>
                  <button class="btn-primary lt-start-btn" id="ltStartShow">▶ START PROJECTION</button>`
                : supportsFolderLinking()
                  ? `<button class="btn-primary lt-start-btn" id="ltLinkFolder">+ LINK PHOTO FOLDER</button>`
                  : `<a class="btn-primary lt-start-btn" href="${baseUrl}?mode=stage&demo=1">▶ TRY 1970S DEMO</a>`
            }
          </div>
        </header>

        ${
          activeProject && settingsOpen
            ? `<section class="lt-settings-panel">
                <div class="lt-settings-grid">
                  <div class="lt-set-group">
                    <label>DEFAULT FIT / CROP (ALL SLIDES)</label>
                    <div class="lt-seg">
                      <button data-set-fit="mask" class="${globalFit === 'mask' ? 'active' : ''}">Black Mask (No Crop)</button>
                      <button data-set-fit="cover" class="${globalFit === 'cover' ? 'active' : ''}">Fill &amp; Crop</button>
                    </div>
                  </div>

                  <div class="lt-set-group">
                    <label>1970S FILM EMULSION</label>
                    <div class="lt-seg">
                      ${(['original', 'kodachrome', 'agfachrome', 'ektachrome'] as FilmEmulsion[])
                        .map(
                          (em) =>
                            `<button data-set-emulsion="${em}" class="${traySettings.emulsion === em ? 'active' : ''}">${em === 'original' ? 'Original' : em[0].toUpperCase() + em.slice(1)}</button>`
                        )
                        .join('')}
                    </div>
                  </div>

                  <div class="lt-set-group">
                    <label>PROJECTION ASPECT</label>
                    <div class="lt-seg">
                      ${(['4:3', '16:9', 'square'] as AspectMode[])
                        .map(
                          (as) =>
                            `<button data-set-aspect="${as}" class="${traySettings.aspect === as ? 'active' : ''}">${as === 'square' ? '6×6' : as}</button>`
                        )
                        .join('')}
                    </div>
                  </div>

                  <div class="lt-set-group">
                    <label>END OF TRAY</label>
                    <div class="lt-seg">
                      <button data-set-end="loop" class="${traySettings.endOfTray === 'loop' ? 'active' : ''}">Loop</button>
                      <button data-set-end="white-wall" class="${traySettings.endOfTray === 'white-wall' ? 'active' : ''}">White Wall</button>
                    </div>
                  </div>

                  <div class="lt-set-group">
                    <label>AUTO-ADVANCE <span class="nixie" id="ltValInterval">${traySettings.advanceInterval}s</span></label>
                    <input type="range" id="ltInterval" min="2" max="20" step="1" value="${traySettings.advanceInterval}" />
                  </div>

                  <div class="lt-set-group">
                    <label>LENS VIGNETTE <span class="nixie" id="ltValVig">${Math.round(traySettings.vignette * 100)}%</span></label>
                    <input type="range" id="ltVignette" min="0" max="1" step="0.02" value="${traySettings.vignette}" />
                  </div>

                  <div class="lt-set-group">
                    <label>35MM FILM GRAIN <span class="nixie" id="ltValGrain">${Math.round(traySettings.grain * 100)}%</span></label>
                    <input type="range" id="ltGrain" min="0" max="1" step="0.02" value="${traySettings.grain}" />
                  </div>

                  <div class="lt-set-group">
                    <label>CHROMATIC FRINGE <span class="nixie" id="ltValCa">${Math.round(traySettings.chromaticAberration * 100)}%</span></label>
                    <input type="range" id="ltCa" min="0" max="1" step="0.02" value="${traySettings.chromaticAberration}" />
                  </div>
                </div>
                <div class="lt-settings-foot">
                  Saved directly into <code>diashow.json</code> inside your folder — per-slide <strong>MASK / CROP</strong> buttons below override the default for individual photos.
                </div>
              </section>`
            : ''
        }

        <div class="lt-subbar">
          <div class="lt-tray-pills">
            ${projects
              .map(
                (p) => `
              <button class="lt-tray-pill ${activeProject?.id === p.id ? 'active' : ''}" data-open-tray="${p.id}">
                <span class="lt-pill-name">${escapeHtml(p.name)}</span>
                <span class="lt-pill-count">${p.slideCount}</span>
              </button>`
              )
              .join('')}
            ${
              supportsFolderLinking()
                ? `<button class="lt-tray-pill add" id="ltLinkFolderPill">+ Link Folder</button>`
                : ''
            }
          </div>
          ${
            activeProject
              ? `<div class="lt-counts">
                  <span><strong>${includedCount}</strong> IN SHOW</span>
                  ${hiddenCount > 0 ? `<span class="lt-hidden-count">${hiddenCount} HIDDEN</span>` : ''}
                  ${
                    activeProject.kind === 'folder-handle'
                      ? `<span class="lt-sync-pill">0 MB COPIED · DIASHOW.JSON</span>`
                      : ''
                  }
                </div>`
              : ''
          }
        </div>

        <main class="lt-surface ${activeProject && slides.length > 0 ? 'backlit' : ''}">
          ${
            loading
              ? `<div class="lt-empty">
                  <div class="lt-empty-title">Loading slides onto the light table…</div>
                </div>`
              : !activeProject
                ? `<div class="lt-empty">
                    <div class="lt-empty-title">Your 5000K Light Table is ready.</div>
                    <p class="lt-empty-sub">Pick a saved Dia-Magazin above or link a local photo folder to sort slides, set per-slide crop/masking, hide blurry shots, and write handwritten mount notes before starting the show.</p>
                    <div class="lt-empty-actions">
                      ${
                        supportsFolderLinking()
                          ? `<button class="btn-primary" id="ltEmptyLink">+ Link Photo Folder</button>`
                          : ''
                      }
                      <a class="btn-ghost" href="${baseUrl}?mode=stage&demo=1">▶ Open 1970s Demo Tray</a>
                    </div>
                  </div>`
                : slides.length === 0
                  ? `<div class="lt-empty">
                      <div class="lt-empty-title">${
                        saveStatus === 'FOLDER PERMISSION NEEDED'
                          ? `Unlock «${escapeHtml(activeProject.name)}»`
                          : 'No photos found in this tray.'
                      }</div>
                      <p class="lt-empty-sub">${
                        saveStatus === 'FOLDER PERMISSION NEEDED'
                          ? 'Your tray, order, notes &amp; settings are saved! After a page reload, your browser just asks for one click to confirm read access to your local photo folder.'
                          : 'If this is a linked folder, click below to grant read access again.'
                      }</p>
                      <button class="btn-primary" id="ltReloadTray">▶ Unlock Folder «${escapeHtml(activeProject.name)}»</button>
                    </div>`
                  : `<div class="lt-grid">
                      ${slides
                        .map((sl, i) => {
                          const activeIndex = slides
                            .slice(0, i + 1)
                            .filter((x) => !x.excluded).length
                          const effectiveFit = sl.fitMode ?? globalFit
                          const fitLabel = sl.fitMode === 'mask' ? 'MASK' : sl.fitMode === 'cover' ? 'CROP' : 'AUTO'
                          return `
                            <article class="lt-mount ${sl.excluded ? 'excluded' : ''}">
                              <div class="lt-mount-top">
                                <span class="lt-mount-stripe"></span>
                                <span class="lt-mount-num">${sl.excluded ? 'HIDDEN' : String(activeIndex).padStart(2, '0')}</span>
                              </div>
                              <div class="lt-mount-window ${effectiveFit === 'mask' ? 'fit-mask' : 'fit-cover'}">
                                <img src="${sl.url}" alt="${escapeHtml(sl.name)}" loading="lazy" />
                                ${sl.excluded ? `<div class="lt-excluded-stamp">EXCLUDED</div>` : ''}
                              </div>
                              <button class="lt-mount-label" data-edit-note="${i}" title="Write handwritten note on slide mount">
                                ${escapeHtml(sl.note || sl.name)}
                              </button>
                              <div class="lt-mount-actions">
                                <button data-move-left="${i}" title="Move left" ${i === 0 ? 'disabled' : ''}>◄</button>
                                <button data-move-right="${i}" title="Move right" ${i === slides.length - 1 ? 'disabled' : ''}>►</button>
                                <button class="lt-fit-btn ${sl.fitMode ? 'overridden' : ''}" data-cycle-fit="${i}" title="Cycle slide fit: AUTO (tray default) → MASK (black tape) → CROP (fill frame)">${fitLabel}</button>
                                <button class="lt-toggle-hide ${sl.excluded ? 'is-hidden' : ''}" data-toggle-exclude="${i}" title="${sl.excluded ? 'Include in show' : 'Hide from show'}">
                                  ${sl.excluded ? 'SHOW' : 'HIDE'}
                                </button>
                              </div>
                            </article>`
                        })
                        .join('')}
                    </div>`
          }
        </main>

        ${
          liveState && liveState.total > 0
            ? `<footer class="lt-live-bar">
                <div class="lt-live-info">
                  <span class="pilot-led active"></span>
                  <span>PROJECTOR LIVE · <strong class="nixie">${String(liveState.index + 1).padStart(3, '0')} / ${String(liveState.total).padStart(3, '0')}</strong></span>
                </div>
                <div class="lt-live-controls">
                  <button class="btn-ghost hw-key" id="ltLivePrev" title="Previous">${ICONS.prev}</button>
                  <button class="btn-ghost hw-key" id="ltLivePause" title="Auto / Hold">${liveState.paused ? ICONS.play : ICONS.pause}</button>
                  <button class="btn-ghost hw-key" id="ltLiveNext" title="Next">${ICONS.next}</button>
                </div>
              </footer>`
            : ''
        }
      </div>
    `

    bindEvents()
  }

  const handleLinkFolder = async () => {
    const res = await linkFolderProject(traySettings)
    if (!res) return
    projects = await listProjects()
    await loadTrayById(res.project.id)
  }

  const bindEvents = () => {
    root.querySelector('#ltLinkFolder')?.addEventListener('click', () => void handleLinkFolder())
    root.querySelector('#ltLinkFolderPill')?.addEventListener('click', () => void handleLinkFolder())
    root.querySelector('#ltEmptyLink')?.addEventListener('click', () => void handleLinkFolder())
    root.querySelector('#ltReloadTray')?.addEventListener('click', () => {
      if (activeProject) void loadTrayById(activeProject.id)
    })

    root.querySelector('#ltToggleSettings')?.addEventListener('click', () => {
      settingsOpen = !settingsOpen
      render()
    })

    root.querySelectorAll<HTMLButtonElement>('[data-open-tray]').forEach((btn) => {
      btn.addEventListener('click', () => void loadTrayById(btn.dataset.openTray!))
    })

    root.querySelector('#ltRenameBtn')?.addEventListener('click', async () => {
      if (!activeProject) return
      const next = prompt('Tray label (written on front sticker & saved to diashow.json):', activeProject.name)
      if (!next || !next.trim() || next.trim() === activeProject.name) return
      activeProject.name = next.trim()
      render()
      await persistChanges()
    })

    root.querySelector<HTMLSelectElement>('#ltModelSelect')?.addEventListener('change', async (e) => {
      if (!activeProject) return
      traySettings = applyProjectorPreset(traySettings, (e.target as HTMLSelectElement).value)
      render()
      await persistChanges()
    })

    // Tray settings panel controls
    root.querySelectorAll<HTMLButtonElement>('[data-set-fit]').forEach((b) => {
      b.addEventListener('click', async () => {
        traySettings = { ...traySettings, fitMode: b.dataset.setFit as FitMode }
        render()
        await persistChanges()
      })
    })
    root.querySelectorAll<HTMLButtonElement>('[data-set-emulsion]').forEach((b) => {
      b.addEventListener('click', async () => {
        traySettings = { ...traySettings, emulsion: b.dataset.setEmulsion as FilmEmulsion }
        render()
        await persistChanges()
      })
    })
    root.querySelectorAll<HTMLButtonElement>('[data-set-aspect]').forEach((b) => {
      b.addEventListener('click', async () => {
        traySettings = { ...traySettings, aspect: b.dataset.setAspect as AspectMode }
        render()
        await persistChanges()
      })
    })
    root.querySelectorAll<HTMLButtonElement>('[data-set-end]').forEach((b) => {
      b.addEventListener('click', async () => {
        traySettings = { ...traySettings, endOfTray: b.dataset.setEnd as EndOfTrayMode }
        render()
        await persistChanges()
      })
    })

    const bindRange = (
      id: string,
      valId: string,
      key: 'advanceInterval' | 'vignette' | 'grain' | 'chromaticAberration',
      fmt: (v: number) => string
    ) => {
      const input = root.querySelector<HTMLInputElement>(id)
      if (!input) return
      input.addEventListener('input', () => {
        const v = Number(input.value)
        traySettings = { ...traySettings, [key]: v }
        const lbl = root.querySelector<HTMLElement>(valId)
        if (lbl) lbl.textContent = fmt(v)
      })
      input.addEventListener('change', () => void persistChanges())
    }
    bindRange('#ltInterval', '#ltValInterval', 'advanceInterval', (v) => `${v}s`)
    bindRange('#ltVignette', '#ltValVig', 'vignette', (v) => `${Math.round(v * 100)}%`)
    bindRange('#ltGrain', '#ltValGrain', 'grain', (v) => `${Math.round(v * 100)}%`)
    bindRange('#ltCa', '#ltValCa', 'chromaticAberration', (v) => `${Math.round(v * 100)}%`)

    root.querySelector('#ltStartShow')?.addEventListener('click', () => {
      const target = activeProject
        ? `${baseUrl}?mode=stage&project=${encodeURIComponent(activeProject.id)}`
        : `${baseUrl}?mode=stage&demo=1`
      location.href = target
    })

    root.querySelector('#ltOpenSecondScreen')?.addEventListener('click', () => {
      const target = activeProject
        ? `${baseUrl}?mode=stage&project=${encodeURIComponent(activeProject.id)}`
        : `${baseUrl}?mode=stage&demo=1`
      window.open(target, 'diashow-beamer', 'width=1280,height=800')
    })

    root.querySelectorAll<HTMLButtonElement>('[data-move-left]').forEach((b) => {
      const i = Number(b.dataset.moveLeft)
      b.addEventListener('click', async () => {
        if (i <= 0) return
        const [item] = slides.splice(i, 1)
        slides.splice(i - 1, 0, item)
        render()
        await persistChanges()
      })
    })

    root.querySelectorAll<HTMLButtonElement>('[data-move-right]').forEach((b) => {
      const i = Number(b.dataset.moveRight)
      b.addEventListener('click', async () => {
        if (i >= slides.length - 1) return
        const [item] = slides.splice(i, 1)
        slides.splice(i + 1, 0, item)
        render()
        await persistChanges()
      })
    })

    root.querySelectorAll<HTMLButtonElement>('[data-cycle-fit]').forEach((b) => {
      const i = Number(b.dataset.cycleFit)
      b.addEventListener('click', async () => {
        const cur = slides[i].fitMode
        slides[i].fitMode = cur === undefined ? 'mask' : cur === 'mask' ? 'cover' : undefined
        render()
        await persistChanges()
      })
    })

    root.querySelectorAll<HTMLButtonElement>('[data-toggle-exclude]').forEach((b) => {
      const i = Number(b.dataset.toggleExclude)
      b.addEventListener('click', async () => {
        slides[i].excluded = !slides[i].excluded
        render()
        await persistChanges()
      })
    })

    root.querySelectorAll<HTMLButtonElement>('[data-edit-note]').forEach((b) => {
      const i = Number(b.dataset.editNote)
      b.addEventListener('click', async () => {
        const next = prompt('Handwritten note on slide mount (e.g. "Lake Garda 1976"):', slides[i].note)
        if (next === null) return
        slides[i].note = next.trim()
        render()
        await persistChanges()
      })
    })

    root.querySelector('#ltLivePrev')?.addEventListener('click', () => sync.sendCommand({ action: 'prev' }))
    root.querySelector('#ltLiveNext')?.addEventListener('click', () => sync.sendCommand({ action: 'next' }))
    root.querySelector('#ltLivePause')?.addEventListener('click', () =>
      sync.sendCommand({ action: 'toggle-pause' })
    )
  }

  sync.on((ev) => {
    if (ev.type === 'state') {
      liveState = ev.payload
      render()
    }
  })

  void sync.connectLan().then(() => {
    sync.sendCommand({ action: 'request-state' })
  })

  void (async () => {
    projects = await listProjects()
    const initialId = new URLSearchParams(location.search).get('project')
    if (initialId) {
      await loadTrayById(initialId)
    } else if (projects.length > 0) {
      await loadTrayById(projects[0].id)
    } else {
      render()
    }
  })()
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
