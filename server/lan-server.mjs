// diashow — zero-dependency Local Network (LAN) Sync & Guest Queue Server.
//
// Works in two modes:
//   1. Attached as Vite dev/preview middleware (automatically active during `npm run dev` / `npm run preview`)
//   2. Standalone local server (`npm run start` -> `node server/lan-server.mjs`) serving `dist/`
//
// Everything stays 100% on your local Wi-Fi — no cloud, no external servers.

import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const MAX_UPLOAD_BYTES = 16 * 1024 * 1024 // 16 MB per photo

/** Detect the best private LAN IPv4 address for phone QR codes. */
export function getLanIp() {
  const nets = os.networkInterfaces()
  const candidates = []
  for (const entries of Object.values(nets)) {
    if (!entries) continue
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal) {
        candidates.push(info.address)
      }
    }
  }
  // Prefer 192.168.x.x or 10.x.x.x
  const preferred = candidates.find((ip) => ip.startsWith('192.168.') || ip.startsWith('10.'))
  return preferred || candidates[0] || '127.0.0.1'
}

/**
 * Create an in-memory LAN sync hub & HTTP middleware handler.
 * Can be mounted inside Vite (`server.middlewares.use`) or Node's `http.createServer`.
 */
export function createLanHub(options = {}) {
  const basePath = options.basePath ?? '/diashow'
  const clients = new Set()
  const uploads = new Map() // id -> { buffer, mime, name, addedBy, createdAt }
  let activeCastCode = ''
  let latestState = {
    index: 0,
    total: 0,
    slideName: '',
    nextSlideName: '',
    paused: false,
    preset: 'valenta',
    jammed: false,
    testCard: false,
    slides: []
  }

  function broadcast(eventObj) {
    const line = `data: ${JSON.stringify(eventObj)}\n\n`
    for (const res of clients) {
      try {
        res.write(line)
      } catch {
        clients.delete(res)
      }
    }
  }

  function readJsonBody(req) {
    return new Promise((resolve, reject) => {
      let size = 0
      const chunks = []
      req.on('data', (chunk) => {
        size += chunk.length
        if (size > MAX_UPLOAD_BYTES) {
          reject(new Error('Payload too large'))
          req.destroy()
          return
        }
        chunks.push(chunk)
      })
      req.on('end', () => {
        try {
          const raw = Buffer.concat(chunks).toString('utf8')
          resolve(raw ? JSON.parse(raw) : {})
        } catch (err) {
          reject(err)
        }
      })
      req.on('error', reject)
    })
  }

  function sendJson(res, status, data) {
    const body = JSON.stringify(data)
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*'
    })
    res.end(body)
  }

  async function handleRequest(req, res, next) {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
    let pathname = urlObj.pathname

    // Short Smart-TV shortcut: http://<LAN-IP>:<PORT>/tv -> auto-joins active cast or stage!
    if (
      (req.method === 'GET' || req.method === 'HEAD') &&
      (pathname === '/tv' || pathname === '/tv/' || pathname === `${basePath}/tv` || pathname === `${basePath}/tv/`)
    ) {
      const target = activeCastCode
        ? `${basePath}/cast/?code=${encodeURIComponent(activeCastCode)}`
        : `${basePath}/?mode=stage`
      res.writeHead(302, { Location: target, 'Cache-Control': 'no-store' })
      res.end()
      return true
    }

    // Strip optional /diashow prefix so API works under both /api/* and /diashow/api/*
    if (pathname.startsWith(`${basePath}/api/`)) {
      pathname = pathname.slice(basePath.length)
    }

    if (!pathname.startsWith('/api/')) {
      if (next) return next()
      return false
    }

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      })
      res.end()
      return true
    }

    // 1. LAN discovery info (used to build scannable QR codes)
    if (req.method === 'GET' && pathname === '/api/lan-info') {
      const hostHeader = req.headers.host || ''
      const portMatch = hostHeader.match(/:(\d+)$/)
      const port = options.port || (portMatch ? Number(portMatch[1]) : 5173)
      const lanIp = getLanIp()
      const origin = `http://${lanIp}:${port}`
      sendJson(res, 200, {
        lanIp,
        port,
        basePath,
        clientCount: clients.size,
        urls: {
          stage: `${origin}${basePath}/?mode=stage`,
          presenter: `${origin}${basePath}/?mode=presenter`,
          remote: `${origin}${basePath}/?mode=remote`,
          cast: `${origin}${basePath}/cast/`
        }
      })
      return true
    }

    // 2. Server-Sent Events stream for real-time sync
    if (req.method === 'GET' && pathname === '/api/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': '*'
      })
      res.write(`data: ${JSON.stringify({ type: 'state', payload: latestState })}\n\n`)
      clients.add(res)
      const heartbeat = setInterval(() => {
        try {
          res.write(': ping\n\n')
        } catch {
          clearInterval(heartbeat)
          clients.delete(res)
        }
      }, 20000)
      req.on('close', () => {
        clearInterval(heartbeat)
        clients.delete(res)
      })
      return true
    }

    // 3. Remote / Presenter commands
    if (req.method === 'POST' && pathname === '/api/command') {
      try {
        const body = await readJsonBody(req)
        broadcast({ type: 'command', payload: body })
        sendJson(res, 200, { ok: true })
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String(err?.message || err) })
      }
      return true
    }

    // 4. Projector state broadcast
    if (req.method === 'POST' && pathname === '/api/state') {
      try {
        const body = await readJsonBody(req)
        latestState = { ...latestState, ...body }
        broadcast({ type: 'state', payload: latestState })
        sendJson(res, 200, { ok: true })
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String(err?.message || err) })
      }
      return true
    }

    // 5. Guest photo upload into the live queue!
    if (req.method === 'POST' && pathname === '/api/upload') {
      try {
        const body = await readJsonBody(req)
        const dataUrl = String(body.dataUrl || '')
        const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/)
        if (!match) {
          sendJson(res, 400, { ok: false, error: 'Ungültiges Bildformat' })
          return true
        }
        const mime = match[1]
        const buffer = Buffer.from(match[2], 'base64')
        const id = `up_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
        const name = String(body.name || `Gast_${id}.jpg`).slice(0, 120)
        const addedBy = String(body.addedBy || 'Gast').slice(0, 40)
        const playNext = body.playNext !== false

        uploads.set(id, { buffer, mime, name, addedBy, createdAt: Date.now() })
        // Cap memory to last 80 guest photos
        if (uploads.size > 80) {
          const oldest = uploads.keys().next().value
          if (oldest) uploads.delete(oldest)
        }

        const slideUrl = `${basePath}/api/uploads/${id}`
        const payload = { id, name, addedBy, url: slideUrl, playNext }
        broadcast({ type: 'slide-added', payload })
        sendJson(res, 200, { ok: true, slide: payload })
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String(err?.message || err) })
      }
      return true
    }

    // 6. Serve uploaded guest photos over LAN
    if (req.method === 'GET' && pathname.startsWith('/api/uploads/')) {
      const id = pathname.slice('/api/uploads/'.length)
      const item = uploads.get(id)
      if (!item) {
        sendJson(res, 404, { ok: false, error: 'Not found' })
        return true
      }
      res.writeHead(200, {
        'Content-Type': item.mime,
        'Cache-Control': 'public, max-age=3600',
        'Access-Control-Allow-Origin': '*'
      })
      res.end(item.buffer)
      return true
    }

    // 7. WebRTC signaling relay for /cast/
    if (req.method === 'POST' && pathname === '/api/signal') {
      try {
        const body = await readJsonBody(req)
        if (body?.code && typeof body.code === 'string') {
          activeCastCode = body.code.slice(0, 12)
        }
        broadcast({ type: 'webrtc-signal', payload: body })
        sendJson(res, 200, { ok: true })
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String(err?.message || err) })
      }
      return true
    }

    sendJson(res, 404, { ok: false, error: 'Unknown API endpoint' })
    return true
  }

  return {
    handleRequest,
    broadcast,
    getState: () => latestState
  }
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
}

// Standalone execution: `node server/lan-server.mjs`
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const port = Number(process.env.PORT || 4173)
  const distDir = path.resolve(__dirname, '..', 'dist')
  const basePath = '/diashow'
  const hub = createLanHub({ port, basePath })

  const server = http.createServer(async (req, res) => {
    const handled = await hub.handleRequest(req, res)
    if (handled) return

    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
    let reqPath = urlObj.pathname

    if (reqPath === '/' || reqPath === basePath) {
      res.writeHead(302, { Location: `${basePath}/` })
      res.end()
      return
    }

    if (reqPath.startsWith(basePath)) {
      reqPath = reqPath.slice(basePath.length) || '/'
    }
    if (reqPath.endsWith('/')) reqPath += 'index.html'

    const filePath = path.normalize(path.join(distDir, reqPath))
    if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      const fallback = path.join(distDir, 'index.html')
      if (fs.existsSync(fallback)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        fs.createReadStream(fallback).pipe(res)
        return
      }
      res.writeHead(404)
      res.end('Not Found — run `npm run build` first.')
      return
    }

    const ext = path.extname(filePath).toLowerCase()
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' })
    fs.createReadStream(filePath).pipe(res)
  })

  server.listen(port, '0.0.0.0', () => {
    const ip = getLanIp()
    console.log('\n📽️  diashow — Lokaler LAN-Server läuft!\n')
    console.log(`   Beamer / TV:        http://${ip}:${port}${basePath}/?mode=stage`)
    console.log(`   Presenter-Cockpit:  http://${ip}:${port}${basePath}/?mode=presenter`)
    console.log(`   Handy-Taster:       http://${ip}:${port}${basePath}/?mode=remote`)
    console.log(`   Cast-Empfänger:     http://${ip}:${port}${basePath}/cast/\n`)
  })
}
