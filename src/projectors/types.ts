// diashow — extensible projector model definitions.
//
// To add a new diaprojector model in the future, add a new entry to
// BUILTIN_PROJECTORS in `src/projectors/models.ts` (or register it at runtime
// via `registerProjectorModel()`).

export type ProjectorMechanism = 'linear' | 'carousel' | 'rotary' | 'dissolve' | 'stack'

export type TransitionType = 'linear-slide' | 'carousel-drop' | 'rotary-swing' | 'dual-dissolve' | 'stack-snap'

export type ClunkStyle = 'linear-push' | 'carousel-drop' | 'rotary-snap' | 'soft-dissolve' | 'stack-clack'

export interface ProjectorOpticalDefaults {
  /** Lamp color temperature in Kelvin (2600–3600). */
  temperature: number
  /** Overall lamp brightness (0.4–1.2). */
  brightness: number
  /** Film grain intensity (0–1). */
  grain: number
  /** Film grain fineness scale (0–1, maps to fine 0.75px–1.75px grain). */
  grainSize: number
  /** Dust mote density (0–1). */
  dust: number
  /** Hair strand density (0–1). */
  hairs: number
  /** Focus wobble intensity (0–1). */
  wobble: number
  /** Temporal lamp flicker (0–1). */
  flicker: number
  /** Vignette darkness at corners (0–1). */
  vignette: number
  /** Edge chromatic aberration strength (0–1). */
  chromaticAberration: number
  /** Warm halogen lamp bloom around bright areas & frame (0–1). */
  lampBloom: number
}

export interface ProjectorTransitionProfile {
  /** Mechanical movement choreography. */
  type: TransitionType
  /** Total slide-advance duration in seconds (0.55–1.25). */
  duration: number
  /**
   * How glaring/blinding the bare halogen lamp flash is during the gate open
   * moment (0–1.5). Higher values produce a dramatic warm-white overexposure.
   */
  flashIntensity: number
  /** RGB color of the bare lamp flash [r, g, b] in 0–255. */
  flashColor: [number, number, number]
  /** How deeply the mechanical shutter cuts to black mid-change (0–1). */
  shutterBlackout: number
  /** Mechanical bounce/overshoot amplitude when the slide locks in (0–1). */
  bounceAmplitude: number
  /** Slight horizontal/vertical gate jitter on lock-in (0–1). */
  jitter: number
  /** Brief autofocus/lens settle blur right after landing (0–1). */
  focusSnap: number
}

export interface ProjectorAcousticProfile {
  /** Base transformer hum frequency in Hz (50Hz EU / 60Hz US). */
  humFreq: number
  /** Relative gain of transformer hum (0–1). */
  humLevel: number
  /** Fan noise bandpass center frequency in Hz. */
  fanCenterFreq: number
  /** Fan filter Q resonance. */
  fanQ: number
  /** Slow fan blade modulation rate in Hz. */
  fanModRate: number
  /** Relative fan loudness in this projector model (0–1). */
  fanLevel: number
  /** Slide-change mechanical sound signature. */
  clunkStyle: ClunkStyle
  /** Number of subtle ratchet clicks during advance. */
  ratchetSteps: number
  /** Motor whir duration in seconds (0 for manual/fast solenoid). */
  motorWhirDuration: number
  /** Base pitch multiplier for mechanical clunks (0.7–1.4). */
  clunkPitch: number
}

export interface ProjectorModel {
  id: string
  name: string
  manufacturer: string
  year: number
  mechanism: ProjectorMechanism
  mechanismLabel: string
  tagline: string
  optical: ProjectorOpticalDefaults
  transition: ProjectorTransitionProfile
  acoustics: ProjectorAcousticProfile
  /** True for user-imported or custom-saved projector models. */
  custom?: boolean
}
