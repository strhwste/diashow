# diashow — Master TODO

Roadmap zur Umsetzung aller SPEC-Anforderungen und neuer Features für das ultimative 1970er-Diaprojektor-Erlebnis.

## 1. Fundament, Projektor-Registry & Bugfixes
- [x] **Bild-Laden reparieren & verbessern**: MIME-Type + Dateiendungs-Fallback (`.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`, `.avif`, `.bmp`), proaktives Background-Decoding aller Slides, sauberes Fehler-Handling, Klick auf Bühne öffnet nur noch im Leerzustand den File-Picker (sonst Steuerung/HUD).
- [x] **Demo-Magazin**: Prozedural gerenderte 1970er-Vintage-Demo-Dias (z. B. Alpen-Abendrot, Mittelmeer-Küste, Retro-Architektur, Nacht-Neon), damit der Projektor sofort ohne eigene Fotos Spaß macht.
- [x] **Erweiterbare Projektor-Registry (`src/projectors/`)**:
  - Typisiertes `ProjectorModel`-Interface (Optik, Übergangs-Mechanik, Akustik-Signatur, Metadaten).
  - Eingebaute Klassiker vom **Stab-Diaprojektor** bis zum **Karussell / Rundmagazin**:
    - `leitz-valenta` — **Leitz Pradovit / Valenta** (Stabmagazin, gestochen scharf, knackiger horizontaler Schieber, greller kurzer Lampenblitz, ruhiges 50Hz-Brummen)
    - `kodak-ektalite` — **Kodak Carousel / Ektalite** (Rotierendes Rundmagazin, Schwerkraft-Drop von oben, blendender 250W-Halogen-Blitz, sattes *Ka-Klack* + Ratschen)
    - `agfa-giga` — **Agfa Diamator / Giga** (Stabmagazin, warmes 2800K-Licht, hörbarer Lüfter, spürbares Fokus-Atmen, schwerer Doppel-Klack)
    - `braun-paximat` — **Braun Paximat Multimag** (Rundmagazin/Rotary-Swing, eleganter schneller Verschluss, feiner Motor-Surr)
    - `generic-70s` — **70er Wohnzimmer-Projektor** (ausgewogener Klassiker)
  - Einfache Erweiterbarkeit (neue Modelle als eigene Definition hinzufügen oder Custom-Modelle als JSON speichern/importieren).
- [x] **PWA-Manifest & Service Worker fixen**: Korrekte Icon-Pfade (`/diashow/icons/...`) und aktualisierter Cache.

## 2. Renderer-Upgrade (Rauschen, Übergänge, Optik)
- [x] **Feines, authentisches 35mm-Filmkorn**: Kachelung via `CanvasPattern` in echter 1:1 bis fein skalierter Pixelauflösung (statt riesiger hochskalierter Blöcke), gaußähnliche Kornverteilung, organischer 24fps-Kornwechsel.
- [x] **Grelle, modellspezifische Übergänge**:
  - Intensiver, greller Projektorlampen-Blitz (Halogen-Überbelichtung / Shutter-Bloom), wenn das Dia den Lichtstrahl freigibt.
  - Verschiedene Mechaniken pro Projektor-Typ:
    - `linear-slide`: Horizontales Hinaus-/Hineinschieben (Stabmagazin) mit mechanischem Einrast-Wackler & Blenden-Blackout.
    - `carousel-drop`: Altes Dia fährt nach oben aus dem Schacht, greller Lampenblitz + Karussell-Pause, neues Dia fällt per Schwerkraft von oben ein mit elastischem Einrast-Bounce!
    - `rotary-swing`: Leicht geschwungener Rundmagazin-Wechsel mit schnellem Shutter.
  - Schärfe-Nachziehen (kurzes leichtes Defokus-Nachschwingen beim Einrasten).
- [x] **Subtiles Stage-HUD**: Minimalistisches, automatisch ausblendendes Bedien-Overlay (Dia-Zähler, Play/Pause, Presenter-Button, Fernbedienung/QR, Settings, Vollbild).

## 3. Web Audio Engine (Synthetisiert, getrennte Lautstärken)
- [x] **Vollständige Web-Audio-Synthese (`src/audio/engine.ts`)**:
  - Kontinuierliches Projektor-Brummen (50Hz + Harmonische) & Lüfter-Rauschen (Bandpass-gefiltertes Rauschen mit langsamer LFO-Modulation & Raum-Knistern).
  - Mechanischer Dia-Wechsel pro Projektor-Modell (Stab-Schieber-Klack vs. Karussell-Motor-Surren + Drop-Klunk + Ratsche).
  - **Unabhängige Lautstärkeregler**:
    - Master-Lautstärke + Mute (`M`)
    - **Lüfter & Brummen** (unabhängig regelbar, 0–100%)
    - **Dia-Wechsel-Geräusch** (unabhängig regelbar, 0–100%)
  - Sanftes Einschalt-/Hochfahr-Geräusch beim Start der Projektion.

## 4. Settings-Drawer, Presets & Lokale Projekte (IndexedDB)
- [x] **Settings-Drawer (`S`)**: Retro-industrielles Braun/Leitz-Design mit allen SPEC-Reglern (Projektor-Modell, Farbtemperatur, Helligkeit, Filmkorn-Stärke & -Größe, Staub, Haare, Fokus-Wobble, Flackern, Intervall, Reihenfolge `filename`/`shuffle`/`reverse`, Rahmenstil `bezel`/`black`/`none`, Seitenverhältnis `4:3`/`16:9`/`square`, getrennte Audio-Regler).
- [x] **localStorage-Persistenz**: Alle Einstellungen sofort gespeichert & wiederhergestellt.
- [x] **Lokale Projekte / Magazine (`src/lib/projects.ts`)**:
  - IndexedDB-Speicher für vorkuratierte lokale Diashow-Projekte (inkl. Bild-Blobs, Reihenfolge, Titel, Projektor-Einstellungen).
  - Projekt anlegen, umbenennen, löschen, wechseln, Dias umsortieren & entfernen — 100% lokal im Browser.

## 5. Zwei-Bildschirm-Modus (Beamer/TV + Presenter) & Handy-Fernbedienung + Gast-Queue
- [x] **Architektur für 2 Bildschirme + Handy**:
  - **Beamer / TV-Ansicht (`?mode=stage`)**: Reine Projektionsfläche ohne UI-Ballast; per Knopfdruck als eigenes Fenster öffenbar ("Beamer-Fenster öffnen") oder direkt auf TV/Zweitgerät über LAN-URL.
  - **Presenter-Cockpit (`?mode=presenter`)**: Aktuelles Dia + Vorschau nächstes Dia, Magazin-Leiste & Live-Queue (inkl. Gast-Uploads), Drag/Reorder, Projekt-Auswahl, Projektor-Wechsel, Audio-Mixer, QR-Code für Handy-Taster & Gast-Uploads.
  - **Handy-Taster (`?mode=remote`)**: Authentische 1970er-Kabelfernbedienung für Smartphones mit großen taktilen **Vor / Zurück**-Wipptasten, Haptik (`navigator.vibrate`), Fokus-Taste, Pause, Lampen-LED, **UND „Foto in die Queue werfen“-Upload** für Freunde im Raum!
- [x] **Lokaler LAN-Sync-Server (`server/lan-server.mjs` + Vite-Plugin)**:
  - Null externe Cloud-Dienste — läuft komplett im lokalen WLAN (`0.0.0.0`), erkennt automatisch die lokale IP.
  - Real-time Sync via SSE + HTTP POST (funktioniert auf jedem Handy-Browser ohne Zertifikats-Stress) + `BroadcastChannel` für latenzfreien 2-Fenster-Betrieb auf demselben Rechner.
  - Inline-SVG-QR-Code-Generator (zero-dependency) für sofortiges Scannen mit dem Handy.
- [x] **Casting (SPEC Stage 5)**:
  - `canvas.captureStream(30)` → verstecktes `<video>` für natives AirPlay (Safari/Apple TV).
  - Lightweight `/cast/` Receiver-Seite für WebRTC-Stream auf TV/Zweitgerät.

## 6. Easter Eggs
- [x] **Dia-Klemmer (Slide Jam)**: Taste `J` oder 6× blitzschnell „Weiter“ drücken → Dia klemmt halb schief im Schacht, Projektor rattert & brummt hektisch, mit `Space` oder Klick "draufhauen" zum Befreien!
- [x] **Schmelzendes Dia (250W Überhitzung)**: Taste `H` gedrückt halten → Hitze-Blasen & Braunfärbung breiten sich aus der Mitte des Zelluloids aus, beim Loslassen kühlt es ab.
- [x] **1970er Fokus-Testbild**: Taste `T` (oder 5× Klick auf das Projektor-Typenschild) → klassisches deutsches Diaprojektor-Fokus-Testdia zur Schärfe-Kalibrierung.

## 7. Tests, Linting & Richtige CI
- [x] **Test-Suite mit Vitest**: Unit-Tests für Projektor-Registry, Math/Color, Settings-Persistenz, SlideDeck-Queue/Ordering, QR-Code-Generator und LAN-Protokoll.
- [x] **GitHub Actions CI (`.github/workflows/ci.yml`)**:
  - Typecheck (`tsc --noEmit`)
  - Tests (`npm test`)
  - Production Build (`npm run build`) + Dist-Integritätsprüfung (inkl. `/cast/` und Assets)
  - Deploy-Workflow (`.github/workflows/deploy.yml`) abgesichert durch Tests & Typecheck.
- [x] **README.md & Doku aktualisieren**: Dual-Screen-Setup, lokaler LAN-Start (`npm run start`), Shortcuts & wie man eigene Diaprojektoren hinzufügt.
