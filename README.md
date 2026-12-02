<p align="center">
  <img src="./docs/hero-banner.svg" alt="diashow — 1970s Optical Slide Projector" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/strhwste/diashow/actions/workflows/ci.yml">
    <img src="https://github.com/strhwste/diashow/actions/workflows/ci.yml/badge.svg" alt="CI Status" />
  </a>
  <a href="https://github.com/strhwste/diashow/actions/workflows/deploy.yml">
    <img src="https://github.com/strhwste/diashow/actions/workflows/deploy.yml/badge.svg" alt="GitHub Pages Deploy" />
  </a>
  <a href="https://strhwste.github.io/diashow/">
    <img src="https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-ffa638?style=flat&logo=github" alt="Live Demo" />
  </a>
  <img src="https://img.shields.io/badge/Privacy-100%25%20Local%20%C2%B7%20Zero%20Cloud-3c7d45?style=flat" alt="100% Local" />
</p>

<p align="center">
  <strong>Turn any local photo folder into a warm 1970s living-room slide evening — on your TV, beamer, or laptop.</strong><br/>
  GPU WebGL optics · 12 classic projectors · real modulated mechanical audio · zero-copy linked folders · phone clicker &amp; guest upload QR.
</p>

<p align="center">
  <a href="https://buymeacoffee.com/strhwste">
    <img src="https://www.buymeacoffee.com/assets/img/custom_images/orange_img.png" alt="Buy Me A Coffee" height="34" />
  </a>
</p>

---

## Highlights

- **Single-Pass WebGL GPU Optical Engine** — Chromatic aberration across the entire projection gate (including transitions), elliptical corner vignette with spread control, 1970s film emulsions (*Kodachrome*, *Agfa CT18*, *Ektachrome*), static per-slide 35mm film grain, Perlwand beaded screen texture, black slide masking tape for portrait/panorama shots, and gentle halogen lamp flicker.
- **12 Classic 1970s Projector Models (Extensible)** — Spanning Germany, USA, Japan, and Sweden — each with distinct optical tuning, transition mechanics (linear shuttle, top gravity carousel, vertical rotary drum, dual-lens cross-dissolve, loose stack hopper), custom technical illustrations, embossed plastic chassis typography, and custom acoustic modulation.
- **Real Modulated 1970s Audio + Room Reverb** — Real mechanical slide-change recordings modulated per projector model via Web Audio API, independent **Master / Fan & Hum / Slide Changer** faders, and machine-size room reverb (plus custom audio sample upload).
- **Zero-Copy Local Folders & `diashow.json`** — No login, no cloud, no gigabytes copied into browser cache. Link a photo folder via the File System Access API (`0 MB` copied) — slide order, excluded photos, handwritten mount notes, and projector settings sync right into a portable `diashow.json` inside your folder.
- **Phone Clicker (`?mode=remote`) + Separate Guest Upload QR (`?mode=guest`)** — Turn your phone into a tactile 1970s corded clicker with glowing Nixie counter (`000 / 000`). Flip open the discreet **Guest Upload QR** hatch on your phone so friends can drop photos into the live queue without touching your controls.
- **Two-Screen Presenter Light Table & Easy TV Cast** — Preview current & upcoming slides, reorder, exclude photos, and write handwritten mount notes on your laptop (`?mode=presenter`) while projecting cleanly on HDMI, Apple TV (AirPlay), Chrome Cast, or any Smart TV via the short `http://<LAN-IP>:<PORT>/tv` link.

---

## Quick Start

### 1. Instant Browser Use (GitHub Pages)
Open **[strhwste.github.io/diashow](https://strhwste.github.io/diashow/)** — link a local photo folder or click **Try 1970s Demo Tray**.

### 2. Full Local Wi-Fi Mode (Phone Clicker, Guest Queue & `/tv` Smart TV Shortcut)

```bash
npm install
npm run build
npm run start
```

Or in live development mode (also includes the local LAN hub automatically):

```bash
npm run dev
```

On startup, `diashow` prints your local Wi-Fi URLs (and generates scannable QR codes right inside the app):
- **Start Desk / Stage**: `http://<LAN-IP>:4173/diashow/`
- **Smart TV Shortcut**: `http://<LAN-IP>:4173/tv`
- **Presenter Light Table**: `http://<LAN-IP>:4173/diashow/?mode=presenter`
- **Phone Clicker**: `http://<LAN-IP>:4173/diashow/?mode=remote`
- **Guest Photo Drop-Box**: `http://<LAN-IP>:4173/diashow/?mode=guest`

---

## The 12 Built-In Projector Models

| ID | Model | Origin & Year | Mechanism | Character |
|---|---|---|---|---|
| `valenta` | **Wetzlar P-250** | Germany · 1974 | Linear Tray | Razor-sharp 90mm optics, crisp horizontal shuttle & bright halogen flash |
| `ektalite` | **Rochester K-850** | USA · 1972 | Rotary Carousel | Top-mounted gravity drop-in tray, dazzling 250W flash & classic *ka-clunk* |
| `giga` | **Leverkusen A-150** | Germany · 1976 | Linear CS Tray | Warm 2780K living-room glow, audible cooling fan & heavy double-clack |
| `paximat` | **kronberg d-40** | Germany · 1978 | Vertical Rotary | Side-mounted rotary drum with brisk curved swing & crisp shutter |
| `rollei-twin` | **Braunschweig Twin-38** | Germany · 1978 | Dual-Lens Dissolve | Twin lenses & lamps: seamless optical cross-dissolve with zero dark gap |
| `hasselblad-pcp80` | **Göteborg M-66** | Sweden · 1982 | Medium Format 6×6 | Stately 6×6 cube flagship, deep resonant drop & huge luminous output |
| `stack-loader` | **Rochester Stack-40** | USA · 1971 | Stack Loader | Loose stack of slides snapped straight through the gate with fast dry clacks |
| `slide-cube` | **Chicago Cube-980** | USA · 1972 | Space-Age Cube | Clear slide cube cartridge feeding an internal 4-station turntable |
| `tokyo-mini` | **Tokyo Mini-35** | Japan · 1970 | Compact Folding | Ultra-compact Japanese travel projector with manual push-pull snap |
| `portland-s700` | **Portland S-700** | USA · 1971 | 100-Slide Rototray | Classic American 100-slide vertical wheel & bright warm beam |
| `osaka-omni` | **Osaka Omni-250** | Japan · 1977 | Pro AV Carousel | Lecture-hall 250W carousel with punchy flash & tight mechanical drop |
| `generic` | **Valenta 74** | Europe · 1975 | Universal Linear | Balanced 1970s living-room all-rounder |

> **Add your own projector:** Append a `ProjectorModel` entry to `src/projectors/models.ts` or use **Export / + Import Model (JSON)** right inside the Settings Console (`S`).

---

## Keyboard Shortcuts & Easter Eggs

| Key | Action |
|---|---|
| `Space` / `→` | Next slide |
| `←` | Previous slide |
| `P` | Toggle Auto-Advance |
| `L` | Lamp Standby (filament cools while fan keeps humming) |
| `R` | Flip / mirror current slide ("put the slide in backwards!") |
| `S` | Open Projector Controls Console |
| `M` | Mute / unmute audio |
| `F` | Toggle fullscreen |
| `Esc` | Close drawers & modals |
| `J` *(or 6× rapid `→`)* | **Easter Egg:** Mechanical slide jam! (`Space` or click to tap the chassis) |
| Hold `H` | **Easter Egg:** 250W lamp overheat — celluloid slide starts to melt! |
| `T` *(or 5× click nameplate)* | **Easter Egg:** 1970s DIN 108 focus test slide |

---

## Development & CI

```bash
npm run typecheck   # TypeScript strict check
npm test            # Vitest unit & LAN server integration tests
npm run build       # Production build (dist/)
```

GitHub Actions automatically runs typechecking, the full Vitest suite, production build verification, and a live LAN server smoke test on every push & PR, and deploys `main` to GitHub Pages.

## Credits & Legal

- **Audio:** Mechanical slide-change samples (`public/audio/slide-1.mp3` – `slide-3.mp3`) are adapted from *"Reversal film projector"* by **Erik Pålsson** ([Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Reversal_film_projector..webm)), licensed under **CC BY 3.0**, trimmed and modulated per projector model in real time via Web Audio API.
- **Privacy & Impressum:** 100% local, zero cookies, zero tracking. [Impressum](https://hackspiel.studio/impressum/) · [Buy Me A Coffee](https://buymeacoffee.com/strhwste)

