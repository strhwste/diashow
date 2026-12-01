// diashow — slide collection: loading, ordering, navigation.

import type { OrderMode } from './settings'

export interface Slide {
  name: string
  url: string
  image: HTMLImageElement
  /** Deterministic seed for per-slide Ken Burns motion. */
  seed: number
  loaded: boolean
}

/**
 * Owns the deck of loaded slides and the current position.
 * All URLs are object URLs from local files; nothing leaves the device.
 */
export class SlideDeck {
  private slides: Slide[] = []
  private index = 0

  get length(): number {
    return this.slides.length
  }

  get index(): number {
    return this.index
  }

  get current(): Slide | null {
    return this.slides.length > 0 ? this.slides[this.index] : null
  }

  /**
   * Replace the deck with the given files. `order` decides sequencing:
   * 'filename' sorts by name, 'shuffle' randomizes.
   * Returns the number of slides loaded (0 if no images were found).
   */
  async load(files: File[], order: OrderMode): Promise<number> {
    const images = files.filter((f) => f.type.startsWith('image/'))
    if (images.length === 0) return 0

    const sorted = [...images]
    if (order === 'filename') {
      sorted.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    } else {
      // Fisher–Yates
      for (let i = sorted.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        const tmp = sorted[i]
        sorted[i] = sorted[j]
        sorted[j] = tmp
      }
    }

    const slides: Slide[] = sorted.map((f, i) => ({
      name: f.name,
      url: URL.createObjectURL(f),
      image: new Image(),
      seed: (f.name.length * 2654435761 + i * 40503) >>> 0,
      loaded: false
    }))

    for (const s of slides) {
      s.image.src = s.url
      s.image.decoding = 'async'
    }

    // Await the first slide eagerly so the show can start immediately;
    // the rest decode in the background.
    await this.decode(slides[0])

    // Revoke URLs of the old deck.
    for (const s of this.slides) URL.revokeObjectURL(s.url)
    this.slides = slides
    this.index = 0
    return slides.length
  }

  /** Append files to the existing deck and re-sort by name. */
  async add(files: File[], order: OrderMode): Promise<number> {
    const images = files.filter((f) => f.type.startsWith('image/'))
    if (images.length === 0) return 0

    const newSlides: Slide[] = images.map((f, i) => ({
      name: f.name,
      url: URL.createObjectURL(f),
      image: new Image(),
      seed: (f.name.length * 2654435761 + (this.slides.length + i) * 40503) >>> 0,
      loaded: false
    }))
    for (const s of newSlides) {
      s.image.src = s.url
      s.image.decoding = 'async'
    }

    this.slides.push(...newSlides)
    if (order === 'filename') {
      this.slides.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    }
    await this.decode(newSlides[0])
    return newSlides.length
  }

  private decode(slide: Slide): Promise<void> {
    return new Promise((resolve) => {
      if (slide.image.complete && slide.image.naturalWidth > 0) {
        slide.loaded = true
        resolve()
        return
      }
      const done = () => {
        slide.loaded = true
        slide.image.removeEventListener('load', done)
        slide.image.removeEventListener('error', done)
        resolve()
      }
      slide.image.addEventListener('load', done)
      slide.image.addEventListener('error', done)
    })
  }

  advance(): void {
    if (this.slides.length > 0) this.index = (this.index + 1) % this.slides.length
  }

  prev(): void {
    if (this.slides.length > 0) this.index = (this.index - 1 + this.slides.length) % this.slides.length
  }

  /** Ensure the given slide is decoded before it is shown. */
  async ensureLoaded(slide: Slide | null): Promise<void> {
    if (slide) await this.decode(slide)
  }

  clear(): void {
    for (const s of this.slides) {
      s.image.src = ''
      URL.revokeObjectURL(s.url)
    }
    this.slides = []
    this.index = 0
  }
}
