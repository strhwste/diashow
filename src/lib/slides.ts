// diashow — slide collection: loading, ordering, queue management, navigation.

import type { FitMode, OrderMode } from './settings'

export type SlideOrientation = 'normal' | 'upside-down' | 'mirrored'

export interface Slide {
  id: string
  name: string
  url: string
  /** Small 240x180 JPEG data URL for instant Presenter Light Table & Remote previews. */
  thumbUrl?: string
  /** Optional handwritten note on the 5x5cm slide mount (saved in local projects). */
  note?: string
  /** Slide orientation gag (normal, upside-down 180°, or mirror-flipped). */
  orientation?: SlideOrientation
  /** Optional per-slide fit/crop override ('mask' = black tape, 'cover' = fill & crop). */
  fitMode?: FitMode
  image: HTMLImageElement
  /** Optional raw Blob for persisting in IndexedDB projects. */
  blob?: Blob
  /** Optional tag when added remotely by a guest (e.g. "Guest"). */
  addedBy?: string
  /** Deterministic seed for per-slide static film grain & hairs. */
  seed: number
  loaded: boolean
  failed?: boolean
}

const IMAGE_EXTENSIONS = /\.(jpe?g|png|webp|gif|avif|bmp|svg|tiff?)$/i

export function isImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true
  return IMAGE_EXTENSIONS.test(file.name)
}

function makeSeed(name: string, index: number): number {
  let h = (index * 40503) ^ 0x811c9dc5
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

function makeId(): string {
  return `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

export function sortSlides(slides: Slide[], order: OrderMode): Slide[] {
  const copy = [...slides]
  if (order === 'filename') {
    copy.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  } else if (order === 'reverse') {
    copy.sort((a, b) => b.name.localeCompare(a.name, undefined, { numeric: true }))
  } else {
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      const tmp = copy[i]
      copy[i] = copy[j]
      copy[j] = tmp
    }
  }
  return copy
}

/**
 * Owns the deck of loaded slides, live guest queue insertion, and current position.
 */
export class SlideDeck {
  private slides: Slide[] = []
  private pos = 0

  get length(): number {
    return this.slides.length
  }

  get index(): number {
    return this.pos
  }

  get current(): Slide | null {
    return this.slides.length > 0 ? this.slides[this.pos] : null
  }

  get nextSlide(): Slide | null {
    if (this.slides.length === 0) return null
    return this.slides[(this.pos + 1) % this.slides.length]
  }

  get all(): readonly Slide[] {
    return this.slides
  }

  private createSlideFromBlob(
    blob: Blob,
    name: string,
    index: number,
    addedBy?: string,
    id?: string,
    note?: string
  ): Slide {
    const url = URL.createObjectURL(blob)
    const image = new Image()
    image.decoding = 'async'
    const slide: Slide = {
      id: id ?? makeId(),
      name,
      url,
      note,
      orientation: 'normal',
      image,
      blob,
      addedBy,
      seed: makeSeed(name, index),
      loaded: false
    }
    this.attachLoadListeners(slide)
    image.src = url
    return slide
  }

  createSlideFromUrl(url: string, name: string, addedBy?: string, id?: string): Slide {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.decoding = 'async'
    const slide: Slide = {
      id: id ?? makeId(),
      name,
      url,
      image,
      addedBy,
      seed: makeSeed(name, this.slides.length),
      loaded: false
    }
    this.attachLoadListeners(slide)
    image.src = url
    return slide
  }

  private onThumbReady?: () => void

  setOnThumbReady(cb: () => void): void {
    this.onThumbReady = cb
  }

  private attachLoadListeners(slide: Slide): void {
    const onLoad = () => {
      slide.loaded = true
      slide.failed = false
      if (!slide.thumbUrl) {
        slide.thumbUrl = generateThumbDataUrl(slide.image)
        this.onThumbReady?.()
      }
      cleanup()
    }
    const onError = () => {
      slide.loaded = false
      slide.failed = true
      cleanup()
    }
    const cleanup = () => {
      slide.image.removeEventListener('load', onLoad)
      slide.image.removeEventListener('error', onError)
    }
    slide.image.addEventListener('load', onLoad)
    slide.image.addEventListener('error', onError)
  }

  /** Replace the deck with local File objects. */
  async load(files: File[], order: OrderMode): Promise<number> {
    const images = files.filter(isImageFile)
    if (images.length === 0) return 0

    const created = images.map((f, i) => this.createSlideFromBlob(f, f.name, i))
    const ordered = sortSlides(created, order)

    await this.ensureLoaded(ordered[0])
    this.revokeAll()
    this.slides = ordered
    this.pos = 0
    return ordered.length
  }

  /** Replace the deck with raw blobs (e.g. from IndexedDB project or demo slides). */
  async loadBlobs(
    items: Array<{ id?: string; name: string; blob: Blob; addedBy?: string; note?: string }>,
    order?: OrderMode
  ): Promise<number> {
    if (items.length === 0) return 0
    const created = items.map((item, i) =>
      this.createSlideFromBlob(item.blob, item.name, i, item.addedBy, item.id, item.note)
    )
    const finalSlides = order ? sortSlides(created, order) : created
    await this.ensureLoaded(finalSlides[0])
    this.revokeAll()
    this.slides = finalSlides
    this.pos = 0
    return finalSlides.length
  }

  /** Append local files to the existing deck. */
  async add(files: File[], order: OrderMode): Promise<number> {
    const images = files.filter(isImageFile)
    if (images.length === 0) return 0

    const startIdx = this.slides.length
    const newSlides = images.map((f, i) => this.createSlideFromBlob(f, f.name, startIdx + i))
    this.slides.push(...newSlides)
    if (order === 'filename' || order === 'reverse') {
      const currentId = this.current?.id
      this.slides = sortSlides(this.slides, order)
      if (currentId) {
        const idx = this.slides.findIndex((s) => s.id === currentId)
        if (idx >= 0) this.pos = idx
      }
    }
    await this.ensureLoaded(newSlides[0])
    return newSlides.length
  }

  /**
   * Insert a guest/remote slide into the live queue.
   * When `playNext` is true, inserts right after the current slide so everyone
   * sees the newly tossed-in photo immediately on the next advance!
   */
  async enqueueRemote(
    source: { blob?: Blob; url?: string; name: string; addedBy?: string; id?: string },
    playNext = true
  ): Promise<Slide> {
    const slide = source.blob
      ? this.createSlideFromBlob(source.blob, source.name, this.slides.length, source.addedBy, source.id)
      : this.createSlideFromUrl(source.url!, source.name, source.addedBy, source.id)

    if (this.slides.length === 0) {
      this.slides.push(slide)
      this.pos = 0
    } else if (playNext) {
      const insertAt = Math.min(this.pos + 1, this.slides.length)
      this.slides.splice(insertAt, 0, slide)
    } else {
      this.slides.push(slide)
    }
    await this.ensureLoaded(slide)
    return slide
  }

  /** Re-sort the existing deck while preserving the currently shown slide. */
  reorderMode(order: OrderMode): void {
    if (this.slides.length <= 1) return
    const currentId = this.current?.id
    this.slides = sortSlides(this.slides, order)
    if (currentId) {
      const idx = this.slides.findIndex((s) => s.id === currentId)
      if (idx >= 0) this.pos = idx
    }
  }

  /** Move slide from `fromIndex` to `toIndex`. */
  move(fromIndex: number, toIndex: number): void {
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= this.slides.length ||
      toIndex >= this.slides.length ||
      fromIndex === toIndex
    ) {
      return
    }
    const currentId = this.current?.id
    const [moved] = this.slides.splice(fromIndex, 1)
    this.slides.splice(toIndex, 0, moved)
    if (currentId) {
      const idx = this.slides.findIndex((s) => s.id === currentId)
      if (idx >= 0) this.pos = idx
    }
  }

  /** Remove slide at index. */
  removeAt(index: number): void {
    if (index < 0 || index >= this.slides.length) return
    const [removed] = this.slides.splice(index, 1)
    if (removed.url.startsWith('blob:')) {
      URL.revokeObjectURL(removed.url)
    }
    if (this.slides.length === 0) {
      this.pos = 0
    } else if (this.pos >= this.slides.length) {
      this.pos = this.slides.length - 1
    } else if (index < this.pos) {
      this.pos = Math.max(0, this.pos - 1)
    }
  }

  jumpTo(index: number): Slide | null {
    if (this.slides.length === 0) return null
    this.pos = ((index % this.slides.length) + this.slides.length) % this.slides.length
    return this.current
  }

  advance(): void {
    if (this.slides.length > 0) this.pos = (this.pos + 1) % this.slides.length
  }

  prev(): void {
    if (this.slides.length > 0) this.pos = (this.pos - 1 + this.slides.length) % this.slides.length
  }

  /** Ensure the given slide is decoded before it is shown. */
  async ensureLoaded(slide: Slide | null): Promise<void> {
    if (!slide) return
    if (slide.loaded && slide.image.naturalWidth > 0) return
    if (slide.image.complete && slide.image.naturalWidth > 0) {
      slide.loaded = true
      return
    }
    await new Promise<void>((resolve) => {
      const done = () => {
        if (slide.image.naturalWidth > 0) slide.loaded = true
        slide.image.removeEventListener('load', done)
        slide.image.removeEventListener('error', done)
        resolve()
      }
      slide.image.addEventListener('load', done)
      slide.image.addEventListener('error', done)
    })
  }

  private revokeAll(): void {
    for (const s of this.slides) {
      s.image.src = ''
      if (s.url.startsWith('blob:')) URL.revokeObjectURL(s.url)
    }
  }

  clear(): void {
    this.revokeAll()
    this.slides = []
    this.pos = 0
  }
}

/** Generate a tiny 240x180 JPEG thumbnail for cross-window Presenter Light Table sync. */
function generateThumbDataUrl(img: HTMLImageElement): string | undefined {
  try {
    if (typeof document === 'undefined' || img.naturalWidth === 0) return undefined
    const maxW = 240
    const maxH = 180
    const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight, 1)
    const w = Math.max(1, Math.round(img.naturalWidth * scale))
    const h = Math.max(1, Math.round(img.naturalHeight * scale))
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')
    if (!ctx) return undefined
    ctx.drawImage(img, 0, 0, w, h)
    return c.toDataURL('image/jpeg', 0.72)
  } catch {
    return undefined
  }
}
