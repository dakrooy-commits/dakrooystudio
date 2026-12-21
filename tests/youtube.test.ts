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
  assert.equal(d.posts[1].format, 'longo'); assert.deepEqual(r, { created: 1, published: 1 })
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
