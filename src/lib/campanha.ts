/**
 * Campanhas: cada vídeo longo é uma campanha, e os Shorts cortados dele são a distribuição.
 * Fase 1, produção (passos do longo até publicar). Fase 2, distribuição (Shorts). Fase 3, resultados.
 * Não exige número mínimo de Shorts: dá para planejar quantos, ou encerrar à mão quando quiser.
 */
import type { Data, Post } from '../types'
import { childrenOf, progress, stepsOf } from './familia'

export type Phase = 'producao' | 'distribuicao' | 'resultados'
export interface Campaign {
  post: Post
  kids: Post[]
  phase: Phase
  prod: { done: number; total: number }
  dist: { planned?: number; created: number; published: number; scheduled: number }
  /** Progresso geral, 0 a 1: metade produção, metade distribuição. */
  pct: number
  done: boolean
  closed: boolean
}
export const isCampaign = (p: Post) => p.format === 'longo' && !p.parentId

export function campaign(d: Data, p: Post): Campaign {
  const kids = childrenOf(d, p.id)
  const pub = p.stage === 'publicado'
  const total = stepsOf(p).length
  const g = progress(p)
  const prod = { done: pub ? total : g?.done ?? 0, total }
  const published = kids.filter((k) => k.stage === 'publicado').length
  const scheduled = kids.filter((k) => k.stage === 'agendado').length
  const planned = p.plannedShorts && p.plannedShorts > 0 ? p.plannedShorts : undefined
  const closed = !!p.closedAt
  const done = pub && (closed || (!!planned && published >= planned))
  const goal = planned ?? Math.max(kids.length, 1)
  const distPct = done ? 1 : !pub ? 0 : Math.min(1, published / goal)
  const prodPct = pub ? 1 : prod.done / total
  return {
    post: p, kids, closed, done,
    phase: !pub ? 'producao' : done ? 'resultados' : 'distribuicao',
    prod, dist: { planned, created: kids.length, published, scheduled },
    pct: prodPct * 0.5 + distPct * 0.5,
  }
}

/** Campanhas em andamento (a mais avançada primeiro). */
export const activeCampaigns = (d: Data) =>
  d.posts.filter((p) => isCampaign(p) && p.stage !== 'ideia').map((p) => campaign(d, p)).filter((c) => !c.done).sort((a, b) => b.pct - a.pct)

export interface Results { views: { long: number; shorts: number; total: number }; subs?: number; likes: number; best?: Post; published: number; xp: number; missing: string[] }
const v = (p: Post) => p.yt?.views ?? 0
/** Tela de resultados: só números que existem. Visualizações somadas não são espectadores únicos. */
export function results(d: Data, c: Campaign): Results {
  const pubKids = c.kids.filter((k) => k.stage === 'publicado')
  const all = [c.post, ...pubKids]
  const ids = new Set(all.map((x) => x.id).concat(c.kids.map((k) => k.id)))
  const xp = Object.values(d.journey.events).reduce((s, e) => s + (!e.off && !e.hist && e.ref && ids.has(e.ref) ? e.xp : 0), 0)
  const withStats = all.filter((x) => x.stats)
  const missing: string[] = []
  if (!all.some((x) => x.yt)) missing.push('Sem vídeos ligados ao YouTube ainda: as visualizações aparecem quando eles estiverem ligados.')
  else if (withStats.length < all.length) missing.push('Inscritos só contam os vídeos com dados da YouTube Analytics.')
  return {
    views: { long: v(c.post), shorts: pubKids.reduce((s, k) => s + v(k), 0), total: all.reduce((s, x) => s + v(x), 0) },
    subs: withStats.length ? withStats.reduce((s, x) => s + (x.stats!.subs ?? 0), 0) : undefined,
    likes: all.reduce((s, x) => s + (x.stats?.likes ?? x.yt?.likes ?? 0), 0),
    best: [...pubKids].filter((k) => k.yt).sort((a, b) => v(b) - v(a))[0],
    published: all.filter((x) => x.stage === 'publicado').length,
    xp, missing,
  }
}
