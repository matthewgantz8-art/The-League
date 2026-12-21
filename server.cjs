// Railway web service. Auth, persistence and Realtime are served by Supabase.
// Only the finished HTML is public. Never serve the directory, SQL or test files.
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')
const raw = fs.readFileSync(path.join(__dirname, 'index.html'))
const gz = zlib.gzipSync(raw, { level: 4 })
const port = Number(process.env.PORT || 8080)
const app = http.createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Permissions-Policy', 'microphone=(), camera=(), geolocation=()')
  res.setHeader('Cache-Control', 'no-cache')
  const route = req.url.split('?')[0]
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
