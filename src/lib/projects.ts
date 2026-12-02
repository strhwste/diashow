// diashow — local slide tray storage backed by IndexedDB + File System Access API.
//
// Two zero-login local modes:
//   1. `folder-handle` (Chrome/Edge/Brave): stores ONLY a tiny FileSystemDirectoryHandle
//      + metadata (slide order, handwritten mount notes, projector preset) in IndexedDB.
//      ZERO photo bytes are copied into browser storage! Also reads/writes an optional
//      portable `diashow.json` manifest right inside the photo folder.
//   2. `embedded` (Safari/Firefox or small explicit trays): stores slide blobs in IndexedDB
//      only when the user explicitly clicks "Save copy in browser".

import type { FitMode, Settings } from './settings'

export interface StoredSlide {
  id: string
  name: string
  blob: Blob
  addedBy?: string
  note?: string
  fitMode?: FitMode
}

export interface TrayManifest {
  version: 1
  name: string
  preset: string
  order: string[]
  excluded?: string[]
  notes: Record<string, string>
  orientations: Record<string, 'normal' | 'upside-down' | 'mirrored'>
  /** Optional per-slide fit/crop overrides ('mask' = black tape, 'cover' = fill & crop). */
  fitModes?: Record<string, FitMode>
  /** Optional full projector & optics settings saved for this tray. */
  settings?: Partial<Settings>
  updatedAt: number
}

export interface LocalProject {
  id: string
  name: string
  kind?: 'folder-handle' | 'embedded'
  createdAt: number
  updatedAt: number
  settings: Settings
  slides: StoredSlide[]
  dirHandle?: FileSystemDirectoryHandle
  folderName?: string
  slideCount?: number
  previewThumbs?: string[]
  manifest?: TrayManifest
}

export interface ProjectSummary {
  id: string
  name: string
  kind: 'folder-handle' | 'embedded'
  slideCount: number
  preset: string
  updatedAt: number
  folderName?: string
  previewThumbs: string[]
}

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|avif|bmp)$/i
const DB_NAME = 'diashow-projects-v1'
const DB_VERSION = 1
const STORE_NAME = 'projects'

type DirectoryPickerWindow = Window & {
  showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>
}

type PermissionHandle = FileSystemDirectoryHandle & {
  queryPermission?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<PermissionState>
  requestPermission?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<PermissionState>
  values?: () => AsyncIterable<FileSystemHandle>
}

export function supportsFolderLinking(): boolean {
  return typeof window !== 'undefined' && typeof (window as DirectoryPickerWindow).showDirectoryPicker === 'function'
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this environment'))
      return
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'))
  })
}

async function makeMiniThumb(file: Blob): Promise<string | null> {
  try {
    const url = URL.createObjectURL(file)
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const i = new Image()
        i.onload = () => resolve(i)
        i.onerror = reject
        i.src = url
      })
      const w = 136
      const h = 102
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      const ctx = c.getContext('2d')
      if (!ctx) return null
      const ia = img.naturalWidth / Math.max(1, img.naturalHeight)
      const ta = w / h
      let dw = w
      let dh = h
      let dx = 0
      let dy = 0
      if (ia > ta) {
        dw = h * ia
        dx = (w - dw) / 2
      } else {
        dh = w / ia
        dy = (h - dh) / 2
      }
      ctx.drawImage(img, dx, dy, dw, dh)
      return c.toDataURL('image/jpeg', 0.68)
    } finally {
      URL.revokeObjectURL(url)
    }
  } catch {
    return null
  }
}

export async function readFolderManifest(dirHandle: FileSystemDirectoryHandle): Promise<TrayManifest | null> {
  try {
    const fh = await dirHandle.getFileHandle('diashow.json')
    const file = await fh.getFile()
    const raw = JSON.parse(await file.text()) as Partial<TrayManifest>
    if (raw && raw.version === 1) {
      return {
        version: 1,
        name: String(raw.name || dirHandle.name),
        preset: String(raw.preset || 'valenta'),
        order: Array.isArray(raw.order) ? raw.order.map(String) : [],
        excluded: Array.isArray(raw.excluded) ? raw.excluded.map(String) : [],
        notes: raw.notes && typeof raw.notes === 'object' ? raw.notes : {},
        orientations: raw.orientations && typeof raw.orientations === 'object' ? raw.orientations : {},
        fitModes: raw.fitModes && typeof raw.fitModes === 'object' ? raw.fitModes : {},
        settings: raw.settings && typeof raw.settings === 'object' ? raw.settings : undefined,
        updatedAt: Number(raw.updatedAt) || Date.now()
      }
    }
  } catch {
    // No diashow.json in folder yet — totally normal
  }
  return null
}

export async function writeFolderManifest(
  dirHandle: FileSystemDirectoryHandle,
  manifest: TrayManifest
): Promise<boolean> {
  try {
    const permHandle = dirHandle as PermissionHandle
    const perm = (await permHandle.queryPermission?.({ mode: 'readwrite' })) ?? 'prompt'
    if (perm !== 'granted') {
      const req = await permHandle.requestPermission?.({ mode: 'readwrite' })
      if (req !== 'granted') return false
    }
    const fh = await dirHandle.getFileHandle('diashow.json', { create: true })
    const writable = await fh.createWritable()
    await writable.write(JSON.stringify(manifest, null, 2))
    await writable.close()
    return true
  } catch {
    return false
  }
}

async function readImageFilesFromDir(dirHandle: FileSystemDirectoryHandle): Promise<File[]> {
  const permHandle = dirHandle as PermissionHandle
  const files: File[] = []
  if (permHandle.values) {
    for await (const entry of permHandle.values()) {
      if (entry.kind === 'file' && IMAGE_EXT_RE.test(entry.name)) {
        const file = await (entry as FileSystemFileHandle).getFile()
        files.push(file)
      }
    }
  }
  files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
  return files
}

/**
 * Link a local photo folder with ZERO image bytes copied into Chrome's cache!
 * Stores only the lightweight FileSystemDirectoryHandle + 4 tiny cover thumbs + optional diashow.json.
 */
export async function linkFolderProject(
  settings: Settings
): Promise<{ project: LocalProject; files: File[]; manifest: TrayManifest | null } | null> {
  const picker = (window as DirectoryPickerWindow).showDirectoryPicker
  if (!picker) return null

  let dirHandle: FileSystemDirectoryHandle
  try {
    dirHandle = await picker({ mode: 'readwrite' })
  } catch (err) {
    if ((err as DOMException)?.name === 'AbortError') return null
    try {
      dirHandle = await picker({ mode: 'read' })
    } catch {
      return null
    }
  }

  const files = await readImageFilesFromDir(dirHandle)
  const manifest = await readFolderManifest(dirHandle)

  const previewThumbs: string[] = []
  for (const f of files.slice(0, 4)) {
    const t = await makeMiniThumb(f)
    if (t) previewThumbs.push(t)
  }

  const now = Date.now()
  const project: LocalProject = {
    id: `dir_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: manifest?.name || dirHandle.name || 'Linked Folder',
    kind: 'folder-handle',
    createdAt: now,
    updatedAt: now,
    settings: { ...settings, preset: manifest?.preset || settings.preset },
    slides: [], // ZERO image blobs copied into IndexedDB!
    dirHandle,
    folderName: dirHandle.name,
    slideCount: files.length,
    previewThumbs,
    manifest: manifest ?? undefined
  }
  await saveProject(project)
  return { project, files, manifest }
}

/** Re-open a previously linked folder tray directly from disk (1-click permission if needed). */
export async function openLinkedFolderProject(
  project: LocalProject
): Promise<{ files: File[]; manifest: TrayManifest | null } | null> {
  if (!project.dirHandle) return null
  const permHandle = project.dirHandle as PermissionHandle
  try {
    const perm = (await permHandle.queryPermission?.({ mode: 'read' })) ?? 'granted'
    if (perm !== 'granted') {
      const req = await permHandle.requestPermission?.({ mode: 'read' })
      if (req !== 'granted') return null
    }
    const files = await readImageFilesFromDir(project.dirHandle)
    const manifest = (await readFolderManifest(project.dirHandle)) ?? project.manifest ?? null
    return { files, manifest }
  } catch {
    // Chrome/Edge require a direct user click to call requestPermission() after a page reload.
    return null
  }
}

export async function listProjects(): Promise<ProjectSummary[]> {
  try {
    const db = await openDb()
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).getAll()
      req.onsuccess = () => {
        const items = (req.result as LocalProject[])
          .map((p) => ({
            id: p.id,
            name: p.name,
            kind: p.kind ?? (p.dirHandle ? 'folder-handle' : 'embedded'),
            slideCount: p.slideCount ?? p.slides?.length ?? 0,
            preset: p.settings?.preset ?? 'valenta',
            updatedAt: p.updatedAt,
            folderName: p.folderName,
            previewThumbs: p.previewThumbs ?? []
          }))
          .sort((a, b) => b.updatedAt - a.updatedAt)
        resolve(items)
      }
      req.onerror = () => reject(req.error)
    })
  } catch {
    return []
  }
}

export async function getProject(id: string): Promise<LocalProject | null> {
  const db = await openDb()
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const req = tx.objectStore(STORE_NAME).get(id)
    req.onsuccess = () => resolve((req.result as LocalProject) ?? null)
    req.onerror = () => reject(req.error)
  })
}

export async function saveProject(project: LocalProject): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put({ ...project, updatedAt: Date.now() })
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function createProject(
  name: string,
  slides: StoredSlide[],
  settings: Settings
): Promise<LocalProject> {
  const now = Date.now()
  const previewThumbs: string[] = []
  for (const s of slides.slice(0, 4)) {
    const t = await makeMiniThumb(s.blob)
    if (t) previewThumbs.push(t)
  }
  const project: LocalProject = {
    id: `proj_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || 'Untitled Tray',
    kind: 'embedded',
    createdAt: now,
    updatedAt: now,
    settings: { ...settings },
    slides,
    slideCount: slides.length,
    previewThumbs
  }
  await saveProject(project)
  return project
}

export async function renameProject(id: string, newName: string): Promise<void> {
  const proj = await getProject(id)
  if (!proj) return
  const clean = newName.trim()
  if (!clean) return
  proj.name = clean
  if (proj.manifest) {
    proj.manifest.name = clean
    proj.manifest.updatedAt = Date.now()
  }
  await saveProject(proj)
  if (proj.kind === 'folder-handle' && proj.dirHandle) {
    const manifest: TrayManifest = proj.manifest ?? {
      version: 1,
      name: clean,
      preset: proj.settings?.preset ?? 'valenta',
      order: [],
      excluded: [],
      notes: {},
      orientations: {},
      updatedAt: Date.now()
    }
    manifest.name = clean
    await writeFolderManifest(proj.dirHandle, manifest)
  }
}

export async function deleteProject(id: string): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}
