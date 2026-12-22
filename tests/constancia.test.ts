import { test } from 'node:test'
import assert from 'node:assert/strict'
import { distribute, goalShare, growth, history, postingDays, recap, reuse, stock, suggestFor } from '../src/lib/constancia'
import { emptyData, newPost } from '../src/model'
import type { Data } from '../src/types'

// Segunda, 21/12/2026. Dias de postar: ter (2), qui (4), sáb (6).
const HOJE = '2026-12-21'
const at = (day: string) => `${day}T21:00:00.000Z` // 18h em São Paulo
function base(): Data {
  const d = emptyData()
  d.settings = { ...d.settings, timezone: 'America/Sao_Paulo', days: [2, 4, 6], goalShort: 3, goalLongo: 1, formats: 'ambos' }
  return d
}

test('dias de postar', () => { assert.deepEqual(postingDays(base(), HOJE, 7), ['2026-12-22', '2026-12-24', '2026-12-26']) })

test('estoque: cada Short conta uma vez, e pronto é diferente de planejado', () => {
  const d = base()
  d.posts.push(
    newPost({ format: 'short', stage: 'agendado', date: at('2026-12-22') }),
    newPost({ format: 'short', stage: 'fazendo', ready: true, date: at('2026-12-24') }),
    newPost({ format: 'short', stage: 'fazendo', ready: true }),
    newPost({ format: 'short', stage: 'fazendo', steps: { producao: true, preparo: true, envio: true } }),
    newPost({ format: 'short', stage: 'fazendo' }),
    newPost({ format: 'short', stage: 'ideia' }),
    newPost({ format: 'short', stage: 'publicado', date: at('2026-12-20') }),
  )
  const s = stock(d, HOJE)
  assert.equal(s.agendados.length, 2); assert.equal(s.prontosSemData.length, 2); assert.equal(s.producao.length, 1); assert.equal(s.planejados.length, 1)
  assert.equal(s.semanas, 4 / 3)
  assert.deepEqual(s.vazios.slice(0, 2), ['2026-12-26', '2026-12-29'])
  assert.match(s.mensagem!, /2 Shorts prontos sem data/)
})
test('estoque acabando', () => {
  const d = base()
  d.posts.push(newPost({ format: 'short', stage: 'agendado', date: at('2026-12-22') }))
  assert.match(stock(d, HOJE).mensagem!, /acabando/)
})

test('distribuir: dias de postar, sem repetir dia, sem cair no dia do longo', () => {
  const d = base()
  d.posts.push(newPost({ format: 'longo', stage: 'agendado', date: at('2026-12-24') }), newPost({ format: 'short', stage: 'agendado', date: at('2026-12-26') }))
  const p = distribute(d, ['a', 'b', 'c'], HOJE, 'proximos')
  assert.deepEqual(p.map((x) => x.day), ['2026-12-22', '2026-12-29', '2026-12-31'])
  const w = distribute(d, ['a', 'b'], HOJE, 'semana')
  assert.ok(w.every((x) => x.day && x.day > HOJE && x.day <= '2026-12-28' && x.day !== '2026-12-24' && x.day !== '2026-12-26'))
  const g = distribute({ ...d, settings: { ...d.settings, days: [] } }, ['a', 'b'], HOJE, 'proximos', 3)
  assert.deepEqual(g.map((x) => x.day), ['2026-12-22', '2026-12-25'])
  const falta = distribute(d, Array.from({ length: 10 }, (_, i) => 'x' + i), HOJE, 'semana')
  assert.ok(falta.some((x) => !x.day))
})

test('sugestões: prontos primeiro, depois em produção, longos, ideias favoritas', () => {
  const d = base()
  const pronto = newPost({ title: 'pronto', format: 'short', stage: 'fazendo', ready: true })
  const meio = newPost({ title: 'meio', format: 'short', stage: 'fazendo', steps: { producao: true } })
  const fav = newPost({ title: 'fav', stage: 'ideia', fav: true })
  d.posts.push(fav, meio, pronto)
  assert.deepEqual(suggestFor(d).map((x) => x.title), ['pronto', 'meio', 'fav'])
})

test('ritmo: Shorts a mais não cobrem a meta do longo', () => {
  const d = base()
  for (let i = 0; i < 5; i++) d.posts.push(newPost({ format: 'short', stage: 'publicado', date: at('2026-12-21') }))
  const w = history(d, HOJE, 2)
  assert.equal(w[1].short, 5); assert.equal(w[1].longo, 0)
  assert.equal(goalShare(d, w[1]), 3 / 4)
})

test('resumo da semana passada', () => {
  const d = base()
  const a = newPost({ title: 'A', format: 'short', stage: 'publicado', date: at('2026-12-15'), yt: { id: 'a', views: 10 } as any })
  const b = newPost({ title: 'B', format: 'longo', stage: 'publicado', date: at('2026-12-17'), yt: { id: 'b', views: 900 } as any })
  d.posts.push(a, b)
  d.youtube.daily = [{ day: '2026-12-15', views: 1, subs: 4, minutes: 1 }, { day: '2026-12-21', views: 1, subs: 99, minutes: 1 }]
  const r = recap(d, HOJE)
  assert.equal(r.start, '2026-12-14'); assert.equal(r.short, 1); assert.equal(r.longo, 1); assert.equal(r.melhor?.title, 'B'); assert.equal(r.inscritos, 4); assert.equal(r.metaBatida, false)
})

test('reaproveitar: longos sem Shorts e longos que voltaram a crescer', () => {
  const d = base()
  const v = newPost({ id: 'v', title: 'velho', format: 'longo', stage: 'publicado', yt: { id: 'yv', views: 5000 } as any })
  const w = newPost({ id: 'w', title: 'com shorts', format: 'longo', stage: 'publicado', yt: { id: 'yw', views: 9000 } as any })
  d.posts.push(v, w, newPost({ format: 'short', parentId: 'w' }), newPost({ format: 'short', parentId: 'w' }))
  assert.deepEqual(reuse(d, HOJE).map((x) => x.post.id), ['v'])
  assert.equal(growth(d, 'yw', HOJE), null)
  d.youtube.hist = { yw: [['2026-12-05', 8000], ['2026-12-14', 8100], ['2026-12-21', 9000]] }
  const r = reuse(d, HOJE)
  assert.equal(r[0].post.id, 'w'); assert.match(r[0].reason, /voltou a crescer/)
})
