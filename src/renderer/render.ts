// diashow — core renderer: composites all projector layers back-to-front
// onto the single #stage canvas.

import type { Settings } from '../lib/settings'
import { kelvinToRGB } from '../lib/settings'
import type { Slide } from '../lib/slides'
import { clamp, easeInOutCubic, mulberry32, smoothNoise1D } from '../lib/math'
import { NoiseTiles } from './noise'
import { Ambient } from './ambient'

export const ADVANCE_DURATION = 0.8 // seconds

export interface AdvanceState {
  from: Slide | null
  to: Slide | null
  start: number
  dir: 1 | -1 // 1 = new slide enters from the right (forward)
}

interface SlidePose {
  x: number // left edge, px
  y: number
  w: number
  h: number
  zoom: number
  panX: number // -1..1
  panY: number
}

const GRAIN_PERIOD = 1 / 12 // cycle tiles at 12 fps
const WOBBLE_PERIOD = 4.7

export class Renderer {
  private ctx: CanvasRenderingContext2D
  private offscreen: HTMLCanvasElement
  private noise = new NoiseTiles(9)
  private ambient = new Ambient()
  private lastGrainTime = -1
  private flickerSeed = 77

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D context unavailable')
    this.ctx = ctx
    this.offscreen = document.createElement('canvas')
  }

  /** Called when the canvas backing store size changes. */
  resize(): void {
    const w = Math.max(1, this.canvas.width)
    const h = Math.max(1, this.canvas.height)
    this.offscreen.width = w
    this.offscreen.height = h
  }

  render(
    time: number,
    dt: number,
    settings: Settings,
    slide: Slide | null,
    paused: boolean,
    advance: AdvanceState | null
  ): void {
    const { ctx, canvas } = this
    const w = canvas.width // Read W/H
    const h = canvas.height // Read W/H
    if (w < 2 || h < 2) return

    // Update ambient simulation (dust/motes move)
    this.ambient.update(dt, time, settings.dust)

    // If paused, only render what's currently on screen, don't update effects based on time drift
    if (paused && !advance && !slide) return

    // --- Compute light level (flicker + advance dip) ---
    let light = settings.brightness
    if (settings.flicker > 0.001) {
      const n = smoothNoise1D(this.flickerSeed, time, 0.9) * 0.5 +
        smoothNoise1D(this.flickerSeed + 31, time, 0.31) * 0.3 +
        smoothNoise1D(this.flickerSeed + 97, time, 0.13) * 0.2
      // n is ~0..1; map to ±flicker*0.18 dip/boost
      light *= 1 + (n - 0.5) * 2 * settings.flicker * 0.18
    }
    if (advance) {
      const p = clamp((time - advance.start) / ADVANCE_DURATION, 0, 1)
      // Dip to ~35% at the midpoint of the mechanical change.
      light *= 1 - Math.sin(Math.PI * p) * 0.65
    }
    light = clamp(light, 0, 1.5)

    // --- Slide rect (centered, aspect-fit) ---
    const ar = settings.aspect === '16:9' ? 16 / 9 : settings.aspect === 'square' ? 1 : 4 / 3
    let sw = w
    let sh = w / ar
    if (sh > h) {
      sh = h
      sw = h * ar
    }
    const sx = (w - sw) / 2
    const sy = (h - sh) / 2

    // --- Background: dark projector room ---
    ctx.fillStyle = '#0d0a07'
    ctx.fillRect(0, 0, w, h)

    // --- Offscreen: slide(s) + light, then optical post ---
    const osc = this.offscreen
    const octx = osc.getContext('2d')!
    octx.clearRect(0, 0, w, h)

    if (slide) {
      if (advance) {
        this.drawAdvancingSlide(octx, time, advance, sx, sy, sw, sh, settings)
      } else {
        const pose = this.slidePose(time, slide, sx, sy, sw, sh)
        this.drawSlide(octx, slide, pose)
      }
      this.applyLight(octx, w, h, sx, sy, sw, sh, light, settings)
    } else {
      // No images: a gentle warm idle glow so the room feels alive.
      const idle = 0.5 + 0.5 * Math.sin(time * 0.7)
      const g = octx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.05, w / 2, h / 2, Math.max(w, h) * 0.55)
      const [r, gg, b] = kelvinToRGB(settings.temperature)
      g.addColorStop(0, `rgba(${(r * 255 * 0.10 * (0.7 + idle * 0.3)).toFixed(1)}, ${(gg * 255 * 0.07 * (0.7 + idle * 0.3)).toFixed(1)}, ${(b * 255 * 0.04).toFixed(1)}, 1)`)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      octx.fillStyle = g
      octx.fillRect(0, 0, w, h)
    }

    this.applyOptical(octx, w, h, sx, sy, sw, sh, time, settings, light)

    // Composite offscreen onto the main canvas.
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(osc, 0, 0)

    // --- Grain (over everything, inside the slide area) ---
    if (settings.grain > 0.001 && (slide || advance)) {
      this.drawGrain(ctx, w, h, sx, sy, sw, sh, time, settings)
    }

    // --- Dust & hairs (in the light path) ---
    if (slide) {
      this.ambient.drawClamped(ctx, sx, sy, sw, sh, w, h, time, settings.dust, settings.hairs)
    }

    // --- Frame style ---
    this.drawFrame(ctx, w, h, sx, sy, sw, sh, settings)

    // --- Empty state ---
    if (!slide) this.drawEmptyState(ctx, w, h, time)
  }

  // ------------------------------------------------------------------
  // Slide drawing
  // ------------------------------------------------------------------

  private slidePose(time: number, slide: Slide, sx: number, sy: number, sw: number, sh: number): SlidePose {
    const rng = mulberry32(slide.seed)
    const zoomBase = 1.06 + rng() * 0.05
    const zoomAmp = 0.035 + rng() * 0.03
    const panAmp = 0.05 + rng() * 0.04
    const speedX = 0.015 + rng() * 0.02
    const speedY = 0.012 + rng() * 0.016
    const phX = rng() * Math.PI * 2
    const phY = rng() * Math.PI * 2

    const zoom = zoomBase + Math.sin(time * speedX * 2 + phX) * zoomAmp
    const panX = Math.sin(time * speedX + phX) * panAmp
    const panY = Math.cos(time * speedY + phY) * panAmp * (slide.seed % 2 === 0 ? 0.85 : 1.1)
    return { x: sx, y: sy, w: sw, h: sh, zoom, panX: clamp(panX, -1, 1), panY: clamp(panY, -1, 1) }
  }

  private drawSlide(ctx: CanvasRenderingContext2D, slide: Slide, pose: SlidePose): void {
    if (!slide.loaded || slide.image.naturalWidth === 0) {
      this.drawSlidePlaceholder(ctx, pose)
      return
    }
    const img = slide.image
    const iw = img.naturalWidth
    const ih = img.naturalHeight

    // Cover-fit into the pose rect, with Ken Burns zoom + pan.
    const scaleBase = Math.max(pose.w / iw, pose.h / ih) * pose.zoom
    const dw = iw * scaleBase
    const dh = ih * scaleBase
    // Pan shifts the image within an overflow-hidden rect.
    const maxPanX = Math.max(0, (dw - pose.w) / 2)
    const maxPanY = Math.max(0, (dh - pose.h) / 2)
    const ox = pose.x + (pose.w - dw) / 2 - pose.panX * maxPanX * 2
    const oy = pose.y + (pose.h - dh) / 2 - pose.panY * maxPanY * 2

    ctx.save()
    ctx.beginPath()
    ctx.rect(pose.x, pose.y, pose.w, pose.h)
    ctx.clip()
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, ox, oy, dw, dh)
    ctx.restore()
  }

  private drawSlidePlaceholder(ctx: CanvasRenderingContext2D, pose: SlidePose): void {
    ctx.save()
    ctx.beginPath()
    ctx.rect(pose.x, pose.y, pose.w, pose.h)
    ctx.clip()
    const g = ctx.createRadialGradient(
      pose.x + pose.w / 2, pose.y + pose.h / 2, pose.h * 0.1,
      pose.x + pose.w / 2, pose.y + pose.h / 2, pose.w * 0.7
    )
    g.addColorStop(0, '#3a2e1e')
    g.addColorStop(1, '#15100a')
    ctx.fillStyle = g
    ctx.fillRect(pose.x, pose.y, pose.w, pose.h)
    ctx.restore()
  }

  private drawAdvancingSlide(
    ctx: CanvasRenderingContext2D,
    time: number,
    advance: AdvanceState,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    settings: Settings
  ): void {
    const p = easeInOutCubic(clamp((time - advance.start) / ADVANCE_DURATION, 0, 1))
    const slideW = sw * 1.04 // a hair wider so edges don't show a sliver

    const drawOne = (slide: Slide | null, offsetX: number) => {
      if (!slide) return
      const pose = this.slidePose(time, slide, sx + offsetX, sy, sw, sh)
      this.drawSlide(ctx, slide, pose)
    }

    if (advance.dir === 1) {
      // Forward: old exits left, new enters from the right.
      drawOne(advance.from, -p * slideW * 2)
      drawOne(advance.to, (1 - p) * slideW * 2)
    } else {
      // Backward: old exits right, new enters from the left.
      drawOne(advance.from, p * slideW * 2)
      drawOne(advance.to, -(1 - p) * slideW * 2)
    }
    // Keep the slide area bounded during the transition.
    // (Light pass clips to the frame anyway.)
  }

  // ------------------------------------------------------------------
  // Light
  // ------------------------------------------------------------------

  private applyLight(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    light: number,
    settings: Settings
  ): void {
    const [r, g, b] = kelvinToRGB(settings.temperature)
    const cx = sx + sw / 2
    const cy = sy + sh / 2
    const rad = Math.max(sw, sh) * 0.72

    ctx.save()
    // Warm incandescent tint, stronger toward the center.
    const tint = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad)
    const tintA = 0.22 * light
    tint.addColorStop(0, `rgba(${(r * 255).toFixed(0)}, ${(g * 255 * 0.82).toFixed(0)}, ${(b * 255 * 0.55).toFixed(0)}, ${tintA.toFixed(3)})`)
    tint.addColorStop(0.7, `rgba(${(r * 255).toFixed(0)}, ${(g * 255 * 0.75).toFixed(0)}, ${(b * 255 * 0.45).toFixed(0)}, ${(tintA * 0.45).toFixed(3)})`)
    tint.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalCompositeOperation = 'soft-light'
    ctx.fillStyle = tint
    ctx.fillRect(0, 0, w, h)

    // Brightness: screen-blend a warm wash in the center.
    const washA = 0.10 * light
    const wash = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad)
    wash.addColorStop(0, `rgba(255, 240, 214, ${washA.toFixed(3)})`)
    wash.addColorStop(1, 'rgba(255, 240, 214, 0)')
    ctx.globalCompositeOperation = 'screen'
    ctx.fillStyle = wash
    ctx.fillRect(0, 0, w, h)

    // Vignette: radial falloff darkening toward the corners.
    const vig = ctx.createRadialGradient(cx, cy, rad * 0.35, cx, cy, rad * 1.25)
    vig.addColorStop(0, 'rgba(0,0,0,0)')
    vig.addColorStop(0.75, `rgba(8, 5, 2, ${(0.18 * light).toFixed(3)})`)
    vig.addColorStop(1, `rgba(5, 3, 1, ${(0.5 * light).toFixed(3)})`)
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = vig
    ctx.fillRect(0, 0, w, h)
    ctx.restore()
  }

  // ------------------------------------------------------------------
  // Optical effects (chromatic aberration, focus wobble, edge leak)
  // ------------------------------------------------------------------

  private applyOptical(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    time: number,
    settings: Settings,
    light: number
  ): void {
    // --- Chromatic aberration at edges: ghosted red/cyan copies, masked to a
    // ring near the slide border. ---
    const ca = 2.5 * (0.4 + 0.6 * settings.wobble)
    if (ca > 0.1) {
      ctx.save()
      ctx.beginPath()
      // Ring mask: full slide rect minus an inner rect.
      ctx.rect(sx, sy, sw, sh)
      const inset = Math.min(sw, sh) * 0.28
      ctx.rect(sx + inset, sy + inset, sw - inset * 2, sh - inset * 2)
      ctx.clip('evenodd')

      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = 0.10
      ctx.drawImage(this.offscreen, -ca, 0)
      ctx.globalAlpha = 0.07
      ctx.drawImage(this.offscreen, ca, 0)
      ctx.restore()
    }

    // --- Focus wobble: subtle blur oscillation over the whole slide. ---
    const wobble = settings.wobble
    if (wobble > 0.001) {
      const osc = smoothNoise1D(4242, time, WOBBLE_PERIOD)
      const blur = (osc - 0.5) * 2 * wobble * 2.2 // up to ~2.2px at full wobble
      if (Math.abs(blur) > 0.05) {
        ctx.save()
        ctx.filter = `blur(${Math.abs(blur).toFixed(2)}px)`
        ctx.globalAlpha = clamp(Math.abs(blur) / 2.2, 0, 1) * 0.55
        ctx.drawImage(this.offscreen, blur > 0 ? 0.5 : -0.5, 0)
        ctx.restore()
        ctx.globalAlpha = 1
      }
    }

    // --- Warm edge light-leak glow along the frame. ---
    const leakA = 0.10 * light * (0.7 + 0.3 * Math.sin(time * 0.4))
    if (leakA > 0.005) {
      const [r, g] = kelvinToRGB(settings.temperature)
      ctx.save()
      ctx.globalCompositeOperation = 'screen'
      const band = Math.min(sw, sh) * 0.06
      const edges: Array<[number, number, number, number]> = [
        [sx, sy, sw, band], // top
        [sx, sy + sh - band, sw, band], // bottom
        [sx, sy, band, sh], // left
        [sx + sw - band, sy, band, sh] // right
      ]
      for (const [ex, ey, ew, eh] of edges) {
        const horizontal = ew > eh
        const grad = horizontal
          ? ctx.createLinearGradient(0, ey, 0, ey + eh)
          : ctx.createLinearGradient(ex, 0, ex + ew, 0)
        // Fade the band from the edge inward.
        if (horizontal) {
          const fromTop = ey < sy + sh / 2
          grad.addColorStop(fromTop ? 0 : 1, `rgba(255, ${(g * 255).toFixed(0)}, ${(r * 150).toFixed(0)}, ${leakA.toFixed(3)})`)
          grad.addColorStop(fromTop ? 1 : 0, 'rgba(255, 200, 120, 0)')
        } else {
          const fromLeft = ex < sx + sw / 2
          grad.addColorStop(fromLeft ? 0 : 1, `rgba(255, ${(g * 255).toFixed(0)}, ${(r * 150).toFixed(0)}, ${leakA.toFixed(3)})`)
          grad.addColorStop(fromLeft ? 1 : 0, 'rgba(255, 200, 120, 0)')
        }
        ctx.fillStyle = grad
        ctx.fillRect(ex, ey, ew, eh)
      }
      ctx.restore()
    }
  }

  // ------------------------------------------------------------------
  // Grain
  // ------------------------------------------------------------------

  private drawGrain(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    time: number,
    settings: Settings // Now explicitly used for TS compiler satisfaction
  ): void {
    // Cycle tiles at GRAIN_PERIOD; pick the tile by time so it's deterministic
    // per frame and animates smoothly frame-to-frame.
    const idx = Math.floor(time / GRAIN_PERIOD) % this.noise.count
    const tile = this.noise.tiles[idx]
    const sizePx = 1 + settings.grainSize * 2 // 1–3 px blocks

    ctx.save()
    ctx.beginPath()
    ctx.rect(sx, sy, sw, sh)
    ctx.clip()
    ctx.globalCompositeOperation = 'overlay'
    ctx.globalAlpha = settings.grain * 0.55
    // Draw the tile scaled up (blocks get chunkier with grainSize).
    const tileScale = Math.max(sw / tile.width, sh / tile.height) * sizePx
    const tw = tile.width * tileScale
    const th = tile.height * tileScale
    const jitterX = ((idx * 37) % 100) / 100
    const jitterY = ((idx * 73) % 100) / 100
    ctx.drawImage(tile, sx + (jitterX - 0.5) * tw * 0.1, sy + (jitterY - 0.5) * th * 0.1, tw, th)
    ctx.restore()
  }

  // ------------------------------------------------------------------
  // Frame style
  // ------------------------------------------------------------------

  private drawFrame(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    settings: Settings
  ): void {
    if (settings.frameStyle === 'none') return
    const t = Math.max(10, Math.min(w, h) * 0.02)

    if (settings.frameStyle === 'black') {
      ctx.save()
      ctx.fillStyle = '#050302'
      ctx.fillRect(0, 0, w, t)
      ctx.fillRect(0, h - t, w, t)
      ctx.fillRect(0, 0, t, h)
      ctx.fillRect(w - t, 0, t, h)
      // Inner shadow line
      ctx.strokeStyle = 'rgba(0,0,0,0.8)'
      ctx.lineWidth = t * 0.6
      ctx.strokeRect(sx + t * 0.3, sy + t * 0.3, sw - t * 0.6, sh - t * 0.6)
      ctx.restore()
      return
    }

    // Wooden bezel.
    ctx.save()
    const woodOuter = '#4a3421'
    const woodInner = '#2c1e10'
    const grad = ctx.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, woodOuter)
    grad.addColorStop(0.5, '#5a4128')
    grad.addColorStop(1, woodInner)
    // Draw the bezel as four bands around the slide.
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, Math.max(t, sy * 0.5))
    ctx.fillRect(0, h - Math.max(t, sy * 0.5), w, Math.max(t, sy * 0.5))
    ctx.fillRect(0, 0, Math.max(t, sx * 0.5), h)
    ctx.fillRect(w - Math.max(t, sx * 0.5), 0, Math.max(t, sx * 0.5), h)
    // Subtle wood grain lines.
    ctx.globalAlpha = 0.15
    ctx.strokeStyle = '#1a1008'
    ctx.lineWidth = 1
    for (let i = 0; i < 14; i++) {
      const yy = (i / 14) * h + (i % 2) * 3
      ctx.beginPath()
      ctx.moveTo(0, yy)
      ctx.bezierCurveTo(w * 0.3, yy + 4, w * 0.6, yy - 4, w, yy + 2)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    // Inner edge highlight.
    ctx.strokeStyle = 'rgba(255, 220, 170, 0.12)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(sx - 1, sy - 1, sw + 2, sh + 2)
    ctx.restore()
  }

  // ------------------------------------------------------------------
  // Empty state
  // ------------------------------------------------------------------

  private drawEmptyState(ctx: CanvasRenderingContext2D, w: number, h: number, time: number): void {
    const cx = w / 2
    const cy = h / 2
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.2)
    const base = Math.min(w, h)

    ctx.save()
    // Dashed rounded rect hint.
    const rw = base * 0.55
    const rh = base * 0.4
    ctx.strokeStyle = `rgba(255, 220, 170, ${(0.25 + pulse * 0.2).toFixed(3)})`
    ctx.lineWidth = 2
    ctx.setLineDash([10, 8])
    roundRect(ctx, cx - rw / 2, cy - rh / 2, rw, rh, 14)
    ctx.stroke()
    ctx.setLineDash([])

    // Simple image icon (mountain + sun) inside the hint.
    const ix = cx
    const iy = cy - rh * 0.12
    const is = base * 0.09
    ctx.strokeStyle = `rgba(255, 225, 180, ${(0.5 + pulse * 0.2).toFixed(3)})`
    ctx.lineWidth = Math.max(2, base * 0.006)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.strokeRect(ix - is, iy - is * 0.75, is * 2, is * 1.5)
    ctx.beginPath()
    ctx.arc(ix - is * 0.45, iy - is * 0.28, is * 0.22, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(ix - is * 0.9, iy + is * 0.6)
    ctx.lineTo(ix - is * 0.2, iy - is * 0.1)
    ctx.lineTo(ix + is * 0.25, iy + is * 0.35)
    ctx.lineTo(ix + is * 0.55, iy + is * 0.05)
    ctx.lineTo(ix + is * 0.9, iy + is * 0.6)
    ctx.stroke()

    // Text.
    ctx.fillStyle = `rgba(255, 230, 190, ${(0.75 + pulse * 0.2).toFixed(3)})`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `600 ${Math.max(15, base * 0.035)}px system-ui, sans-serif`
    ctx.fillText('Drop images here', cx, cy + rh * 0.55 + base * 0.05)
    ctx.fillStyle = 'rgba(255, 220, 170, 0.5)'
    ctx.font = `400 ${Math.max(12, base * 0.022)}px system-ui, sans-serif`
    ctx.fillText('or click to browse · drag & drop supported', cx, cy + rh * 0.55 + base * 0.05 + Math.max(20, base * 0.04))
    ctx.restore()
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.arcTo(x + w, y, x + w, y + r, r)
  ctx.lineTo(x + w, y + h - r)
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
  ctx.lineTo(x + r, y + h)
  ctx.arcTo(x, y + h, x, y + h - r, r)
  ctx.lineTo(x, y + r)
  ctx.arcTo(x, y, x + r, y, r)
  ctx.closePath()
}
