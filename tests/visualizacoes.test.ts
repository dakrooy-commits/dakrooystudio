import { test } from 'node:test'
import assert from 'node:assert/strict'
import { subs28, views28, viewsOf } from '../src/lib/visualizacoes'
import { addDays } from '../src/lib/date'
import { emptyData, newPost } from '../src/model'
import type { Data } from '../src/types'

const HOJE = '2026-12-24'
const yt = (id: string, views: number, pub: string) => ({ id, title: id, thumb: '', privacy: 'public' as const, publishedAt: pub, seconds: 30, views, likes: 0, comments: 0 })
const st = (views: number) => ({ views, minutes: 1, avgSec: 1, avgPct: 50, subs: 0, likes: 0, shares: 0 })
/** Canal pequeno: Analytics fechou até 21/12 (97 visualizações em 28 dias); os Shorts novos já passam de 1.500. */
function canal(perVideoAtrasado: boolean): Data {
  const d = emptyData()
  d.settings.timezone = 'America/Sao_Paulo'
  d.youtube.daily = Array.from({ length: 28 }, (_, i) => ({ day: addDays('2026-12-21', i - 27), views: i === 26 ? 90 : i === 27 ? 7 : 0, subs: i === 26 ? 5 : 0, minutes: 0 }))
  const vids: [string, number, string][] = [['a', 1362, '2026-12-20T15:00:00Z'], ['b', 153, '2026-12-19T15:00:00Z'], ['c', 62, '2026-12-18T15:00:00Z'], ['velho', 400, '2026-09-01T15:00:00Z']]
  for (const [id, v, pub] of vids) d.posts.push(newPost({ id, title: id, format: 'short', stage: 'publicado', date: pub, yt: yt(id, v, pub), stats: st(perVideoAtrasado ? Math.round(v * 0.05) : v) }))
  return d
}

test('dias ainda não fechados entram no total: o que cada vídeo ganhou depois do Analytics', () => {
  const w = views28(canal(true), HOJE)
  assert.equal(w.closed, 97)
  assert.ok(w.total >= 1362 + 153 + 62, String(w.total))
  assert.equal(w.pending, w.total - 97)
  assert.equal(w.lastDay, '2026-12-21'); assert.equal(w.gap, 3)
})
test('mesmo se o Analytics por vídeo já contou tudo, o total nunca fica abaixo dos vídeos publicados na janela', () => {
  const w = views28(canal(false), HOJE)
  assert.equal(w.total, 1362 + 153 + 62)
})
test('vídeo antigo só soma o que ganhou depois dos dias fechados', () => {
  const d = canal(false)
  const old = d.posts.find((p) => p.id === 'velho')!
  old.yt = { ...old.yt!, views: 450 } // ganhou 50 depois do Analytics
  assert.equal(views28(d, HOJE).total, Math.max(97 + 50, 1362 + 153 + 62))
})
test('sem atraso nenhum: total = dias fechados', () => {
  const d = emptyData()
  d.youtube.daily = Array.from({ length: 28 }, (_, i) => ({ day: addDays(HOJE, i - 27), views: 10, subs: 0, minutes: 0 }))
  const w = views28(d, HOJE)
  assert.equal(w.total, 280); assert.equal(w.pending, 0); assert.equal(w.gap, 0)
})
test('contagem de um vídeo usa a mais atual', () => {
  assert.equal(viewsOf({ stats: st(90), yt: yt('x', 1362, '') }), 1362)
  assert.equal(viewsOf({ stats: st(500), yt: yt('x', 480, '') }), 500)
  assert.equal(viewsOf({}), 0)
})
test('inscritos: dias fechados + o que o canal subiu desde o primeiro registro depois do último dia fechado', () => {
  const d = canal(true)
  d.youtube.channel = { id: 'c', title: 'c', thumb: '', subs: 14, views: 0, videos: 4 }
  assert.equal(subs28(d, HOJE).total, 5)
  d.youtube.snap = [['2026-12-20', 8, 0], ['2026-12-22', 10, 0], ['2026-12-23', 12, 0]]
  const s = subs28(d, HOJE)
  assert.equal(s.pending, 4); assert.equal(s.total, 9)
})
