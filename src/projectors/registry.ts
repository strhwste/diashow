// diashow — projector model registry (built-in + custom user models).

import { BUILTIN_PROJECTORS } from './models'
import type { ProjectorModel } from './types'

const CUSTOM_MODELS_KEY = 'diashow.customProjectors.v1'

class ProjectorRegistry {
  private models = new Map<string, ProjectorModel>()

  constructor() {
    for (const m of BUILTIN_PROJECTORS) {
      this.models.set(m.id, m)
    }
    this.loadCustomModels()
  }

  list(): ProjectorModel[] {
    return Array.from(this.models.values())
  }

  get(id: string): ProjectorModel {
    return this.models.get(id) ?? this.models.get('generic') ?? BUILTIN_PROJECTORS[0]
  }

  has(id: string): boolean {
    return this.models.has(id)
  }

  register(model: ProjectorModel, persist = true): void {
    const clean: ProjectorModel = {
      ...model,
      id: model.id.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-') || `custom-${Date.now()}`,
      custom: !BUILTIN_PROJECTORS.some((b) => b.id === model.id)
    }
    this.models.set(clean.id, clean)
    if (persist && clean.custom) this.saveCustomModels()
  }

  removeCustom(id: string): boolean {
    const existing = this.models.get(id)
    if (!existing || !existing.custom) return false
    this.models.delete(id)
    this.saveCustomModels()
    return true
  }

  /** Parse and register a custom projector model from JSON string. */
  importJson(jsonText: string): ProjectorModel {
    const raw = JSON.parse(jsonText) as Partial<ProjectorModel>
    if (!raw || typeof raw !== 'object' || !raw.name) {
      throw new Error('Ungültiges Projektor-Modell (Feld "name" fehlt).')
    }
    const base = this.get('generic')
    const merged: ProjectorModel = {
      id: raw.id || raw.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name: String(raw.name),
      manufacturer: String(raw.manufacturer || 'Eigenbau'),
      year: typeof raw.year === 'number' ? raw.year : 1975,
      mechanism: raw.mechanism === 'carousel' || raw.mechanism === 'rotary' ? raw.mechanism : 'linear',
      mechanismLabel: String(raw.mechanismLabel || (raw.mechanism === 'carousel' ? 'Karussell' : 'Stabmagazin')),
      tagline: String(raw.tagline || 'Benutzerdefinierter Diaprojektor'),
      optical: { ...base.optical, ...(raw.optical ?? {}) },
      transition: { ...base.transition, ...(raw.transition ?? {}) },
      acoustics: { ...base.acoustics, ...(raw.acoustics ?? {}) },
      custom: true
    }
    this.register(merged, true)
    return merged
  }

  exportJson(id: string): string {
    return JSON.stringify(this.get(id), null, 2)
  }

  private loadCustomModels(): void {
    try {
      if (typeof localStorage === 'undefined') return
      const raw = localStorage.getItem(CUSTOM_MODELS_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw)
      if (!Array.isArray(parsed)) return
      for (const item of parsed) {
        if (item && typeof item.id === 'string' && typeof item.name === 'string') {
          this.models.set(item.id, { ...item, custom: true })
        }
      }
    } catch {
      // ignore corrupted storage
    }
  }

  private saveCustomModels(): void {
    try {
      if (typeof localStorage === 'undefined') return
      const customs = this.list().filter((m) => m.custom)
      localStorage.setItem(CUSTOM_MODELS_KEY, JSON.stringify(customs))
    } catch {
      // ignore quota errors
    }
  }
}

export const projectorRegistry = new ProjectorRegistry()
export type { ProjectorModel }
