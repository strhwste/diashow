// diashow — small math/noise helpers shared by the renderer.

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

/** Deterministic PRNG (mulberry32). Returns a function producing [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Cheap smooth 1D value noise: given an index and a time, blends between two
 * hash-derived values with a cosine ease. Periodic in `time` with period `period`.
 */
export function smoothNoise1D(seed: number, time: number, period: number): number {
  const phase = (time / period) * Math.PI * 2
  const i = Math.floor(time / period)
  const a = hash01(seed + i * 37)
  const b = hash01(seed + (i + 1) * 37)
  const t = 0.5 - 0.5 * Math.cos(phase)
  return a + (b - a) * t
}

/** Hash an integer to [0, 1) deterministically. */
export function hash01(n: number): number {
  let h = (n ^ 0x9e3779b9) | 0
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

