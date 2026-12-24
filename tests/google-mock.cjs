// Google falso para testes: login (PC e web), token, as duas APIs do YouTube e a pasta do app no Drive. Uso: node tests/google-mock.cjs PORTA
const http = require('node:http')
const port = +process.argv[2] || 4400
const state = { refreshOk: true, analyticsOn: true, driveOn: true, silentOk: true, calls: [], files: {} }
let fileSeq = 0
const SC = 'https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly https://www.googleapis.com/auth/drive.appdata'
const now = Date.now()
const iso = (h) => new Date(now + h * 36e5).toISOString()
const videos = [
  { id: 'vid1', title: 'Quanto custa o inventário do molodoy?', privacy: 'public', published: iso(-30), dur: 'PT48S', views: 15400 },
  { id: 'vid2', title: 'Clutch impossível no Mirage', privacy: 'public', published: iso(-80), dur: 'PT35S', views: 8200 },
  { id: 'vid3', title: 'Montei o setup mais barato possível', privacy: 'public', published: iso(-200), dur: 'PT14M20S', views: 3100 },
  { id: 'vid4', title: 'Skin nova da operação', privacy: 'private', publishAt: iso(50), dur: 'PT40S', views: 0 },
  { id: 'vid5', title: 'Rascunho que não saiu', privacy: 'private', dur: 'PT20S', views: 0 },
]
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, PATCH, DELETE' }
const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json', ...CORS }); res.end(JSON.stringify(body)) }
const bodyOf = (req) => new Promise((ok) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => ok(b)) })
function drive(req, res, u) {
  if (!state.driveOn) return json(res, 403, { error: { code: 403, message: 'Google Drive API has not been used in project 1 before or it is disabled.', errors: [{ reason: 'accessNotConfigured' }] } }), true
  const m = u.pathname.match(/^\/(upload\/)?drive\/v3\/files(?:\/([\w-]+))?$/)
  if (!m) return false
  const [, up, id] = m
  const stamp = () => new Date(Date.now() + fileSeq).toISOString()
  if (req.method === 'GET' && !id) {
    const q = u.searchParams.get('q') || ''
    const eq = q.match(/^name='(.+)'$/), has = q.match(/^name contains '(.+)'$/)
    const files = Object.entries(state.files).filter(([, f]) => (eq ? f.name === eq[1] : has ? f.name.includes(has[1]) : true)).map(([id, f]) => ({ id, name: f.name, modifiedTime: f.modifiedTime }))
    return json(res, 200, { files }), true
  }
  if (req.method === 'GET' && id) { const f = state.files[id]; if (!f) return json(res, 404, {}), true; res.writeHead(200, { 'content-type': f.type, ...CORS }); res.end(f.content); return true }
  if (req.method === 'POST' && up) {
    bodyOf(req).then((b) => {
      const bd = req.headers['content-type'].split('boundary=')[1]
      const parts = b.split('--' + bd).slice(1, -1).map((x) => x.replace(/^\r\n/, '').replace(/\r\n$/, ''))
      const [h1, meta] = parts[0].split('\r\n\r\n'); const i = parts[1].indexOf('\r\n\r\n')
      const type = parts[1].slice(0, i).replace(/^Content-Type: /i, ''); const content = parts[1].slice(i + 4)
      const fid = 'f' + ++fileSeq
      state.files[fid] = { name: JSON.parse(meta).name, content, type, modifiedTime: stamp() }
      json(res, 200, { id: fid, modifiedTime: state.files[fid].modifiedTime })
    }); return true
  }
  if (req.method === 'PATCH' && up && id) {
    bodyOf(req).then((b) => { const f = state.files[id]; fileSeq++; f.content = b; f.modifiedTime = stamp(); json(res, 200, { id, modifiedTime: f.modifiedTime }) }); return true
  }
  return false
}
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x')
  state.calls.push(u.pathname)
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end() }
  if (u.pathname === '/control') { Object.assign(state, JSON.parse(u.searchParams.get('set') || '{}')); return json(res, 200, state) }
  if (u.pathname === '/auth' && u.searchParams.get('response_type') === 'token') {
    const r = u.searchParams.get('redirect_uri'), st = u.searchParams.get('state')
    const silent = u.searchParams.get('prompt') === 'none'
    const asked = u.searchParams.get('scope') || ''
    if (state.brandDrive && asked.includes('drive') && asked.includes('youtube')) { res.writeHead(200, { 'content-type': 'text/html' }); return res.end('Serviço indisponível') }
    const scope = state.noDrive ? asked.replace(/ ?\S+drive.appdata/, '') : asked
    res.writeHead(302, { location: silent && !state.silentOk ? `${r}#error=interaction_required&state=${st}` : `${r}#access_token=tokweb${Date.now()}&token_type=Bearer&expires_in=${state.webExpires ?? 3600}&scope=${encodeURIComponent(scope)}&state=${st}` })
    return res.end()
  }
  if (u.pathname === '/auth') {
    state.lastAuthScope = u.searchParams.get('scope'); res.writeHead(302, { location: `${u.searchParams.get('redirect_uri')}/?code=codigo&state=${u.searchParams.get('state')}` }); return res.end() }
  if (u.pathname === '/token') {
    let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
      const p = new URLSearchParams(b)
      if (p.get('grant_type') === 'refresh_token' && !state.refreshOk) return json(res, 400, { error: 'invalid_grant' })
      if (p.get('grant_type') === 'authorization_code' && (!p.get('code_verifier') || p.get('client_secret') !== 'segredo')) return json(res, 401, { error: 'invalid_client' })
      json(res, 200, { access_token: 'tok' + Date.now(), expires_in: 3600, refresh_token: 'refresh', scope: state.noDrive ? (state.lastAuthScope || SC).replace(/ ?\S+drive.appdata/, '') : state.lastAuthScope || SC })
    }); return
  }
  if (u.pathname === '/releases/latest') return state.release ? json(res, 200, state.release) : json(res, 404, { message: 'Not Found' })
  if (u.pathname === '/arquivo.exe') { const b = require('node:fs').readFileSync('/tmp/t/blob.bin'); res.writeHead(200, { 'content-length': b.length }); return res.end(b) }
  if (u.pathname === '/revoke') return json(res, 200, {})
  if (!/^Bearer tok/.test(req.headers.authorization || '')) return json(res, 401, { error: { message: 'no auth' } })
  if (drive(req, res, u)) return
  if (u.pathname === '/youtube/v3/channels') return json(res, 200, { items: [{ id: 'UC1', snippet: { title: 'Canal do Jota', thumbnails: { medium: { url: '' } } }, contentDetails: { relatedPlaylists: { uploads: 'UU1' } }, statistics: { subscriberCount: '12850', viewCount: '901000', videoCount: '5' } }] })
  if (u.pathname === '/youtube/v3/playlistItems') return json(res, 200, { items: videos.map((v) => ({ contentDetails: { videoId: v.id } })) })
  if (u.pathname === '/youtube/v3/videos') return json(res, 200, { items: videos.filter((v) => u.searchParams.get('id').split(',').includes(v.id)).map((v) => ({
    id: v.id, snippet: { title: v.title, publishedAt: v.published ?? iso(-1), thumbnails: { medium: { url: '' } } }, contentDetails: { duration: v.dur },
    status: { privacyStatus: v.privacy, ...(v.publishAt ? { publishAt: v.publishAt } : {}) }, statistics: { viewCount: String(v.views), likeCount: '120', commentCount: '14' } })) })
  if (u.pathname === '/v2/reports') {
    if (!state.analyticsOn) return json(res, 403, { error: { code: 403, message: 'YouTube Analytics API has not been used', errors: [{ reason: 'accessNotConfigured' }] } })
    const f = (u.searchParams.get('filters') || '').match(/^video==(.+)$/)
    if (f) {
      const v = videos.find((x) => x.id === f[1]); const start = u.searchParams.get('startDate'), endD = u.searchParams.get('endDate')
      const rows = []; for (let t = Date.parse(start); t <= Date.parse(endD); t += 864e5) { const i = rows.length; rows.push([new Date(t).toISOString().slice(0, 10), Math.round(((v ? v.views : 0) / 10) * (i < 2 ? 3 : 0.5))]) }
      state.earlyCalls = (state.earlyCalls || 0) + 1
      return json(res, 200, { rows })
    }
    // Como o de verdade: o Analytics fica uns dias atrás (por vídeo conta um pouco menos que o vídeo; por dia, só até 3 dias atrás).
    if (u.searchParams.get('dimensions') === 'video') return json(res, 200, { rows: videos.filter((v) => v.views).map((v, i) => [v.id, Math.round(v.views * 0.9), v.views / 3, 31 - i * 4, 72 - i * 9, 40 - i * 10, 300, 12]) })
    return json(res, 200, { rows: Array.from({ length: 25 }, (_, i) => [new Date(now - (27 - i) * 864e5).toISOString().slice(0, 10), 900 + Math.round(600 * Math.sin(i / 3)) + i * 40, 12 + (i % 5), 2, 3000]) })
  }
  json(res, 404, { error: { message: 'not found ' + u.pathname } })
}).listen(port, '127.0.0.1', () => console.log('mock on', port))
