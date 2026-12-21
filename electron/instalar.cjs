/**
 * O .exe portátil descompacta uns 100 MB a cada vez que abre, e isso é lento.
 * Na primeira vez, ele se copia já descompactado para %LOCALAPPDATA%\Programs\Estudio do canal,
 * cria os atalhos e passa a abrir de lá (1 a 2 segundos). Atualizar = rodar o portátil novo com --atualizar.
 */
const { app, BrowserWindow, shell } = require('electron')
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const pkg = require('../package.json')

// Mesmo nome do executável que está rodando (no Windows, "Estudio do canal.exe").
const exe = () => path.basename(process.execPath)
const target = () => process.env.ESTUDIO_INSTALAR_EM || path.join(process.env.LOCALAPPDATA || app.getPath('appData'), 'Programs', 'Estudio do canal')
const here = () => path.dirname(process.execPath)
const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase()
const portable = () => (app.isPackaged && !!process.env.PORTABLE_EXECUTABLE_DIR) || !!process.env.ESTUDIO_FINGIR_PORTATIL
const installed = () => same(here(), target())
const versionFile = () => path.join(target(), 'versao.txt')
const installedVersion = () => { try { return fs.readFileSync(versionFile(), 'utf8').trim() } catch { return '' } }
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))

/** Tenta de novo por até `secs` segundos (a versão antiga pode ainda estar fechando). */
async function retry(fn, secs = 30) {
  for (let i = 0; ; i++) {
    try { return fn() } catch (e) { if (i >= secs * 4) throw e; await wait(250) }
  }
}
function shortcuts() {
  if (process.platform !== 'win32') return
  const ico = path.join(target(), 'resources', 'icon.ico')
  const link = { target: path.join(target(), exe()), cwd: target(), description: 'Estúdio do canal', icon: fs.existsSync(ico) ? ico : path.join(target(), exe()), iconIndex: 0, appUserModelId: 'br.estudio.canal' }
  const start = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs')
  for (const dir of [app.getPath('desktop'), start]) {
    // 'create' substitui o atalho existente: atualizar já conserta ícone e caminho.
    try { shell.writeShortcutLink(path.join(dir, 'Estúdio do canal.lnk'), 'create', link) } catch {}
  }
}
function splash() {
  const w = new BrowserWindow({ width: 420, height: 220, frame: false, resizable: false, backgroundColor: '#FB3C79', show: true, webPreferences: { sandbox: true } })
  w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent('<body style="margin:0;height:100vh;display:grid;place-items:center;font:600 18px system-ui;color:#1C181F;background:#FB3C79"><div style="text-align:center">Instalando o Estúdio do canal…<div style="font-weight:400;font-size:14px;margin-top:8px">Só desta vez. Depois ele abre rapidinho.</div></div>'))
  return w
}
function launch() {
  if (process.env.ESTUDIO_UPDATE_NO_LAUNCH) return
  const env = { ...process.env }
  for (const k of Object.keys(env)) if (/^PORTABLE_EXECUTABLE|^ESTUDIO_FINGIR_PORTATIL$/.test(k)) delete env[k]
  spawn(path.join(target(), exe()), process.env.ESTUDIO_EXE_ARGS ? process.env.ESTUDIO_EXE_ARGS.split(' ') : [], { detached: true, stdio: 'ignore', cwd: target(), env }).unref()
}

/** Copia esta versão para a pasta de instalação, trocando a antiga só no fim. */
async function install() {
  const dst = target()
  const tmp = dst + '.nova'
  const old = dst + '.antiga'
  fs.rmSync(tmp, { recursive: true, force: true })
  fs.mkdirSync(path.dirname(dst), { recursive: true })
  // Sem isso o Electron trata o app.asar como pasta e copia aberto.
  const noAsar = process.noAsar
  process.noAsar = true
  try { fs.cpSync(here(), tmp, { recursive: true }) } finally { process.noAsar = noAsar }
  fs.writeFileSync(path.join(tmp, 'versao.txt'), pkg.version)
  await retry(() => { fs.rmSync(old, { recursive: true, force: true }); if (fs.existsSync(dst)) fs.renameSync(dst, old) })
  fs.renameSync(tmp, dst)
  try { fs.rmSync(old, { recursive: true, force: true }) } catch {}
  shortcuts()
}

/**
 * Chamado antes de tudo. Devolve true quando esta execução só instala e fecha.
 * Se algo der errado, o programa abre normalmente como portátil.
 */
async function handle() {
  if (installed()) {
    fs.rm(target() + '.antiga', { recursive: true, force: true }, () => {})
    // Refaz os atalhos a cada abertura: conserta ícone e caminho de versões antigas.
    app.whenReady().then(shortcuts).catch(() => {})
    return false
  }
  if (!portable()) return false
  const updating = process.argv.includes('--atualizar')
  if (!updating && installedVersion() === pkg.version && fs.existsSync(path.join(target(), exe()))) { launch(); return true }
  let w
  try {
    await app.whenReady()
    w = splash()
    await install()
    launch()
    return true
  } catch (e) {
    console.error('instalação', e)
    return false
  } finally {
    w?.destroy()
  }
}
module.exports = { handle, installed, target }
