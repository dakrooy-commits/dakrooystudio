/** Procura e instala versões novas a partir das releases públicas do GitHub. Não envia nenhum dado do usuário. */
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
 * instalado: aberto da pasta de instalação (baixa o .exe novo e roda com --atualizar: ele se instala por cima e reabre).
 * portatil: aberto direto do .exe (baixa ao lado e abre; o novo se instala sozinho).
 */
const mode = () => (process.env.ESTUDIO_INSTALADO || (app.isPackaged && require('./instalar.cjs').installed()) ? 'instalado' : process.env.PORTABLE_EXECUTABLE_DIR ? 'portatil' : null)
const pickAsset = (assets) => {
  const ok = (assets || []).filter((a) => /^[\w.-]+\.exe$/i.test(a.name || '') && trustedDownload(a.browser_download_url || ''))
  return ok.find((a) => !/setup/i.test(a.name)) || ok[0]
}
let last // resposta completa da última consulta, com tamanho e hash do arquivo
async function check() {
  const current = pkg.version
  if (!URL_) return { current, configured: false }
  try {
    const r = await fetch(URL_, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'estudio-do-canal' } })
    if (r.status === 404) return { current, configured: true, latest: null }
    if (!r.ok) return { current, configured: true, error: `O GitHub respondeu com erro ${r.status}.` }
    const j = await r.json()
    const asset = pickAsset(j.assets)
    const latest = String(j.tag_name || '').replace(/^v/i, '')
    last = { latest, asset }
    return {
      current, configured: true, latest,
      available: newer(latest, current),
      notes: String(j.body || '').slice(0, 3000),
      page: /^https:\/\/github\.com\//.test(j.html_url || '') ? j.html_url : undefined,
      download: asset ? asset.browser_download_url : undefined,
      canInstall: !!asset && !!mode(),
      date: j.published_at,
    }
  } catch {
    return { current, configured: true, error: 'Sem conexão com o GitHub agora.' }
  }
}

let busy = false
/** Baixa a versão nova, confere o arquivo, instala ou abre e fecha esta. */
async function install(send) {
  const m = mode()
  const dir = m === 'portatil' ? process.env.PORTABLE_EXECUTABLE_DIR : process.env.ESTUDIO_INSTALADO_TMP || os.tmpdir()
  const a = last && last.asset
  if (!m || !a || !newer(last.latest, pkg.version)) return { ok: false, error: 'Não dá para atualizar sozinho daqui. Use o botão de baixar pelo navegador.' }
  if (busy) return { ok: false, error: 'A atualização já está em andamento.' }
  busy = true
  const dest = path.join(dir, path.basename(a.name))
  const tmp = dest + '.baixando'
  try {
    const r = await fetch(a.browser_download_url, { headers: { 'user-agent': 'estudio-do-canal' } })
    if (!r.ok || !r.body) throw new Error(`download ${r.status}`)
    const total = a.size || +r.headers.get('content-length') || 0
    const hash = crypto.createHash('sha256')
    const out = fs.createWriteStream(tmp)
    let got = 0, shown = -1
    for await (const chunk of r.body) {
      hash.update(chunk)
      got += chunk.length
      if (!out.write(chunk)) await new Promise((ok) => out.once('drain', ok))
      const pct = total ? Math.floor((got / total) * 100) : 0
      if (pct !== shown) { shown = pct; send(pct) }
    }
    await new Promise((ok, no) => out.end((e) => (e ? no(e) : ok())))
    if (a.size && got !== a.size) throw new Error('tamanho')
    const want = String(a.digest || '').replace(/^sha256:/, '')
    if (want && want !== hash.digest('hex')) throw new Error('hash')
    fs.renameSync(tmp, dest)
    if (process.env.ESTUDIO_UPDATE_NO_LAUNCH) return { ok: true, path: dest }
    // Instalado: o .exe novo espera esta versão fechar, se instala por cima e reabre.
    const args = m === 'instalado' ? ['--atualizar'] : []
    spawn(dest, args, { detached: true, stdio: 'ignore', cwd: dir }).unref()
    setTimeout(() => app.quit(), 400)
    return { ok: true }
  } catch (e) {
    try { fs.rmSync(tmp, { force: true }) } catch {}
    const m = e.message
    return { ok: false, error: m === 'tamanho' || m === 'hash' ? 'O arquivo baixado veio diferente do publicado e foi descartado. Tente de novo.' : /EACCES|EPERM/.test(e.code || '') ? 'Sem permissão para salvar na pasta do programa. Baixe pelo navegador.' : 'O download falhou. Confira a internet e tente de novo.' }
  } finally {
    busy = false
  }
}
module.exports = { check, install, newer }
