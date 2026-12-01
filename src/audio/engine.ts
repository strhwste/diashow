// diashow — Web Audio synthesized 1970s diaprojector soundscape.
//
// Zero audio files: everything is synthesized in real time via Web Audio API.
// Features independent volume controls for:
//   - Master volume + Mute
//   - Fan & transformer hum (`fanVolume`)
//   - Mechanical slide-advance clunk/ratchet/motor (`advanceVolume`)
// Each projector model in `projectorRegistry` shapes the acoustic character.

import type { Settings } from '../lib/settings'
import { projectorRegistry } from '../projectors/registry'
import type { ProjectorModel } from '../projectors/types'

export class ProjectorAudio {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private fanBus: GainNode | null = null
  private advanceBus: GainNode | null = null
  private reverbNode: ConvolverNode | null = null
  private reverbSend: GainNode | null = null

  // Continuous hum + fan nodes
  private humOsc1: OscillatorNode | null = null
  private humOsc2: OscillatorNode | null = null
  private humGain: GainNode | null = null
  private fanFilter: BiquadFilterNode | null = null
  private fanLfo: OscillatorNode | null = null
  private fanGain: GainNode | null = null
  private noiseBuffer: AudioBuffer | null = null
  private realSlideBuffers: AudioBuffer[] = []
  private realSamplesRequested = false
  private customAdvanceBuffer: AudioBuffer | null = null

  private started = false
  private currentModelId = ''

  get hasCustomAdvanceSound(): boolean {
    return this.customAdvanceBuffer !== null
  }

  /** Load an optional real .wav/.mp3 projector click recording locally. */
  async loadCustomAdvanceSound(file: File, settings: Settings): Promise<void> {
    this.ensureStarted(settings)
    if (!this.ctx) return
    const arrayBuf = await file.arrayBuffer()
    this.customAdvanceBuffer = await this.ctx.decodeAudioData(arrayBuf)
    this.playAdvance(settings)
  }

  clearCustomAdvanceSound(): void {
    this.customAdvanceBuffer = null
  }

  /** Unlock / initialize Web Audio on the first user gesture. */
  ensureStarted(settings: Settings): void {
    if (typeof window === 'undefined') return
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return

    if (!this.ctx) {
      this.ctx = new AudioCtx()
      this.buildGraph(settings)
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume()
    }
    this.update(settings)
  }

  private buildGraph(settings: Settings): void {
    const ctx = this.ctx!
    const model = projectorRegistry.get(settings.preset)
    this.currentModelId = model.id

    // Master -> destination
    this.masterGain = ctx.createGain()
    this.masterGain.gain.value = settings.muted ? 0 : settings.volume
    this.masterGain.connect(ctx.destination)

    // Independent Fan & Hum bus
    this.fanBus = ctx.createGain()
    this.fanBus.gain.value = settings.fanVolume
    this.fanBus.connect(this.masterGain)

    // Independent Slide-Advance Mechanism bus
    this.advanceBus = ctx.createGain()
    this.advanceBus.gain.value = settings.advanceVolume
    this.advanceBus.connect(this.masterGain)

    // Subtle living-room / chassis room reverb (scaled by projector machine size!)
    this.reverbNode = ctx.createConvolver()
    this.reverbNode.buffer = this.createRoomImpulse(ctx, 0.48, 3.2)
    this.reverbSend = ctx.createGain()
    this.reverbSend.gain.value = 0.28
    this.advanceBus.connect(this.reverbSend)
    this.reverbSend.connect(this.reverbNode)
    this.reverbNode.connect(this.masterGain)

    // Pre-generate 3s white noise buffer for fan, crackle, and mechanical clunks
    const len = ctx.sampleRate * 3
    this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = this.noiseBuffer.getChannelData(0)
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1
    }

    // 1. Transformer hum (50/60 Hz fundamental + warm 2nd harmonic)
    this.humGain = ctx.createGain()
    this.humGain.gain.value = model.acoustics.humLevel * 0.12
    const humLp = ctx.createBiquadFilter()
    humLp.type = 'lowpass'
    humLp.frequency.value = 240

    this.humOsc1 = ctx.createOscillator()
    this.humOsc1.type = 'sine'
    this.humOsc1.frequency.value = model.acoustics.humFreq

    this.humOsc2 = ctx.createOscillator()
    this.humOsc2.type = 'triangle'
    this.humOsc2.frequency.value = model.acoustics.humFreq * 2
    const h2Gain = ctx.createGain()
    h2Gain.gain.value = 0.25

    this.humOsc1.connect(humLp)
    this.humOsc2.connect(h2Gain)
    h2Gain.connect(humLp)
    humLp.connect(this.humGain)
    this.humGain.connect(this.fanBus)

    this.humOsc1.start()
    this.humOsc2.start()

    // 2. Cooling fan whir (looping bandpass noise + slow LFO amplitude modulation)
    const fanSource = ctx.createBufferSource()
    fanSource.buffer = this.noiseBuffer
    fanSource.loop = true

    this.fanFilter = ctx.createBiquadFilter()
    this.fanFilter.type = 'bandpass'
    this.fanFilter.frequency.value = model.acoustics.fanCenterFreq
    this.fanFilter.Q.value = model.acoustics.fanQ

    // Secondary low-mid body filter for realistic plastic/metal housing resonance
    const bodyFilter = ctx.createBiquadFilter()
    bodyFilter.type = 'peaking'
    bodyFilter.frequency.value = 180
    bodyFilter.gain.value = 4

    this.fanGain = ctx.createGain()
    this.fanGain.gain.value = model.acoustics.fanLevel * 0.24

    // Subtle LFO for fan blade wobble
    this.fanLfo = ctx.createOscillator()
    this.fanLfo.type = 'sine'
    this.fanLfo.frequency.value = model.acoustics.fanModRate
    const lfoDepth = ctx.createGain()
    lfoDepth.gain.value = 0.03
    this.fanLfo.connect(lfoDepth)
    lfoDepth.connect(this.fanGain.gain)

    fanSource.connect(this.fanFilter)
    this.fanFilter.connect(bodyFilter)
    bodyFilter.connect(this.fanGain)
    this.fanGain.connect(this.fanBus)

    fanSource.start()
    this.fanLfo.start()

    // Gentle projector power-on swell
    const now = ctx.currentTime
    this.fanBus.gain.setValueAtTime(0.001, now)
    this.fanBus.gain.exponentialRampToValueAtTime(Math.max(0.001, settings.fanVolume), now + 0.9)

    this.started = true
    void this.preloadRealSlideSamples()
  }

  /**
   * Preload the 3 real 1970s slide-projector recordings (CC BY 3.0, Erik Pålsson,
   * Wikimedia Commons) so every slide change uses real modulated hardware acoustics,
   * with automatic fallback to Web Audio synthesis if unavailable.
   */
  private async preloadRealSlideSamples(): Promise<void> {
    if (this.realSamplesRequested || !this.ctx) return
    this.realSamplesRequested = true
    const base = (import.meta.env.BASE_URL || '/diashow/').replace(/\/$/, '')
    const urls = [`${base}/audio/slide-1.mp3`, `${base}/audio/slide-2.mp3`, `${base}/audio/slide-3.mp3`]
    const loaded: AudioBuffer[] = []
    for (const url of urls) {
      try {
        const res = await fetch(url)
        if (!res.ok) continue
        const ab = await res.arrayBuffer()
        const decoded = await this.ctx.decodeAudioData(ab)
        loaded.push(decoded)
      } catch {
        // Fallback to synthesis seamlessly
      }
    }
    this.realSlideBuffers = loaded
  }

  /** Synthesize a natural short warm living-room / lecture-hall impulse response. */
  private createRoomImpulse(ctx: AudioContext, duration: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * duration)
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch)
      let lp = 0
      for (let i = 0; i < length; i++) {
        const t = i / length
        const env = Math.pow(1 - t, decay)
        // Gentle low-pass so the room tail sounds warm & woody, never hissy
        const white = Math.random() * 2 - 1
        lp = lp * 0.65 + white * 0.35
        data[i] = lp * env * 0.55
      }
    }
    return impulse
  }

  private getRoomReverbMix(model: ProjectorModel): number {
    if (model.id === 'hasselblad-pcp80') return 0.52 // big heavy medium-format machine
    if (model.id === 'rollei-twin') return 0.44 // wide dual-lens body
    if (model.id === 'ektalite') return 0.34 // hollow plastic carousel
    if (model.id === 'stack-loader') return 0.16 // small dry compact stacker
    return 0.26 // classic living-room projector
  }
  update(settings: Settings): void {
    if (!this.ctx || !this.started) return
    const now = this.ctx.currentTime
    const targetMaster = settings.muted ? 0 : settings.volume
    this.masterGain?.gain.setTargetAtTime(targetMaster, now, 0.04)
    this.fanBus?.gain.setTargetAtTime(settings.fanVolume, now, 0.05)
    this.advanceBus?.gain.setTargetAtTime(settings.advanceVolume, now, 0.04)

    if (settings.preset !== this.currentModelId) {
      this.applyModelAcoustics(projectorRegistry.get(settings.preset))
    }
  }

  private applyModelAcoustics(model: ProjectorModel): void {
    if (!this.ctx) return
    this.currentModelId = model.id
    const now = this.ctx.currentTime
    const a = model.acoustics
    this.humOsc1?.frequency.setTargetAtTime(a.humFreq, now, 0.08)
    this.humOsc2?.frequency.setTargetAtTime(a.humFreq * 2, now, 0.08)
    this.humGain?.gain.setTargetAtTime(a.humLevel * 0.12, now, 0.08)
    this.fanFilter?.frequency.setTargetAtTime(a.fanCenterFreq, now, 0.12)
    this.fanFilter?.Q.setTargetAtTime(a.fanQ, now, 0.12)
    this.fanLfo?.frequency.setTargetAtTime(a.fanModRate, now, 0.12)
    this.fanGain?.gain.setTargetAtTime(a.fanLevel * 0.24, now, 0.12)
  }

  /** Play the model-specific mechanical slide-advance sound with natural organic variation! */
  playAdvance(settings: Settings): void {
    this.ensureStarted(settings)
    if (!this.ctx || !this.advanceBus || !this.noiseBuffer) return
    if (settings.muted || settings.volume <= 0.001 || settings.advanceVolume <= 0.001) return

    const ctx = this.ctx
    const now = ctx.currentTime

    // 1. Custom user-uploaded recording takes priority
    if (this.customAdvanceBuffer) {
      const src = ctx.createBufferSource()
      src.buffer = this.customAdvanceBuffer
      src.playbackRate.value = 0.96 + Math.random() * 0.08
      const g = ctx.createGain()
      g.gain.value = 0.9 + Math.random() * 0.15
      src.connect(g)
      g.connect(this.advanceBus)
      src.start(now)
      return
    }

    const model = projectorRegistry.get(settings.preset)
    const a = model.acoustics

    // 2. Real 1970s projector recordings modulated per projector model + smooth tail & room reverb!
    if (this.realSlideBuffers.length > 0) {
      const sample = this.realSlideBuffers[Math.floor(Math.random() * this.realSlideBuffers.length)]
      const src = ctx.createBufferSource()
      src.buffer = sample

      const organicPitch = 1 + (Math.random() * 2 - 1) * 0.055
      let rate = a.clunkPitch * organicPitch
      let gainLevel = 0.95 + Math.random() * 0.15
      let eqFreq = 1200
      let eqGain = 0

      if (a.clunkStyle === 'soft-dissolve') {
        // Braunschweig Twin-38: whisper-quiet damped optical cross-dissolve (no synthetic buzz!)
        rate *= 0.88
        gainLevel *= 0.22
        eqFreq = 520
        eqGain = -10
      } else if (a.clunkStyle === 'stack-clack') {
        rate *= 1.24
        eqFreq = 2600
        eqGain = 6
        this.scheduleSharpClick(now, 4800, 0.6)
        this.scheduleSharpClick(now + 0.19, 3900, 0.5)
      } else if (a.clunkStyle === 'carousel-drop') {
        rate *= 0.9
        eqFreq = 380
        eqGain = 5
        // Distinct carousel ratchet + heavy gravity drop thump!
        for (let i = 0; i < a.ratchetSteps; i++) {
          this.scheduleSharpClick(now + 0.06 + i * 0.055, 2200 * a.clunkPitch + i * 110, 0.16)
        }
        this.scheduleHousingClack(
          now + Math.min(0.48, model.transition.duration * 0.56),
          145 * a.clunkPitch,
          420 * a.clunkPitch,
          model.id === 'hasselblad-pcp80' ? 0.72 : 0.48
        )
      } else if (a.clunkStyle === 'rotary-snap') {
        rate *= 1.08
        eqFreq = 1900
        eqGain = 3
        this.scheduleSharpClick(now, 3600, 0.35)
      }

      const finalRate = Math.max(0.55, Math.min(1.65, rate))
      src.playbackRate.value = finalRate

      // Update room reverb amount based on projector body size
      if (this.reverbSend) {
        this.reverbSend.gain.setTargetAtTime(this.getRoomReverbMix(model), now, 0.03)
      }

      const tone = ctx.createBiquadFilter()
      tone.type = 'peaking'
      tone.frequency.value = eqFreq
      tone.Q.value = 1.2
      tone.gain.value = eqGain

      // Smooth fade-out envelope at the end of the clip so it NEVER cuts off abruptly!
      const playDur = sample.duration / finalRate
      const fadeStart = Math.max(0.05, playDur - 0.18)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.001, now)
      g.gain.linearRampToValueAtTime(gainLevel, now + 0.015)
      g.gain.setValueAtTime(gainLevel, now + fadeStart)
      g.gain.exponentialRampToValueAtTime(0.001, now + playDur)

      src.connect(tone)
      tone.connect(g)
      g.connect(this.advanceBus)
      src.start(now)
      return
    }

    // Organic per-slide micro-variation so no two slide advances sound robotically identical
    const jitter = (amt: number) => 1 + (Math.random() * 2 - 1) * amt
    const timeJitter = (ms: number) => ((Math.random() * 2 - 1) * ms) / 1000
    const pitch = a.clunkPitch * jitter(0.075)
    const energy = jitter(0.12)

    // Sharp mechanical trigger switch "KLICK!" right at button press
    this.scheduleSharpClick(now, 4400 * pitch, 0.55 * energy)

    if (a.clunkStyle === 'carousel-drop') {
      // KODAK CAROUSEL:
      // 1. Dry solenoid release + lift plastic scrape
      this.scheduleSolenoid(now, 2900 * pitch, 0.32 * energy)
      this.schedulePlasticSlide(now + 0.015, 0.14 * jitter(0.1), 1150 * pitch, 0.24 * energy)
      // 2. Rotary tray motor + irregular mechanical ratchet teeth
      this.scheduleMotorWhir(now + 0.04, a.motorWhirDuration * jitter(0.08), 240 * pitch, 0.16 * energy)
      for (let i = 0; i < a.ratchetSteps; i++) {
        const at = now + 0.09 + i * 0.062 + timeJitter(8)
        this.scheduleSolenoid(at, (1900 + i * 160) * pitch * jitter(0.08), 0.14 * jitter(0.2))
      }
      // 3. Gravity drop KA-KLACK: hollow housing body + crisp gate stop + tiny secondary settle bounce
      const dropAt = now + Math.min(0.45, model.transition.duration * 0.56) + timeJitter(14)
      this.scheduleHousingClack(dropAt, 185 * pitch, 520 * pitch, 0.72 * energy)
      this.scheduleSolenoid(dropAt + 0.014, 2400 * pitch * jitter(0.1), 0.44 * energy)
      // Subtle plastic mount bounce after landing
      this.scheduleHousingClack(
        dropAt + 0.085 + timeJitter(10),
        240 * pitch,
        680 * pitch,
        0.22 * jitter(0.25)
      )
    } else if (a.clunkStyle === 'rotary-snap') {
      // BRAUN PAXIMAT ROTARY:
      // Crisp German precision solenoid + smooth rapid shuttle + tight metallic lock
      this.scheduleSolenoid(now, 3400 * pitch, 0.36 * energy)
      this.schedulePlasticSlide(now + 0.012, 0.11 * jitter(0.1), 1550 * pitch, 0.22 * energy)
      this.scheduleMotorWhir(now + 0.025, a.motorWhirDuration * jitter(0.07), 330 * pitch, 0.13 * energy)
      for (let i = 0; i < a.ratchetSteps; i++) {
        this.scheduleSolenoid(now + 0.07 + i * 0.048 + timeJitter(6), 2600 * pitch * jitter(0.09), 0.12)
      }
      const lockAt = now + model.transition.duration * 0.54 + timeJitter(10)
      this.scheduleHousingClack(lockAt, 225 * pitch, 640 * pitch, 0.56 * energy)
      this.scheduleSolenoid(lockAt + 0.01, 3100 * pitch * jitter(0.08), 0.38 * energy)
    } else {
      // LINEAR TRAY (Leitz Pradovit / Agfa Diamator / Generic 70s):
      // 1. Pull-arm engagement click + rail glide friction
      this.scheduleSolenoid(now, 2700 * pitch, 0.34 * energy)
      this.scheduleHousingClack(now + 0.012, 210 * pitch, 560 * pitch, 0.36 * energy)
      this.schedulePlasticSlide(now + 0.025, 0.16 * jitter(0.12), 1250 * pitch, 0.28 * energy)
      this.scheduleMotorWhir(now + 0.04, a.motorWhirDuration * jitter(0.08), 275 * pitch, 0.12 * energy)
      for (let i = 0; i < a.ratchetSteps; i++) {
        this.scheduleSolenoid(now + 0.11 + i * 0.075 + timeJitter(9), 2100 * pitch * jitter(0.1), 0.13)
      }
      // 2. Push-in double-clack (mount hits stop + spring leaf snaps)
      const lockAt = now + model.transition.duration * 0.52 + timeJitter(12)
      this.scheduleHousingClack(lockAt, 195 * pitch, 510 * pitch, 0.65 * energy)
      this.scheduleSolenoid(lockAt + 0.016, 2550 * pitch * jitter(0.1), 0.42 * energy)
      this.schedulePlasticSlide(lockAt + 0.022, 0.045, 1850 * pitch, 0.16 * energy)
    }
  }

  /** Ultra-crisp 2–5ms mechanical switch/latch click transient ("KLICK!"). */
  private scheduleSharpClick(at: number, freq: number, gain: number): void {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer!
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = Math.max(1800, freq * 0.65)
    const bp = ctx.createBiquadFilter()
    bp.type = 'peaking'
    bp.frequency.value = freq
    bp.Q.value = 4.0
    bp.gain.value = 8

    const g = ctx.createGain()
    g.gain.setValueAtTime(0.001, at)
    g.gain.linearRampToValueAtTime(gain * 0.72, at + 0.0012)
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.009)

    src.connect(hp)
    hp.connect(bp)
    bp.connect(g)
    g.connect(this.advanceBus!)
    src.start(at, Math.random() * 2.0, 0.015)
  }

  /** Dry, crisp 6–14ms metallic/plastic solenoid snap. */
  private scheduleSolenoid(at: number, centerFreq: number, gain: number): void {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer!
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = centerFreq
    bp.Q.value = 3.2

    const g = ctx.createGain()
    g.gain.setValueAtTime(0.001, at)
    g.gain.linearRampToValueAtTime(gain * 0.52, at + 0.0025)
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.018)

    src.connect(bp)
    bp.connect(g)
    g.connect(this.advanceBus!)
    src.start(at, Math.random() * 2.0, 0.03)
  }

  /** Sliding 35mm plastic mount friction along the projector rail. */
  private schedulePlasticSlide(at: number, dur: number, centerFreq: number, gain: number): void {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer!
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(centerFreq * 0.82, at)
    bp.frequency.linearRampToValueAtTime(centerFreq * 1.18, at + dur)
    bp.Q.value = 1.6

    const g = ctx.createGain()
    g.gain.setValueAtTime(0.001, at)
    g.gain.linearRampToValueAtTime(gain * 0.24, at + dur * 0.25)
    g.gain.setValueAtTime(gain * 0.2, at + dur * 0.7)
    g.gain.exponentialRampToValueAtTime(0.001, at + dur)

    src.connect(bp)
    bp.connect(g)
    g.connect(this.advanceBus!)
    src.start(at, Math.random() * 1.5, dur + 0.02)
  }

  /**
   * Hollow plastic/die-cast aluminum housing resonance clack (dual resonant
   * bandpass filters excited by a short noise transient — sounds like real hardware
   * rather than a synth sine kick!).
   */
  private scheduleHousingClack(at: number, lowBodyHz: number, midBodyHz: number, gain: number): void {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer!

    const bodyLow = ctx.createBiquadFilter()
    bodyLow.type = 'bandpass'
    bodyLow.frequency.value = lowBodyHz
    bodyLow.Q.value = 4.2

    const bodyMid = ctx.createBiquadFilter()
    bodyMid.type = 'bandpass'
    bodyMid.frequency.value = midBodyHz
    bodyMid.Q.value = 3.5

    const gLow = ctx.createGain()
    gLow.gain.setValueAtTime(0.001, at)
    gLow.gain.linearRampToValueAtTime(gain * 0.95, at + 0.004)
    gLow.gain.exponentialRampToValueAtTime(0.001, at + 0.075)

    const gMid = ctx.createGain()
    gMid.gain.setValueAtTime(0.001, at)
    gMid.gain.linearRampToValueAtTime(gain * 0.65, at + 0.003)
    gMid.gain.exponentialRampToValueAtTime(0.001, at + 0.048)

    src.connect(bodyLow)
    src.connect(bodyMid)
    bodyLow.connect(gLow)
    bodyMid.connect(gMid)
    gLow.connect(this.advanceBus!)
    gMid.connect(this.advanceBus!)
    src.start(at, Math.random() * 1.8, 0.1)
  }

  /** Subtle organic glassless-slide heat-pop ("plopp") after ~3s under 250W lamp! */
  playHeatPop(settings: Settings): void {
    if (!this.ctx || !this.advanceBus || settings.muted || settings.advanceVolume <= 0.01) return
    const now = this.ctx.currentTime
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(165 + Math.random() * 35, now)
    osc.frequency.exponentialRampToValueAtTime(520 + Math.random() * 80, now + 0.022)
    g.gain.setValueAtTime(0.001, now)
    g.gain.linearRampToValueAtTime(0.14, now + 0.004)
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035)
    osc.connect(g)
    g.connect(this.advanceBus)
    osc.start(now)
    osc.stop(now + 0.045)
  }

  /** Mechanical bakelite toggle switch click when toggling Lamp Standby (L). */
  playLampSwitch(settings: Settings): void {
    this.ensureStarted(settings)
    if (!this.ctx || !this.advanceBus || settings.muted) return
    const now = this.ctx.currentTime
    this.scheduleSharpClick(now, 3200, 0.72)
    this.scheduleHousingClack(now + 0.004, 240, 620, 0.42)
  }

  /** Easter Egg: Slide jam metallic motor rattle! */
  playJamRattle(settings: Settings): void {
    this.ensureStarted(settings)
    if (!this.ctx || !this.advanceBus || settings.muted) return
    const now = this.ctx.currentTime
    for (let i = 0; i < 6; i++) {
      this.scheduleClick(now + i * 0.055, 780 + (i % 2) * 340, 0.42, 0.03)
      this.scheduleThud(now + i * 0.055, 85, 0.35, 0.05)
    }
    this.scheduleMotorWhir(now, 0.38, 190, 0.3)
  }

  /** Easter Egg: Slapping the projector to free a jammed slide! */
  playUnjamSlap(settings: Settings): void {
    this.ensureStarted(settings)
    if (!this.ctx || !this.advanceBus || settings.muted) return
    const now = this.ctx.currentTime
    this.scheduleThud(now, 72, 0.9, 0.18)
    this.scheduleClick(now + 0.01, 540, 0.6, 0.06)
    this.scheduleThud(now + 0.09, 130, 0.55, 0.1)
    this.scheduleClick(now + 0.1, 1650, 0.5, 0.04)
  }

  private scheduleThud(at: number, freq: number, gain: number, dur: number): void {
    const ctx = this.ctx!
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq * 1.4, at)
    osc.frequency.exponentialRampToValueAtTime(Math.max(28, freq * 0.55), at + dur)

    g.gain.setValueAtTime(0.001, at)
    g.gain.linearRampToValueAtTime(gain * 0.55, at + 0.008)
    g.gain.exponentialRampToValueAtTime(0.001, at + dur)

    osc.connect(g)
    g.connect(this.advanceBus!)
    osc.start(at)
    osc.stop(at + dur + 0.02)
  }

  private scheduleClick(at: number, centerFreq: number, gain: number, dur: number): void {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer!
    const filt = ctx.createBiquadFilter()
    filt.type = 'bandpass'
    filt.frequency.value = centerFreq
    filt.Q.value = 2.2

    const g = ctx.createGain()
    g.gain.setValueAtTime(0.001, at)
    g.gain.linearRampToValueAtTime(gain * 0.45, at + 0.004)
    g.gain.exponentialRampToValueAtTime(0.001, at + dur)

    src.connect(filt)
    filt.connect(g)
    g.connect(this.advanceBus!)
    src.start(at, Math.random() * 1.5, dur + 0.02)
  }

  private scheduleMotorWhir(at: number, dur: number, freq: number, gain: number): void {
    const ctx = this.ctx!
    const osc = ctx.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(freq * 0.85, at)
    osc.frequency.linearRampToValueAtTime(freq * 1.12, at + dur * 0.5)
    osc.frequency.linearRampToValueAtTime(freq * 0.78, at + dur)

    const filt = ctx.createBiquadFilter()
    filt.type = 'bandpass'
    filt.frequency.value = freq * 1.8
    filt.Q.value = 2.5

    const g = ctx.createGain()
    g.gain.setValueAtTime(0.001, at)
    g.gain.linearRampToValueAtTime(gain * 0.28, at + 0.03)
    g.gain.setValueAtTime(gain * 0.25, at + Math.max(0.04, dur - 0.05))
    g.gain.exponentialRampToValueAtTime(0.001, at + dur)

    osc.connect(filt)
    filt.connect(g)
    g.connect(this.advanceBus!)
    osc.start(at)
    osc.stop(at + dur + 0.02)
  }

  destroy(): void {
    try {
      this.humOsc1?.stop()
      this.humOsc2?.stop()
      this.fanLfo?.stop()
      void this.ctx?.close()
    } catch {
      // ignore
    }
    this.ctx = null
    this.started = false
  }
}
