/** Reposiciona uma passagem marcada depois que o texto do bloco muda. null = a frase foi removida. */
export function shiftRange(before: string, after: string, start: number, end: number): [number, number] | null {
  if (before === after) return [start, end]
  const max = Math.min(before.length, after.length)
  let a = 0
  while (a < max && before[a] === after[a]) a++
  let s = 0
  while (s < max - a && before[before.length - 1 - s] === after[after.length - 1 - s]) s++
  const b = before.length - s
  const nb = after.length - s
  const delta = after.length - before.length
  const ns = start >= b ? start + delta : start <= a ? start : nb
  const ne = end <= a ? end : end >= b ? end + delta : a
  return ne > ns ? [ns, ne] : null
}

const URL_RE = /\bhttps?:\/\/[^\s<>"']+/i
export function splitCapture(text: string) {
  const url = text.match(URL_RE)?.[0] ?? ''
  return { url, text: text.replace(url, '').replace(/\s+/g, ' ').trim() }
}
export function host(url: string) {
  return url.match(/^https?:\/\/(?:www\.)?([^/?#]+)/i)?.[1] ?? ''
}
/** Mesma página com http/https, www, barra final ou parâmetros de rastreio conta como o mesmo link. */
export function normUrl(url: string) {
  const [base, query = ''] = url.trim().split('#')[0].split('?')
  const h = host(base).toLowerCase()
  let path = base.replace(/^https?:\/\/[^/]+/i, '').replace(/\/+$/, '')
  let q = query.split('&').filter((x) => x && !/^(utm_|si=|feature=|fbclid=)/i.test(x)).sort().join('&')
  if (h === 'youtu.be') { q = ['v=' + path.slice(1), q].filter(Boolean).join('&'); path = '/watch'; return 'youtube.com' + path + '?' + q }
  return h.replace(/^m\./, '') + path + (q ? '?' + q : '')
}
export function refKind(url: string): 'video' | 'canal' | 'link' {
  if (/youtube\.com\/(@|channel|c\/)|twitch\.tv\/[^/]+\/?$/i.test(url)) return 'canal'
  if (/youtu\.be|youtube\.com|vimeo|tiktok|twitch\.tv/i.test(url)) return 'video'
  return 'link'
}
export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
/** Protege planilhas contra textos interpretados como fórmula. */
export function csv(rows: string[][]) {
  const cell = (v: string) => '"' + (/^[=+\-@\t]/.test(v) ? "'" + v : v).replace(/"/g, '""') + '"'
  return '\ufeff' + rows.map((r) => r.map(cell).join(';')).join('\r\n')
}
