import { describe, expect, it } from 'vitest'
import { generateQrMatrix, renderQrSvg } from '../src/lib/qr'

describe('Zero-dependency QR Code generator', () => {
  it('generates a valid QR matrix with finder patterns for a LAN remote URL', () => {
    const url = 'http://192.168.178.42:4173/diashow/?mode=remote'
    const qr = generateQrMatrix(url)

    expect(qr.size).toBeGreaterThanOrEqual(29)
    expect(qr.modules.length).toBe(qr.size)
    expect(qr.modules[0].length).toBe(qr.size)

    // Top-left finder pattern center (3x3 dark block at [2..4][2..4])
    expect(qr.modules[0][0]).toBe(true)
    expect(qr.modules[3][3]).toBe(true)
    // Top-right finder pattern
    expect(qr.modules[0][qr.size - 1]).toBe(true)
    // Bottom-left finder pattern
    expect(qr.modules[qr.size - 1][0]).toBe(true)
  })

  it('renders a crisp inline SVG with viewBox and dark modules', () => {
    const svg = renderQrSvg('http://192.168.1.10:5173/diashow/?mode=remote', 180)
    expect(svg.startsWith('<svg ')).toBe(true)
    expect(svg).toContain('width="180"')
    expect(svg).toContain('<rect ')
  })
})
