// diashow — pre-rendered fine 35mm monochrome film grain tiles.
// Uses a Gaussian-like distribution around neutral gray (128) so `overlay` /
// `soft-light` compositing adds crisp photographic grain without muddying contrast.

const TILE = 256

export class NoiseTiles {
  private _next = 0
  private tiles: HTMLCanvasElement[] = []
  private patterns = new WeakMap<CanvasRenderingContext2D, CanvasPattern[]>()

  constructor(count = 10) {
    for (let i = 0; i < count; i++) {
      const c = document.createElement('canvas')
      c.width = TILE
      c.height = TILE
      const ctx = c.getContext('2d')!
      const img = ctx.createImageData(TILE, TILE)
      const d = img.data
      for (let p = 0; p < d.length; p += 4) {
        // Sum of 3 uniforms approximates a natural Gaussian film-grain distribution.
        const g = (Math.random() + Math.random() + Math.random()) / 3 - 0.5
        // Subtle fine micro-clumping by gently blending with left neighbor
        const raw = 128 + g * 125
        const v = Math.max(0, Math.min(255, Math.round(raw)))
        d[p] = v
        d[p + 1] = v
        d[p + 2] = v
        d[p + 3] = 255
      }
      ctx.putImageData(img, 0, 0)
      this.tiles.push(c)
    }
  }

  get count(): number {
    return this.tiles.length
  }

  tileAt(index: number): HTMLCanvasElement {
    const i = ((index % this.tiles.length) + this.tiles.length) % this.tiles.length
    return this.tiles[i]
  }

  /** Return a cached CanvasPattern for tiled 1:1 fine film grain rendering. */
  patternAt(ctx: CanvasRenderingContext2D, index: number): CanvasPattern | null {
    let list = this.patterns.get(ctx)
    if (!list) {
      list = this.tiles
        .map((t) => ctx.createPattern(t, 'repeat'))
        .filter((p): p is CanvasPattern => p !== null)
      this.patterns.set(ctx, list)
    }
    if (list.length === 0) return null
    const i = ((index % list.length) + list.length) % list.length
    return list[i]
  }

  next(): HTMLCanvasElement {
    const t = this.tiles[this._next]
    this._next = (this._next + 1) % this.tiles.length
    return t
  }
}
