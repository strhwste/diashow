import { describe, expect, it, afterAll } from 'vitest'
import http from 'node:http'
import { createLanHub } from '../server/lan-server.mjs'

describe('Local LAN Sync & Guest Queue Server', () => {
  const hub = createLanHub({ basePath: '/diashow', port: 0 })
  const server = http.createServer((req, res) => {
    void hub.handleRequest(req, res)
  })

  const ready = new Promise<number>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      resolve(typeof addr === 'object' && addr ? addr.port : 0)
    })
  })

  afterAll(() => {
    server.close()
  })

  it('returns LAN discovery URLs on /diashow/api/lan-info', async () => {
    const port = await ready
    const res = await fetch(`http://127.0.0.1:${port}/diashow/api/lan-info`)
    expect(res.status).toBe(200)
    const data = (await res.json()) as { urls: { remote: string; presenter: string; stage: string } }
    expect(data.urls.remote).toContain('?mode=remote')
    expect(data.urls.presenter).toContain('?mode=presenter')
    expect(data.urls.stage).toContain('?mode=stage')
  })

  it('stores guest photo uploads in memory and serves them back locally', async () => {
    const port = await ready
    // Tiny 1x1 transparent PNG
    const tinyPng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

    const upRes = await fetch(`http://127.0.0.1:${port}/diashow/api/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'party.png',
        addedBy: 'Lena',
        dataUrl: tinyPng,
        playNext: true
      })
    })
    expect(upRes.status).toBe(200)
    const upJson = (await upRes.json()) as { ok: boolean; slide: { url: string; addedBy: string } }
    expect(upJson.ok).toBe(true)
    expect(upJson.slide.addedBy).toBe('Lena')

    const imgRes = await fetch(`http://127.0.0.1:${port}${upJson.slide.url}`)
    expect(imgRes.status).toBe(200)
    expect(imgRes.headers.get('content-type')).toBe('image/png')
  })

  it('updates and persists latest state via POST /diashow/api/state', async () => {
    const port = await ready
    const res = await fetch(`http://127.0.0.1:${port}/diashow/api/state`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ index: 2, total: 5, preset: 'ektalite' })
    })
    expect(res.status).toBe(200)
    expect(hub.getState().preset).toBe('ektalite')
    expect(hub.getState().index).toBe(2)
  })
})
