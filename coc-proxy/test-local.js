// Test cục bộ: chạy proxy với 1 upstream giả, kiểm tra auth + path guard + forward.
const http = require('http')
const path = require('path')

let lastAuth = null
const fake = http.createServer((req, res) => {
  lastAuth = req.headers['authorization'] // xem proxy có thay key chưa
  res.writeHead(200, { 'content-type': 'application/json' })
  res.end(JSON.stringify([{ tag: '#A', name: 'X', leagueTier: { name: 'Legend I' }, trophies: 3540 }]))
})

async function main() {
  await new Promise((r) => fake.listen(9911, r))

  process.env.COC_UPSTREAM = 'http://127.0.0.1:9911'
  process.env.COC_API_KEY = 'realkey'
  process.env.PROXY_TOKEN = 'secret'
  process.env.PORT = '9912'
  require(path.join(__dirname, 'server.js'))
  await new Promise((r) => setTimeout(r, 300))

  const t = async (label, hdr, url) => {
    const res = await fetch(url, { headers: hdr })
    const body = await res.text()
    console.log(label, '->', res.status, body.slice(0, 90))
  }

  await t('[1 valid token   ]', { Authorization: 'Bearer secret' }, 'http://127.0.0.1:9912/v1/clans/%23PLUCPCYG/members')
  console.log('    upstream saw Authorization =', lastAuth, '(phải là Bearer realkey)')
  await t('[2 wrong token   ]', { Authorization: 'Bearer wrong' }, 'http://127.0.0.1:9912/v1/clans/%23X/members')
  await t('[3 bad path      ]', { Authorization: 'Bearer secret' }, 'http://127.0.0.1:9912/other/path')

  fake.close()
  process.exit(0)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
