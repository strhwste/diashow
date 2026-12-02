# DIASHOW — RTX 4080 Cycles OptiX Handoff (`1978 → NOW`, 118 BPM)

Dieses Paket enthält die komplett gepackte, portable **Blender 5.2 Cycles-OptiX-Szene** (inkl. aller 23 Texturen, echtem `diashow` Lightbox Studio & Live-UI, 1978er Kabel-Fernbedienung mit 3D-Spiralkabel, analogem Holz-Leuchtpult & Weihnachtslichter-Bokeh) sowie die fertige **118-BPM-Tonspur** für **„Lady Bug (Disco Mix) – Bumblebee Unlimited“**.

---

## 1. Schnellstart auf deinem Windows RTX 4080 Rechner

```powershell
git fetch origin
git checkout agents/weihnachts-diashow-video-storyboard
cd reel-rtx4080

# Optional: Erst 6 Hero-Frames in Cycles OptiX checken (~15 Sek. auf RTX 4080):
.\render_rtx4080.ps1 -PreviewOnly

# Voller 976-Frame-Render in Cycles OptiX (64 Samples + OptiX Denoiser) + 1978 FFmpeg Mastering:
.\render_rtx4080.ps1
# (Oder Doppelklick auf render_rtx4080.bat)
```

> **Voraussetzungen auf Windows:** Blender 5.2 LTS (oder 4.2+) und `ffmpeg` (`winget install Gyan.FFmpeg`).
> **Ergebnis:** `diashow_1978_to_now_rtx4080_cycles_118bpm.mp4` (`1080×1920`, 30 FPS, 32,533 s, H.264 High@L4.2 + 48 kHz AAC).

---

## 2. Mit Copilot auf dem Windows-Rechner direkt weiterarbeiten

Öffne das Repo auf diesem Branch in VS Code und sag Copilot einfach:
> *„Lies `reel-rtx4080/HANDOFF.md` — wir arbeiten weiter an dem 1978→Now DIASHOW Instagram Reel (118 BPM, Cycles OptiX auf meiner RTX 4080).“*

---

## 3. Exakter 118-BPM-Schnittplan (16 Takte · 64 Beats · 976 Frames @ 30 FPS)

- **1 Beat:** `0,508 s` · **1 Takt:** `2,034 s` (`61,02` Frames) · **16 Takte:** `32,533 s` (`976` Frames)
- **Audio (`soundtrack_1978_v2.wav`):** Reiner analoger 1978er Projektor-Sound (50-Hz-Lüfter + echte Klacks aus `public/audio/slide-1..3.mp3` exakt auf den Downbeats) — ohne Musik, damit du in Instagram *Lady Bug (Disco Mix)* direkt an `00:00` drunterlegen kannst.

| Cut | Takte | Frames | Inhalt |
|---|---|---|---|
| **01** | `0.0 – 1.5` | `1 – 92` | 1978er Wohnzimmer: Tischlampe, Teak-Sideboard, Monstera, *ITALIEN ’78* Magazin |
| **02** | `1.5 – 2.5` | `93 – 153` | *Wetzlar P-250* 90mm-Objektiv Makro → Takt 2: Halogenlampe zündet |
| **03** | `2.5 – 3.5` | `154 – 214` | 1978er Kabel-Fernbedienung + 3D-Spiralkabel → Takt 3: grüne Taste klickt |
| **04** | `3.5 – 5.0` | `215 – 305` | Shutter-Wipe → Erstes Kodachrome-Dia an der Wand + goldenes Weihnachts-Bokeh |
| **05** | `5.0 – 6.0` | `306 – 366` | 1978er Holz-Leuchtpult mit 6 hinterleuchteten 5×5-Dias & Messing-Lupe |
| **06** | `6.0 – 7.0` | `367 – 427` | **STEP 0:** Ganzer Tisch 100 % 1978 (Projektor + Leuchtpult + Kabel-Klicker) |
| **07** | `7.0 – 8.0` | `428 – 488` | **STEP 1 (Takt 7 · Wipe):** Kabel-Klicker → **Smartphone (`DIASHOW · MK II`)** |
| **08** | `8.0 – 9.0` | `489 – 549` | **STEP 2 (Takt 8 · Wipe):** Holz-Leuchtpult → **Laptop (`diashow` Lightbox Studio)** |
| **09** | `9.0 – 10.0` | `550 – 610` | **STEP 3 (Takt 9 · Wipe):** Alter Projektor weg → **Laptop Live-Projektion** (Wand läuft weiter!) |
| **10–15** | `10.0 – 13.0` | `611 – 793` | **Disco-Peak (Half-Bar `1,02 s` Cuts + Wipes):** Alpen → *MK II* Handy → Country Road → Lightbox Studio Encore → Paris → Kristallglas & Weihnachts-Bokeh |
| **16** | `13.0 – 15.0` | `794 – 915` | Dolomiten → Takt 13.5 Yosemite Abendrot; Takt 14–15 Halogenlampe dimmt warm aus |
| **17** | `15.0 – 16.0` | `916 – 976` | Endcard: `DIASHOW` · `FREE & COMPLETELY LOCAL` · `strhwste.github.io/diashow` · `NO DOWNLOAD OR UPLOAD NEEDED` + finaler Klick bei `31,53 s` |

## 4. Enthaltene Dateien
- `diashow_1978_v2_cycles_packed.blend` — 100 % autarke Cycles-OptiX-Szene (alle 23 Texturen eingebettet, echtes refraktives Kristallglas)
- `soundtrack_1978_v2.wav` — 118-BPM-gemischte 48-kHz-Stereo-Projektor-Tonspur
- `enable_optix.py` — aktiviert automatisch RTX-OptiX-GPU & OptiX-Denoiser
- `render_rtx4080.ps1` / `render_rtx4080.bat` — 1-Klick-Render & FFmpeg-Kodak-Halation/Gate-Weave-Mastering
- `scripts/build_scene_v3_disco.py` & `scripts/build_audio_v2.py` — Quellskripte für weitere Anpassungen
