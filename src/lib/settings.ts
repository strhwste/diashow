// diashow — settings
//
// The single source of truth for every user-tunable option. Stage 4 (settings
// drawer + presets) will bind UI controls to this object and persist it to
// localStorage; Stage 3 (audio) will consume `volume`/`muted`. Keep the shape
// stable — later stages depend on it.

export type OrderMode = 'filename' | 'shuffle'
export type FrameStyle = 'bezel' | 'black' | 'none'
export type AspectMode = '4:3' | '16:9' | 'square'
export type PresetName = 'valenta' | 'giga' | 'ektalite' | 'generic'

/**
 * Full settings shape. Numeric ranges are documented so the Stage 4 UI can
 * build sliders with the right bounds.
 */
export interface Settings {
  /** Projector preset ("box"). Stage 4: presets set defaults for the fields below. */
  preset: PresetName
  /** Color temperature of the lamp, Kelvin. 2700–3400 (incandescent). */
  temperature: number
  /** Overall lamp brightness, 0–1. */
  brightness: number
  /** Film grain amount, 0–1. */
  grain: number
  /** Grain size (pixel block scale), 0–1 (mapped to 1–3 px). */
  grainSize: number
  /** Dust mote amount, 0–1. */
  dust: number
  /** Hair strand amount, 0–1. */
  hairs: number
  /** Focus wobble (subtle blur oscillation), 0–1. */
  wobble: number
  /** Temporal luminance flicker, 0–1. */
  flicker: number
  /** Seconds between slide advances. 2–20. */
  advanceInterval: number
  /** Slide ordering. */
  order: OrderMode
  /** Projector frame around the slide. */
  frameStyle: FrameStyle
  /** Slide aspect ratio. */
  aspect: AspectMode
  /** Master audio volume, 0–1. (Stage 3) */
  volume: number
  /** Mute. (Stage 3) */
  muted: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  preset: 'generic',
  temperature: 3000,
  brightness: 0.85,
  grain: 0.5,
  grainSize: 0.4,
  dust: 0.6,
  hairs: 0.5,
  wobble: 0.5,
  flicker: 0.4,
  advanceInterval: 5,
  order: 'filename',
  frameStyle: 'bezel',
  aspect: '4:3',
  volume: 0.7,
  muted: false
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
