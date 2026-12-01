// diashow — minimal zero-dependency QR Code generator (Byte mode, ECC Level L, Versions 1–6).
// Generates scannable SVG QR codes for local LAN Phone Remote & Guest Upload URLs.

// Version capacities (Byte mode, ECC-L): V1=17, V2=32, V3=53, V4=78, V5=106, V6=134
const VERSION_SPEC = [
  null,
  { size: 21, totalCodewords: 26, ecCodewords: 7, dataCodewords: 19, blocks: 1, align: [] },
  { size: 25, totalCodewords: 44, ecCodewords: 10, dataCodewords: 34, blocks: 1, align: [6, 18] },
  { size: 29, totalCodewords: 70, ecCodewords: 15, dataCodewords: 55, blocks: 1, align: [6, 22] },
  { size: 33, totalCodewords: 100, ecCodewords: 20, dataCodewords: 80, blocks: 1, align: [6, 26] },
  { size: 37, totalCodewords: 134, ecCodewords: 26, dataCodewords: 108, blocks: 1, align: [6, 30] },
  { size: 41, totalCodewords: 172, ecCodewords: 18, dataCodewords: 136, blocks: 2, align: [6, 34] }
] as const

// GF(256) with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
const GF_EXP = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)
{
  let x = 1
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]
}

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0
  return GF_EXP[GF_LOG[a] + GF_LOG[b]]
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1])
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1)
    const factor = GF_EXP[i]
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]
      next[j + 1] ^= gfMul(poly[j], factor)
    }
    poly = next
  }
  return poly
}

function rsRemainder(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount)
  const res = new Uint8Array(ecCount)
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ res[0]
    res.copyWithin(0, 1)
    res[ecCount - 1] = 0
    for (let j = 0; j < ecCount; j++) {
      res[j] ^= gfMul(gen[j + 1], factor)
    }
  }
  return res
}

function encodeBits(bytes: Uint8Array, dataCodewords: number): Uint8Array {
  const bits: number[] = []
  const push = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1)
  }
  // Mode indicator: 0100 (Byte)
  push(0b0100, 4)
  // Character count indicator (8 bits for V1-V9)
  push(bytes.length, 8)
  for (const b of bytes) push(b, 8)

  const maxBits = dataCodewords * 8
  const term = Math.min(4, maxBits - bits.length)
  for (let i = 0; i < term; i++) bits.push(0)
  while (bits.length % 8 !== 0) bits.push(0)

  const out = new Uint8Array(dataCodewords)
  for (let i = 0; i < bits.length / 8; i++) {
    let v = 0
    for (let b = 0; b < 8; b++) v = (v << 1) | bits[i * 8 + b]
    out[i] = v
  }
  const padBytes = [0xec, 0x11]
  let p = 0
  for (let i = bits.length / 8; i < dataCodewords; i++) {
    out[i] = padBytes[p++ & 1]
  }
  return out
}

export interface QrMatrix {
  size: number
  modules: boolean[][]
}

export function generateQrMatrix(text: string): QrMatrix {
  const bytes = new TextEncoder().encode(text)
  let version = 1
  while (version <= 6) {
    const spec = VERSION_SPEC[version]!
    if (bytes.length <= spec.dataCodewords - 2) break
    version++
  }
  if (version > 6) {
    throw new Error('QR payload exceeds max supported length (134 bytes)')
  }

  const spec = VERSION_SPEC[version]!
  const size = spec.size
  const data = encodeBits(bytes, spec.dataCodewords)

  // Split into blocks & interleave (V1-V5 have 1 block, V6 has 2 equal blocks)
  const blockLen = spec.dataCodewords / spec.blocks
  const dataBlocks: Uint8Array[] = []
  const ecBlocks: Uint8Array[] = []
  for (let b = 0; b < spec.blocks; b++) {
    const slice = data.subarray(b * blockLen, (b + 1) * blockLen)
    dataBlocks.push(slice)
    ecBlocks.push(rsRemainder(slice, spec.ecCodewords))
  }

  const codewords: number[] = []
  for (let i = 0; i < blockLen; i++) {
    for (let b = 0; b < spec.blocks; b++) codewords.push(dataBlocks[b][i])
  }
  for (let i = 0; i < spec.ecCodewords; i++) {
    for (let b = 0; b < spec.blocks; b++) codewords.push(ecBlocks[b][i])
  }

  const modules: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false))
  const isFunction: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false))

  const setFunc = (r: number, c: number, dark: boolean) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return
    modules[r][c] = dark
    isFunction[r][c] = true
  }

  // Finder patterns + separators
  const drawFinder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr
        const c = c0 + dc
        if (r < 0 || c < 0 || r >= size || c >= size) continue
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4
        setFunc(r, c, inOuter && (onBorder || inCenter))
      }
    }
  }
  drawFinder(0, 0)
  drawFinder(0, size - 7)
  drawFinder(size - 7, 0)

  // Alignment patterns
  const align = spec.align
  for (const ar of align) {
    for (const ac of align) {
      if (isFunction[ar][ac]) continue
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1
          setFunc(ar + dr, ac + dc, dark)
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    if (!isFunction[6][i]) setFunc(6, i, i % 2 === 0)
    if (!isFunction[i][6]) setFunc(i, 6, i % 2 === 0)
  }

  // Reserve format info areas + dark module
  for (let i = 0; i <= 8; i++) {
    if (!isFunction[8][i]) setFunc(8, i, false)
    if (!isFunction[i][8]) setFunc(i, 8, false)
  }
  for (let i = size - 8; i < size; i++) {
    if (!isFunction[8][i]) setFunc(8, i, false)
    if (!isFunction[i][8]) setFunc(i, 8, false)
  }
  setFunc(size - 8, 8, true)

  // Place data bits in upward/downward zigzag
  let bitIdx = 0
  const totalBits = codewords.length * 8
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    const upward = ((right + 1) & 2) === 0
    for (let vert = 0; vert < size; vert++) {
      const r = upward ? size - 1 - vert : vert
      for (let j = 0; j < 2; j++) {
        const c = right - j
        if (isFunction[r][c]) continue
        let dark = false
        if (bitIdx < totalBits) {
          dark = ((codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) !== 0
          bitIdx++
        }
        // Apply mask 0: (r + c) % 2 === 0
        modules[r][c] = dark !== ((r + c) % 2 === 0)
      }
    }
  }

  // Format bits for ECC Level L (01) + Mask 0 (000) -> 15-bit BCH + XOR 0x5412 = 0x77C4
  const formatBits = 0x77c4
  for (let i = 0; i <= 5; i++) modules[8][i] = ((formatBits >>> (14 - i)) & 1) !== 0
  modules[8][7] = ((formatBits >>> 8) & 1) !== 0
  modules[8][8] = ((formatBits >>> 7) & 1) !== 0
  modules[7][8] = ((formatBits >>> 6) & 1) !== 0
  for (let i = 9; i < 15; i++) modules[14 - i][8] = ((formatBits >>> (14 - i)) & 1) !== 0

  for (let i = 0; i < 8; i++) modules[8][size - 1 - i] = ((formatBits >>> i) & 1) !== 0
  for (let i = 8; i < 15; i++) modules[size - 15 + i][8] = ((formatBits >>> i) & 1) !== 0

  return { size, modules }
}

/** Render a crisp, scannable inline SVG string for any URL. */
export function renderQrSvg(text: string, pixelSize = 180): string {
  const { size, modules } = generateQrMatrix(text)
  const quiet = 3
  const viewSize = size + quiet * 2
  const rects: string[] = []
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) {
        rects.push(`<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`)
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize}" width="${pixelSize}" height="${pixelSize}" shape-rendering="crispEdges" role="img" aria-label="QR code for ${text.replace(/"/g, '&quot;')}"><rect width="${viewSize}" height="${viewSize}" fill="#f6efe2"/><g fill="#16110c">${rects.join('')}</g></svg>`
}
