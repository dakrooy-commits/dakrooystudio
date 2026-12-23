const { app, BrowserWindow, dialog, globalShortcut, ipcMain, Menu, net, Notification, protocol, shell } = require('electron')
const fs = require('node:fs')
const fsp = require('node:fs/promises')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const yt = require('./youtube.cjs')
const updates = require('./updates.cjs')
const instalar = require('./instalar.cjs')
const ponte = require('./ponte.cjs')

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }])
if (process.env.ESTUDIO_DADOS) app.setPath('userData', process.env.ESTUDIO_DADOS)
let booted = false
// Fechar a janelinha de "Instalando" não pode encerrar o programa antes de ele abrir.
app.on('window-all-closed', () => { if (booted) app.quit() })
// Fechar a janela principal fecha o programa, mesmo com a janelinha de ideia aberta.

const DIST = path.join(__dirname, '..', 'dist')
const dir = () => path.join(app.getPath('userData'), 'dados')
const file = (key, ext = 'txt') => {
  if (typeof key !== 'string' || !/^[\w-]{1,80}$/.test(key)) throw new Error('chave inválida')
  return path.join(dir(), `${key}.${ext}`)
}
/** Grava ao lado e troca no fim, guardando a versão anterior: uma queda de energia não corrompe os dados. */
function write(key, value) {
  fs.mkdirSync(dir(), { recursive: true })
  const tmp = file(key, 'tmp')
  const fd = fs.openSync(tmp, 'w')
  try { fs.writeFileSync(fd, String(value), 'utf8'); fs.fsyncSync(fd) } finally { fs.closeSync(fd) }
  if (key === 'dados' && fs.existsSync(file(key))) fs.copyFileSync(file(key), file(key, 'bak'))
  fs.renameSync(tmp, file(key))
}
async function read(key) {
  for (const ext of ['txt', 'bak']) {
    try {
      const t = await fsp.readFile(file(key, ext), 'utf8')
      if (key === 'dados') JSON.parse(t)
      return t
    } catch (e) {
      if (e.code === 'ENOENT') continue
      if (ext === 'bak' || !fs.existsSync(file(key, 'bak'))) throw e
    }
  }
  return null
}
const trusted = (e) => { if (!e.senderFrame?.url.startsWith('app://estudio/')) throw new Error('origem não permitida') }
ipcMain.handle('get', (e, k) => { trusted(e); return read(k) })
ipcMain.handle('set', (e, k, v) => { trusted(e); write(k, v) })
ipcMain.handle('del', (e, k) => { trusted(e); return fsp.rm(file(k), { force: true }) })
ipcMain.on('setSync', (e, k, v) => { try { trusted(e); write(k, v); e.returnValue = true } catch { e.returnValue = false } })
ipcMain.handle('saveFile', async (e, name, content) => {
  trusted(e)
  const r = await dialog.showSaveDialog(BrowserWindow.fromWebContents(e.sender), { defaultPath: path.join(app.getPath('documents'), path.basename(String(name))) })
  if (r.canceled || !r.filePath) return false
  await fsp.writeFile(r.filePath, String(content), 'utf8')
  return true
})
ipcMain.handle('yt:connect', (e, id, secret) => { trusted(e); return yt.connect(id, secret) })
ipcMain.handle('yt:cancel', (e) => { trusted(e); yt.cancel() })
ipcMain.handle('yt:get', (e, url) => { trusted(e); return yt.get(url) })
ipcMain.handle('yt:request', (e, m, url, type, body) => { trusted(e); return yt.request(m, url, type, body) })
ipcMain.handle('yt:connectDrive', (e) => { trusted(e); return yt.connectDrive() })
ipcMain.handle('yt:status', (e) => { trusted(e); return yt.status() })
ipcMain.handle('upd:check', (e, o) => { trusted(e); return updates.check({ github: !(o && o.github === false) }) })
const icone = require('./icone.cjs')
const baseIcon = () => (process.platform === 'win32' && app.isPackaged ? path.join(process.resourcesPath, 'icon.ico') : path.join(__dirname, '..', 'assets', 'icon.png'))
ipcMain.handle('icone', (e, dataUrl) => {
  trusted(e)
  const file = icone.apply(win, typeof dataUrl === 'string' && dataUrl.startsWith('data:image/png;base64,') ? dataUrl : null, baseIcon(), () => instalar.refreshIcons())
  return !!file
})
ipcMain.handle('upd:prefs', (e, p) => { trusted(e); return p ? updates.setPrefs(p) : updates.prefs() })
ipcMain.handle('upd:pasta', async (e) => {
  trusted(e)
  const r = await dialog.showOpenDialog(win, { title: 'Pasta das versões novas', defaultPath: updates.folders()[0], properties: ['openDirectory'] })
  if (r.canceled || !r.filePaths[0]) return null
  return updates.setPrefs({ pasta: r.filePaths[0] })
})
ipcMain.handle('upd:install', (e) => { trusted(e); return updates.install((pct) => { if (!e.sender.isDestroyed()) e.sender.send('upd:progress', pct) }) })
ipcMain.handle('yt:disconnect', (e, which) => { trusted(e); return yt.disconnect(which === 'drive' ? 'drive' : 'yt') })
/* ---------- atalho global: janelinha de nova ideia ---------- */
let quick
function openQuick() {
  if (quick && !quick.isDestroyed()) { quick.show(); quick.focus(); return }
  quick = new BrowserWindow({ width: 560, height: 150, frame: false, resizable: false, alwaysOnTop: true, skipTaskbar: true, show: false, backgroundColor: '#FB3C79', title: 'Nova ideia',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false } })
  quick.once('ready-to-show', () => { quick.show(); quick.focus() })
  quick.on('blur', () => { if (quick && !quick.isDestroyed()) quick.close() })
  quick.loadURL('app://estudio/captura.html')
}
let hotkey = ''
ipcMain.handle('hotkey:set', (e, acc) => {
  trusted(e)
  acc = String(acc || '')
  if (!/^(|Control\+Alt\+I|Control\+Shift\+Space)$/.test(acc)) return false
  if (hotkey) globalShortcut.unregister(hotkey)
  hotkey = ''
  if (!acc) return true
  const ok = globalShortcut.register(acc, openQuick)
  if (ok) hotkey = acc
  return ok
})
ipcMain.on('quick:send', (e, text) => { trusted(e); if (win && !win.isDestroyed()) win.webContents.send('quick:capture', String(text).slice(0, 5000)) })
if (process.env.ESTUDIO_TEST_QUICK) ipcMain.handle('test:quick', () => openQuick())
app.on('will-quit', () => { globalShortcut.unregisterAll(); if (booted) updates.atClose() })
ipcMain.on('notify', (e, title, body) => { trusted(e); if (Notification.isSupported()) new Notification({ title: String(title), body: String(body) }).show() })

const external = (url) => { if (/^https?:\/\//i.test(url)) shell.openExternal(url) }
let win
function open() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 390, minHeight: 600, show: false, title: 'OrchidStudio', backgroundColor: '#FB3C79', autoHideMenuBar: true,
    // No Windows, a barra de tarefas mostra melhor um .ico com vários tamanhos.
    // Cor escolhida em Ajustes → Aparência (já abre com ela, sem piscar o rosa).
    icon: icone.custom() || baseIcon(),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  })
  win.once('ready-to-show', () => win.show())
  win.webContents.setWindowOpenHandler(({ url }) => { external(url); return { action: 'deny' } })
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://estudio/')) { e.preventDefault(); external(url) } })
  win.webContents.session.setPermissionRequestHandler((_, perm, cb) => cb(perm === 'clipboard-sanitized-write'))
  win.loadURL('app://estudio/index.html')
}
// O portátil se instala na primeira vez (e nas atualizações) e entrega para a cópia instalada.
instalar.handle().then((done) => {
  if (done) { app.quit(); return }
  if (!app.requestSingleInstanceLock()) { app.quit(); return }
  booted = true
  boot()
})
function boot() {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus() } })
  app.setAppUserModelId('br.estudio.canal')
  app.whenReady().then(() => {
    protocol.handle('app', (req) => {
      if (new URL(req.url).pathname === '/captura.html') return net.fetch(pathToFileURL(path.join(__dirname, 'captura.html')).toString())
      const p = path.normalize(path.join(DIST, decodeURIComponent(new URL(req.url).pathname)))
      if (p !== DIST && !p.startsWith(DIST + path.sep)) return new Response('', { status: 403 })
      return net.fetch(pathToFileURL(fs.existsSync(p) && fs.statSync(p).isFile() ? p : path.join(DIST, 'index.html')).toString())
    })
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { label: 'Editar', submenu: [{ role: 'undo', label: 'Desfazer' }, { role: 'redo', label: 'Refazer' }, { type: 'separator' }, { role: 'cut', label: 'Recortar' }, { role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Colar' }, { role: 'selectAll', label: 'Selecionar tudo' }] },
      { label: 'Exibir', submenu: [{ role: 'zoomIn', label: 'Aumentar' }, { role: 'zoomOut', label: 'Diminuir' }, { role: 'resetZoom', label: 'Tamanho normal' }, { role: 'togglefullscreen', label: 'Tela cheia' }] },
    ]))
    open()
    // Ponte com o AutoEdit (PONTE-DAKROOY.md): estudio.json, autoedit.json e pedidos
    ponte.instalar({ ipcMain, appData: app.getPath('appData'), trusted, win: () => win, version: require('../package.json').version, exe: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath, args: app.isPackaged ? null : [path.join(__dirname, 'main.cjs')] })
  })
}
