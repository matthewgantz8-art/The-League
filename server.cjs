// Railway web service. Auth, persistence and Realtime are served by Supabase.
// Only the finished HTML is public. Never serve the directory, SQL or test files.
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')
const raw = fs.readFileSync(path.join(__dirname, 'index.html'))
const gz = zlib.gzipSync(raw, { level: 4 })
const port = Number(process.env.PORT || 8080)
// Optional same-origin fallback when public Presence channels are disabled.
// Store only opaque per-player keys and per-tab expirations in this process.
const visits = new Map()
function countOnline(req,res) {
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Type','application/json')
  const finish = code => { res.writeHead(code); res.end('{}') }
  const site = req.headers['sec-fetch-site']
  if (site && site !== 'same-origin' && site !== 'none') return finish(403)
  const now = Date.now()
  for (const [k, expires] of visits) if (expires <= now) visits.delete(k)
  if (req.method === 'POST') {
    const key = req.headers['x-league-player'], tab = req.headers['x-league-tab']
    const state = req.headers['x-league-state']
    if (!/^[a-f0-9]{32}$/.test(key) || !/^[a-f0-9-]{36}$/.test(tab) ||
        !['active','leave'].includes(state)) return finish(400)
    const session = key + tab
    if (state === 'leave') visits.delete(session)
    else {
      if (!visits.has(session) && visits.size >= 4096) return finish(503)
      visits.set(session, now + 48000)
    }
  } else if (req.method !== 'GET') return finish(405)
  const players = new Set()
  for (const k of visits.keys()) players.add(k.slice(0,32))
  res.end(JSON.stringify({online:players.size}))
}
const app = http.createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Permissions-Policy', 'microphone=(), camera=(), geolocation=()')
  res.setHeader('Cache-Control', 'no-cache')
  const route = req.url.split('?')[0]
  if (route === '/online-count') return countOnline(req,res)
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405)
    return res.end()
  }
  if (route === '/health') {
    res.writeHead(200, { 'Content-Type': 'text/plain' })
    return res.end('ok')
  }
  if (!['/', '/index.html'].includes(route)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' })
    return res.end('Not found')
  }
  const useGzip = /\bgzip\b/.test(req.headers['accept-encoding'] || '')
  const bytes = useGzip ? gz : raw
  if (useGzip) res.setHeader('Content-Encoding', 'gzip')
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': bytes.length,
    Vary: 'Accept-Encoding',
  })
  res.end(req.method === 'HEAD' ? undefined : bytes)
})
app.listen(port, '0.0.0.0', () => console.log('The League listening on port ' + port))
process.on('SIGTERM', () => app.close())
