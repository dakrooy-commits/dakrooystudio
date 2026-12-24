/**
 * Constância: estoque de Shorts, distribuição pelos dias de postar, sugestões para dias vazios,
 * ritmo das metas, resumo da semana e vídeos para reaproveitar. Tudo puro (sem tela) e sem inventar números.
 */
import { viewsOf } from './visualizacoes'
import type { Data, Format, Post } from '../types'
import { addDays, dayOf, weekStart, weekday } from './date'
import { childrenOf, progress } from './familia'

const views = viewsOf
/** Pronto: marcado como pronto, todos os passos feitos, ou já agendado. */
export const isReady = (p: Post) => p.stage === 'agendado' || !!progress(p)?.ready
const shorts = (d: Data) => d.posts.filter((p) => p.format === 'short')
const dayOfP = (d: Data, p: Post) => (p.date ? dayOf(p.date, d.settings.timezone) : undefined)

/** Próximos dias de postar (dos Ajustes), a partir de `from`, dentro de `span` dias. */
export function postingDays(d: Data, from: string, span = 14) {
  if (!d.settings.days.length) return []
  return Array.from({ length: span }, (_, i) => addDays(from, i)).filter((x) => d.settings.days.includes(weekday(x)))
}

export interface Stock {
  producao: Post[]
  prontosSemData: Post[]
  agendados: Post[]
  planejados: Post[]
  /** Dias de postar dos próximos 14 sem nenhum Short marcado. */
  vazios: string[]
  /** Semanas de Shorts prontos (agendados + prontos sem data) pela meta semanal; null sem meta. */
  semanas: number | null
  mensagem?: string
}
/** Cada Short conta uma vez: agendado (tem data futura) OU pronto sem data OU em produção. */
export function stock(d: Data, today: string): Stock {
  const xs = shorts(d).filter((p) => p.stage !== 'publicado')
  const agendados = xs.filter((p) => p.stage !== 'ideia' && p.date && dayOfP(d, p)! >= today && isReady(p))
  const prontosSemData = xs.filter((p) => p.stage !== 'ideia' && !p.date && isReady(p))
  const producao = xs.filter((p) => p.stage === 'fazendo' && !isReady(p))
  const planejados = xs.filter((p) => p.stage === 'ideia')
  const marcados = new Set(shorts(d).filter((p) => p.stage !== 'ideia' && p.date).map((p) => dayOfP(d, p)))
  const vazios = postingDays(d, today, 14).filter((x) => !marcados.has(x))
  const goal = d.settings.goalShort
  const semanas = goal > 0 ? (agendados.length + prontosSemData.length) / goal : null
  const vaziosSemana = vazios.filter((x) => x < addDays(today, 7))
  let mensagem: string | undefined
  if (prontosSemData.length && vazios.length) mensagem = `Você tem ${n(prontosSemData.length, 'Short pronto', 'Shorts prontos')} sem data e ${n(vazios.length, 'dia de postar vazio', 'dias de postar vazios')}.`
  else if (semanas !== null && semanas < 1 && (agendados.length + prontosSemData.length + producao.length) < goal) mensagem = 'Seu estoque está acabando: menos de uma semana de Shorts. Hora de pensar no próximo vídeo longo.'
  else if (vaziosSemana.length) mensagem = `Ainda ${vaziosSemana.length === 1 ? 'há 1 dia de postar' : `há ${vaziosSemana.length} dias de postar`} sem Short nos próximos 7 dias.`
  else if (semanas !== null && semanas >= 2) mensagem = `Você tem Shorts para as próximas ${Math.floor(semanas)} semanas.`
  else if (semanas !== null && semanas >= 1) mensagem = 'Você tem Shorts para a próxima semana.'
  return { producao, prontosSemData, agendados, planejados, vazios, semanas, mensagem }
}
const n = (k: number, um: string, varios: string) => `${k} ${k === 1 ? um : varios}`

export type Spread = 'proximos' | 'semana' | 'duas'
export interface Plan { id: string; day?: string }
/**
 * Datas sugeridas para Shorts sem data. Nunca dois Shorts no mesmo dia, nunca no dia de um vídeo longo,
 * respeitando o espaçamento mínimo. Prefere os dias de postar; sem eles, qualquer dia. Só sugere: nada muda até confirmar.
 */
export function distribute(d: Data, ids: string[], today: string, spread: Spread, gap = 1): Plan[] {
  const horizon = spread === 'semana' ? 7 : spread === 'duas' ? 14 : 60
  const from = addDays(today, 1)
  const busy = new Set(d.posts.filter((p) => p.stage !== 'ideia' && p.date && !ids.includes(p.id)).map((p) => `${p.format}:${dayOfP(d, p)}`))
  const free = (x: string) => !busy.has(`short:${x}`) && !busy.has(`longo:${x}`)
  const all = Array.from({ length: horizon }, (_, i) => addDays(from, i)).filter(free)
  const pref = d.settings.days.length ? all.filter((x) => d.settings.days.includes(weekday(x))) : all
  const pool = pref.length >= ids.length || spread === 'proximos' ? (pref.length ? pref : all) : all
  const pick: string[] = []
  if (spread === 'proximos') {
    for (const x of pool) {
      if (pick.length >= ids.length) break
      if (!pick.length || (Date.parse(x) - Date.parse(pick[pick.length - 1])) / 864e5 >= gap) pick.push(x)
    }
  } else {
    // Espalha pela janela: índices igualmente espaçados entre os dias livres.
    const k = Math.min(ids.length, pool.length)
    for (let i = 0; i < k; i++) pick.push(pool[Math.round((i * (pool.length - 1)) / Math.max(1, k - 1))])
  }
  return ids.map((id, i) => ({ id, day: pick[i] }))
}

/** O que dá para colocar num dia vazio, do mais pronto ao menos. Só sugere. */
export function suggestFor(d: Data, max = 5): Post[] {
  const semData = (p: Post) => !p.date && p.stage !== 'publicado'
  const sh = shorts(d).filter(semData)
  const prontos = sh.filter((p) => p.stage !== 'ideia' && isReady(p))
  const producao = sh.filter((p) => p.stage === 'fazendo' && !isReady(p)).sort((a, b) => (progress(b)?.done ?? 0) - (progress(a)?.done ?? 0))
  const longos = d.posts.filter((p) => p.format === 'longo' && p.stage === 'fazendo' && semData(p))
  const ideias = d.posts.filter((p) => p.stage === 'ideia' && p.fav)
  return [...prontos, ...producao, ...longos, ...ideias].slice(0, max)
}

export interface Week { start: string; short: number; longo: number }
/** Publicados por semana (segunda a domingo), da mais antiga à atual. */
export function history(d: Data, today: string, weeks = 6): Week[] {
  const cur = weekStart(today)
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDays(cur, -7 * (weeks - 1 - i)), end = addDays(start, 6)
    const pub = d.posts.filter((p) => p.stage === 'publicado' && p.date && dayOfP(d, p)! >= start && dayOfP(d, p)! <= end)
    return { start, short: pub.filter((p) => p.format === 'short').length, longo: pub.filter((p) => p.format === 'longo').length }
  })
}
/** Parte da meta cumprida: cada formato conta até a sua meta (Shorts a mais não cobrem o longo). */
export function goalShare(d: Data, w: Week) {
  const fs = goalsOf(d)
  const total = fs.reduce((s, [, g]) => s + g, 0)
  if (!total) return null
  return fs.reduce((s, [f, g]) => s + Math.min(w[f], g), 0) / total
}
export const goalsOf = (d: Data): [Format & ('short' | 'longo'), number][] =>
  ([['short', d.settings.goalShort], ['longo', d.settings.goalLongo]] as ['short' | 'longo', number][]).filter(([f, g]) => g > 0 && (d.settings.formats === 'ambos' || d.settings.formats === f))
export const goalMet = (d: Data, w: Week) => { const s = goalShare(d, w); return s !== null && s >= 1 }

export interface Recap {
  start: string
  end: string
  short: number
  longo: number
  metaBatida: boolean | null
  melhor?: Post
  inscritos: number | null
  proximos: Post[]
}
/** Resumo da semana passada (segunda a domingo). Inscritos só se houver os dados diários do YouTube. */
export function recap(d: Data, today: string): Recap {
  const start = addDays(weekStart(today), -7), end = addDays(start, 6)
  const pub = d.posts.filter((p) => p.stage === 'publicado' && p.date && dayOfP(d, p)! >= start && dayOfP(d, p)! <= end)
  const w = { start, short: pub.filter((p) => p.format === 'short').length, longo: pub.filter((p) => p.format === 'longo').length }
  const withViews = pub.filter((p) => p.yt)
  const melhor = withViews.sort((a, b) => views(b) - views(a))[0]
  const days = d.youtube.daily.filter((x) => x.day >= start && x.day <= end)
  const proximos = d.posts.filter((p) => p.stage !== 'publicado' && p.stage !== 'ideia' && p.date && dayOfP(d, p)! >= today).sort((a, b) => a.date!.localeCompare(b.date!)).slice(0, 3)
  return { end, ...w, metaBatida: goalShare(d, w) === null ? null : goalMet(d, w), melhor, inscritos: days.length ? days.reduce((s, x) => s + x.subs, 0) : null, proximos }
}

export interface Reuse { post: Post; shorts: number; reason: string }
/**
 * Vídeos longos que ainda podem render Shorts: sem Shorts (ou só um), do mais visto ao menos,
 * e os que voltaram a crescer (com pelo menos duas semanas de histórico guardado).
 */
export function reuse(d: Data, today: string): Reuse[] {
  const longos = d.posts.filter((p) => p.format === 'longo' && p.stage === 'publicado' && p.yt)
  const out: Reuse[] = []
  for (const p of longos) {
    const k = childrenOf(d, p.id).length
    const g = growth(d, p.yt!.id, today)
    if (g && g.last >= 100 && g.last >= 1.5 * Math.max(1, g.prev)) out.push({ post: p, shorts: k, reason: `voltou a crescer: +${g.last.toLocaleString('pt-BR')} visualizações nos últimos 7 dias (${g.prev.toLocaleString('pt-BR')} na semana anterior)` })
    else if (k <= 1) out.push({ post: p, shorts: k, reason: k ? 'só 1 Short ligado' : 'nenhum Short ligado' })
  }
  return out.sort((a, b) => Number(b.reason.startsWith('voltou')) - Number(a.reason.startsWith('voltou')) || views(b.post) - views(a.post)).slice(0, 6)
}
/** Visualizações ganhas nos últimos 7 dias e nos 7 anteriores, pelo histórico guardado a cada atualização. */
export function growth(d: Data, videoId: string, today: string) {
  const h = d.youtube.hist?.[videoId]
  if (!h || h.length < 2) return null
  const at = (day: string) => { let v: number | undefined; for (const [x, n] of h) if (x <= day) v = n; return v }
  const now = at(today), w1 = at(addDays(today, -7)), w2 = at(addDays(today, -14))
  if (now === undefined || w1 === undefined || w2 === undefined || h[0][0] > addDays(today, -14)) return null
  return { last: now - w1, prev: w1 - w2 }
}
