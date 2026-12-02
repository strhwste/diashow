// diashow — core renderer: composites all projector layers back-to-front
// onto the single #stage canvas.

import type { Settings } from '../lib/settings'
import { kelvinToRGB } from '../lib/settings'
import type { Slide } from '../lib/slides'
import { drawFocusTestCard } from '../lib/demoSlides'
import { projectorRegistry } from '../projectors/registry'
import type { ProjectorModel } from '../projectors/types'
import { clamp, easeInOutCubic, mulberry32, smoothNoise1D } from '../lib/math'
import { NoiseTiles } from './noise'
import { Ambient } from './ambient'
import { WebGlPostProcessor } from './webglPost'

export const ADVANCE_DURATION = 0.8 // fallback default

export interface AdvanceState {
  from: Slide | null
  to: Slide | null
  start: number
  duration: number
  dir: 1 | -1 // 1 = forward, -1 = backward
}

export interface EasterEggState {
  /** 0 = normal, >0 = jammed slide vibrating crooked in the gate */
  jammed: boolean
  jamTime: number
  /** 0..1 celluloid heat-melt intensity when holding H */
  melt: number
  /** Classic 1970s focus calibration test slide */
  testCard: boolean
  /** Temporary manual focus-nudge pulse (e.g. from phone remote) */
  focusNudge: number
  /** Glassless slide heat-pop brief focus bump (0..1) */
  heatPop?: number
  /** Lamp glow level (1 = on, 0 = standby while fan keeps cooling) */
  lampLevel?: number
  /** True when the magazine reached the end and projects the empty glaring white lamp wall */
  endOfTrayWall?: boolean
}

interface SlidePose {
  x: number
  y: number
  w: number
  h: number
  zoom: number
  panX: number
  panY: number
  rotation?: number
}

const GRAIN_PERIOD = 1 / 24 // authentic 24fps fine film grain cadence
const WOBBLE_PERIOD = 4.7

export class Renderer {
  private ctx: CanvasRenderingContext2D
  private offscreen: HTMLCanvasElement
  private caCanvas: HTMLCanvasElement
  private cachedSlideCanvas: HTMLCanvasElement
  private cachedSlideKey = ''
  private webgl = new WebGlPostProcessor()
  private screenTile: HTMLCanvasElement
  private screenPattern: CanvasPattern | null = null
  private noise = new NoiseTiles(10)
  private ambient = new Ambient()
  private flickerSeed = 77

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D context unavailable')
    this.ctx = ctx
    this.offscreen = document.createElement('canvas')
    this.caCanvas = document.createElement('canvas')
    this.cachedSlideCanvas = document.createElement('canvas')
    this.screenTile = createScreenTextureTile()
    this.screenPattern = ctx.createPattern(this.screenTile, 'repeat')
  }

  /** Called when the canvas backing store size changes. */
  resize(): void {
    const w = Math.max(1, this.canvas.width)
    const h = Math.max(1, this.canvas.height)
    this.offscreen.width = w
    this.offscreen.height = h
    this.caCanvas.width = Math.max(1, Math.floor(w * 0.35))
    this.caCanvas.height = Math.max(1, Math.floor(h * 0.35))
    this.webgl.resize(w, h)
    this.cachedSlideKey = ''
  }

  render(
    time: number,
    dt: number,
    settings: Settings,
    slide: Slide | null,
    _paused: boolean,
    advance: AdvanceState | null,
    eggs: EasterEggState = { jammed: false, jamTime: 0, melt: 0, testCard: false, focusNudge: 0 }
  ): void {
    const { ctx, canvas } = this
    const w = canvas.width
    const h = canvas.height
    if (w < 2 || h < 2) return

    const model = projectorRegistry.get(settings.preset)
    const hasContent = Boolean(slide || eggs.testCard || eggs.endOfTrayWall)

    // Update ambient dust/hairs continuously (fan blows dust even when paused!)
    this.ambient.update(dt, time, settings.dust)

    // --- Compute light level (subtle realistic halogen flicker + transition shutter/flash) ---
    let light = settings.brightness
    if (settings.flicker > 0.001) {
      const n =
        smoothNoise1D(this.flickerSeed, time, 1.3) * 0.55 +
        smoothNoise1D(this.flickerSeed + 31, time, 0.47) * 0.3 +
        smoothNoise1D(this.flickerSeed + 97, time, 0.19) * 0.15
      // Subtle ±4.5% halogen filament drift instead of harsh strobe
      light *= 1 + (n - 0.5) * 2 * settings.flicker * 0.045
    }

    // Compute smooth, physically coherent transition envelope:
    //   p 0.00..0.38: old slide + trailing mount bar exit
    //   p 0.34..0.58: ONE single clean glaring halogen lamp burst (no jarring double dark/bright flicker!)
    //   p 0.52..1.00: new slide + leading mount bar enter & lock cleanly
    let flashAmount = 0
    let transitionFocusBlur = 0

    if (advance) {
      const dur = Math.max(0.25, advance.duration)
      const p = clamp((time - advance.start) / dur, 0, 1)
      const tp = model.transition

      // Single clean bell-curve halogen glare right when the slide gate is open
      flashAmount = Math.exp(-Math.pow((p - 0.45) / 0.14, 2)) * tp.flashIntensity

      if (p > 0.68) {
        const settle = (p - 0.68) / 0.32
        transitionFocusBlur = Math.sin(settle * Math.PI) * tp.focusSnap * 2.0
      }
    }

    const lampGlow = clamp(eggs.lampLevel ?? 1, 0, 1)
    light = clamp(light * lampGlow, 0.0, 1.8)

    // --- Slide rect (centered, aspect-fit with clean projector margin) ---
    const ar = settings.aspect === '16:9' ? 16 / 9 : settings.aspect === 'square' ? 1 : 4 / 3
    const pad = settings.frameStyle === 'none' ? 0 : Math.min(w, h) * 0.028
    const availW = Math.max(2, w - pad * 2)
    const availH = Math.max(2, h - pad * 2)
    let sw = availW
    let sh = availW / ar
    if (sh > availH) {
      sh = availH
      sw = availH * ar
    }
    const sx = (w - sw) / 2
    const sy = (h - sh) / 2
    // Very subtle 35mm slide mount corner bevel (almost square so optical lens vignette shines!)
    const cornerR = Math.min(sw, sh) * 0.009

    // --- Background: pure projector black (#000000) for Beamer/TV ---
    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, w, h)

    // --- Offscreen 2D scene pass: slide(s) + mechanical motion + flash + hairs + dust ---
    const osc = this.offscreen
    const octx = osc.getContext('2d')!
    octx.fillStyle = '#000000'
    octx.fillRect(0, 0, w, h)

    const useGpu = this.webgl.available

    if (hasContent) {
      // Raw projector lamp backdrop behind the slide gate (visible during gaps/jams/end-of-tray!)
      const bareIntensity = eggs.endOfTrayWall ? 0.98 : 0.45 + flashAmount * 0.55
      this.drawBareLampGate(octx, sx, sy, sw, sh, cornerR, model, settings, bareIntensity)

      if (eggs.testCard) {
        octx.save()
        roundRect(octx, sx, sy, sw, sh, cornerR)
        octx.clip()
        drawFocusTestCard(octx, sx, sy, sw, sh)
        octx.restore()
      } else if (advance) {
        this.drawAdvancingSlide(octx, time, advance, model, settings, sx, sy, sw, sh, cornerR)
      } else if (eggs.endOfTrayWall) {
        this.drawEndOfTrayWall(octx, sx, sy, sw, sh, cornerR, settings, light)
      } else if (slide) {
        const pose = this.slidePose(slide, sx, sy, sw, sh)
        if (eggs.jammed) {
          const rattleX = Math.sin(eggs.jamTime * 55) * sw * 0.008
          const rattleY = Math.cos(eggs.jamTime * 68) * sh * 0.006
          pose.x += sw * 0.19 + rattleX
          pose.y -= sh * 0.05 + rattleY
          pose.rotation = -0.095 + Math.sin(eggs.jamTime * 42) * 0.012
        }
        // When WebGL GPU shader is active, skip CPU pixel CA cache — GPU does it over EVERYTHING!
        this.drawSlide(octx, slide, pose, settings, sx, sy, sw, sh, cornerR, eggs.jammed, !useGpu && !eggs.jammed)
      }

      // Glaring halogen lamp flash overlay during transition (or edge leak when jammed)
      const effectiveFlash = eggs.jammed ? Math.max(flashAmount, 0.55) : flashAmount
      if (effectiveFlash > 0.01) {
        this.drawGlaringLampFlash(octx, w, h, sx, sy, sw, sh, cornerR, effectiveFlash, model, eggs.jammed)
      }

      // Easter Egg: Melting celluloid slide effect when holding H
      if (eggs.melt > 0.005) {
        this.drawMeltingSlide(octx, sx, sy, sw, sh, time, eggs.melt)
      }

      // Dust motes in the light beam (rendered BEFORE GPU optics so lens CA & vignette affect them too!)
      this.ambient.drawClamped(octx, sx, sy, sw, sh, w, h, time, settings.dust, 0)
    } else {
      // No images: a gentle warm idle lamp glow so the room feels alive.
      const idle = 0.5 + 0.5 * Math.sin(time * 0.7)
      const g = octx.createRadialGradient(
        w / 2,
        h / 2,
        Math.min(w, h) * 0.05,
        w / 2,
        h / 2,
        Math.max(w, h) * 0.55
      )
      const [r, gg, b] = kelvinToRGB(settings.temperature)
      g.addColorStop(
        0,
        `rgba(${(r * 255 * 0.14 * (0.75 + idle * 0.25)).toFixed(1)}, ${(gg * 255 * 0.09 * (0.75 + idle * 0.25)).toFixed(1)}, ${(b * 255 * 0.05).toFixed(1)}, 1)`
      )
      g.addColorStop(1, 'rgba(0,0,0,0)')
      octx.fillStyle = g
      octx.fillRect(0, 0, w, h)
    }

    // Subtle focus wobble / focus snap / glassless heat-pop on the 2D scene before GPU lens pass
    this.applyOptical(
      octx,
      w,
      h,
      sx,
      sy,
      sw,
      sh,
      cornerR,
      time,
      settings,
      model,
      light,
      transitionFocusBlur + eggs.focusNudge * 3.2 + (eggs.heatPop ?? 0) * 2.6
    )

    if (useGpu && hasContent) {
      // Single GPU WebGL pass over the ENTIRE canvas:
      // Chromatic Aberration + Elliptical Corner Vignette + Film Emulsion + Kelvin + Static Per-Slide Grain + Perlwand + Frame!
      const activeSlide = advance?.to ?? slide
      const slideSeed = activeSlide ? (activeSlide.seed % 997) + 1 : 42
      this.webgl.render(osc, {
        slideSeed,
        light,
        lampBloom: model.optical.lampBloom,
        sx,
        sy,
        sw,
        sh,
        cornerR,
        w,
        h,
        settings
      })
      ctx.drawImage(this.webgl.canvas, 0, 0)
    } else {
      // 2D fallback (e.g. empty state or environments without WebGL)
      if (hasContent) {
        if ((eggs.testCard || advance || eggs.jammed) && !eggs.endOfTrayWall && settings.emulsion !== 'original') {
          this.applyEmulsion(octx, sx, sy, sw, sh, cornerR, settings.emulsion)
        }
        this.applyLight(octx, w, h, sx, sy, sw, sh, cornerR, light, settings, model)
      }
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, w, h)
      ctx.drawImage(osc, 0, 0)

      if (settings.screenTexture > 0.005 && (hasContent || advance)) {
        this.drawScreenTexture(ctx, sx, sy, sw, sh, cornerR, settings.screenTexture)
      }
      if (settings.grain > 0.001 && (hasContent || advance)) {
        this.drawGrain(ctx, sx, sy, sw, sh, cornerR, time, settings)
      }
      this.drawFrame(ctx, w, h, sx, sy, sw, sh, cornerR, settings)
    }

    // --- Jammed Easter Egg hint ---
    if (eggs.jammed && hasContent) {
      ctx.save()
      ctx.fillStyle = 'rgba(18, 16, 14, 0.9)'
      const bw = Math.min(sw * 0.8, 430)
      const bh = 36
      roundRect(ctx, sx + (sw - bw) / 2, sy + sh - bh - 24, bw, bh, 2)
      ctx.fill()
      ctx.strokeStyle = '#d94a1c'
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.fillStyle = '#e6dece'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = '700 11.5px "SF Mono", ui-monospace, monospace'
      ctx.fillText('SLIDE JAMMED · PRESS SPACE OR CLICK TO TAP CHASSIS', sx + sw / 2, sy + sh - bh / 2 - 24)
      ctx.restore()
    }

    // --- Empty state ---
    if (!hasContent) this.drawEmptyState(ctx, w, h, time)
  }

  // ------------------------------------------------------------------
  // Bare halogen lamp backdrop (visible behind moving/jammed slides)
  // ------------------------------------------------------------------

  private drawBareLampGate(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    cornerR: number,
    model: ProjectorModel,
    settings: Settings,
    intensity: number
  ): void {
    const cx = sx + sw / 2
    const cy = sy + sh / 2
    const [fr, fg, fb] = model.transition.flashColor
    const [kr, kg, kb] = kelvinToRGB(settings.temperature)
    const r = Math.min(255, Math.round((fr + kr * 255) * 0.5))
    const g = Math.min(255, Math.round((fg + kg * 255) * 0.5))
    const b = Math.min(255, Math.round((fb + kb * 255) * 0.5))

    ctx.save()
    roundRect(ctx, sx, sy, sw, sh, cornerR)
    ctx.clip()

    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(sw, sh) * 0.75)
    grad.addColorStop(0, `rgba(255, 252, 240, ${clamp(intensity, 0, 1).toFixed(3)})`)
    grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${clamp(intensity * 0.85, 0, 1).toFixed(3)})`)
    grad.addColorStop(
      1,
      `rgba(${Math.round(r * 0.4)}, ${Math.round(g * 0.3)}, ${Math.round(b * 0.15)}, ${clamp(intensity * 0.5, 0, 1).toFixed(3)})`
    )
    ctx.fillStyle = grad
    ctx.fillRect(sx, sy, sw, sh)
    ctx.restore()
  }

  // ------------------------------------------------------------------
  // Slide drawing (static physical 35mm slide mount — zero zoom jumping!)
  // ------------------------------------------------------------------

  private slidePose(_slide: Slide, sx: number, sy: number, sw: number, sh: number): SlidePose {
    // Real 35mm slides are physically mounted and stationary — no Ken Burns zoom jump!
    return { x: sx, y: sy, w: sw, h: sh, zoom: 1, panX: 0, panY: 0 }
  }

  private drawSlide(
    ctx: CanvasRenderingContext2D,
    slide: Slide,
    pose: SlidePose,
    settings: Settings,
    gateX: number,
    gateY: number,
    gateW: number,
    gateH: number,
    cornerR: number,
    showPhysicalMount = false,
    useOpticalCache = false
  ): void {
    const ready = slide.image.complete && slide.image.naturalWidth > 0
    if (ready && !slide.loaded) slide.loaded = true

    ctx.save()
    roundRect(ctx, gateX, gateY, gateW, gateH, cornerR)
    ctx.clip()

    if (pose.rotation) {
      const cx = pose.x + pose.w / 2
      const cy = pose.y + pose.h / 2
      ctx.translate(cx, cy)
      ctx.rotate(pose.rotation)
      ctx.translate(-cx, -cy)
    }

    if (showPhysicalMount) {
      // Complete physical 5x5cm 35mm slide mount surrounding the photo on ALL 4 sides
      // so both the trailing mount bar (exiting) and leading mount bar (entering)
      // visibly sweep across the bright halogen projector gate!
      const mountW = Math.max(44, pose.w * 0.24)
      const mountH = Math.max(44, pose.h * 0.24)
      ctx.fillStyle = '#030302'
      ctx.fillRect(pose.x - mountW, pose.y - mountH, pose.w + mountW * 2, pose.h + mountH * 2)
      // Faint outer slide-mount edge so the physical plastic frame silhouette is readable in the bright beam
      ctx.strokeStyle = 'rgba(255, 232, 196, 0.22)'
      ctx.lineWidth = 2
      ctx.strokeRect(pose.x - mountW + 1, pose.y - mountH + 1, pose.w + mountW * 2 - 2, pose.h + mountH * 2 - 2)
      // Inner window bevel
      ctx.strokeStyle = 'rgba(230, 222, 206, 0.16)'
      ctx.lineWidth = 1.5
      roundRect(ctx, pose.x - 1, pose.y - 1, pose.w + 2, pose.h + 2, cornerR)
      ctx.stroke()
    }

    roundRect(ctx, pose.x, pose.y, pose.w, pose.h, cornerR)
    ctx.clip()

    if (!ready) {
      this.drawSlidePlaceholder(ctx, pose)
      ctx.restore()
      return
    }

    // Apply "put in backwards / upside down" orientation gag (R key)
    if (slide.orientation && slide.orientation !== 'normal') {
      const cx = pose.x + pose.w / 2
      const cy = pose.y + pose.h / 2
      ctx.translate(cx, cy)
      if (slide.orientation === 'upside-down') ctx.rotate(Math.PI)
      else if (slide.orientation === 'mirrored') ctx.scale(-1, 1)
      ctx.translate(-cx, -cy)
    }

    if (useOpticalCache) {
      const cached = this.getCachedOpticalSlide(slide, Math.round(pose.w), Math.round(pose.h), settings)
      ctx.drawImage(cached, pose.x, pose.y, pose.w, pose.h)
    } else {
      const img = slide.image
      const iw = img.naturalWidth
      const ih = img.naturalHeight
      const isMaskMode = (slide.fitMode ?? settings.fitMode ?? 'mask') === 'mask'
      const scaleBase = isMaskMode
        ? Math.min(pose.w / iw, pose.h / ih) * pose.zoom
        : Math.max(pose.w / iw, pose.h / ih) * pose.zoom
      const dw = iw * scaleBase
      const dh = ih * scaleBase
      const ox = pose.x + (pose.w - dw) / 2
      const oy = pose.y + (pose.h - dh) / 2

      // Pure light-tight black slide mask / masking tape behind non-matching aspect ratios
      if (isMaskMode) {
        ctx.fillStyle = '#000000'
        ctx.fillRect(pose.x, pose.y, pose.w, pose.h)
      }

      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, ox, oy, dw, dh)
      // Draw per-slide hairs so they travel physically with the slide!
      this.ambient.drawSlideHairs(ctx, ox, oy, dw, dh, slide.seed, settings.hairs)
    }

    // Subtle soft inner optical shadow from the physical 35mm slide mount mask
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)'
    ctx.lineWidth = Math.max(2, Math.min(pose.w, pose.h) * 0.006)
    roundRect(ctx, pose.x, pose.y, pose.w, pose.h, cornerR)
    ctx.stroke()

    ctx.restore()
  }

  /**
   * Builds (once per slide / optical setting change) a pixel-accurate cached slide
   * with true radial RGB chromatic aberration, film emulsion, and per-slide hairs.
   * Zero per-frame CPU cost while displaying the slide!
   */
  private getCachedOpticalSlide(
    slide: Slide,
    w: number,
    h: number,
    settings: Settings
  ): HTMLCanvasElement {
    const cw = Math.max(2, w)
    const ch = Math.max(2, h)
    const caBucket = Math.round(settings.chromaticAberration * 50)
    const hairBucket = Math.round(settings.hairs * 20)
    const key = `${slide.id}|${cw}x${ch}|${caBucket}|${settings.emulsion}|${hairBucket}`

    if (this.cachedSlideKey === key) {
      return this.cachedSlideCanvas
    }

    const c = this.cachedSlideCanvas
    c.width = cw
    c.height = ch
    const ctx = c.getContext('2d', { willReadFrequently: true })!

    const img = slide.image
    const iw = img.naturalWidth
    const ih = img.naturalHeight
    const scaleBase = Math.max(cw / iw, ch / ih)
    const dw = iw * scaleBase
    const dh = ih * scaleBase
    const ox = (cw - dw) / 2
    const oy = (ch - dh) / 2

    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, ox, oy, dw, dh)

    // 1. Per-slide hairs stuck physically on the film plane
    this.ambient.drawSlideHairs(ctx, 0, 0, cw, ch, slide.seed, settings.hairs)

    // 2. Film emulsion color grading
    if (settings.emulsion !== 'original') {
      this.applyEmulsion(ctx, 0, 0, cw, ch, 0, settings.emulsion)
    }

    // 3. True physical pixel-level radial RGB Chromatic Aberration!
    // Samples R slightly outward and B slightly inward proportional to r^2 from lens center.
    const ca = clamp(settings.chromaticAberration, 0, 1)
    if (ca > 0.02) {
      try {
        const srcData = ctx.getImageData(0, 0, cw, ch)
        const src = srcData.data
        const outData = ctx.createImageData(cw, ch)
        const dst = outData.data
        const cx = cw * 0.5
        const cy = ch * 0.5
        const invCx = 1 / cx
        const invCy = 1 / cy
        // Max lateral shift in pixels at the outermost corners (up to ~7px at full CA)
        const maxShift = ca * Math.min(cw, ch) * 0.0095

        for (let y = 0; y < ch; y++) {
          const ny = (y - cy) * invCy
          const ny2 = ny * ny
          const rowOff = y * cw
          for (let x = 0; x < cw; x++) {
            const nx = (x - cx) * invCx
            const r2 = nx * nx + ny2 // 0 at center, ~2 at corners
            const idx = (rowOff + x) * 4

            // Center region stays 100% untouched for speed & sharpness
            if (r2 < 0.08) {
              dst[idx] = src[idx]
              dst[idx + 1] = src[idx + 1]
              dst[idx + 2] = src[idx + 2]
              dst[idx + 3] = 255
              continue
            }

            const factor = (r2 - 0.08) * maxShift
            const rx = Math.max(0, Math.min(cw - 1, Math.round(x - nx * factor)))
            const ry = Math.max(0, Math.min(ch - 1, Math.round(y - ny * factor)))
            const bx = Math.max(0, Math.min(cw - 1, Math.round(x + nx * factor)))
            const by = Math.max(0, Math.min(ch - 1, Math.round(y + ny * factor)))

            dst[idx] = src[(ry * cw + rx) * 4] // Red shifted outward
            dst[idx + 1] = src[idx + 1] // Green anchored
            dst[idx + 2] = src[(by * cw + bx) * 4 + 2] // Blue shifted inward
            dst[idx + 3] = 255
          }
        }
        ctx.putImageData(outData, 0, 0)
      } catch {
        // Fallback if canvas is ever tainted
      }
    }

    this.cachedSlideKey = key
    return c
  }

  private drawSlidePlaceholder(ctx: CanvasRenderingContext2D, pose: SlidePose): void {
    ctx.save()
    ctx.beginPath()
    ctx.rect(pose.x, pose.y, pose.w, pose.h)
    ctx.clip()
    const g = ctx.createRadialGradient(
      pose.x + pose.w / 2,
      pose.y + pose.h / 2,
      pose.h * 0.1,
      pose.x + pose.w / 2,
      pose.y + pose.h / 2,
      pose.w * 0.7
    )
    g.addColorStop(0, '#3a2e1e')
    g.addColorStop(1, '#15100a')
    ctx.fillStyle = g
    ctx.fillRect(pose.x, pose.y, pose.w, pose.h)
    ctx.restore()
  }

  // ------------------------------------------------------------------
  // Model-specific mechanical transitions!
  // ------------------------------------------------------------------

  private drawAdvancingSlide(
    ctx: CanvasRenderingContext2D,
    time: number,
    advance: AdvanceState,
    model: ProjectorModel,
    settings: Settings,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    cornerR: number
  ): void {
    const dur = Math.max(0.25, advance.duration)
    const p = clamp((time - advance.start) / dur, 0, 1)
    const tp = model.transition

    const drawMoved = (slide: Slide | null, dx: number, dy: number, rot = 0) => {
      if (!slide) return
      const pose = this.slidePose(slide, sx + dx, sy + dy, sw, sh)
      pose.rotation = rot
      this.drawSlide(ctx, slide, pose, settings, sx, sy, sw, sh, cornerR, true, false)
    }

    if (tp.type === 'dual-dissolve') {
      // ROLLEI P3800 TWIN: True dual-lens optical cross-dissolve (zero blackout!)
      const alpha = easeInOutCubic(p)
      if (advance.from) {
        ctx.save()
        ctx.globalAlpha = 1 - alpha
        drawMoved(advance.from, 0, 0, 0)
        ctx.restore()
      }
      if (advance.to) {
        ctx.save()
        ctx.globalAlpha = alpha
        drawMoved(advance.to, 0, 0, 0)
        ctx.restore()
      }
      return
    }

    if (tp.type === 'stack-snap') {
      // KODAK STACK LOADER: Fast, snappy vertical/angled push-through!
      const dir = advance.dir
      if (p < 0.34 && advance.from) {
        const outP = easeInOutCubic(clamp(p / 0.34, 0, 1))
        drawMoved(advance.from, -dir * outP * sw * 1.2, outP * sh * 0.14, 0)
      }
      if (p > 0.44 && advance.to) {
        const inP = clamp((p - 0.44) / 0.56, 0, 1)
        const eased = easeInOutCubic(inP)
        const snapBounce =
          inP > 0.7 ? Math.sin(((inP - 0.7) / 0.3) * Math.PI * 1.5) * (1 - inP) * sw * 0.03 * -dir : 0
        drawMoved(advance.to, dir * (1 - eased) * sw * 1.2 + snapBounce, -(1 - eased) * sh * 0.12, 0)
      }
      return
    }

    if (tp.type === 'carousel-drop') {
      // KODAK CAROUSEL:
      // Phase 1 (0.00..0.38): Old slide + full bottom mount bar lift UP cleanly out of the gate.
      // Phase 2 (0.38..0.52): Empty gate (glaring lamp flash + brief shutter).
      // Phase 3 (0.52..1.00): New slide + leading mount bar DROP IN from top under gravity!
      if (p < 0.39 && advance.from) {
        const outP = easeInOutCubic(clamp(p / 0.38, 0, 1))
        drawMoved(advance.from, 0, -outP * sh * 1.48, 0)
      }
      if (p > 0.52 && advance.to) {
        const inP = clamp((p - 0.52) / 0.48, 0, 1)
        let offsetY: number
        if (inP < 0.62) {
          const t = inP / 0.62
          offsetY = -(1 - t * t) * sh * 1.48
        } else {
          const b = (inP - 0.62) / 0.38
          offsetY = -Math.abs(Math.sin(b * Math.PI * 1.5)) * (1 - b) * sh * 0.065 * tp.bounceAmplitude
        }
        const jitterX =
          inP > 0.6 ? Math.sin((inP - 0.6) * 45) * (1 - inP) * sw * 0.006 * tp.jitter : 0
        drawMoved(advance.to, jitterX, offsetY, 0)
      }
      return
    }

    if (tp.type === 'rotary-swing') {
      // BRAUN PAXIMAT ROTARY:
      const dir = advance.dir
      if (p < 0.39 && advance.from) {
        const outP = easeInOutCubic(clamp(p / 0.38, 0, 1))
        drawMoved(
          advance.from,
          -dir * outP * sw * 1.48,
          -Math.sin(outP * Math.PI) * sh * 0.07,
          -dir * outP * 0.07
        )
      }
      if (p > 0.52 && advance.to) {
        const inP = clamp((p - 0.52) / 0.48, 0, 1)
        const eased = easeInOutCubic(inP)
        const overshoot =
          inP > 0.72
            ? Math.sin(((inP - 0.72) / 0.28) * Math.PI) * sw * 0.015 * tp.bounceAmplitude * -dir
            : 0
        drawMoved(
          advance.to,
          dir * (1 - eased) * sw * 1.48 + overshoot,
          Math.sin((1 - eased) * Math.PI) * sh * 0.05,
          dir * (1 - eased) * 0.06
        )
      }
      return
    }

    // LINEAR TRAY (Leitz Pradovit / Agfa Diamator / Generic 70s):
    // Phase 1 (0.00..0.38): Old slide + full trailing mount bar slide horizontally out of the gate.
    // Phase 2 (0.38..0.52): Bare lamp flash + crisp shutter cut.
    // Phase 3 (0.52..1.00): New slide + leading mount bar push in horizontally & lock cleanly.
    const dir = advance.dir
    if (p < 0.39 && advance.from) {
      const outP = easeInOutCubic(clamp(p / 0.38, 0, 1))
      drawMoved(advance.from, -dir * outP * sw * 1.48, 0, 0)
    }
    if (p > 0.52 && advance.to) {
      const inP = clamp((p - 0.52) / 0.48, 0, 1)
      const eased = easeInOutCubic(inP)
      const bounceX =
        inP > 0.72
          ? Math.sin(((inP - 0.72) / 0.28) * Math.PI * 1.5) * (1 - inP) * sw * 0.022 * tp.bounceAmplitude * -dir
          : 0
      const jitterY =
        inP > 0.7
          ? Math.sin((inP - 0.7) * 55) * (1 - inP) * sh * 0.006 * tp.jitter
          : 0
      drawMoved(advance.to, dir * (1 - eased) * sw * 1.48 + bounceX, jitterY, 0)
    }
  }

  // ------------------------------------------------------------------
  // Glaring bare-lamp halogen flash during slide change
  // ------------------------------------------------------------------

  private drawGlaringLampFlash(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    cornerR: number,
    amount: number,
    model: ProjectorModel,
    isJamLeak: boolean
  ): void {
    const cx = isJamLeak ? sx + sw * 0.12 : sx + sw / 2
    const cy = sy + sh / 2
    const rad = Math.max(sw, sh) * (isJamLeak ? 0.55 : 0.88)
    const [fr, fg, fb] = model.transition.flashColor

    ctx.save()
    roundRect(ctx, sx, sy, sw, sh, cornerR)
    ctx.clip()

    // 1. Intense additive halogen core bloom ("viel greller!")
    ctx.globalCompositeOperation = 'lighter'
    const coreA = clamp(amount * 0.62, 0, 0.92)
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad)
    core.addColorStop(0, `rgba(255, 255, 248, ${coreA.toFixed(3)})`)
    core.addColorStop(0.32, `rgba(${fr}, ${fg}, ${fb}, ${(coreA * 0.75).toFixed(3)})`)
    core.addColorStop(0.7, `rgba(${fr}, ${Math.round(fg * 0.8)}, ${Math.round(fb * 0.55)}, ${(coreA * 0.28).toFixed(3)})`)
    core.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = core
    ctx.fillRect(0, 0, w, h)

    ctx.restore()
  }

  // ------------------------------------------------------------------
  // Easter Egg: Melting celluloid slide (250W lamp overheat!)
  // ------------------------------------------------------------------

  private drawMeltingSlide(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    time: number,
    melt: number
  ): void {
    const cx = sx + sw * 0.5
    const cy = sy + sh * 0.48
    const maxR = Math.min(sw, sh) * 0.52 * melt

    ctx.save()
    ctx.beginPath()
    ctx.rect(sx, sy, sw, sh)
    ctx.clip()

    // Glowing hot orange-amber burn ring expanding from center
    const ring = ctx.createRadialGradient(cx, cy, maxR * 0.25, cx, cy, Math.max(8, maxR * 1.15))
    ring.addColorStop(0, `rgba(255, 246, 210, ${(0.88 * melt).toFixed(3)})`)
    ring.addColorStop(0.45, `rgba(210, 95, 22, ${(0.72 * melt).toFixed(3)})`)
    ring.addColorStop(0.75, `rgba(42, 16, 4, ${(0.85 * melt).toFixed(3)})`)
    ring.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = ring
    ctx.beginPath()
    ctx.arc(cx, cy, maxR * 1.15, 0, Math.PI * 2)
    ctx.fill()

    // Bubbling celluloid blisters around the hot zone
    const rng = mulberry32(9001)
    const count = Math.floor(10 + melt * 18)
    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2 + time * 0.15
      const dist = (0.2 + rng() * 0.85) * maxR
      const bx = cx + Math.cos(ang) * dist
      const by = cy + Math.sin(ang) * dist
      const br = (6 + rng() * 22) * melt * (0.85 + 0.15 * Math.sin(time * 8 + i))
      ctx.strokeStyle = `rgba(255, 196, 110, ${(0.55 * melt).toFixed(3)})`
      ctx.fillStyle = `rgba(38, 16, 6, ${(0.45 * melt).toFixed(3)})`
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(bx, by, br, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }

    ctx.restore()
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
    cornerR: number,
    light: number,
    settings: Settings,
    model: ProjectorModel
  ): void {
    const [r, g, b] = kelvinToRGB(settings.temperature)
    const cx = sx + sw / 2
    const cy = sy + sh / 2
    const rad = Math.max(sw, sh) * 0.72

    ctx.save()
    roundRect(ctx, sx, sy, sw, sh, cornerR)
    ctx.clip()

    // Warm incandescent tint, stronger toward the center.
    const tint = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad)
    const tintA = 0.2 * light
    tint.addColorStop(
      0,
      `rgba(${(r * 255).toFixed(0)}, ${(g * 255 * 0.85).toFixed(0)}, ${(b * 255 * 0.6).toFixed(0)}, ${tintA.toFixed(3)})`
    )
    tint.addColorStop(
      0.7,
      `rgba(${(r * 255).toFixed(0)}, ${(g * 255 * 0.78).toFixed(0)}, ${(b * 255 * 0.48).toFixed(0)}, ${(tintA * 0.45).toFixed(3)})`
    )
    tint.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalCompositeOperation = 'soft-light'
    ctx.fillStyle = tint
    ctx.fillRect(0, 0, w, h)

    // Brightness: screen-blend a warm halogen hotspot in the center.
    const washA = 0.08 * light * (0.6 + model.optical.lampBloom * 0.5)
    const wash = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad)
    wash.addColorStop(0, `rgba(255, 244, 222, ${washA.toFixed(3)})`)
    wash.addColorStop(1, 'rgba(255, 240, 214, 0)')
    ctx.globalCompositeOperation = 'screen'
    ctx.fillStyle = wash
    ctx.fillRect(0, 0, w, h)

    // Elliptical aspect-matched corner vignette (targets the 4 corners, never cuts a tunnel!)
    const vigAmt = clamp(settings.vignette, 0, 1)
    if (vigAmt > 0.005) {
      const spread = clamp(settings.vignetteRadius ?? 0.35, 0, 1)
      // Transform coordinate space into a unit circle matching the slide's aspect ratio:
      // edges sit at r = 1.0, corners sit at r = sqrt(2) ≈ 1.414!
      ctx.save()
      ctx.translate(cx, cy)
      ctx.scale(sw * 0.5, sh * 0.5)
      // innerR: at spread=0 -> starts at 0.92 (ONLY the 4 corners!); at spread=1 -> starts at 0.45
      const innerR = 0.94 - spread * 0.5
      const outerR = 1.46 - spread * 0.14
      const vig = ctx.createRadialGradient(0, 0, innerR, 0, 0, outerR)
      vig.addColorStop(0, 'rgba(0,0,0,0)')
      vig.addColorStop(0.55, `rgba(10, 6, 2, ${(0.24 * vigAmt).toFixed(3)})`)
      vig.addColorStop(0.84, `rgba(4, 2, 1, ${(0.68 * vigAmt).toFixed(3)})`)
      vig.addColorStop(1, `rgba(0, 0, 0, ${(0.95 * vigAmt).toFixed(3)})`)
      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = vig
      ctx.fillRect(-1.1, -1.1, 2.2, 2.2)
      ctx.restore()
    }
    ctx.restore()
  }

  // ------------------------------------------------------------------
  // 1970s Film Emulsion Color Profiles (Kodachrome / Agfachrome / Ektachrome)
  // ------------------------------------------------------------------

  private applyEmulsion(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    cornerR: number,
    emulsion: Settings['emulsion']
  ): void {
    ctx.save()
    roundRect(ctx, sx, sy, sw, sh, cornerR)
    ctx.clip()

    if (emulsion === 'kodachrome') {
      // Rich warm reds/golds, deep punchy shadows
      ctx.globalCompositeOperation = 'soft-light'
      ctx.fillStyle = 'rgba(218, 128, 54, 0.22)'
      ctx.fillRect(sx, sy, sw, sh)
      ctx.globalCompositeOperation = 'multiply'
      ctx.fillStyle = 'rgba(255, 244, 224, 0.94)'
      ctx.fillRect(sx, sy, sw, sh)
    } else if (emulsion === 'agfachrome') {
      // Soft creamy German 1970s pastel warmth
      ctx.globalCompositeOperation = 'screen'
      ctx.fillStyle = 'rgba(42, 30, 18, 0.22)'
      ctx.fillRect(sx, sy, sw, sh)
      ctx.globalCompositeOperation = 'soft-light'
      ctx.fillStyle = 'rgba(235, 195, 138, 0.24)'
      ctx.fillRect(sx, sy, sw, sh)
    } else if (emulsion === 'ektachrome') {
      // Cooler cyan-blue shadows & crisp slide contrast
      ctx.globalCompositeOperation = 'soft-light'
      ctx.fillStyle = 'rgba(54, 122, 178, 0.24)'
      ctx.fillRect(sx, sy, sw, sh)
      ctx.globalCompositeOperation = 'overlay'
      ctx.fillStyle = 'rgba(130, 145, 165, 0.12)'
      ctx.fillRect(sx, sy, sw, sh)
    }

    ctx.restore()
  }

  // ------------------------------------------------------------------
  // End-of-Tray: Glaring Empty White Halogen Wall
  // ------------------------------------------------------------------

  private drawEndOfTrayWall(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    cornerR: number,
    settings: Settings,
    light: number
  ): void {
    const cx = sx + sw / 2
    const cy = sy + sh / 2
    const [kr, kg, kb] = kelvinToRGB(settings.temperature)

    ctx.save()
    roundRect(ctx, sx, sy, sw, sh, cornerR)
    ctx.clip()

    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(sw, sh) * 0.55)
    grad.addColorStop(0, `rgba(255, 253, 245, ${clamp(0.95 * light, 0.4, 1).toFixed(3)})`)
    grad.addColorStop(
      0.55,
      `rgba(${Math.round(kr * 255)}, ${Math.round(kg * 252)}, ${Math.round(kb * 238)}, ${clamp(0.9 * light, 0.35, 1).toFixed(3)})`
    )
    grad.addColorStop(
      1,
      `rgba(${Math.round(kr * 220)}, ${Math.round(kg * 204)}, ${Math.round(kb * 175)}, ${clamp(0.75 * light, 0.3, 1).toFixed(3)})`
    )
    ctx.fillStyle = grad
    ctx.fillRect(sx, sy, sw, sh)

    // Subtle vintage text watermark at bottom of the empty light cone
    ctx.fillStyle = 'rgba(40, 28, 16, 0.42)'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '700 12px "SF Mono", ui-monospace, monospace'
    ctx.fillText('END OF TRAY · PRESS SPACE TO RESTART', cx, sy + sh - 26)
    ctx.restore()
  }

  // ------------------------------------------------------------------
  // Optional Projection Screen / Perlwand Texture
  // ------------------------------------------------------------------

  private drawScreenTexture(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    cornerR: number,
    amount: number
  ): void {
    if (!this.screenPattern) return
    ctx.save()
    roundRect(ctx, sx, sy, sw, sh, cornerR)
    ctx.clip()
    ctx.globalCompositeOperation = 'soft-light'
    ctx.globalAlpha = clamp(amount, 0, 1) * 0.38
    ctx.fillStyle = this.screenPattern
    ctx.fillRect(sx, sy, sw, sh)
    ctx.restore()
  }

  // ------------------------------------------------------------------
  // Optical effects (true radial RGB chromatic aberration, focus wobble, edge leak)
  // ------------------------------------------------------------------

  private applyOptical(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    cornerR: number,
    time: number,
    settings: Settings,
    model: ProjectorModel,
    light: number,
    extraBlur: number
  ): void {
    // Chromatic aberration is now computed pixel-accurately inside `getCachedOpticalSlide()`
    // (0ms per frame instead of 60fps software compositing!).

    // --- Fast low-CPU focus wobble (downsampled 35% canvas blend instead of 4K ctx.filter blur!) ---
    const osc = smoothNoise1D(4242, time, WOBBLE_PERIOD)
    const wobbleAmt = settings.wobble > 0.01 ? Math.abs((osc - 0.5) * 2 * settings.wobble) : 0
    const softMix = clamp(wobbleAmt * 0.35 + extraBlur * 0.25, 0, 0.72)
    if (softMix > 0.04) {
      const cw = this.caCanvas.width
      const ch = this.caCanvas.height
      const cctx = this.caCanvas.getContext('2d')!
      cctx.clearRect(0, 0, cw, ch)
      cctx.imageSmoothingEnabled = true
      cctx.drawImage(this.offscreen, 0, 0, cw, ch)

      ctx.save()
      roundRect(ctx, sx, sy, sw, sh, cornerR)
      ctx.clip()
      ctx.globalAlpha = softMix
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(this.caCanvas, 0, 0, w, h)
      ctx.restore()
      ctx.globalAlpha = 1
    }

    // --- Warm edge light-leak glow along the frame ---
    const leakA = 0.06 * light * model.optical.lampBloom * (0.75 + 0.25 * Math.sin(time * 0.4))
    if (leakA > 0.005) {
      const [r, g] = kelvinToRGB(settings.temperature)
      ctx.save()
      roundRect(ctx, sx, sy, sw, sh, cornerR)
      ctx.clip()
      ctx.globalCompositeOperation = 'screen'
      const band = Math.min(sw, sh) * 0.055
      const edges: Array<[number, number, number, number]> = [
        [sx, sy, sw, band],
        [sx, sy + sh - band, sw, band],
        [sx, sy, band, sh],
        [sx + sw - band, sy, band, sh]
      ]
      for (const [ex, ey, ew, eh] of edges) {
        const horizontal = ew > eh
        const grad = horizontal
          ? ctx.createLinearGradient(0, ey, 0, ey + eh)
          : ctx.createLinearGradient(ex, 0, ex + ew, 0)
        if (horizontal) {
          const fromTop = ey < sy + sh / 2
          grad.addColorStop(
            fromTop ? 0 : 1,
            `rgba(255, ${(g * 255).toFixed(0)}, ${(r * 150).toFixed(0)}, ${leakA.toFixed(3)})`
          )
          grad.addColorStop(fromTop ? 1 : 0, 'rgba(255, 200, 120, 0)')
        } else {
          const fromLeft = ex < sx + sw / 2
          grad.addColorStop(
            fromLeft ? 0 : 1,
            `rgba(255, ${(g * 255).toFixed(0)}, ${(r * 150).toFixed(0)}, ${leakA.toFixed(3)})`
          )
          grad.addColorStop(fromLeft ? 1 : 0, 'rgba(255, 200, 120, 0)')
        }
        ctx.fillStyle = grad
        ctx.fillRect(ex, ey, ew, eh)
      }
      ctx.restore()
    }
  }

  // ------------------------------------------------------------------
  // Fine 35mm Film Grain (tiled CanvasPattern at true fine pixel scale!)
  // ------------------------------------------------------------------

  private drawGrain(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    cornerR: number,
    time: number,
    settings: Settings
  ): void {
    const idx = Math.floor(time / GRAIN_PERIOD)
    const pattern = this.noise.patternAt(ctx, idx)
    if (!pattern) return

    const scale = 0.75 + clamp(settings.grainSize, 0, 1) * 1.1
    const offsetX = (idx * 97) % 256
    const offsetY = (idx * 151) % 256

    if (typeof DOMMatrix !== 'undefined' && typeof pattern.setTransform === 'function') {
      pattern.setTransform(new DOMMatrix().translate(offsetX, offsetY).scale(scale, scale))
    }

    ctx.save()
    roundRect(ctx, sx, sy, sw, sh, cornerR)
    ctx.clip()
    ctx.globalCompositeOperation = 'overlay'
    ctx.globalAlpha = clamp(settings.grain, 0, 1) * 0.34
    ctx.fillStyle = pattern
    ctx.fillRect(sx, sy, sw, sh)
    ctx.restore()
  }

  // ------------------------------------------------------------------
  // Frame style (Pure Beamer Black with classic rounded 35mm slide mask!)
  // ------------------------------------------------------------------

  private drawFrame(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    cornerR: number,
    settings: Settings
  ): void {
    if (settings.frameStyle === 'none') return

    if (settings.frameStyle === 'black') {
      // Pure #000000 surround with crisp rounded 35mm slide mount cutout (ideal for Beamer / TV)
      ctx.save()
      ctx.fillStyle = '#000000'
      ctx.beginPath()
      ctx.rect(0, 0, w, h)
      roundRectPath(ctx, sx, sy, sw, sh, cornerR)
      ctx.fill('evenodd')

      // Soft optical feather right on the rounded 35mm slide mount edge
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)'
      ctx.lineWidth = Math.max(4, Math.min(sw, sh) * 0.01)
      roundRect(ctx, sx, sy, sw, sh, cornerR)
      ctx.stroke()
      ctx.restore()
      return
    }

    // Optional vintage wooden bezel with rounded inner slide aperture.
    ctx.save()
    const woodOuter = '#4a3421'
    const woodInner = '#2c1e10'
    const grad = ctx.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, woodOuter)
    grad.addColorStop(0.5, '#5a4128')
    grad.addColorStop(1, woodInner)
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.rect(0, 0, w, h)
    roundRectPath(ctx, sx, sy, sw, sh, cornerR)
    ctx.fill('evenodd')

    ctx.strokeStyle = 'rgba(255, 220, 170, 0.14)'
    ctx.lineWidth = 1.5
    roundRect(ctx, sx - 1, sy - 1, sw + 2, sh + 2, cornerR)
    ctx.stroke()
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
    const rw = Math.min(w * 0.72, base * 0.62)
    const rh = Math.min(h * 0.44, base * 0.38)
    ctx.strokeStyle = `rgba(255, 215, 160, ${(0.22 + pulse * 0.18).toFixed(3)})`
    ctx.lineWidth = 2
    ctx.setLineDash([10, 8])
    roundRect(ctx, cx - rw / 2, cy - rh / 2 - base * 0.03, rw, rh, 14)
    ctx.stroke()
    ctx.setLineDash([])

    // Retro slide frame icon
    const ix = cx
    const iy = cy - rh * 0.12 - base * 0.03
    const is = base * 0.075
    ctx.strokeStyle = `rgba(255, 225, 180, ${(0.55 + pulse * 0.2).toFixed(3)})`
    ctx.lineWidth = Math.max(2, base * 0.005)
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

    ctx.fillStyle = `rgba(230, 222, 206, ${(0.82 + pulse * 0.15).toFixed(3)})`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `700 ${Math.max(15, base * 0.026)}px "SF Mono", ui-monospace, monospace`
    ctx.fillText('DROP SLIDES HERE OR CLICK TO LOAD', cx, cy + rh * 0.28)
    ctx.fillStyle = 'rgba(180, 170, 152, 0.56)'
    ctx.font = `400 ${Math.max(11, base * 0.017)}px "SF Mono", ui-monospace, monospace`
    ctx.fillText(
      'DRAG & DROP · LOCAL FILES · OR CLICK RANDOM TRAY BELOW',
      cx,
      cy + rh * 0.28 + Math.max(24, base * 0.04)
    )
    ctx.restore()
  }
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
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

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath()
  roundRectPath(ctx, x, y, w, h, r)
}

/** Generate a subtle 64x64 woven Perlwand / projection screen texture tile. */
function createScreenTextureTile(): HTMLCanvasElement {
  const size = 64
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(size, size)
  const d = img.data
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4
      // Fine cross-hatch screen weave + micro glass-bead shimmer
      const weave = ((x % 2 === 0 ? 1 : -1) + (y % 2 === 0 ? 1 : -1)) * 7
      const bead = (Math.random() - 0.5) * 28
      const v = clamp(Math.round(128 + weave + bead), 0, 255)
      d[idx] = v
      d[idx + 1] = v
      d[idx + 2] = v
      d[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return c
}
