import { describe, expect, it } from 'vitest'
import { projectorRegistry } from '../src/projectors/registry'
import { applyProjectorPreset, DEFAULT_SETTINGS, kelvinToRGB } from '../src/lib/settings'

describe('ProjectorRegistry', () => {
  it('provides built-in linear, carousel, and rotary projector models', () => {
    const models = projectorRegistry.list()
    expect(models.length).toBeGreaterThanOrEqual(5)

    const mechanisms = new Set(models.map((m) => m.mechanism))
    expect(mechanisms.has('linear')).toBe(true)
    expect(mechanisms.has('carousel')).toBe(true)
    expect(mechanisms.has('rotary')).toBe(true)
  })

  it('gives distinct glaring transition profiles to Kodak Carousel vs Leitz Valenta', () => {
    const kodak = projectorRegistry.get('ektalite')
    const leitz = projectorRegistry.get('valenta')

    expect(kodak.transition.type).toBe('carousel-drop')
    expect(leitz.transition.type).toBe('linear-slide')
    expect(kodak.transition.flashIntensity).toBeGreaterThan(1.0)
    expect(leitz.transition.flashIntensity).toBeGreaterThan(1.0)
    expect(kodak.acoustics.clunkStyle).toBe('carousel-drop')
    expect(leitz.acoustics.clunkStyle).toBe('linear-push')
  })

  it('supports importing and removing custom projector models from JSON', () => {
    const customJson = JSON.stringify({
      id: 'rollei-p350',
      name: 'Rollei P350 Autofokus',
      manufacturer: 'Rollei Braunschweig',
      year: 1973,
      mechanism: 'linear',
      transition: { flashIntensity: 1.45 }
    })

    const added = projectorRegistry.importJson(customJson)
    expect(added.id).toBe('rollei-p350')
    expect(added.custom).toBe(true)
    expect(projectorRegistry.has('rollei-p350')).toBe(true)
    expect(projectorRegistry.get('rollei-p350').transition.flashIntensity).toBe(1.45)

    expect(projectorRegistry.removeCustom('rollei-p350')).toBe(true)
    expect(projectorRegistry.has('rollei-p350')).toBe(false)
  })

  it('applies projector preset defaults while preserving independent audio volumes', () => {
    const custom = { ...DEFAULT_SETTINGS, fanVolume: 0.2, advanceVolume: 0.95 }
    const next = applyProjectorPreset(custom, 'giga')
    expect(next.preset).toBe('giga')
    expect(next.temperature).toBe(projectorRegistry.get('giga').optical.temperature)
    expect(next.fanVolume).toBe(0.2)
    expect(next.advanceVolume).toBe(0.95)
  })

  it('computes warm incandescent RGB values for Kelvin temperatures', () => {
    const [r, g, b] = kelvinToRGB(2800)
    expect(r).toBeCloseTo(1, 2)
    expect(g).toBeGreaterThan(0.5)
    expect(g).toBeLessThan(0.85)
    expect(b).toBeLessThan(g)
  })
})
