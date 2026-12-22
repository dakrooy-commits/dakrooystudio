/** Fatos do canal, calculados uma vez por mudança, para conquistas e chefões. Só dados reais. */
import type { Data, Post } from '../types'
import { campaign, isCampaign } from './campanha'
import { goalMet, history, stock } from './constancia'
import { dayOf } from './date'
import { childrenOf, isShort, parentOf } from './familia'
import { outliers } from './analise'

export interface Facts {
  longos: number
  shorts: number
  pubs: number
  /** Mais Shorts publicados de um mesmo longo. */
  maxShortsOneLong: number
  campanhas: number
  campanhaPerfeita: boolean
  /** Dias de Shorts prontos/agendados no estoque. */
  stockDays: number
  reaproveitou: boolean
  weeksMet: number
  streak: number
  inscritos?: number
  views?: number
  experimentos: number
  foraDaCurva: boolean
  aprendizados: number
  voltaPorCima: boolean
  familiaUnida: boolean
}

const day = 864e5
const cache = new WeakMap<object, { key: string; f: Facts }>()

export function facts(d: Data, now: string): Facts {
  const today = dayOf(new Date(now), d.settings.timezone)
  const key = today + JSON.stringify([d.settings.goalShort, d.settings.goalLongo, d.settings.formats, d.youtube.channel?.subs, d.youtube.channel?.views, d.experiments.length, Object.keys(d.journey.learn).length, Object.keys(d.journey.events).length])
  const c = cache.get(d.posts)
  if (c && c.key === key) return c.f
  const pub = d.posts.filter((p) => p.stage === 'publicado')
  const longos = pub.filter((p) => p.format === 'longo' && !p.parentId)
  const shorts = pub.filter(isShort)
  const t = (p: Post) => (p.date ? +new Date(p.date) : 0)
  let maxShortsOneLong = 0, familiaUnida = false
  for (const l of longos) {
    const ks = childrenOf(d, l.id).filter((k) => k.stage === 'publicado')
    maxShortsOneLong = Math.max(maxShortsOneLong, ks.length)
    if (l.date && ks.filter((k) => k.date && t(k) >= t(l) && t(k) - t(l) <= 14 * day).length >= 3) familiaUnida = true
  }
  const camps = d.posts.filter(isCampaign).map((p) => campaign(d, p)).filter((x) => x.done)
  const reaproveitou = shorts.some((s) => { const l = parentOf(d, s); return !!(l?.date && s.date && t(s) - t(l) >= 60 * day) })
  // Semanas com meta batida, desde a primeira publicação (até 3 anos).
  const first = pub.map(t).filter(Boolean).sort((a, b) => a - b)[0]
  let weeksMet = 0, streak = 0, run = 0
  if (first) {
    const weeks = Math.min(156, Math.ceil((+new Date(now) - first) / (7 * day)) + 1)
    for (const w of history(d, today, weeks)) {
      if (goalMet(d, w)) { weeksMet++; run++; streak = Math.max(streak, run) } else run = 0
    }
  }
  const dates = pub.map(t).filter(Boolean).sort((a, b) => a - b)
  const voltaPorCima = dates.some((x, i) => i > 0 && x - dates[i - 1] >= 14 * day)
  const s = stock(d, today)
  const goal = d.settings.goalShort
  const f: Facts = {
    longos: longos.length, shorts: shorts.length, pubs: pub.length, maxShortsOneLong,
    campanhas: camps.length,
    campanhaPerfeita: camps.some((x) => !!x.dist.planned && x.dist.published >= x.dist.planned),
    stockDays: goal > 0 ? Math.floor(((s.agendados.length + s.prontosSemData.length) / goal) * 7) : 0,
    reaproveitou, weeksMet, streak,
    inscritos: d.youtube.channel?.subs, views: d.youtube.channel?.views,
    experimentos: d.experiments.filter((e) => e.conclusion.trim().length >= 10).length,
    foraDaCurva: outliers(d).items.length > 0,
    aprendizados: Object.values(d.journey.learn).filter((l) => l.text.trim().length >= 20).length,
    voltaPorCima, familiaUnida,
  }
  cache.set(d.posts, { key, f })
  return f
}
