/**
 * Procura e instala versões novas. Duas fontes, sem enviar nenhum dado do usuário:
 * 1. a pasta "release" do projeto no PC (OneDrive), com um versao.json ao lado do .exe;
 * 2. as releases públicas do GitHub.
 * Com "ao fechar" (o padrão), a versão nova é preparada em segundo plano e se instala quando o programa fecha.
 */
const { app } = require('electron')
const { spawn } = require('node:child_process')
const crypto = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const pkg = require('../package.json')

const repo = pkg.updates && pkg.updates.repo
const TEST = process.env.ESTUDIO_UPDATES_URL
const URL_ = TEST || (repo ? `https://api.github.com/repos/${repo}/releases/latest` : '')
// Só baixa arquivos das releases deste repositório.
const trustedDownload = (u) => (TEST ? /^http:\/\/127\.0\.0\.1:\d+\//.test(u) : u.startsWith(`https://github.com/${repo}/releases/download/`))

const parts = (v) => String(v).replace(/^v/i, '').split(/[.-]/).map((x) => parseInt(x, 10) || 0)
function newer(a, b) {
  const x = parts(a), y = parts(b)
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0)
  return false
}
/**
 * instalado: aberto da pasta de instalação (roda o .exe novo com --atualizar: ele se instala por cima e reabre).
 * portatil: aberto direto do .exe (o novo se instala sozinho).
 */
const mode = () => (process.env.ESTUDIO_INSTALADO || (app.isPackaged && require('./instalar.cjs').installed()) ? 'instalado' : process.env.PORTABLE_EXECUTABLE_DIR ? 'portatil' : null)
const pickAsset = (assets) => {
  const ok = (assets || []).filter((a) => /^[\w.-]+\.exe$/i.test(a.name || '') && trustedDownload(a.browser_download_url || ''))
  return ok.find((a) => !/setup/i.test(a.name)) || ok[0]
}

/* ---------- preferências (ficam no PC, fora dos dados sincronizados) ---------- */
const prefFile = () => path.join(process.env.ESTUDIO_DADOS || app.getPath('userData'), 'atualizacao.json')
function prefs() {
  try { const p = JSON.parse(fs.readFileSync(prefFile(), 'utf8')); return { modo: p.modo === 'perguntar' ? 'perguntar' : 'fechar', pasta: typeof p.pasta === 'string' ? p.pasta : '' } } catch { return { modo: 'fechar', pasta: '' } }
}
function setPrefs(p) {
  const cur = prefs()
  const next = { modo: p.modo === 'perguntar' ? 'perguntar' : p.modo === 'fechar' ? 'fechar' : cur.modo, pasta: typeof p.pasta === 'string' ? p.pasta : cur.pasta }
  fs.mkdirSync(path.dirname(prefFile()), { recursive: true })
  fs.writeFileSync(prefFile(), JSON.stringify(next))
  return next
}

/* ---------- pasta release no PC ---------- */
/** Onde procurar: a pasta escolhida em Ajustes, ou a pasta do projeto no OneDrive. */
function folders() {
  if (process.env.ESTUDIO_UPDATES_DIR) return [process.env.ESTUDIO_UPDATES_DIR]
  const p = prefs()
  if (p.pasta) return [p.pasta]
  const rel = ['dakrooy', 'Programas', 'estudio-do-canal', 'release']
  const bases = [process.env.OneDrive, process.env.OneDriveConsumer, path.join(os.homedir(), 'OneDrive')].filter(Boolean)
  const out = []
  for (const b of bases) for (const docs of ['Documentos', 'Documents']) out.push(path.join(b, docs, ...rel))
  return [...new Set(out)]
}
/** Lê o versao.json da pasta. O .exe só conta quando existe e tem o tamanho anotado (o OneDrive pode estar copiando). */
function readFolder() {
  for (const dir of folders()) {
    let j
    try { j = JSON.parse(fs.readFileSync(path.join(dir, 'versao.json'), 'utf8')) } catch { continue }
    const name = path.basename(String(j.arquivo || ''))
    const sha = String(j.sha256 || '').toLowerCase()
    if (!j.versao || !/^[\w.-]+\.exe$/i.test(name) || !/^[0-9a-f]{64}$/.test(sha)) continue
    const file = path.join(dir, name)
    let size = -1
    try { size = fs.statSync(file).size } catch {}
    return { dir, latest: String(j.versao).replace(/^v/i, ''), file, name, sha, size: +j.tamanho || 0, complete: size > 0 && (!+j.tamanho || size === +j.tamanho), notes: String(j.novidades || '').slice(0, 3000), date: j.data }
  }
  return null
}

let gh // última resposta do GitHub: { latest, asset, notes, page, date }
let ghAt = 0
async function github(force) {
  if (!URL_) return null
  if (!force && gh && Date.now() - ghAt < 6 * 3600e3) return gh
  const r = await fetch(URL_, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'estudio-do-canal' } })
  ghAt = Date.now()
  if (r.status === 404) return (gh = { latest: null })
  if (!r.ok) throw new Error(`O GitHub respondeu com erro ${r.status}.`)
  const j = await r.json()
  return (gh = {
    latest: String(j.tag_name || '').replace(/^v/i, ''), asset: pickAsset(j.assets), notes: String(j.body || '').slice(0, 3000),
    page: /^https:\/\/github\.com\//.test(j.html_url || '') ? j.html_url : undefined, date: j.published_at,
  })
}

let best // a melhor versão nova encontrada: { source: 'pasta'|'github', latest, ... }
/**
 * Consulta as duas fontes. `github: false` olha só a pasta (rápido, pode rodar a cada poucos minutos).
 * Com "ao fechar", já deixa a versão nova pronta em segundo plano.
 */
async function check(opts = {}) {
  const current = pkg.version
  const p = prefs()
  const local = readFolder()
  let g = gh, error
  if (opts.github !== false) { try { g = await github(true) } catch (e) { error = /GitHub/.test(e.message) ? e.message : 'Sem conexão com o GitHub agora.' } }
  const fromFolder = local && local.complete && newer(local.latest, current) ? local : null
  const fromGh = g && g.latest && newer(g.latest, current) && g.asset ? g : null
  best = fromFolder && (!fromGh || !newer(fromGh.latest, fromFolder.latest)) ? { source: 'pasta', ...fromFolder } : fromGh ? { source: 'github', ...fromGh } : null
  const latest = [local && local.complete ? local.latest : null, g && g.latest].filter(Boolean).sort((a, b) => (newer(a, b) ? -1 : 1))[0] ?? (g && g.latest === null ? null : undefined)
  if (best && p.modo === 'fechar' && mode()) prepare(() => {}).catch(() => {})
  return {
    current, configured: !!URL_ || !!local, latest: best ? best.latest : latest,
    available: !!best,
    notes: best ? best.notes : undefined,
    page: best && best.source === 'github' ? best.page : undefined,
    download: best && best.source === 'github' ? best.asset.browser_download_url : undefined,
    canInstall: !!best && !!mode(),
    date: best ? best.date : undefined,
    source: best ? best.source : undefined,
    folder: (local && local.dir) || folders()[0],
    folderFound: !!local,
    waiting: !!(local && !local.complete && newer(local.latest, current)),
    ready: !!(ready && best && ready.version === best.latest),
    auto: p.modo,
    error: best ? undefined : error,
  }
}

/* ---------- preparar e instalar ---------- */
let ready // { version, path }: arquivo novo já conferido, pronto para rodar
let preparing
/** Copia (da pasta) ou baixa (do GitHub) a versão nova e confere tamanho e hash. */
function prepare(send) {
  if (!best) return Promise.reject(new Error('nada'))
  if (ready && ready.version === best.latest && fs.existsSync(ready.path)) return Promise.resolve(ready.path)
  if (preparing && preparing.version === best.latest) { preparing.listeners.push(send); return preparing.promise }
  const b = best
  const listeners = [send]
  const tell = (p) => listeners.forEach((f) => { try { f(p) } catch {} })
  const promise = (async () => {
    const m = mode()
    const dir = b.source === 'pasta' || m !== 'portatil' ? path.join(process.env.ESTUDIO_INSTALADO_TMP || os.tmpdir(), b.source === 'pasta' ? 'orchidstudio-atualizacao' : '') : process.env.PORTABLE_EXECUTABLE_DIR
    fs.mkdirSync(dir, { recursive: true })
    const name = b.source === 'pasta' ? b.name : path.basename(b.asset.name)
    const dest = path.join(dir, name)
    const tmp = dest + '.baixando'
    const want = b.source === 'pasta' ? b.sha : String(b.asset.digest || '').replace(/^sha256:/, '')
    const size = b.source === 'pasta' ? b.size : b.asset.size
    try {
      let stream, total = size || 0
      if (b.source === 'pasta') {
        stream = fs.createReadStream(b.file)
        total = total || fs.statSync(b.file).size
      } else {
        const r = await fetch(b.asset.browser_download_url, { headers: { 'user-agent': 'estudio-do-canal' } })
        if (!r.ok || !r.body) throw new Error(`download ${r.status}`)
        total = total || +r.headers.get('content-length') || 0
        stream = r.body
      }
      const hash = crypto.createHash('sha256')
      const out = fs.createWriteStream(tmp)
      let got = 0, shown = -1
      for await (const chunk of stream) {
        hash.update(chunk)
        got += chunk.length
        if (!out.write(chunk)) await new Promise((ok) => out.once('drain', ok))
        const pct = total ? Math.floor((got / total) * 100) : 0
        if (pct !== shown) { shown = pct; tell(pct) }
      }
      await new Promise((ok, no) => out.end((e) => (e ? no(e) : ok())))
      if (size && got !== size) throw new Error('tamanho')
      if (want && want !== hash.digest('hex')) throw new Error('hash')
      fs.renameSync(tmp, dest)
      ready = { version: b.latest, path: dest }
      return dest
    } catch (e) {
      try { fs.rmSync(tmp, { force: true }) } catch {}
      throw e
    } finally {
      preparing = undefined
    }
  })()
  preparing = { version: b.latest, promise, listeners }
  return promise
}

let busy = false
/** Atualizar agora: prepara (se ainda não estiver pronta), abre a versão nova e fecha esta. */
async function install(send) {
  const m = mode()
  if (!m || !best) return { ok: false, error: 'Não dá para atualizar sozinho daqui. Use o botão de baixar pelo navegador.' }
  if (busy) return { ok: false, error: 'A atualização já está em andamento.' }
  busy = true
  try {
    const file = await prepare(send)
    send(100)
    if (process.env.ESTUDIO_UPDATE_NO_LAUNCH) return { ok: true, path: file }
    // Instalado: o .exe novo espera esta versão fechar, se instala por cima e reabre.
    spawn(file, m === 'instalado' ? ['--atualizar'] : [], { detached: true, stdio: 'ignore', cwd: path.dirname(file) }).unref()
    ready = undefined
    setTimeout(() => app.quit(), 400)
    return { ok: true }
  } catch (e) {
    const msg = e.message
    return {
      ok: false,
      error: msg === 'tamanho' || msg === 'hash' ? (best && best.source === 'pasta' ? 'O arquivo da pasta ainda não terminou de chegar (o OneDrive pode estar copiando). Tente de novo em um minuto.' : 'O arquivo baixado veio diferente do publicado e foi descartado. Tente de novo.')
        : /EACCES|EPERM/.test(e.code || '') ? 'Sem permissão para salvar a versão nova. Baixe pelo navegador.' : 'Não deu para preparar a versão nova. Confira a internet e tente de novo.',
    }
  } finally {
    busy = false
  }
}

/** Ao fechar o programa: se a versão nova está pronta e o modo é "ao fechar", ela se instala sem reabrir. */
function atClose() {
  if (prefs().modo !== 'fechar' || !ready || !newer(ready.version, pkg.version) || !mode() || !fs.existsSync(ready.path)) return false
  const args = ['--atualizar', '--sem-abrir']
  if (process.env.ESTUDIO_UPDATE_NO_LAUNCH) {
    if (process.env.ESTUDIO_TESTE_AO_FECHAR) fs.writeFileSync(process.env.ESTUDIO_TESTE_AO_FECHAR, JSON.stringify({ file: ready.path, args }))
    return true
  }
  try { spawn(ready.path, args, { detached: true, stdio: 'ignore', cwd: path.dirname(ready.path) }).unref() } catch { return false }
  return true
}
module.exports = { check, install, newer, prefs, setPrefs, atClose, folders }
