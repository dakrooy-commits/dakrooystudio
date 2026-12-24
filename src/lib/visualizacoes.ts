/**
 * Números do canal que não ficam parados esperando o YouTube Analytics.
 *
 * O relatório por dia do Analytics só mostra dias já "fechados" (2 a 3 dias de atraso, às vezes mais
 * em canal pequeno). Já a contagem de cada vídeo (Data API) é quase em tempo real. Aqui as duas se juntam:
 * dias fechados + o que cada vídeo ganhou depois disso.
 */
import { addDays, dayOf } from './date'
import type { Data, Post } from '../types'

/** Visualizações de um vídeo: a contagem mais atual entre a do Analytics e a do vídeo. */
export const viewsOf = (p: Pick<Post, 'stats' | 'yt'>) => Math.max(p.stats?.views ?? 0, p.yt?.views ?? 0)

const days = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00Z') - Date.parse(a + 'T00:00Z')) / 864e5)

export interface Window28 {
  /** Total dos últimos 28 dias, incluindo os dias que o YouTube ainda está fechando. */
  total: number
  /** Só os dias fechados (o que o gráfico mostra com linha cheia). */
  closed: number
  /** O que ainda está sendo fechado: total menos os dias fechados. */
  pending: number
  /** Último dia fechado no relatório. */
  lastDay?: string
  /** Quantos dias depois do último dia fechado (até hoje). */
  gap: number
}

/**
 * Visualizações nos últimos 28 dias.
 * - dias fechados do relatório diário dentro da janela;
 * - mais o que cada vídeo ganhou depois que o Analytics contou (contagem do vídeo menos a do Analytics);
 * - e nunca menos que a soma dos vídeos publicados dentro da janela (todas as visualizações deles caem nela).
 */
export function views28(d: Data, today: string): Window28 {
  const start = addDays(today, -27)
  const z = d.settings.timezone
  const inWin = d.youtube.daily.filter((x) => x.day >= start && x.day <= today)
  const closed = inWin.reduce((s, x) => s + x.views, 0)
  const lastDay = d.youtube.daily.at(-1)?.day
  const vids = d.posts.filter((p) => p.yt && !p.ytIgnored)
  const seen = new Set<string>()
  let late = 0, floor = 0
  for (const p of vids) {
    const v = p.yt!
    if (seen.has(v.id)) continue
    seen.add(v.id)
    if (p.stats) late += Math.max(0, v.views - p.stats.views)
    const pub = v.publishedAt ? dayOf(v.publishedAt, z) : undefined
    if (pub && pub >= start) floor += viewsOf(p)
  }
  const total = Math.max(closed + late, floor, closed)
  return { total, closed, pending: total - closed, lastDay, gap: lastDay ? Math.max(0, days(lastDay, today)) : 0 }
}

/**
 * Inscritos ganhos em 28 dias: dias fechados + o que o total do canal subiu desde o primeiro registro
 * feito depois do último dia fechado (o app guarda o total do canal uma vez por dia em `snap`).
 */
export function subs28(d: Data, today: string) {
  const start = addDays(today, -27)
  const closed = d.youtube.daily.filter((x) => x.day >= start && x.day <= today).reduce((s, x) => s + x.subs, 0)
  const lastDay = d.youtube.daily.at(-1)?.day
  const now = d.youtube.channel?.subs
  const base = lastDay && d.youtube.snap?.find(([day]) => day > lastDay)
  const extra = base && now != null ? Math.max(0, now - base[1]) : 0
  return { total: closed + extra, closed, pending: extra }
}
