/**
 * Login Google e chamadas às APIs do YouTube, feitos no processo principal.
 * O token nunca chega à tela: ela pede uma URL de API e recebe só o JSON.
 */
const { app, safeStorage, shell } = require('electron')
const crypto = require('node:crypto')
const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')

// Em testes, ESTUDIO_GOOGLE_MOCK aponta todos os endereços do Google para um servidor local.
const MOCK = process.env.ESTUDIO_GOOGLE_MOCK
const AUTH = MOCK ? MOCK + '/auth' : 'https://accounts.google.com/o/oauth2/v2/auth'
const TOKEN = MOCK ? MOCK + '/token' : 'https://oauth2.googleapis.com/token'
const REVOKE = MOCK ? MOCK + '/revoke' : 'https://oauth2.googleapis.com/revoke'
const APIS = ['https://www.googleapis.com/youtube/v3/', 'https://youtubeanalytics.googleapis.com/v2/', 'https://www.googleapis.com/drive/v3/files', 'https://www.googleapis.com/upload/drive/v3/files']
const real = (url) => (MOCK ? url.replace('https://www.googleapis.com', MOCK).replace('https://youtubeanalytics.googleapis.com', MOCK) : url)
const YT = ['https://www.googleapis.com/auth/youtube.readonly', 'https://www.googleapis.com/auth/yt-analytics.readonly']
// drive.appdata: uma pasta escondida do Drive que só este app enxerga, usada para sincronizar com o iPhone.
// É um login separado: canais em Conta de Marca não têm Drive, então o Drive usa a conta pessoal.
const DRIVE = 'https://www.googleapis.com/auth/drive.appdata'
const SCOPES = YT

const file = () => path.join(app.getPath('userData'), 'dados', 'youtube.bin')
function save(v) {
  fs.mkdirSync(path.dirname(file()), { recursive: true })
  const raw = JSON.stringify(v)
  fs.writeFileSync(file(), safeStorage.isEncryptionAvailable() ? Buffer.concat([Buffer.from('E1'), safeStorage.encryptString(raw)]) : Buffer.from('P1' + raw))
}
function read() {
  try {
    const b = fs.readFileSync(file())
    const tag = b.subarray(0, 2).toString()
    return JSON.parse(tag === 'E1' ? safeStorage.decryptString(b.subarray(2)) : b.subarray(2).toString())
  } catch { return {} }
}
const none = () => ({ token: '', until: 0 })
const access = { yt: none(), drive: none() }

const b64url = (b) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
async function tokenRequest(body) {
  const r = await fetch(TOKEN, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) { const e = new Error(j.error_description || j.error || 'token'); e.code = j.error; throw e }
  return j
}

let pending
/** Abre o login no navegador e espera a volta em um endereço local temporário. */
async function connect(clientId, clientSecret, which = 'yt') {
  const want = which === 'drive' ? [DRIVE] : SCOPES
  clientId = String(clientId || '').trim()
  clientSecret = String(clientSecret || '').trim()
  if (!/\.apps\.googleusercontent\.com$/.test(clientId)) return { ok: false, error: 'O ID do cliente termina com .apps.googleusercontent.com. Confira se copiou o ID inteiro.' }
  if (!clientSecret) return { ok: false, error: 'Cole também a chave secreta do cliente.' }
  pending?.cancel()
  const verifier = b64url(crypto.randomBytes(48))
  const state = b64url(crypto.randomBytes(16))
  const server = http.createServer()
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  const redirect = `http://127.0.0.1:${server.address().port}`
  const code = new Promise((ok, no) => {
    const timer = setTimeout(() => no(new Error('tempo')), 5 * 60e3)
    pending = { cancel: () => { clearTimeout(timer); no(new Error('cancelado')) } }
    server.on('request', (req, res) => {
      const u = new URL(req.url, redirect)
      if (u.pathname !== '/') { res.writeHead(404).end(); return }
      const good = u.searchParams.get('state') === state && u.searchParams.get('code')
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      res.end(`<!doctype html><meta charset="utf-8"><title>Estúdio do canal</title><body style="font-family:system-ui;background:#FB3C79;color:#1C181F;display:grid;place-items:center;height:100vh;margin:0"><div style="text-align:center"><h1>${good ? 'YouTube conectado' : 'Não deu para conectar'}</h1><p>${good ? 'Pode fechar esta aba e voltar ao Estúdio do canal.' : 'Volte ao Estúdio do canal e tente de novo.'}</p></div>`)
      clearTimeout(timer)
      good ? ok(u.searchParams.get('code')) : no(new Error(u.searchParams.get('error') || 'estado'))
    })
  })
  const url = AUTH + '?' + new URLSearchParams({
    client_id: clientId, redirect_uri: redirect, response_type: 'code', scope: want.join(' '), access_type: 'offline', prompt: 'select_account consent',
    code_challenge: b64url(crypto.createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256', state,
  })
  try {
    if (MOCK) fetch(url, { redirect: 'follow' }).catch(() => {})
    else await shell.openExternal(url)
    const c = await code
    const t = await tokenRequest({ code: c, client_id: clientId, client_secret: clientSecret, code_verifier: verifier, grant_type: 'authorization_code', redirect_uri: redirect })
    if (!t.refresh_token) return { ok: false, error: 'O Google não devolveu a autorização permanente. Tente conectar de novo.' }
    const granted = String(t.scope || '').split(' ')
    const old = read()
    if (which === 'drive') {
      if (!granted.includes(DRIVE)) return { ok: false, error: 'A permissão do Google Drive ficou desmarcada. Tente de novo e marque a caixa.' }
      save({ ...old, clientId, clientSecret, driveRefresh: t.refresh_token })
    } else save({ ...old, clientId, clientSecret, refresh: t.refresh_token, scopes: granted.filter((x) => SCOPES.includes(x)) })
    access[which] = { token: t.access_token, until: Date.now() + (t.expires_in - 60) * 1000 }
    return { ok: true, missing: want.filter((s) => !granted.includes(s)).length > 0 }
  } catch (e) {
    const m = e.message
    return { ok: false, error: m === 'access_denied' ? 'Você não autorizou o acesso. Para conectar, aceite as permissões na tela do Google.' : m === 'tempo' ? 'O login demorou demais. Tente de novo.' : m === 'cancelado' ? 'Login cancelado.' : /invalid_client|unauthorized_client/.test(e.code || m) ? 'O Google recusou o ID ou a chave secreta. Confira se o cliente é do tipo “App para computador”.' : 'Não deu para conectar: ' + m }
  } finally {
    pending = undefined
    server.close()
  }
}
const KEY = { yt: 'refresh', drive: 'driveRefresh' }
async function token(which, force) {
  const a = access[which]
  if (!force && a.token && Date.now() < a.until) return a.token
  const s = read()
  if (!s[KEY[which]]) return ''
  try {
    const t = await tokenRequest({ client_id: s.clientId, client_secret: s.clientSecret, refresh_token: s[KEY[which]], grant_type: 'refresh_token' })
    access[which] = { token: t.access_token, until: Date.now() + (t.expires_in - 60) * 1000 }
    return access[which].token
  } catch (e) {
    if (e.code === 'invalid_grant') { const n = { ...s }; delete n[KEY[which]]; save(n); access[which] = none() }
    throw e
  }
}
const METHODS = ['GET', 'POST', 'PATCH', 'DELETE']
/** Faz uma chamada autenticada. Só aceita os endereços do YouTube e da pasta do app no Drive. */
async function request(method, url, type, body) {
  url = String(url)
  method = String(method || 'GET').toUpperCase()
  if (!APIS.some((a) => url.startsWith(a)) || !METHODS.includes(method)) return { status: 400, body: { error: { message: 'endereço não permitido' } } }
  if (body != null && (typeof body !== 'string' || body.length > 30e6)) return { status: 400, body: { error: { message: 'conteúdo inválido' } } }
  const which = url.includes('/drive/v3/') ? 'drive' : 'yt'
  let t
  try { t = await token(which, false) } catch (e) { return { status: 401, body: { error: { message: e.code === 'invalid_grant' ? 'reconectar' : e.message } } } }
  if (!t) return { status: 401, body: { error: { message: 'desconectado' } } }
  for (let i = 0; i < 2; i++) {
    let r
    try { r = await fetch(real(url), { method, headers: { authorization: 'Bearer ' + t, ...(type ? { 'content-type': String(type) } : {}) }, body: body ?? undefined }) } catch { return { status: 0, body: { error: { message: 'sem conexão' } } } }
    if (r.status === 401 && i === 0) { try { t = await token(which, true) } catch { return { status: 401, body: { error: { message: 'reconectar' } } } } continue }
    const text = await r.text()
    try { return { status: r.status, body: JSON.parse(text) } } catch { return { status: r.status, body: text } }
  }
}
const get = (url) => request('GET', url)
function status() {
  const s = read()
  // Conexões antigas não guardavam as permissões: eram só as duas do YouTube.
  return { clientId: s.clientId || '', connected: !!s.refresh, scopes: s.refresh ? s.scopes || YT : [], drive: !!s.driveRefresh }
}
/** Desconecta o YouTube ou a sincronização (Drive). O outro continua. */
async function disconnect(which = 'yt') {
  const s = read()
  const k = KEY[which] || 'refresh'
  if (s[k]) fetch(REVOKE + '?token=' + encodeURIComponent(s[k]), { method: 'POST' }).catch(() => {})
  access[which === 'drive' ? 'drive' : 'yt'] = none()
  const n = { ...s }
  delete n[k]
  if (k === 'refresh') delete n.scopes
  save(n)
}
/** Liga a sincronização: login só com a permissão do Drive, usando o ID e a chave já guardados. */
function connectDrive() {
  const s = read()
  if (!s.clientId || !s.clientSecret) return Promise.resolve({ ok: false, error: 'sem-chave' })
  return connect(s.clientId, s.clientSecret, 'drive')
}
module.exports = { connect: (id, secret) => connect(id, secret, 'yt'), connectDrive, get, request, status, disconnect, cancel: () => pending?.cancel() }
