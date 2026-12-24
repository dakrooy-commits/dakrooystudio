/** Ponte dakrooy: Estúdio ↔ AutoEdit por arquivos numa pasta compartilhada (contrato em PONTE-DAKROOY.md).
 *  Sem nada de Electron no topo: os testes usam este arquivo direto no Node. */
const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')

const ONLINE_MS = 15000
const RECENTES = 20
const PASSOS = ['entender', 'decupar', 'montagem', 'blocos', 'legendas', 'publicacao']

const ponteDir = (appData) => process.env.DAKROOY_PONTE || path.join(appData || '', 'dakrooy', 'ponte')

/** Grava ao lado e troca: quem lê nunca vê o arquivo pela metade. */
function writeJsonAtomic(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 1), 'utf8')
  for (let i = 0; ; i++) {
    try { fs.renameSync(tmp, file); return } catch (e) {
      if (i >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) { try { fs.unlinkSync(tmp) } catch {} throw e }
      const t0 = Date.now(); while (Date.now() - t0 < 30) { /* espera curta */ }
    }
  }
}
/** Leitor que fica com a última cópia boa quando o arquivo some ou chega quebrado. */
function jsonReader(file) {
  let last = null, mtime = 0
  return () => {
    try {
      const st = fs.statSync(file)
      if (last && st.mtimeMs === mtime) return last
      last = JSON.parse(fs.readFileSync(file, 'utf8')); mtime = st.mtimeMs
    } catch {}
    return last
  }
}
const isOnline = (updatedAt, now = Date.now()) => !!updatedAt && now - Date.parse(updatedAt) < ONLINE_MS
const str = (x, max = 200000) => (typeof x === 'string' ? x.slice(0, max) : '')

/** O roteiro é a anotação do post sem a seção "## Publicação" (que o próprio AutoEdit sugeriu). */
function semPublicacao(notes) {
  const t = str(notes)
  const m = /^##[ \t]*Publica[çc][ãa]o[ \t]*$/im.exec(t)
  if (!m) return t
  const rest = t.slice(m.index + m[0].length)
  const next = /^##[ \t]/m.exec(rest)
  return (t.slice(0, m.index) + (next ? rest.slice(next.index) : '')).replace(/\n{3,}/g, '\n\n').trim()
}

/** Posts que vão para o estudio.json: tudo em Fazendo e Agendado, mais os 20 mexidos por último. */
function postsParaPonte(posts) {
  const xs = (Array.isArray(posts) ? posts : []).filter((p) => p && typeof p.id === 'string')
  const quentes = xs.filter((p) => p.stage === 'fazendo' || p.stage === 'agendado')
  const resto = xs.filter((p) => !quentes.includes(p)).sort((a, b) => str(b.updatedAt).localeCompare(str(a.updatedAt))).slice(0, RECENTES)
  return [...quentes, ...resto].map((p) => {
    const o = { id: p.id, title: str(p.title, 500), format: ['longo', 'short'].includes(p.format) ? p.format : '', stage: p.stage, roteiro: str(p.script, 200000) || semPublicacao(p.notes), tema: str(p.tema, 200) }
    if (p.date) o.date = str(p.date, 40)
    if (p.yt && p.yt.id) o.ytId = str(p.yt.id, 40)
    return o
  })
}
function escreverEstudio(dir, posts, { version = '', exe = null, args = null } = {}) {
  const j = { app: 'estudio', version, updatedAt: new Date().toISOString(), exe, posts: postsParaPonte(posts) }
  if (args) j.args = args
  writeJsonAtomic(path.join(dir, 'estudio.json'), j)
  return j
}

/** autoedit.json conferido: só o que a tela usa, com os tipos certos. */
function limparVideo(v) {
  if (!v || typeof v.id !== 'string') return null
  const steps = {}
  for (const k of PASSOS) steps[k] = ['feito', 'erro'].includes(v.steps && v.steps[k]) ? v.steps[k] : 'pendente'
  const pub = v.publicacao && typeof v.publicacao === 'object' ? {
    titulos: (Array.isArray(v.publicacao.titulos) ? v.publicacao.titulos : []).filter((t) => typeof t === 'string').slice(0, 10).map((t) => t.slice(0, 200)),
    descricao: str(v.publicacao.descricao, 10000), capitulos: str(v.publicacao.capitulos, 5000),
  } : null
  return {
    id: str(v.id, 300), name: str(v.name, 300), postId: typeof v.postId === 'string' ? v.postId : null, steps,
    progress: Math.max(0, Math.min(1, Number(v.progress) || 0)), durationFinal: Number(v.durationFinal) > 0 ? Number(v.durationFinal) : null,
    updatedAt: str(v.updatedAt, 40), publicacao: pub,
  }
}
function lerAutoedit(reader) {
  const j = reader()
  if (!j || !Array.isArray(j.videos)) return { instalado: false, online: false, version: '', videos: [] }
  return {
    instalado: true, online: isOnline(j.updatedAt), version: str(j.version, 40), updatedAt: str(j.updatedAt, 40),
    exe: typeof j.exe === 'string' ? j.exe : null, args: Array.isArray(j.args) ? j.args.filter((a) => typeof a === 'string') : null,
    videos: j.videos.map(limparVideo).filter(Boolean),
  }
}

/* ---------- pedidos ---------- */
let seq = 0
function escreverPedido(dir, para, acao, dados) {
  const name = `${Date.now()}-${process.pid}${String(seq++ % 1000).padStart(3, '0')}-${para}.json`
  writeJsonAtomic(path.join(dir, 'pedidos', name), { para, acao, dados })
  return name
}
const NOME = (para) => new RegExp(`^[\\w.-]+-${para}\\.json$`)
/** Pedidos para `para`, mais antigos primeiro, sem apagar (quem processa chama apagarPedido). */
function listarPedidos(dir, para) {
  const pd = path.join(dir, 'pedidos')
  let names = []
  try { names = fs.readdirSync(pd).filter((n) => NOME(para).test(n)).sort() } catch { return [] }
  const out = []
  for (const n of names) {
    try {
      const j = JSON.parse(fs.readFileSync(path.join(pd, n), 'utf8'))
      if (j && j.para === para && typeof j.acao === 'string') out.push({ arquivo: n, acao: j.acao, dados: j.dados ?? {} })
      else fs.unlinkSync(path.join(pd, n))
    } catch {
      // quebrado e velho: fora; novo: talvez ainda esteja sendo escrito
      try { if (Date.now() - fs.statSync(path.join(pd, n)).mtimeMs > 60000) fs.unlinkSync(path.join(pd, n)) } catch {}
    }
  }
  return out
}
function apagarPedido(dir, para, arquivo) {
  if (typeof arquivo !== 'string' || !NOME(para).test(arquivo)) return false
  try { fs.unlinkSync(path.join(dir, 'pedidos', arquivo)); return true } catch { return false }
}
/** atualizarPost conferido: textos com tamanho limitado, nada além do contrato. */
function validarAtualizar(d) {
  if (!d || typeof d.postId !== 'string' || !d.postId) return null
  const titulos = [...new Set([d.titulo, ...(Array.isArray(d.titulos) ? d.titulos : [])].filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim().slice(0, 200)))].slice(0, 10)
  const out = { postId: d.postId.slice(0, 100), titulos, descricao: str(d.descricao, 10000).trim(), capitulos: str(d.capitulos, 5000).trim() }
  return out.titulos.length || out.descricao || out.capitulos ? out : null
}

/** Pede para o AutoEdit abrir o post e abre o programa se ele estiver fechado.
 *  cwd na pasta do AutoEdit: herdando a do Estúdio, o Windows não deixa renomear/apagar a pasta do Estúdio. */
function abrirNoAutoEdit(dir, post, ae, { spawnFn = spawn, plataforma = process.platform } = {}) {
  if (!post || typeof post.id !== 'string') return { ok: false, erro: 'Postagem inválida.' }
  if (!ae.instalado) return { ok: false, erro: 'Abra o AutoEdit uma vez neste PC para ligar os dois.' }
  escreverPedido(dir, 'autoedit', 'abrirPost', { postId: post.id, title: str(post.title, 500), roteiro: str(post.script, 200000) || semPublicacao(post.notes) })
  if (ae.online) return { ok: true, abriu: false }
  const exe = ae.exe
  const valido = !!exe && path.isAbsolute(exe) && (plataforma !== 'win32' || /\.exe$/i.test(exe)) && fs.existsSync(exe)
  if (!valido) return { ok: true, abriu: false, erro: 'Não achei o AutoEdit. Abra ele: o pedido fica esperando.' }
  try { spawnFn(exe, ae.args || [], { detached: true, stdio: 'ignore', cwd: path.dirname(exe) }).unref() } catch (e) { return { ok: true, abriu: false, erro: 'Não consegui abrir o AutoEdit: ' + e.message } }
  return { ok: true, abriu: true }
}

/** Liga a ponte no processo principal do Electron. `trusted(e)` lança erro se a origem não for o app. */
function instalar({ ipcMain, appData, trusted, win, version, exe, args }) {
  const dir = ponteDir(appData)
  const reader = jsonReader(path.join(dir, 'autoedit.json'))
  let posts = null, timer
  const escrever = () => { if (posts) try { escreverEstudio(dir, posts, { version, exe, args }) } catch (e) { console.error('ponte:', e.message) } }
  const beat = setInterval(escrever, 5000)
  let ouvindo = false
  const entregues = new Set()
  const vigiar = setInterval(() => {
    const w = win()
    if (!ouvindo || !w || w.isDestroyed()) return
    for (const p of listarPedidos(dir, 'estudio')) {
      if (entregues.has(p.arquivo)) continue
      entregues.add(p.arquivo)
      if (p.acao !== 'atualizarPost') { apagarPedido(dir, 'estudio', p.arquivo); continue }
      const dados = validarAtualizar(p.dados)
      if (!dados) { apagarPedido(dir, 'estudio', p.arquivo); continue }
      w.webContents.send('ponte:pedido', { arquivo: p.arquivo, acao: p.acao, dados })
    }
  }, 1000)
  ipcMain.handle('ponte:publicar', (e, xs) => {
    trusted(e)
    if (!Array.isArray(xs)) return false
    posts = xs
    clearTimeout(timer); timer = setTimeout(escrever, 50)
    return true
  })
  ipcMain.handle('ponte:status', (e) => { trusted(e); const a = lerAutoedit(reader); return { instalado: a.instalado, online: a.online, version: a.version, videos: a.videos.length, dir } })
  ipcMain.handle('ponte:videos', (e) => { trusted(e); const a = lerAutoedit(reader); return { instalado: a.instalado, online: a.online, videos: a.videos } })
  ipcMain.handle('ponte:abrir', (e, post) => { trusted(e); return abrirNoAutoEdit(dir, post, lerAutoedit(reader)) })
  ipcMain.handle('ponte:ouvir', (e) => { trusted(e); ouvindo = true; entregues.clear(); return true })
  ipcMain.handle('ponte:feito', (e, arquivo) => { trusted(e); entregues.delete(arquivo); return apagarPedido(dir, 'estudio', arquivo) })
  return { dir, parar: () => { clearInterval(beat); clearInterval(vigiar); clearTimeout(timer) } }
}

module.exports = {
  ONLINE_MS, PASSOS, ponteDir, writeJsonAtomic, jsonReader, isOnline, semPublicacao, postsParaPonte, escreverEstudio,
  limparVideo, lerAutoedit, escreverPedido, listarPedidos, apagarPedido, validarAtualizar, abrirNoAutoEdit, instalar,
}
