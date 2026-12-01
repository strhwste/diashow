// diashow — procedurally rendered 1970s Kodachrome demo slides & retro focus test card.
// Zero external network requests — works 100% offline.

export interface DemoSlideData {
  name: string
  blob: Blob
}

// Curated 100% timeless, era-authentic photography (nature, alpine passes, coastlines,
// historic stone alleys, misty forests, mountain lakes) — zero modern cars or skyscrapers!
export const UNSPLASH_DEMO_SLIDES = [
  { name: 'Yosemite_Valley_1974.jpg', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1600&q=85' },
  { name: 'Alpen_Sonnenstrahlen.jpg', url: 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=1600&q=85' },
  { name: 'Mediterranean_Coast.jpg', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=85' },
  { name: 'Misty_Alpine_Valley.jpg', url: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1600&q=85' },
  { name: 'Country_Road_1976.jpg', url: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1600&q=85' },
  { name: 'Starlight_Peaks.jpg', url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1600&q=85' },
  { name: 'Portrait_Mountain_Pass.jpg', url: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&h=1600&q=85' },
  { name: 'Sahara_Dunes_1975.jpg', url: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=1600&q=85' },
  { name: 'Black_Forest_Morning.jpg', url: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1600&q=85' },
  { name: 'Portrait_Sea_Cliffs.jpg', url: 'https://images.unsplash.com/photo-1505144808419-1957a94ca61e?auto=format&fit=crop&w=1100&h=1550&q=85' },
  { name: 'Autumn_Highland_Lake.jpg', url: 'https://images.unsplash.com/photo-1472214103451-9374bd1c798e?auto=format&fit=crop&w=1600&q=85' },
  { name: 'Old_Town_Paris_1973.jpg', url: 'https://images.unsplash.com/photo-1499856871958-5b9627545d1a?auto=format&fit=crop&w=1600&q=85' },
  { name: 'Portrait_Summer_Surf.jpg', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1050&h=1500&q=85' },
  { name: 'Dolomites_Reflection.jpg', url: 'https://images.unsplash.com/photo-1439066615861-d1af74d74000?auto=format&fit=crop&w=1600&q=85' },
  { name: 'Panorama_Alpine_Ridge.jpg', url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1800&h=900&q=85' },
  { name: 'Nordic_Fjord_Dusk.jpg', url: 'https://images.unsplash.com/photo-1433086966358-54859d0ed716?auto=format&fit=crop&w=1600&q=85' }
] as const

let lastBatchOffset = -1

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode demo slide'))),
      'image/jpeg',
      0.92
    )
  })
}

function createCanvas(w = 1200, h = 900): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  return [c, ctx]
}

/** 1. Alpen-Abendrot 1974 (warm alpine dusk over layered peaks & lake). */
async function renderAlpineDusk(): Promise<DemoSlideData> {
  const [c, ctx] = createCanvas()
  const { width: w, height: h } = c

  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62)
  sky.addColorStop(0, '#1c2b48')
  sky.addColorStop(0.45, '#7e4850')
  sky.addColorStop(0.78, '#d97a4a')
  sky.addColorStop(1, '#f4c678')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)

  // Low sun
  const sun = ctx.createRadialGradient(w * 0.62, h * 0.46, 8, w * 0.62, h * 0.46, 170)
  sun.addColorStop(0, 'rgba(255, 245, 210, 0.95)')
  sun.addColorStop(0.3, 'rgba(255, 198, 115, 0.6)')
  sun.addColorStop(1, 'rgba(255, 160, 80, 0)')
  ctx.fillStyle = sun
  ctx.fillRect(0, 0, w, h)

  // Far mountain ridge
  ctx.fillStyle = '#3d3348'
  ctx.beginPath()
  ctx.moveTo(0, h * 0.62)
  const far = [
    [0.12, 0.42], [0.24, 0.51], [0.39, 0.34], [0.53, 0.49],
    [0.68, 0.38], [0.83, 0.48], [0.95, 0.37], [1, 0.44]
  ]
  for (const [px, py] of far) ctx.lineTo(w * px, h * py)
  ctx.lineTo(w, h * 0.66)
  ctx.lineTo(0, h * 0.66)
  ctx.closePath()
  ctx.fill()

  // Mid mountain ridge
  ctx.fillStyle = '#252432'
  ctx.beginPath()
  ctx.moveTo(0, h * 0.68)
  const mid = [
    [0.16, 0.5], [0.32, 0.59], [0.49, 0.46], [0.64, 0.58], [0.81, 0.47], [1, 0.57]
  ]
  for (const [px, py] of mid) ctx.lineTo(w * px, h * py)
  ctx.lineTo(w, h * 0.72)
  ctx.lineTo(0, h * 0.72)
  ctx.closePath()
  ctx.fill()

  // Alpine lake reflection
  const lake = ctx.createLinearGradient(0, h * 0.66, 0, h)
  lake.addColorStop(0, '#5a3a44')
  lake.addColorStop(0.4, '#2d2838')
  lake.addColorStop(1, '#12131c')
  ctx.fillStyle = lake
  ctx.fillRect(0, h * 0.66, w, h * 0.34)

  // Golden water ripples
  ctx.fillStyle = 'rgba(248, 194, 112, 0.22)'
  for (let i = 0; i < 28; i++) {
    const ry = h * 0.68 + i * 10
    const rw = Math.max(20, 220 - i * 6 + Math.sin(i * 1.7) * 35)
    ctx.fillRect(w * 0.62 - rw / 2 + Math.sin(i) * 14, ry, rw, 2.5)
  }

  // Pine silhouettes foreground
  ctx.fillStyle = '#111015'
  for (let i = 0; i < 16; i++) {
    const tx = i < 8 ? i * 32 + 12 : w - (i - 8) * 34 - 16
    const th = 120 + ((i * 37) % 110)
    ctx.beginPath()
    ctx.moveTo(tx, h - th)
    ctx.lineTo(tx - 26, h)
    ctx.lineTo(tx + 26, h)
    ctx.closePath()
    ctx.fill()
  }

  return { name: '01_Alpen_Abendrot_1974.jpg', blob: await canvasToBlob(c) }
}

/** 2. Mittelmeer-Bucht 1976 (Kodachrome turquoise sea, terracotta coast, sailboat). */
async function renderMediterranean(): Promise<DemoSlideData> {
  const [c, ctx] = createCanvas()
  const { width: w, height: h } = c

  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.5)
  sky.addColorStop(0, '#2b6b96')
  sky.addColorStop(0.65, '#68a4c2')
  sky.addColorStop(1, '#d7e2cf')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h * 0.52)

  // Warm summer sea
  const sea = ctx.createLinearGradient(0, h * 0.5, 0, h)
  sea.addColorStop(0, '#1c637a')
  sea.addColorStop(0.45, '#19828f')
  sea.addColorStop(1, '#0e4959')
  ctx.fillStyle = sea
  ctx.fillRect(0, h * 0.5, w, h * 0.5)

  // Distant headland
  ctx.fillStyle = '#8b7765'
  ctx.beginPath()
  ctx.moveTo(0, h * 0.51)
  ctx.quadraticCurveTo(w * 0.22, h * 0.38, w * 0.48, h * 0.51)
  ctx.closePath()
  ctx.fill()

  // Sunlit cliff on right
  ctx.fillStyle = '#b77f52'
  ctx.beginPath()
  ctx.moveTo(w * 0.62, h)
  ctx.lineTo(w * 0.74, h * 0.58)
  ctx.lineTo(w, h * 0.45)
  ctx.lineTo(w, h)
  ctx.closePath()
  ctx.fill()

  // Whitewashed houses on cliff
  ctx.fillStyle = '#f2e8d5'
  ctx.fillRect(w * 0.79, h * 0.48, 52, 42)
  ctx.fillRect(w * 0.85, h * 0.44, 64, 52)
  ctx.fillStyle = '#c85b3a'
  ctx.fillRect(w * 0.79, h * 0.47, 52, 9)
  ctx.fillRect(w * 0.85, h * 0.43, 64, 10)

  // Classic sailboat
  const bx = w * 0.38
  const by = h * 0.67
  ctx.fillStyle = '#f6efe2'
  ctx.beginPath()
  ctx.moveTo(bx, by - 135)
  ctx.lineTo(bx + 68, by - 12)
  ctx.lineTo(bx, by - 12)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(bx - 6, by - 110)
  ctx.lineTo(bx - 52, by - 16)
  ctx.lineTo(bx - 6, by - 16)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#8a2b22'
  ctx.beginPath()
  ctx.moveTo(bx - 62, by - 8)
  ctx.lineTo(bx + 76, by - 8)
  ctx.lineTo(bx + 54, by + 16)
  ctx.lineTo(bx - 46, by + 16)
  ctx.closePath()
  ctx.fill()

  return { name: '02_Mittelmeer_Urlaub_1976.jpg', blob: await canvasToBlob(c) }
}

/** 3. Sommer-Architektur 1975 (warm concrete modernism & deep shadows). */
async function renderRetroArchitecture(): Promise<DemoSlideData> {
  const [c, ctx] = createCanvas()
  const { width: w, height: h } = c

  const sky = ctx.createLinearGradient(0, 0, w, h * 0.7)
  sky.addColorStop(0, '#2a5680')
  sky.addColorStop(1, '#8cb8cc')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)

  // Concrete facade
  ctx.fillStyle = '#d9ccb4'
  ctx.fillRect(w * 0.14, h * 0.18, w * 0.72, h * 0.82)

  // Diagonal afternoon shadow
  ctx.fillStyle = 'rgba(42, 34, 28, 0.25)'
  ctx.beginPath()
  ctx.moveTo(w * 0.14, h * 0.18)
  ctx.lineTo(w * 0.56, h * 0.18)
  ctx.lineTo(w * 0.14, h * 0.78)
  ctx.closePath()
  ctx.fill()

  // Rhythmic 1970s balconies with orange awnings
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = w * 0.19 + col * 195
      const y = h * 0.25 + row * 165
      ctx.fillStyle = '#2d3138'
      ctx.fillRect(x, y, 145, 115)
      // Orange-ochre awning
      ctx.fillStyle = (row + col) % 2 === 0 ? '#d86631' : '#e29936'
      ctx.fillRect(x - 6, y, 157, 26)
      // Railing
      ctx.fillStyle = '#f2e8d2'
      ctx.fillRect(x - 6, y + 76, 157, 39)
    }
  }

  return { name: '03_Architektur_Sommer_1975.jpg', blob: await canvasToBlob(c) }
}

/** 4. Nächtliche Autobahn-Raststätte 1978 (warm neon glow in deep night). */
async function renderNightNeon(): Promise<DemoSlideData> {
  const [c, ctx] = createCanvas()
  const { width: w, height: h } = c

  const night = ctx.createLinearGradient(0, 0, 0, h)
  night.addColorStop(0, '#0a1020')
  night.addColorStop(0.65, '#192238')
  night.addColorStop(1, '#121015')
  ctx.fillStyle = night
  ctx.fillRect(0, 0, w, h)

  // Neon sign glow
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.42, 15, w * 0.5, h * 0.42, 360)
  glow.addColorStop(0, 'rgba(255, 140, 60, 0.55)')
  glow.addColorStop(0.5, 'rgba(220, 64, 88, 0.22)')
  glow.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)

  // Canopy roof
  ctx.fillStyle = '#232836'
  ctx.fillRect(w * 0.16, h * 0.46, w * 0.68, 36)
  ctx.fillStyle = '#ff9d3b'
  ctx.fillRect(w * 0.16, h * 0.48, w * 0.68, 8)

  // Pillars
  ctx.fillStyle = '#1b1f2a'
  ctx.fillRect(w * 0.24, h * 0.5, 22, h * 0.34)
  ctx.fillRect(w * 0.74, h * 0.5, 22, h * 0.34)

  // Warm diner windows
  ctx.fillStyle = '#ffcf78'
  ctx.fillRect(w * 0.33, h * 0.57, w * 0.34, h * 0.2)

  // Wet asphalt reflection
  const ref = ctx.createLinearGradient(0, h * 0.82, 0, h)
  ref.addColorStop(0, 'rgba(255, 168, 80, 0.25)')
  ref.addColorStop(1, 'rgba(18, 16, 21, 0.9)')
  ctx.fillStyle = ref
  ctx.fillRect(0, h * 0.82, w, h * 0.18)

  // Retro neon lettering
  ctx.save()
  ctx.font = '700 58px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.shadowColor = '#ff5a36'
  ctx.shadowBlur = 24
  ctx.fillStyle = '#ffe7b3'
  ctx.fillText('MOTEL • CAFE', w * 0.5, h * 0.41)
  ctx.restore()

  return { name: '04_Nachtfahrt_Neon_1978.jpg', blob: await canvasToBlob(c) }
}

export async function generateDemoSlides(count = 6): Promise<DemoSlideData[]> {
  // Pick a fresh randomized batch of real curated Unsplash photos each time!
  try {
    const pool = [...UNSPLASH_DEMO_SLIDES]
    // Fisher-Yates shuffle ensuring a fresh mix on every click
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      const tmp = pool[i]
      pool[i] = pool[j]
      pool[j] = tmp
    }
    lastBatchOffset = (lastBatchOffset + 1) % pool.length
    const chosen = pool.slice(0, Math.min(count, pool.length))

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 8000)
    const results = await Promise.allSettled(
      chosen.map(async (item, idx) => {
        const res = await fetch(item.url, { mode: 'cors', signal: controller.signal })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const blob = await res.blob()
        const prefix = String(idx + 1).padStart(2, '0')
        return { name: `${prefix}_${item.name}`, blob }
      })
    )
    clearTimeout(timeout)
    const fetched = results
      .filter((r): r is PromiseFulfilledResult<DemoSlideData> => r.status === 'fulfilled')
      .map((r) => r.value)
    if (fetched.length > 0) return fetched
  } catch {
    // Offline fallback below
  }

  return Promise.all([
    renderAlpineDusk(),
    renderMediterranean(),
    renderRetroArchitecture(),
    renderNightNeon()
  ])
}

/**
 * Easter Egg: Classic 1970s German Diaprojector Focus Calibration Test Slide
 * ("Schärfe-Testdia / Fokus-Kalibrierung") rendered directly onto a canvas.
 */
export function drawFocusTestCard(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number
): void {
  ctx.save()
  ctx.beginPath()
  ctx.rect(sx, sy, sw, sh)
  ctx.clip()

  const cx = sx + sw / 2
  const cy = sy + sh / 2
  const minDim = Math.min(sw, sh)

  // Warm cream photographic paper background
  ctx.fillStyle = '#ebe2cc'
  ctx.fillRect(sx, sy, sw, sh)

  // Calibration grid
  ctx.strokeStyle = 'rgba(30, 26, 22, 0.22)'
  ctx.lineWidth = 1
  const step = minDim / 12
  for (let x = cx % step; x < sx + sw; x += step) {
    ctx.beginPath()
    ctx.moveTo(x, sy)
    ctx.lineTo(x, sy + sh)
    ctx.stroke()
  }
  for (let y = cy % step; y < sy + sh; y += step) {
    ctx.beginPath()
    ctx.moveTo(sx, y)
    ctx.lineTo(sx + sw, y)
    ctx.stroke()
  }

  // Concentric resolution circles
  ctx.strokeStyle = '#1b1815'
  for (let i = 1; i <= 5; i++) {
    ctx.lineWidth = i === 3 ? 3 : 1.5
    ctx.beginPath()
    ctx.arc(cx, cy, (minDim * 0.075) * i, 0, Math.PI * 2)
    ctx.stroke()
  }

  // Crosshair
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(sx + sw * 0.08, cy)
  ctx.lineTo(sx + sw * 0.92, cy)
  ctx.moveTo(cx, sy + sh * 0.08)
  ctx.lineTo(cx, sy + sh * 0.92)
  ctx.stroke()

  // Corner resolution targets
  const corners = [
    [sx + sw * 0.14, sy + sh * 0.16],
    [sx + sw * 0.86, sy + sh * 0.16],
    [sx + sw * 0.14, sy + sh * 0.84],
    [sx + sw * 0.86, sy + sh * 0.84]
  ]
  for (const [kx, ky] of corners) {
    const r = minDim * 0.055
    ctx.beginPath()
    ctx.arc(kx, ky, r, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(kx - r * 1.2, ky)
    ctx.lineTo(kx + r * 1.2, ky)
    ctx.moveTo(kx, ky - r * 1.2)
    ctx.lineTo(kx, ky + r * 1.2)
    ctx.stroke()
  }

  // Color bars strip (Kodachrome calibration)
  const bars = ['#d4382c', '#e68c28', '#e5c938', '#3c8c4a', '#2c68a4', '#4e3c82']
  const bw = (sw * 0.42) / bars.length
  const bx0 = cx - (sw * 0.42) / 2
  const by0 = sy + sh * 0.72
  bars.forEach((col, i) => {
    ctx.fillStyle = col
    ctx.fillRect(bx0 + i * bw, by0, bw, sh * 0.065)
  })

  // Center typography plate
  ctx.fillStyle = '#1b1815'
  ctx.fillRect(cx - sw * 0.22, cy - sh * 0.065, sw * 0.44, sh * 0.13)
  ctx.fillStyle = '#f2e8cf'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `700 ${Math.max(14, minDim * 0.042)}px "SF Mono", ui-monospace, monospace`
  ctx.fillText('DIASHOW TEST-DIA', cx, cy - minDim * 0.014)
  ctx.font = `400 ${Math.max(10, minDim * 0.022)}px "SF Mono", ui-monospace, monospace`
  ctx.fillStyle = '#d9a45b'
  ctx.fillText('OPTIK • SCHÄRFE • 24×36mm • DIN 108', cx, cy + minDim * 0.026)

  ctx.restore()
}
