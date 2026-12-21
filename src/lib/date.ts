/** Datas no fuso do canal. Publicações são instantes ISO; prazos de tarefa são dias "AAAA-MM-DD". */
const cache = new Map<string, Intl.DateTimeFormat>()
function fmt(tz: string) {
  let f = cache.get(tz)
  if (!f) {
    const opts: Intl.DateTimeFormatOptions = {
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }
    try { f = new Intl.DateTimeFormat('en-US', { ...opts, timeZone: tz }) } catch { f = new Intl.DateTimeFormat('en-US', opts) }
    cache.set(tz, f)
  }
  return f
}
export const deviceTz = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo' } catch { return 'America/Sao_Paulo' }
}
const p2 = (n: number) => String(n).padStart(2, '0')

export function parts(iso: string | Date, tz: string) {
  const n = (fmt(tz).format(new Date(iso)).match(/\d+/g) ?? []).map(Number)
  return { m: n[0], d: n[1], y: n[2], h: n[3] % 24, mi: n[4], s: n[5] }
}
export function dayOf(iso: string | Date, tz: string) {
  const a = parts(iso, tz)
  return `${a.y}-${p2(a.m)}-${p2(a.d)}`
}
export function timeOf(iso: string | Date, tz: string) {
  const a = parts(iso, tz)
  return `${p2(a.h)}:${p2(a.mi)}`
}
export function toIso(day: string, time: string, tz: string) {
  const [y, m, d] = day.split('-').map(Number)
  const [h, mi] = time.split(':').map(Number)
  const want = Date.UTC(y, m - 1, d, h, mi)
  let t = want
  for (let i = 0; i < 3; i++) {
    const a = parts(new Date(t), tz)
    t += want - Date.UTC(a.y, a.m - 1, a.d, a.h, a.mi)
  }
  return new Date(t).toISOString()
}
const utc = (day: string) => new Date(day + 'T00:00:00Z')
export const addDays = (day: string, n: number) => new Date(utc(day).getTime() + n * 864e5).toISOString().slice(0, 10)
export const diffDays = (a: string, b: string) => Math.round((utc(b).getTime() - utc(a).getTime()) / 864e5)
export const weekday = (day: string) => utc(day).getUTCDay()
/** Semana começa na segunda. */
export const weekStart = (day: string) => addDays(day, -((weekday(day) + 6) % 7))
export const weekDays = (day: string) => Array.from({ length: 7 }, (_, i) => addDays(weekStart(day), i))
export function monthGrid(day: string) {
  const first = day.slice(0, 8) + '01'
  const s = weekStart(first)
  const last = addDays(addMonths(first, 1), -1)
  const n = Math.ceil((diffDays(s, last) + 1) / 7) * 7
  return Array.from({ length: n }, (_, i) => addDays(s, i))
}
export function addMonths(day: string, n: number) {
  const [y, m] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10)
}
export const WD = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.']
export const WDL = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']
export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const longDay = (day: string) => `${WDL[weekday(day)]}, ${+day.slice(8)} de ${MONTHS[+day.slice(5, 7) - 1]}`
export const monthTitle = (day: string) => `${MONTHS[+day.slice(5, 7) - 1]} de ${day.slice(0, 4)}`
export function shortDay(day: string, today?: string) {
  if (today) {
    const k = diffDays(today, day)
    if (k === 0) return 'hoje'
    if (k === 1) return 'amanhã'
    if (k === -1) return 'ontem'
    if (k > 1 && k < 7) return WD[weekday(day)]
  }
  return `${+day.slice(8)} ${MONTHS[+day.slice(5, 7) - 1].slice(0, 3)}.`
}
export function when(iso: string, tz: string, now = new Date()) {
  const t = timeOf(iso, tz)
  return `${shortDay(dayOf(iso, tz), dayOf(now, tz))}, ${t.endsWith(':00') ? +t.slice(0, 2) + 'h' : t.replace(':', 'h')}`
}
export const validTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)
