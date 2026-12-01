// diashow — dust motes and hair strands drifting in front of the slide.

import { clamp, mulberry32 } from '../lib/math'

interface Mote {
  x: number // 0–1 of screen width
  y: number // 0–1 of screen height
  z: number // 0 (far) – 1 (near): size + speed scale
  vx: number // drift per second (0–1 units)
  vy: number
  phase: number
  size: number
}

interface Speck {
  x: number
  y: number
  r: number
  life: number
  maxLife: number
  vx: number
  vy: number
  alpha: number
}

interface Hair {
  seed: number
  // Bezier control points in 0–1 space, with slow drift offsets
  x0: number
  y0: number
  x1: number
  y1: number
  x2: number
  y2: number
  x3: number
  y3: number
  width: number
  alpha: number
  driftSpeed: number
  driftPhase: number
}

const MAX_MOTES = 60
const MAX_HAIRS = 4

export class Ambient {
  private motes: Mote[] = []
  private specks: Speck[] = []
  private hairs: Hair[] = []
  private speckTimer = 0
  private rng = mulberry32(0x5eed1)

  constructor() {
    this.reset()
  }

  reset(): void {
    this.rng = mulberry32(0x5eed1)
    const r = this.rng
    this.motes = []
    for (let i = 0; i < MAX_MOTES; i++) {
      this.motes.push({
        x: r(),
        y: r(),
        z: r(),
        vx: (r() - 0.5) * 0.02,
        vy: (r() - 0.5) * 0.015,
        phase: r() * Math.PI * 2,
        size: 0.6 + r() * 1.6
      })
    }
    this.hairs = []
    for (let i = 0; i < MAX_HAIRS; i++) {
      // A wandering strand: start near one edge, meander across.
      const fromLeft = r() < 0.5
      const yBase = 0.1 + r() * 0.8
      const amp = 0.05 + r() * 0.2
      this.hairs.push({
        seed: Math.floor(r() * 1e9),
        x0: fromLeft ? -0.1 : 1.1,
        y0: clamp(yBase - amp * r(), 0.02, 0.98),
        x1: 0.25 + r() * 0.5,
        y1: clamp(yBase + (r() - 0.5) * amp * 2, 0.02, 0.98),
        x2: 0.55 + r() * 0.4,
        y2: clamp(yBase + (r() - 0.5) * amp * 2, 0.02, 0.98),
        x3: fromLeft ? 1.1 : -0.1,
        y3: clamp(yBase + (r() - 0.5) * amp * 2, 0.02, 0.98),
        width: 0.7 + r() * 1.3,
        alpha: 0.12 + r() * 0.2,
        driftSpeed: 0.004 + r() * 0.01,
        driftPhase: r() * Math.PI * 2
      })
    }
    this.specks = []
    this.speckTimer = 0
  }

  update(dt: number, time: number, dustAmount: number): void {
    for (const m of this.motes) {
      m.x += (m.vx + Math.sin(time * 0.3 + m.phase) * 0.004) * dt * (0.4 + m.z)
      m.y += (m.vy + Math.cos(time * 0.25 + m.phase) * 0.003) * dt * (0.4 + m.z)
      if (m.x < -0.05) m.x += 1.1
      if (m.x > 1.05) m.x -= 1.1
      if (m.y < -0.05) m.y += 1.1
      if (m.y > 1.05) m.y -= 1.1
    }

    // Occasional larger specks that drift through briefly.
    this.speckTimer -= dt
    if (this.speckTimer <= 0 && dustAmount > 0.1) {
      this.speckTimer = 1.5 + this.rng() * 5
      this.specks.push({
        x: 0.1 + this.rng() * 0.8,
        y: 0.1 + this.rng() * 0.8,
        r: 2 + this.rng() * 3.5,
        life: 0,
        maxLife: 4 + this.rng() * 5,
        vx: (this.rng() - 0.5) * 0.03,
        vy: (this.rng() - 0.5) * 0.02,
        alpha: 0.25 + this.rng() * 0.35
      })
    }
    for (let i = this.specks.length - 1; i >= 0; i--) {
      const s = this.specks[i]
      s.life += dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      if (s.life >= s.maxLife) this.specks.splice(i, 1)
    }
  }

  /**
   * Draw dust + hairs over the slide. `dust` and `hairs` are 0–1 amounts.
   * `cx, cy` is the slide center; `sw, sh` the slide rect size.
   */
  draw(ctx: CanvasRenderingContext2D, w: number, h: number, time: number, dust: number, hairs: number): void {
    if (dust <= 0.001 && hairs <= 0.001) return

    // --- Dust motes (in the projector light beam / on the lens — persistent across slides) ---
    if (dust > 0.001) {
      const visible = Math.round(this.motes.length * clamp(dust, 0, 1))
      ctx.save()
      for (let i = 0; i < visible; i++) {
        const m = this.motes[i]
        const px = m.x * w
        const py = m.y * h
        const size = m.size * (0.5 + m.z) * (Math.min(w, h) / 900 + 0.4)
        const twinkle = 0.55 + 0.45 * Math.sin(time * (0.8 + m.z) + m.phase)
        const a = (0.05 + 0.22 * m.z) * twinkle * dust
        ctx.fillStyle = `rgba(255, 235, 200, ${a.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(px, py, size, 0, Math.PI * 2)
        ctx.fill()
      }
      for (const s of this.specks) {
        const fadeIn = clamp(s.life / 1.2, 0, 1)
        const fadeOut = clamp((s.maxLife - s.life) / 1.2, 0, 1)
        const a = s.alpha * Math.min(fadeIn, fadeOut) * dust
        if (a <= 0.005) continue
        const px = s.x * w
        const py = s.y * h
        const grad = ctx.createRadialGradient(px, py, 0, px, py, s.r)
        grad.addColorStop(0, `rgba(255, 240, 210, ${a.toFixed(3)})`)
        grad.addColorStop(1, 'rgba(255, 240, 210, 0)')
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(px, py, s.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    // Hairs are now drawn per-slide via drawSlideHairs() so each physical slide
    // carries its own unique lint/fibers!
    void hairs
  }

  /**
   * Draw static lint/hairs stuck physically onto a specific 35mm slide film.
   * Deterministic per `slideSeed`, so each slide has different hairs (or none)!
   */
  drawSlideHairs(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    slideSeed: number,
    hairsAmount: number
  ): void {
    if (hairsAmount <= 0.01) return
    const r = mulberry32((slideSeed ^ 0x9e3779b9) >>> 0)
    // Between 0 and 3 tiny fibers/hairs stuck near the slide edges, scaled by hairsAmount
    const maxCount = Math.round(hairsAmount * 3.2)
    if (maxCount <= 0) return

    ctx.save()
    for (let i = 0; i < maxCount; i++) {
      if (r() > 0.72) continue // some slides stay cleaner than others
      const edge = Math.floor(r() * 4) // 0=top, 1=right, 2=bottom, 3=left
      const len = (0.04 + r() * 0.11) * Math.min(sw, sh)
      let x0 = sx + r() * sw
      let y0 = sy + r() * sh
      if (edge === 0) y0 = sy + r() * sh * 0.08
      else if (edge === 1) x0 = sx + sw - r() * sw * 0.08
      else if (edge === 2) y0 = sy + sh - r() * sh * 0.08
      else x0 = sx + r() * sw * 0.08

      const ang = r() * Math.PI * 2
      const x3 = x0 + Math.cos(ang) * len
      const y3 = y0 + Math.sin(ang) * len
      const bend = (r() - 0.5) * len * 0.9
      const nx = -Math.sin(ang)
      const ny = Math.cos(ang)
      const x1 = x0 + (x3 - x0) * 0.35 + nx * bend
      const y1 = y0 + (y3 - y0) * 0.35 + ny * bend
      const x2 = x0 + (x3 - x0) * 0.7 - nx * bend * 0.5
      const y2 = y0 + (y3 - y0) * 0.7 - ny * bend * 0.5

      ctx.strokeStyle = `rgba(14, 10, 6, ${(0.22 + r() * 0.28) * hairsAmount})`
      ctx.lineWidth = 0.7 + r() * 0.9
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(x0, y0)
      ctx.bezierCurveTo(x1, y1, x2, y2, x3, y3)
      ctx.stroke()
    }
    ctx.restore()
  }

  /**
   * Convenience: draw with the slide rect clamped, so dust stays inside the
   * projected area (dust is in the light path, not in the dark room).
   */
  drawClamped(
    ctx: CanvasRenderingContext2D,
    clipX: number,
    clipY: number,
    clipW: number,
    clipH: number,
    fullW: number,
    fullH: number,
    time: number,
    dust: number,
    hairs: number
  ): void {
    ctx.save()
    ctx.beginPath()
    ctx.rect(clipX, clipY, clipW, clipH)
    ctx.clip()
    this.draw(ctx, fullW, fullH, time, dust, hairs)
    ctx.restore()
  }
}
