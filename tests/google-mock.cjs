// Google falso para testes: login, token e as duas APIs do YouTube. Uso: node tests/google-mock.cjs PORTA
const http = require('node:http')
const port = +process.argv[2] || 4400
const state = { refreshOk: true, analyticsOn: true, calls: [] }
const now = Date.now()
const iso = (h) => new Date(now + h * 36e5).toISOString()
const videos = [
  { id: 'vid1', title: 'Quanto custa o inventário do molodoy?', privacy: 'public', published: iso(-30), dur: 'PT48S', views: 15400 },
  { id: 'vid2', title: 'Clutch impossível no Mirage', privacy: 'public', published: iso(-80), dur: 'PT35S', views: 8200 },
  { id: 'vid3', title: 'Montei o setup mais barato possível', privacy: 'public', published: iso(-200), dur: 'PT14M20S', views: 3100 },
  { id: 'vid4', title: 'Skin nova da operação', privacy: 'private', publishAt: iso(50), dur: 'PT40S', views: 0 },
  { id: 'vid5', title: 'Rascunho que não saiu', privacy: 'private', dur: 'PT20S', views: 0 },
]
const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)) }
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x')
  state.calls.push(u.pathname)
  if (u.pathname === '/control') { Object.assign(state, JSON.parse(u.searchParams.get('set') || '{}')); return json(res, 200, state) }
  if (u.pathname === '/auth') { res.writeHead(302, { location: `${u.searchParams.get('redirect_uri')}/?code=codigo&state=${u.searchParams.get('state')}` }); return res.end() }
  if (u.pathname === '/token') {
    let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
      const p = new URLSearchParams(b)
      if (p.get('grant_type') === 'refresh_token' && !state.refreshOk) return json(res, 400, { error: 'invalid_grant' })
      if (p.get('grant_type') === 'authorization_code' && (!p.get('code_verifier') || p.get('client_secret') !== 'segredo')) return json(res, 401, { error: 'invalid_client' })
      json(res, 200, { access_token: 'tok' + Date.now(), expires_in: 3600, refresh_token: 'refresh', scope: 'https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly' })
    }); return
  }
  if (u.pathname === '/releases/latest') return state.release ? json(res, 200, state.release) : json(res, 404, { message: 'Not Found' })
  if (u.pathname === '/arquivo.exe') { const b = require('node:fs').readFileSync('/tmp/t/blob.bin'); res.writeHead(200, { 'content-length': b.length }); return res.end(b) }
  if (u.pathname === '/revoke') return json(res, 200, {})
  if (!/^Bearer tok/.test(req.headers.authorization || '')) return json(res, 401, { error: { message: 'no auth' } })
  if (u.pathname === '/youtube/v3/channels') return json(res, 200, { items: [{ id: 'UC1', snippet: { title: 'Canal do Jota', thumbnails: { medium: { url: '' } } }, contentDetails: { relatedPlaylists: { uploads: 'UU1' } }, statistics: { subscriberCount: '12850', viewCount: '901000', videoCount: '5' } }] })
  if (u.pathname === '/youtube/v3/playlistItems') return json(res, 200, { items: videos.map((v) => ({ contentDetails: { videoId: v.id } })) })
  if (u.pathname === '/youtube/v3/videos') return json(res, 200, { items: videos.filter((v) => u.searchParams.get('id').split(',').includes(v.id)).map((v) => ({
    id: v.id, snippet: { title: v.title, publishedAt: v.published ?? iso(-1), thumbnails: { medium: { url: '' } } }, contentDetails: { duration: v.dur },
    status: { privacyStatus: v.privacy, ...(v.publishAt ? { publishAt: v.publishAt } : {}) }, statistics: { viewCount: String(v.views), likeCount: '120', commentCount: '14' } })) })
  if (u.pathname === '/v2/reports') {
    if (!state.analyticsOn) return json(res, 403, { error: { code: 403, message: 'YouTube Analytics API has not been used', errors: [{ reason: 'accessNotConfigured' }] } })
    if (u.searchParams.get('dimensions') === 'video') return json(res, 200, { rows: videos.filter((v) => v.views).map((v, i) => [v.id, v.views, v.views / 3, 31 - i * 4, 72 - i * 9, 40 - i * 10, 300, 12]) })
    return json(res, 200, { rows: Array.from({ length: 28 }, (_, i) => [new Date(now - (27 - i) * 864e5).toISOString().slice(0, 10), 900 + Math.round(600 * Math.sin(i / 3)) + i * 40, 12 + (i % 5), 2, 3000]) })
  }
  json(res, 404, { error: { message: 'not found ' + u.pathname } })
}).listen(port, '127.0.0.1', () => console.log('mock on', port))
