/**
 * Ícone na cor escolhida (Ajustes → Aparência). O app pinta o ícone e manda aqui como PNG.
 * Aqui ele vira um .ico guardado junto dos dados (sobrevive às atualizações), entra na janela
 * e nos atalhos da Área de Trabalho, do Menu Iniciar e da barra de tarefas.
 */
const { app, nativeImage } = require('electron')
const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')

const dir = () => path.join(process.env.ESTUDIO_DADOS || app.getPath('userData'), 'icone')
/** O .ico da cor atual, se não for o rosa de sempre. */
function custom() {
  try {
    const f = fs.readdirSync(dir()).find((x) => /^icone-[0-9a-f]{8}\.ico$/.test(x))
    return f ? path.join(dir(), f) : null
  } catch { return null }
}
/** .ico com vários tamanhos, cada um guardado como PNG (aceito pelo Windows desde o Vista). */
function ico(img) {
  const sizes = [16, 24, 32, 48, 64, 128, 256]
  const pngs = sizes.map((n) => img.resize({ width: n, height: n, quality: 'best' }).toPNG())
  const head = Buffer.alloc(6 + 16 * sizes.length)
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4)
  let off = head.length
  sizes.forEach((n, i) => {
    const e = 6 + i * 16
    head.writeUInt8(n >= 256 ? 0 : n, e); head.writeUInt8(n >= 256 ? 0 : n, e + 1)
    head.writeUInt8(0, e + 2); head.writeUInt8(0, e + 3)
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6)
    head.writeUInt32LE(pngs[i].length, e + 8); head.writeUInt32LE(off, e + 12)
    off += pngs[i].length
  })
  return Buffer.concat([head, ...pngs])
}

/** dataUrl null = volta ao ícone original. Devolve o caminho do .ico usado (ou null). */
function apply(win, dataUrl, defaultIcon, onShortcuts) {
  const before = custom()
  let file = null
  if (dataUrl) {
    const img = nativeImage.createFromDataURL(String(dataUrl))
    if (img.isEmpty()) return null
    const buf = ico(img)
    // Nome muda com a cor: o Windows guarda ícones em cache pelo caminho, e um caminho novo força a troca.
    file = path.join(dir(), `icone-${crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8)}.ico`)
    fs.mkdirSync(dir(), { recursive: true })
    if (!fs.existsSync(file)) fs.writeFileSync(file, buf)
    if (win && !win.isDestroyed()) win.setIcon(img)
  } else if (win && !win.isDestroyed() && defaultIcon) {
    win.setIcon(defaultIcon)
  }
  try { for (const f of fs.readdirSync(dir())) if (/^icone-.*\.ico$/.test(f) && path.join(dir(), f) !== file) fs.rmSync(path.join(dir(), f), { force: true }) } catch {}
  // Atalhos só quando a cor mudou (a cada abertura o app manda o ícone de novo, e aí não precisa).
  if (before !== file) { try { onShortcuts && onShortcuts(file) } catch {} }
  return file
}
module.exports = { apply, custom, ico }
