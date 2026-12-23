/**
 * Ícone na cor escolhida. Pinta o ícone rosa de sempre no tom da cor de destaque (o mascote continua branco)
 * e entrega para o Windows (janela, barra de tarefas e atalhos) ou, na versão web, para a aba do navegador.
 */
import { Image } from 'react-native'
import { desktop } from '../lib/kv'
import { web } from '../theme'

const BASE = '#FB3C79'
const hsl = (r: number, g: number, b: number) => {
  r /= 255; g /= 255; b /= 255
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2
  if (mx === mn) return [0, 0, l]
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}
const rgb = (h: number, s: number, l: number) => {
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [f(0) * 255, f(8) * 255, f(4) * 255]
}
const hexHsl = (h: string) => hsl(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16))

/** Troca o rosa pela cor nova em cada ponto: o que é colorido muda de tom; branco e cinza ficam como estão. */
export function recolor(data: Uint8ClampedArray, to: string) {
  const [h0, s0, l0] = hexHsl(BASE), [h1, s1, l1] = hexHsl(to)
  for (let i = 0; i < data.length; i += 4) {
    const [h, s, l] = hsl(data[i], data[i + 1], data[i + 2])
    if (s < 0.08) continue
    const w = Math.min(1, s / s0)
    const [r, g, b] = rgb((h1 + (h - h0) + 360) % 360, Math.max(0, Math.min(1, s * (s1 / s0))), Math.max(0, Math.min(1, l + (l1 - l0) * w)))
    data[i] = r; data[i + 1] = g; data[i + 2] = b
  }
}

let src: string | undefined
function iconUri() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  if (src) return src
  const m: any = require('../../assets/web/icon-512.png')
  // Na web o require da imagem pode vir como texto, como { uri } ou como número do registro de arquivos.
  src = typeof m === 'string' ? m : m?.uri ?? m?.default?.uri ?? m?.default ?? (Image as any).resolveAssetSource?.(m)?.uri ?? ''
  return src!
}
async function paint(color: string, size: number) {
  const img = new (globalThis as any).Image() as HTMLImageElement
  img.src = iconUri()
  await img.decode()
  const cv = document.createElement('canvas')
  cv.width = cv.height = size
  const x = cv.getContext('2d')!
  x.drawImage(img, 0, 0, size, size)
  const px = x.getImageData(0, 0, size, size)
  recolor(px.data, color)
  x.putImageData(px, 0, 0)
  return cv.toDataURL('image/png')
}

let last = ''
/** Chame quando a cor muda. Rosa volta ao ícone original. */
export async function applyIcon(color: string, isDefault: boolean) {
  if (!web || typeof document === 'undefined') return
  const key = isDefault ? 'rosa' : color
  if (key === last) return
  last = key
  try {
    if (desktop?.setIcon) { await desktop.setIcon(isDefault ? null : await paint(color, 256)); return }
    const set = (rel: string, href: string | null) => {
      let l = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)
      if (!l) { if (!href) return; l = document.createElement('link'); l.rel = rel; document.head.append(l) }
      if (!l.dataset.orig) l.dataset.orig = l.getAttribute('href') ?? ''
      l.href = href ?? l.dataset.orig
    }
    set('icon', isDefault ? null : await paint(color, 64))
    set('apple-touch-icon', isDefault ? null : await paint(color, 180))
  } catch (e) { last = ''; console.warn('ícone na cor', e) }
}
