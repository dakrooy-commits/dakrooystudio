import { test } from 'node:test'
import assert from 'node:assert/strict'
import { evalExperiment, families, goodTheme, insights, median, outliers, themes } from '../src/lib/analise'
import { canonical, mergeCloud, pick } from '../src/cloudMerge'
import { emptyData, newPost } from '../src/model'
import type { Data, Post } from '../src/types'

const HOJE = '2026-12-21'
const yt = (id: string, seconds: number, views: number) => ({ id, title: id, thumb: '', privacy: 'public' as const, publishedAt: '2026-12-01T21:00:00Z', seconds, views, likes: 1, comments: 0 })
const st = (views: number, avgPct: number, subs: number) => ({ views, minutes: 1, avgSec: 1, avgPct, subs, likes: 2, shares: 0 })
function canal(): { d: Data; S: Post[] } {
  const d = emptyData()
  d.settings.timezone = 'America/Sao_Paulo'
  const S: Post[] = []
  // 8 Shorts: dois curtos com retenção alta; um fora da curva nas primeiras 48 h
  const base = [[20, 90], [22, 88], [24, 86], [35, 70], [38, 68], [40, 66], [50, 60], [55, 58]]
  base.forEach(([sec, ret], i) => {
    const p = newPost({ id: 's' + i, title: 'Short ' + i, format: 'short', stage: 'publicado', date: `2026-12-${String(10 + i).padStart(2, '0')}T21:00:00.000Z`, tema: i < 4 ? 'skins' : 'notícias', yt: yt('v' + i, sec, 1000), stats: st(i < 4 ? 5000 : 800, ret, i === 0 ? 300 : 10) })
    S.push(p); d.posts.push(p)
  })
  d.youtube.early = Object.fromEntries(S.map((p, i) => [p.yt!.id, { d2: i === 2 ? 4600 : 1000, d7: 2000, done: true }]))
  return { d, S }
}

test('mediana', () => { assert.equal(median([3, 1, 2]), 2); assert.equal(median([1, 2, 3, 4]), 2.5); assert.equal(median([]), undefined) })
test('fora da curva: mesma idade (48 h), com o número e a comparação', () => {
  const { d } = canal()
  const o = outliers(d, 'short')
  assert.equal(o.items[0].post.id, 's2'); assert.match(o.items[0].text, /4,6× mais visualizações que a mediana dos seus Shorts nas primeiras 48 horas/)
  const vazio = emptyData(); vazio.posts.push(newPost({ format: 'short', stage: 'publicado', yt: yt('x', 20, 1) }))
  assert.match(outliers(vazio).missing!, /faltam dados/)
})
test('temas e selo de tema bom', () => {
  const { d } = canal()
  const t = themes(d)
  assert.equal(t[0].tema, 'skins'); assert.equal(t[0].n, 4); assert.equal(t[0].views, 5000)
  assert.ok(goodTheme(d, 'Skins')); assert.equal(goodTheme(d, 'notícias'), undefined)
})
test('insights: tema, duração dos Shorts e vídeo com muitos inscritos, cada um com o porquê', () => {
  const { d } = canal()
  const xs = insights(d, HOJE)
  const ids = xs.map((x) => x.id)
  assert.ok(ids.includes('tema')); assert.ok(ids.includes('duracao')); assert.ok(ids.includes('inscritos-short'))
  const dur = xs.find((x) => x.id === 'duracao')!
  assert.match(dur.title, /até 25 s/); assert.match(dur.why, /88% de retenção média em 3 Shorts/); assert.match(dur.limit!, /não prova/)
  assert.ok(xs.length <= 4)
})
test('famílias: longo + Shorts publicados somados', () => {
  const d = emptyData()
  const L = newPost({ id: 'L', format: 'longo', stage: 'publicado', yt: yt('l', 600, 1000), stats: st(1000, 50, 20) })
  d.posts.push(L, newPost({ format: 'short', stage: 'publicado', parentId: 'L', title: 'a', yt: yt('a', 30, 1), stats: st(3000, 70, 5) }), newPost({ format: 'short', stage: 'publicado', parentId: 'L', title: 'b', yt: yt('b', 30, 1), stats: st(500, 70, 1) }), newPost({ format: 'short', stage: 'fazendo', parentId: 'L' }))
  const f = families(d)[0]
  assert.equal(f.total, 4500); assert.equal(f.shortViews, 3500); assert.equal(f.shorts, 2); assert.equal(f.best?.title, 'a'); assert.equal(f.subs, 26)
})
test('experimento: pede amostra e não afirma causa', () => {
  const { d } = canal()
  const e = { id: 'e', title: 'Shorts curtos retêm melhor?', metric: 'retencao' as const, format: 'short' as const, ids: ['s0', 's1'], conclusion: '', createdAt: '', updatedAt: '' }
  assert.match(evalExperiment(d, e).text, /Amostra pequena: 2 de pelo menos 3/)
  const r = evalExperiment(d, { ...e, ids: ['s0', 's1', 's2'] })
  assert.ok(r.enough); assert.equal(r.test, 88); assert.equal(r.ref, 66); assert.match(r.text, /pode ser acaso/)
})
test('experimentos sincronizam: o mais recente vence e apagado não volta', () => {
  const a = emptyData(), b = emptyData()
  const e = { id: 'e', title: 'v1', metric: 'd2' as const, format: 'short' as const, ids: [], conclusion: '', createdAt: '2026-12-01', updatedAt: '2026-12-01T10:00:00Z' }
  a.experiments = [{ ...e, title: 'novo', updatedAt: '2026-12-01T11:00:00Z' }]; b.experiments = [e]
  assert.equal(mergeCloud(pick(a), pick(b)).experiments![0].title, 'novo')
  assert.equal(canonical(mergeCloud(pick(a), pick(b))), canonical(mergeCloud(pick(b), pick(a))))
  b.deleted = { e: '2026-12-01T12:00:00Z' }
  assert.equal(mergeCloud(pick(a), pick(b)).experiments!.length, 0)
})

import { postponed, prep } from '../src/lib/acoes'
test('adiar mantém o horário e respeita os dias de postar', () => {
  const d = emptyData(); d.settings.timezone = 'America/Sao_Paulo'; d.settings.days = [2, 4] // ter e qui
  const p = newPost({ date: '2026-12-22T22:30:00.000Z' }) // ter 22/12, 19:30
  assert.equal(postponed(d, p, 'amanha', HOJE), '2026-12-23T22:30:00.000Z')
  assert.equal(postponed(d, p, 'proximo', HOJE), '2026-12-24T22:30:00.000Z')
  assert.equal(postponed(d, p, 'semana', HOJE), '2026-12-29T22:30:00.000Z')
  assert.equal(postponed(d, newPost({}), 'amanha', HOJE), '2026-12-22T21:00:00.000Z')
})
test('preparar publicação separa descrição e hashtags', () => {
  const d = emptyData(); d.settings.timezone = 'America/Sao_Paulo'
  const r = prep(d, newPost({ title: 'A faca', notes: 'Olha essa faca.\n\n#cs2 #skins #cs2', date: '2026-12-22T21:00:00.000Z' }))
  assert.equal(r.description, 'Olha essa faca.'); assert.equal(r.hashtags, '#cs2 #skins'); assert.equal(r.when, '22/12/2026 às 18:00'); assert.equal(r.full, 'Olha essa faca.\n\n#cs2 #skins')
})
