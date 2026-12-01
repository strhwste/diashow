// diashow — settings
//
// The single source of truth for every user-tunable option, persisted to
// localStorage and synced across projector/presenter views.

import { projectorRegistry } from '../projectors/registry'

export type OrderMode = 'filename' | 'shuffle' | 'reverse'
export type FrameStyle = 'bezel' | 'black' | 'none'
export type AspectMode = '4:3' | '16:9' | 'square'
export type FitMode = 'mask' | 'cover'
export type FilmEmulsion = 'original' | 'kodachrome' | 'agfachrome' | 'ektachrome'
export type EndOfTrayMode = 'loop' | 'white-wall'
export type PresetName = string

const SETTINGS_STORAGE_KEY = 'diashow.settings.v2'

export interface Settings {
  /** Projector model ID from projectorRegistry (e.g. 'valenta', 'ektalite', 'giga', 'paximat', 'generic'). */
  preset: PresetName
  /** Color temperature of the lamp, Kelvin. 2600–3600 (incandescent). */
  temperature: number
  /** Overall lamp brightness, 0.3–1.2. */
  brightness: number
  /** Film grain amount, 0–1. */
  grain: number
  /** Grain size (fine 35mm grain scale), 0–1. */
  grainSize: number
  /** Dust mote amount, 0–1. */
  dust: number
  /** Hair strand amount, 0–1. */
  hairs: number
  /** Focus wobble (subtle blur oscillation), 0–1. */
  wobble: number
  /** Temporal luminance flicker, 0–1. */
  flicker: number
  /** Optical lens vignette darkening towards corners, 0–1. */
  vignette: number
  /** Vignette corner tightness / spread, 0–1 (0 = tight corners only, 1 = wide lens falloff). */
  vignetteRadius: number
  /** Optical lens chromatic aberration (RGB edge fringing), 0–1. */
  chromaticAberration: number
  /** Optional 1970s slide film color profile (Kodachrome / Agfachrome / Ektachrome / Original). */
  emulsion: FilmEmulsion
  /** Subtle projection screen / Perlwand texture intensity, 0–1 (0 = off for real walls). */
  screenTexture: number
  /** Behavior when reaching the end of the magazine: loop or empty bright halogen wall. */
  endOfTray: EndOfTrayMode
  /** Seconds between slide advances. 2–20. */
  advanceInterval: number
  /** Slide ordering. */
  order: OrderMode
  /** Projector frame around the slide. */
  frameStyle: FrameStyle
  /** Slide aspect ratio. */
  aspect: AspectMode
  /** How non-matching aspect ratios are handled: 'mask' (black slide mount tape, no crop) or 'cover' (fill & crop). */
  fitMode: FitMode
  /** Master audio volume, 0–1. */
  volume: number
  /** Independent fan & transformer hum volume, 0–1. */
  fanVolume: number
  /** Independent slide-advance mechanical clunk/ratchet volume, 0–1. */
  advanceVolume: number
  /** Master mute. */
  muted: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  preset: 'valenta',
  temperature: 3250,
  brightness: 0.96,
  grain: 0.28,
  grainSize: 0.25,
  dust: 0.35,
  hairs: 0.25,
  wobble: 0.18,
  flicker: 0.2,
  vignette: 0.68,
  vignetteRadius: 0.35,
  chromaticAberration: 0.52,
  emulsion: 'kodachrome',
  screenTexture: 0.25,
  endOfTray: 'white-wall',
  advanceInterval: 6,
  order: 'filename',
  frameStyle: 'black',
  aspect: '4:3',
  fitMode: 'mask',
  volume: 0.8,
  fanVolume: 0.55,
  advanceVolume: 0.85,
  muted: false
}

/** Apply a projector model's optical defaults onto a Settings object. */
export function applyProjectorPreset(settings: Settings, presetId: string): Settings {
  const model = projectorRegistry.get(presetId)
  return {
    ...settings,
    preset: model.id,
    temperature: model.optical.temperature,
    brightness: model.optical.brightness,
    grain: model.optical.grain,
    grainSize: model.optical.grainSize,
    dust: model.optical.dust,
    hairs: model.optical.hairs,
    wobble: model.optical.wobble,
    flicker: model.optical.flicker,
    vignette: model.optical.vignette,
    chromaticAberration: model.optical.chromaticAberration
  }
}

export function loadSettings(): Settings {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_SETTINGS }
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const parsed = JSON.parse(raw) as Partial<Settings>
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      preset: typeof parsed.preset === 'string' && projectorRegistry.has(parsed.preset)
        ? parsed.preset
        : DEFAULT_SETTINGS.preset
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings: Settings): void {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Approximate incandescent RGB tint for a blackbody temperature in Kelvin.
 * Based on Tanner Helland's approximation, clamped to the projector range.
 * Returns normalized [r, g, b] in 0–1.
 */
export function kelvinToRGB(kelvin: number): [number, number, number] {
  const t = Math.max(1000, Math.min(4000, kelvin)) / 100
  let r: number
  let g: number
  let b: number
  if (t <= 66) {
    r = 255
    g = 99.47 * Math.log(t) - 161.12
    b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04
  } else {
    r = 329.7 * Math.pow(t - 60, -0.1332)
    g = 288.12 * Math.pow(t - 60, -0.0755)
    b = 255
  }
  const clamp255 = (v: number) => Math.max(0, Math.min(255, v)) / 255
  return [clamp255(r), clamp255(g), clamp255(b)]
}
