// diashow — pre-rendered monochrome noise tiles for animated film grain.

const TILE = 256

export class NoiseTiles {
  private _next = 0
  private tiles: HTMLCanvasElement[] = []

  constructor(count = 8) {
    for (let i = 0; i < count; i++) {
      const c = document.createElement('canvas')
      c.width = TILE
      c.height = TILE
      const ctx = c.getContext('2d')!
      const img = ctx.createImageData(TILE, TILE)
      const d = img.data
      for (let p = 0; p < d.length; p += 4) {
        const v = 96 + Math.floor(Math.random() * 64) // ~0.37–0.61 gray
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

  /** Return the tile at the given (clamped) index. */
  tileAt(index: number): HTMLCanvasElement {
    const i = ((index % this.tiles.length) + this.tiles.length) % this.tiles.length
    return this.tiles[i]
  }

  /** Advance to the next tile (cycling) and return it. */
  next(): HTMLCanvasElement {
    const t = this.tiles[this._next]
    this._next = (this._next + 1) % this.tiles.length
    return t
  }
}
