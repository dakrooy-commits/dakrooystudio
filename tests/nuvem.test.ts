import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canonical, mergeCloud, pick, type Synced } from '../src/cloudMerge'
import { emptyData, hydrate, newPost } from '../src/model'
import { merge, type Pulled } from '../src/lib/youtube'
import type { Post } from '../src/types'

const T = (m: number) => new Date(Date.UTC(2026, 11, 20, 12, m)).toISOString()
const post = (id: string, o: Partial<Post> = {}) => newPost({ id, title: id, createdAt: T(0), updatedAt: T(0), ...o })
const dev = (posts: Post[], o: Partial<Synced> = {}): Synced => {
  const d = emptyData(); d.posts = posts; d.settings.onboarded = true; d.settingsAt = T(0)
  return { ...pick(d), ...o }
}
const NOW = +new Date(T(60))

test('junta postagens que só existem em um dos aparelhos', () => {
  const m = mergeCloud(dev([post('a')]), dev([post('b')]), NOW)
  assert.deepEqual(m.posts.map((p) => p.id), ['a', 'b'])
})
test('a edição mais recente vence; os números do YouTube vêm de quem atualizou por último', () => {
  const pc = post('a', { script: 'roteiro novo', updatedAt: T(10), stats: { views: 1 } as any, ytAt: T(1) })
  const cel = post('a', { script: 'velho', updatedAt: T(5), stats: { views: 99 } as any, ytAt: T(20) })
  const m = mergeCloud(dev([pc]), dev([cel]), NOW)
  assert.equal(m.posts[0].script, 'roteiro novo')
  assert.equal(m.posts[0].stats?.views, 99)
})
test('apagar vence edição antiga, mas não edição feita depois', () => {
  const apagou = dev([], { deleted: { a: T(10), b: T(10) } })
  const outro = dev([post('a', { updatedAt: T(5) }), post('b', { updatedAt: T(15) })])
  const m = mergeCloud(outro, apagou, NOW)
  assert.deepEqual(m.posts.map((p) => p.id), ['b'])
  assert.equal(m.deleted.a, T(10))
})
test('exclusões muito antigas são esquecidas', () => {
  const m = mergeCloud(dev([], { deleted: { x: '2026-01-01T00:00:00.000Z' } }), dev([]), NOW)
  assert.deepEqual(m.deleted, {})
})
test('aparelho novo não apaga os ajustes de quem já começou', () => {
  const novo = pick(emptyData())
  const pc = dev([post('a')], { settings: { ...dev([]).settings, channel: 'Canal do Jota' }, settingsAt: '' })
  const m = mergeCloud(novo, pc, NOW)
  assert.equal(m.settings.channel, 'Canal do Jota')
  assert.equal(m.settings.onboarded, true)
  const s2 = mergeCloud(dev([], { settings: { ...pc.settings, goalShort: 5 }, settingsAt: T(30) }), pc, NOW)
  assert.equal(s2.settings.goalShort, 5)
})
test('os dois aparelhos chegam ao mesmo resultado', () => {
  const a = dev([post('a', { updatedAt: T(3), title: 'A1' }), post('c')], { deleted: { z: T(2) } })
  const b = dev([post('a', { updatedAt: T(3), title: 'A2' }), post('b')], { settingsAt: T(9) })
  assert.equal(canonical(mergeCloud(a, b, NOW)), canonical(mergeCloud(b, a, NOW)))
  const m = mergeCloud(a, b, NOW)
  assert.equal(canonical(mergeCloud(m, m, NOW)), canonical(m))
})
test('vídeo novo do canal vira a mesma postagem no PC e no celular', () => {
  const v = { id: 'v9', title: 'Vídeo', thumb: '', privacy: 'public' as const, publishedAt: T(1), seconds: 30, views: 5, likes: 0, comments: 0 }
  const p: Pulled = { channel: { id: 'c', title: 'C', thumb: '', subs: 0, views: 0, videos: 1 }, videos: [v], stats: {}, daily: [] }
  const a = emptyData(), b = emptyData()
  merge(a, p, newPost); merge(b, p, newPost)
  assert.equal(a.posts[0].id, 'yt-v9'); assert.equal(b.posts[0].id, 'yt-v9')
  const m = mergeCloud(pick(a), pick(b), NOW)
  assert.equal(m.posts.length, 1)
})
test('atualizar números não conta como edição do criador', () => {
  const d = emptyData()
  d.posts.push(post('a', { title: 'Vídeo', stage: 'fazendo', updatedAt: T(0) }))
  const v = { id: 'v1', title: 'Vídeo', thumb: '', privacy: 'public' as const, publishedAt: T(1), seconds: 30, views: 5, likes: 0, comments: 0 }
  const p: Pulled = { channel: { id: 'c', title: 'C', thumb: '', subs: 0, views: 0, videos: 1 }, videos: [v], stats: {}, daily: [] }
  merge(d, p, newPost)
  const first = d.posts[0].updatedAt
  assert.notEqual(first, T(0)) // virou publicado: é mudança
  merge(d, { ...p, videos: [{ ...v, views: 50 }] }, newPost)
  assert.equal(d.posts[0].updatedAt, first)
  assert.equal(d.posts[0].yt?.views, 50)
})
test('dados antigos ganham os campos novos', () => {
  const d = hydrate({ version: 2, posts: [], settings: {}, youtube: { daily: [] }, ui: {} })
  assert.deepEqual(d.deleted, {}); assert.equal(d.settingsAt, '')
})

test('campo a campo: roteiro no PC e anotação no iPhone ficam os dois', () => {
  const base = post('a', { script: 'velho', notes: 'velha', updatedAt: T(0) })
  const pc = { ...base, script: 'roteiro novo', updatedAt: T(10), at: { script: T(10) } }
  const cel = { ...base, notes: 'anotação nova', updatedAt: T(12), at: { notes: T(12) } }
  for (const m of [mergeCloud(dev([pc]), dev([cel]), NOW), mergeCloud(dev([cel]), dev([pc]), NOW)]) {
    assert.equal(m.posts[0].script, 'roteiro novo')
    assert.equal(m.posts[0].notes, 'anotação nova')
    assert.equal(m.posts[0].updatedAt, T(12))
  }
  assert.equal(canonical(mergeCloud(dev([pc]), dev([cel]), NOW)), canonical(mergeCloud(dev([cel]), dev([pc]), NOW)))
})
test('campo a campo nos ajustes', () => {
  const a = dev([], { settings: { ...dev([]).settings, goalShort: 5 }, sAt: { goalShort: T(10) }, settingsAt: T(10) })
  const b = dev([], { settings: { ...dev([]).settings, channel: 'Canal' }, sAt: { channel: T(11) }, settingsAt: T(11) })
  const m = mergeCloud(a, b, NOW)
  assert.equal(m.settings.goalShort, 5); assert.equal(m.settings.channel, 'Canal')
})
test('desfazer exclusão vence a exclusão no outro aparelho', () => {
  const apagado = dev([], { deleted: { a: T(10) } })
  const voltou = dev([post('a', { updatedAt: T(11), at: { title: T(11) } })])
  assert.equal(mergeCloud(apagado, voltou, NOW).posts.length, 1)
})

import { combine, conflicts, clash } from '../src/model'
test('mesclar junta o que só uma tem e respeita a escolha', () => {
  const a = post('a', { title: 'Título A', notes: 'nota A', script: '', links: ['x'], updatedAt: T(1) })
  const b = post('b', { title: 'Título B', notes: 'nota B', script: 'roteiro', links: ['x', 'y'], fav: true, yt: { id: 'v' } as any, updatedAt: T(2) })
  assert.deepEqual(conflicts(a, b), ['title', 'notes'])
  const m = combine(a, b, { title: 'a', notes: 'ambos' })
  assert.equal(m.id, 'a'); assert.equal(m.title, 'Título A'); assert.equal(m.notes, 'nota A\n\n---\n\nnota B')
  assert.equal(m.script, 'roteiro'); assert.deepEqual(m.links, ['x', 'y']); assert.equal(m.fav, true); assert.equal(m.yt?.id, 'v')
  assert.equal(combine(a, b).title, 'Título B') // sem escolha: a mais recente
  assert.ok(clash({ ...a, yt: { id: 'w' } as any }, b))
})
