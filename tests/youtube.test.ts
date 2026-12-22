import assert from 'node:assert/strict'
import { test } from 'node:test'
import { merge, seconds, type Pulled } from '../src/lib/youtube'
import { emptyData, newPost } from '../src/model'

const v = (id: string, title: string, o: Partial<Pulled['videos'][0]> = {}) => ({ id, title, thumb: '', privacy: 'public' as const, publishedAt: '2026-12-18T21:00:00Z', seconds: 40, views: 10, likes: 1, comments: 0, ...o })
const pulled = (videos: Pulled['videos']): Pulled => ({ channel: { id: 'c', title: 'Canal', thumb: '', subs: 1, views: 1, videos: 1 }, videos, stats: { a: { views: 99, minutes: 1, avgSec: 20, avgPct: 70, subs: 3, likes: 1, shares: 0 } }, daily: [] })

test('duração ISO', () => { assert.equal(seconds('PT1M5S'), 65); assert.equal(seconds('PT2H'), 7200); assert.equal(seconds('P0D'), 0) })
test('liga pelo título, marca publicado e não duplica', () => {
  const d = emptyData()
  d.posts.push(newPost({ title: 'Quanto custa o inventário do molodoy?', stage: 'agendado', notes: 'minha nota' }))
  const r = merge(d, pulled([v('a', 'Quanto custa o INVENTÁRIO do molodoy'), v('b', 'Outro vídeo', { seconds: 600 })]), newPost)
  assert.equal(d.posts.length, 2)
  const p = d.posts[0]
  assert.equal(p.stage, 'publicado'); assert.equal(p.yt?.id, 'a'); assert.equal(p.notes, 'minha nota'); assert.equal(p.stats?.views, 99)
  assert.equal(d.posts[1].format, 'longo'); assert.deepEqual(r, { created: 1, published: 1, pending: 0 })
  merge(d, pulled([v('a', 'Título trocado no YouTube'), v('b', 'Outro vídeo')]), newPost)
  assert.equal(d.posts.length, 2)
})
test('agendado no YouTube vira Agendado; rascunho privado não entra', () => {
  const d = emptyData()
  merge(d, pulled([v('s', 'Agendado', { privacy: 'private', publishedAt: undefined, publishAt: '2099-01-01T15:00:00Z' }), v('p', 'Rascunho', { privacy: 'private', publishedAt: undefined })]), newPost)
  assert.equal(d.posts.length, 1); assert.equal(d.posts[0].stage, 'agendado'); assert.equal(d.posts[0].date, '2099-01-01T15:00:00Z')
})
test('vínculo desfeito não volta', () => {
  const d = emptyData()
  d.posts.push(newPost({ title: 'x', ytIgnored: 'a' }))
  merge(d, pulled([v('a', 'x')]), newPost)
  assert.equal(d.posts.length, 1); assert.equal(d.posts[0].yt, undefined)
})

test('título mudado no YouTube antes de ligar: liga pela parecença, sem duplicar', () => {
  const d = emptyData()
  d.posts.push(newPost({ title: 'A faca mais cara do CS2', stage: 'agendado', format: 'short', notes: 'nota' }))
  const r = merge(d, pulled([v('k', 'A FACA mais cara do CS2 custa R$ 100 mil?!')]), newPost)
  assert.equal(d.posts.length, 1); assert.equal(d.posts[0].yt?.id, 'k'); assert.equal(r.created, 0)
})
test('título bem diferente, mas mesma data e formato: liga', () => {
  const d = emptyData()
  d.posts.push(newPost({ title: 'skin da operação nova', stage: 'agendado', format: 'short', date: '2026-12-18T20:00:00Z' }))
  merge(d, pulled([v('k', 'Essa skin nova da operação quebrou o mercado')]), newPost)
  assert.equal(d.posts.length, 1); assert.equal(d.posts[0].yt?.id, 'k')
})
test('na dúvida, pergunta em vez de criar', () => {
  const d = emptyData()
  d.posts.push(newPost({ title: 'Inventário do molodoy parte 1', stage: 'fazendo' }), newPost({ title: 'Inventário do molodoy parte 2', stage: 'fazendo' }))
  const r = merge(d, pulled([v('m', 'O inventário do molodoy')]), newPost)
  assert.equal(d.posts.length, 2); assert.equal(r.pending, 1)
  assert.equal(d.youtube.pending?.[0].video.id, 'm'); assert.equal(d.youtube.pending?.[0].candidates.length, 2)
})
test('formato diferente não liga sozinho', () => {
  const d = emptyData()
  d.posts.push(newPost({ title: 'As skins mais caras do CS2', stage: 'fazendo', format: 'longo' }))
  merge(d, pulled([v('s', 'As skins mais caras do CS2 em 40 segundos', { seconds: 40 })]), newPost)
  assert.equal(d.posts.length, 2)
})
test('ficha automática repetida e sem nada escrito some; com algo escrito, fica', () => {
  const d = emptyData()
  const vid = v('a', 'Vídeo')
  d.posts.push(newPost({ title: 'Minha ficha', yt: vid }), newPost({ id: 'yt-a', title: 'Vídeo', yt: vid }))
  merge(d, pulled([vid]), newPost)
  assert.deepEqual(d.posts.map((p) => p.id).filter((x) => x === 'yt-a'), []); assert.ok(d.deleted['yt-a'])
  const e = emptyData()
  e.posts.push(newPost({ title: 'Minha ficha', yt: vid }), newPost({ id: 'yt-a', title: 'Vídeo', yt: vid, notes: 'escrevi' }))
  merge(e, pulled([vid]), newPost)
  assert.equal(e.posts.length, 2)
})
