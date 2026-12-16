/**
 * COC API Proxy — zero dependency (chỉ dùng Node built-in)
 *
 * Chạy trên VPS có IP TĨNH. IP này sẽ được whitelist trên developer.clashofclans.com
 * nên không bị lỗi 403 như khi gọi trực tiếp từ Vercel/serverless.
 *
 * Cách hoạt động:
 *   Next.js app  ──(Bearer <PROXY_TOKEN>)──▶  Proxy này  ──(Bearer <COC_API_KEY>)──▶  api.clashofclans.com
 *
 * Proxy nhận path /v1/... từ client, giữ nguyên, chỉ thay header Auth orization
 * bằng COC_API_KEY thật (lưu trong env của VPS, client không bao giờ thấy key thật).
 *
 * Biến môi trường bắt buộc:
 *   COC_API_KEY   – API key thật lấy ở developer.clashofclans.com
 *   PROXY_TOKEN   – chuỗi bí mật do bạn tự đặt; client phải gửi đúng mới cho qua
 *   PORT          – (tuỳ chọn) mặc định 8080
 *   COC_UPSTREAM  – (tuỳ chọn) mặc định https://api.clashofclans.com
 */

const http = require('http')
const https = require('https')
const { URL } = require('url')

const PORT = Number(process.env.PORT || 8080)
const COC_UPSTREAM = process.env.COC_UPSTREAM || 'https://api.clashofclans.com'
const COC_API_KEY = process.env.COC_API_KEY
const PROXY_TOKEN = process.env.PROXY_TOKEN

// Chỉ cho phép GET và chỉ đường dẫn /v1/ của COC (tránh bị lạm dụng làm open proxy)
const ALLOWED_PATH = /^\/v1\//

if (!COC_API_KEY || !PROXY_TOKEN) {
  console.error('[FATAL] Thiếu COC_API_KEY hoặc PROXY_TOKEN. Hãy set biến môi trường trước khi chạy.')
  process.exit(1)
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj)
  res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) })
  res.end(body)
}

const server = http.createServer((clientReq, clientRes) => {
  // 1) Xác thực token bí mật
  const auth = clientReq.headers['authorization'] || ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : ''
  if (token !== PROXY_TOKEN) {
    return sendJson(clientRes, 401, { reason: 'accessDenied', message: 'Invalid proxy token' })
  }

  // 2) Chỉ cho GET
  if (clientReq.method !== 'GET') {
    return sendJson(clientRes, 405, { reason: 'methodNotAllowed', message: 'Only GET is allowed' })
  }

  // 3) Chỉ cho path /v1/
  const parsed = new URL(clientReq.url, 'http://localhost')
  if (!ALLOWED_PATH.test(parsed.pathname)) {
    return sendJson(clientRes, 403, { reason: 'pathNotAllowed', message: 'Only /v1/ paths are allowed' })
  }

  // 4) Forward sang COC, thay Authorization bằng key thật
  const upstream = new URL(parsed.pathname + parsed.search, COC_UPSTREAM)
  const isHttps = upstream.protocol === 'https:'
  const transport = isHttps ? https : http
  const options = {
    method: 'GET',
    hostname: upstream.hostname,
    port: upstream.port || (isHttps ? 443 : 80),
    path: upstream.pathname + upstream.search,
    headers: {
      Authorization: `Bearer ${COC_API_KEY}`,
      Accept: 'application/json',
    },
  }

  const proxyReq = transport.request(options, (proxyRes) => {
    clientRes.writeHead(proxyRes.statusCode, { 'content-type': 'application/json' })
    proxyRes.pipe(clientRes)
  })

  proxyReq.on('error', (err) => {
    console.error('[upstream error]', err.message)
    sendJson(clientRes, 502, { reason: 'upstreamError', message: err.message })
  })

  proxyReq.end()
})

server.listen(PORT, () => {
  console.log(`COC proxy listening on :${PORT}`)
  console.log(`Upstream: ${COC_UPSTREAM}`)
})
