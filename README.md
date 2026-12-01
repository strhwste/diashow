# diashow — ein digitaler 1970er-Diaprojektor

Spielt lokale Fotos wie ein echter 1970er-Diaprojektor ab: warmes Halogenlicht, feines 35mm-Filmkorn, Staub & Haare im Lichtstrahl, grelle modellspezifische Dia-Wechsel, komplett synthetisierter Projektor-Sound (Web Audio API), lokale Projekte (IndexedDB), Zwei-Bildschirm-Presenter-Modus und Handy-Fernbedienung („Taster“) inkl. Live-Foto-Queue im lokalen WLAN.

**100 % lokal — keine Cloud, keine externen Server.**

## Schnellstart (Lokal mit Handy-Taster & Gast-Queue im WLAN)

```bash
npm install
npm run build
npm run start
```

Oder im Entwicklungsmodus (ebenfalls direkt mit aktivem LAN-Sync):

```bash
npm run dev
```

Beim Start gibt `diashow` direkt die lokalen WLAN-Links aus (und zeigt in der App einen scannbaren QR-Code):
- **Beamer / TV**: `http://<DEINE-LAN-IP>:4173/diashow/?mode=stage`
- **Presenter-Cockpit (2. Bildschirm)**: `http://<DEINE-LAN-IP>:4173/diashow/?mode=presenter`
- **Handy-Taster & Gast-Queue**: `http://<DEINE-LAN-IP>:4173/diashow/?mode=remote`
- **WebRTC Cast-Empfänger**: `http://<DEINE-LAN-IP>:4173/diashow/cast/`

## Zwei-Bildschirm-Setup (Beamer/TV + Laptop + Handy)

1. **Beamer / Fernseher (Display 1)**: Öffne `?mode=stage` (oder klicke im Presenter-Cockpit auf **„📺 Beamer-Fenster öffnen“**), ziehe das Fenster auf den TV/Beamer und drücke `F` für Vollbild.
2. **Laptop (Display 2)**: Öffne `?mode=presenter`. Dort siehst du das aktuelle Dia, das nächste Dia, die komplette Magazin-Queue zum Umsortieren, getrennte Lüfter-/Wechsel-Lautstärkeregler, Projektor-Wechsel und den QR-Code.
3. **Handys im Raum**: QR-Code scannen → sofort öffnet sich der 1970er-**Taster** (Vor, Zurück, Pause, Fokus, Klopfen) **plus** der Button **„Foto vom Handy einwerfen“**, mit dem Freunde live weitere Bilder in die Queue werfen können!

## Eingebaute Diaprojektor-Modelle (erweiterbar)

Alle Modelle sind deklarativ in `src/projectors/models.ts` definiert und unterscheiden sich in Optik, Übergangs-Mechanik, Lampenblitz und Akustik:

| ID | Modell | Mechanik | Charakter |
|---|---|---|---|
| `valenta` | **Leitz Pradovit / Valenta** (1974) | Stabmagazin (Linear) | Messerscharf, schneller Seitenschub, greller Halogen-Blitz |
| `ektalite` | **Kodak Carousel / Ektalite** (1972) | Karussell (Rundmagazin) | Schwerkraft-Drop von oben mit Bounce, blendender 250W-Blitz, sattes *Ka-Klack* |
| `giga` | **Agfa Diamator / Giga** (1976) | Stabmagazin (Linear) | Warmes 2780K-Wohnzimmerlicht, hörbarer Lüfter, schwerer Doppel-Klack |
| `paximat` | **Braun Paximat Multimag** (1978) | Rundmagazin (Rotary) | Geschwungener Einzug, feiner Motor-Surr |
| `generic` | **70er Wohnzimmer-Klassiker** (1975) | Stabmagazin (Universal) | Ausgewogener Retro-Allrounder |

### Eigenes Projektor-Modell hinzufügen
- **Im Code**: Einfach ein neues `ProjectorModel`-Objekt in `src/projectors/models.ts` anhängen.
- **In der App**: Im Einstellungs-Menü (`S`) ein Modell als JSON kopieren, anpassen und über **„+ Eigenes Modell (JSON)“** importieren.

## Tastenkürzel & Easter Eggs

| Taste | Funktion |
|---|---|
| `Space` / `→` | Nächstes Dia |
| `←` | Vorheriges Dia |
| `P` | Pause / Weiter |
| `S` | Projektor-Einstellungen |
| `M` | Ton stumm / aktiv |
| `F` | Vollbild |
| `Esc` | Menüs schließen |
| `J` (oder 6× schnell `→`) | **Easter Egg:** Dia-Klemmer! (`Space` oder Klick zum Draufhauen) |
| `H` gedrückt halten | **Easter Egg:** 250W-Halogen-Überhitzung (Dia schmilzt!) |
| `T` (oder 5× Klick auf Typenschild) | **Easter Egg:** 1970er Fokus-Testbild (DIN 108) |

## Entwicklung & Tests

```bash
npm run typecheck   # TypeScript-Prüfung
npm test            # Vitest Unit- & LAN-Server-Tests
npm run build       # Produktions-Build (dist/)
```

## Audio-Credits
- Die mechanischen Dia-Wechsel-Aufnahmen (`public/audio/slide-1.mp3` – `slide-3.mp3`) basieren auf *„Reversal film projector“* von **Erik Pålsson** ([Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Reversal_film_projector..webm)), lizenziert unter **CC BY 3.0**, zugeschnitten, gefiltert und pro Projektor-Modell in Echtzeit über die Web Audio API moduliert.
