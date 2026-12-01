# diashow — a digital diaprojector

## Vision
A web app that plays back local image files like a 1970s diaprojector: warm
incandescent light, mechanical slide-advance sound and motion, film-like
imperfections (grain, dust, hairs). Fully client-side — no backend, files
never leave the device. Installable PWA, hosted on GitHub Pages, wrapped as
Android/iOS apps via Capacitor, castable to a TV (AirPlay / WebRTC / Miracast).

## Tech stack
- Vite + TypeScript, vanilla JS (no framework, no heavy deps)
- Single main `<canvas>` renderer; all sound synthesized with Web Audio API
- PWA: manifest + service worker (cache-first app shell)
- GitHub Pages: static build, `base: '/diashow/'`, deploy `dist/` to `gh-pages` branch
- Capacitor for Android/iOS wrappers (app name "diashow", id `app.diashow.web`)

## Features

### 1. File loading (local only)
- Drag & drop + file picker; multiple images; `URL.createObjectURL`
- Optional folder picker (`webkitdirectory`)
- Order: by filename (default) or shuffle; prev/next navigation

### 2. Projector rendering (canvas layers, back to front)
- Slide: cover-fit, slow Ken Burns zoom/pan (per-slide random seed), frame 4:3 / 16:9 / square
- Light: radial falloff + vignette; color-temperature tint (2700K–3400K incandescent warmth); brightness; subtle temporal flicker (slow noise on luminance)
- Grain: animated monochrome noise (pre-rendered noise tiles cycled), amount + size controls
- Dust & hairs: a few hair strands (bezier curves, very slow drift), dust motes drifting through the light beam, occasional larger specks
- Optical: slight chromatic aberration at edges, gentle focus wobble (subtle blur oscillation), warm edge light-leak glow
- Slide advance: mechanical motion — old slide slides off-frame while new slide slides in from the opposite side (~0.6–1.0 s), with a brief light dip during the change

### 3. Sound (Web Audio, all synthesized — no audio files)
- Continuous: low projector hum (sine + harmonics ~50–60 Hz), fan whir (band-passed noise with slow amplitude modulation), optional faint room ambience/crackle
- Per slide advance: mechanical clunk (short filtered noise burst + low thud) + faint ratchet tick
- Master volume slider + mute (M)

### 4. Projector presets ("boxes")
Each preset sets defaults for temperature, wobble, hum character, grain, flicker:
- **Leitz Valenta** — bright, crisp, clean low hum
- **Agfa Giga** — warm, more wobble, louder fan
- **Kodak Ektalite** — more grain + flicker, weaker hum, cheaper feel
- **Generic 70s** — balanced default

### 5. Settings drawer
- Preset select; color temperature; brightness; grain; dust; hairs; wobble; flicker
- Advance interval (2–20 s); order (sequential / shuffle / reverse); frame style (wooden bezel / black / none); aspect (4:3 / 16:9 / square); sound volume
- Persist everything to localStorage; restore on load

### 6. Fullscreen & keyboard
- Fullscreen API on the stage container (F)
- Space = advance, ←/→ = prev/next, F = fullscreen, S = settings, M = mute, Esc = close settings / exit fullscreen
- Autoplay loop by default; pause/resume (P)

### 7. Casting
- Render the entire show to the main canvas; `canvas.captureStream(30)` → hidden/presented `<video>` element so iOS Safari shows the native **AirPlay** button (streams to Apple TV)
- **Cast button**: WebRTC peer connection to a companion receiver page at `/cast/` (same repo). Receiver page: full-screen `<video>` that plays the incoming stream; simple session code (e.g. 4 chars) so you open the page on the TV and join. LAN-first: no STUN required, include one public STUN (stun.l.google.com) as fallback.
- Keep the receiver page tiny and dependency-free.

### 8. Mobile wrappers (Capacitor)
- `npx cap add android` + `npx cap add ios`, app name "diashow", bundle id `app.diashow.web`
- Android: attempt a debug APK build (Android SDK + JDK 17 + gradle). If the toolchain install exceeds ~25 min or fails, stop and document exact build steps instead.
- iOS: generate the platform project so it opens in Xcode; do NOT attempt to build an IPA (no Mac here).
- (Optional, only if cheap) Android MediaRouter cast button via a small Capacitor plugin.

## Build stages (each stage MUST pass `npm run build`)
1. **Scaffold** — Vite+TS project, PWA manifest + service worker, `base: '/diashow/'`, folder structure, README skeleton
2. **Core renderer** — canvas compositing (slide, light, grain, dust/hairs, wobble, flicker, advance animation), file loading (drag&drop + picker + folder), fullscreen, keyboard, autoplay
3. **Audio** — Web Audio hum/fan/clunk/ratchet, volume + mute
4. **Settings & presets** — settings drawer, all sliders, 4 presets, localStorage persistence, frame styles, aspect
5. **Casting** — captureStream video element (AirPlay) + WebRTC cast button + `/cast/` receiver page
6. **Capacitor** — android + ios platforms, icons/splash, attempt Android debug APK (timeboxed)
7. **Final** — app icons, polish, clean build, commit, push `main` + `gh-pages`, enable GitHub Pages (branch `gh-pages`, root `/`)

## Constraints
- No backend, no runtime network fetches (WebRTC cast is the only exception)
- Lean bundle; prefer zero-dependency implementations
- Must work from a `file://`-free static host at a subpath (`/diashow/`)
- Commit after each stage with a clear message
- Final state: `main` pushed, `gh-pages` pushed, GitHub Pages enabled → https://strhwste.github.io/diashow/
