import { test } from 'node:test'
import assert from 'node:assert/strict'
import { produce } from 'immer'
import { mergeJourney, reconcile, XP, xpOf } from '../src/lib/jornada'
import { campaign } from '../src/lib/campanha'
import { missions } from '../src/lib/missoes'
import { bosses } from '../src/lib/chefes'
import { emptyData, newPost } from '../src/model'
import type { Data, Post } from '../src/types'

const T0 = '2026-12-21T12:00:00.000Z'
const at = (min: number) => new Date(+new Date(T0) + min * 6e4).toISOString()
const step = (d: Data, fn: (x: Data) => void, now: string) => produce(d, (x) => { fn(x); reconcile(x, now) })
const P = (o: Partial<Post>) => newPost({ createdAt: at(1), ...o } as any)
function base(fn?: (d: Data) => void) {
  let d = emptyData()
  d.settings.timezone = 'America/Sao_Paulo'; d.settings.goalShort = 2; d.settings.goalLongo = 1; d.settings.formats = 'ambos'; d.settings.days = [0, 1, 2, 3, 4, 5, 6]
  fn?.(d)
  return produce(d, (x) => { reconcile(x, T0) })
}

test('campanha: fases, progresso e conclusão por Shorts planejados ou à mão', () => {
  let d = base((x) => { x.posts.push(P({ id: 'L', title: 'Longo', format: 'longo', stage: 'fazendo', steps: { roteiro: true, gravacao: true } })) })
  let c = campaign(d, d.posts[0])
  assert.equal(c.phase, 'producao'); assert.equal(c.pct, 0.2)
  d = step(d, (x) => { const l = x.posts[0]; l.stage = 'publicado'; l.date = at(5); l.plannedShorts = 2; x.posts.push(P({ id: 'a', title: 'A', format: 'short', parentId: 'L', stage: 'publicado', date: at(6) }), P({ id: 'b', title: 'B', format: 'short', parentId: 'L', stage: 'fazendo' })) }, at(6))
  c = campaign(d, d.posts.find((p) => p.id === 'L')!)
  assert.equal(c.phase, 'distribuicao'); assert.equal(c.pct, 0.75); assert.ok(!d.journey.events['campanha:L'])
  d = step(d, (x) => { const b = x.posts.find((p) => p.id === 'b')!; b.stage = 'publicado'; b.date = at(7) }, at(7))
  assert.ok(campaign(d, d.posts.find((p) => p.id === 'L')!).done)
  assert.equal(d.journey.events['campanha:L'].xp, XP.campanha)
  const x1 = xpOf(d.journey)
  // um Short a mais depois de concluída: não paga a campanha de novo
  d = step(d, (x) => { x.posts.push(P({ id: 'c', title: 'C', format: 'short', parentId: 'L', stage: 'publicado', date: at(9), createdAt: at(9) })) }, at(9))
  assert.equal(xpOf(d.journey), x1 + XP.ideia + XP.producao + XP.publicarShort, 'só o Short novo rende')
  assert.ok(d.journey.badges['campanha-perfeita'] && !d.journey.badges['campanha-perfeita'].hist, 'conquista Campanha Perfeita')
})
test('campanha sem Shorts planejados: encerra à mão; reabrir corrige', () => {
  let d = base((x) => { x.posts.push(P({ id: 'L', title: 'Longo', format: 'longo', stage: 'publicado', date: at(2), at: { stage: at(2) } })) })
  d = step(d, (x) => { x.posts[0].closedAt = at(3); x.posts[0].at = { ...x.posts[0].at, closedAt: at(3) } }, at(3))
  assert.equal(d.journey.events['campanha:L'].xp, XP.campanha); assert.ok(!d.journey.events['campanha:L'].off)
  d = step(d, (x) => { delete x.posts[0].closedAt }, at(4))
  assert.ok(d.journey.events['campanha:L'].off, 'reaberta: desliga')
})
test('missões: principal, diárias, secundárias dispensáveis e semanais vêm das fichas', () => {
  const today = '2026-12-21'
  let d = base((x) => {
    x.posts.push(P({ id: 'L', title: 'As skins', format: 'longo', stage: 'fazendo', date: '2026-12-21T21:00:00.000Z', steps: { roteiro: true } }))
    x.posts.push(P({ id: 's', title: 'A luva', format: 'short', parentId: 'L', stage: 'fazendo', steps: { producao: true } }))
    x.posts.push(P({ id: 'i', title: 'Ideia boa', fav: true }))
  })
  let m = missions(d, today)
  assert.equal(m.main?.postId, 'L'); assert.match(m.main!.title, /Gravar “As skins”/); assert.equal(m.main!.xp, 75)
  assert.ok(m.daily.some((x) => x.postId === 's' && /Preparar a publicação/.test(x.title)))
  assert.ok(m.side.some((x) => x.id === 'secundaria:fav:i'))
  assert.deepEqual(m.weekly.map((w) => w.progress), [[0, 2], [0, 1], [0, 1]])
  d = produce(d, (x) => { x.journey.dismissed = { 'secundaria:fav:i': today } })
  assert.ok(!missions(d, today).side.some((x) => x.id === 'secundaria:fav:i'), 'dispensada some no dia')
  assert.ok(missions(d, '2026-12-22').side.some((x) => x.id === 'secundaria:fav:i'), 'volta depois')
  d = step(d, (x) => { x.posts.find((p) => p.id === 'L')!.steps = { roteiro: true, gravacao: true } }, at(30))
  m = missions(d, today)
  assert.match(m.main!.title, /Editar/); assert.equal(m.xpToday, 75, 'feito hoje entra na conta do dia')
})
test('conquistas: as que já valiam viram histórico; novas desbloqueiam; nunca voltam atrás', () => {
  let d = base((x) => { x.posts.push(P({ id: 'v', title: 'Velho', format: 'longo', stage: 'publicado', date: '2026-01-10T20:00:00.000Z' })) })
  assert.ok(d.journey.badges['primeiro-passo'].hist)
  d = step(d, (x) => { x.youtube.channel = { id: 'c', title: 'c', thumb: '', subs: 120, views: 5000, videos: 1 } as any }, at(5))
  assert.ok(d.journey.badges['comunidade-100'] && !d.journey.badges['comunidade-100'].hist)
  assert.ok(d.journey.defeated['inscritos:100'] && !d.journey.defeated['inscritos:100'].hist, 'chefão dos 100 derrotado')
  d = step(d, (x) => { x.youtube.channel!.subs = 90 }, at(6))
  assert.ok(d.journey.badges['comunidade-100'] && d.journey.defeated['inscritos:100'], 'inscritos caíram: conquista e troféu ficam')
  const b = bosses(d, at(6))
  assert.equal(b.main?.key, 'inscritos:1000'); assert.equal(b.main?.value, 90); assert.equal(b.main?.start, 100)
})
test('chefão personalizado e escolha do principal', () => {
  let d = base((x) => { x.posts.push(P({ id: 'v', title: 'Velho', format: 'longo', stage: 'publicado', date: '2026-01-10T20:00:00.000Z' })) })
  d = step(d, (x) => { x.journey.custom.k = { id: 'k', name: '3 longos', metric: 'longos', target: 3, at: at(2) }; x.journey.boss = { id: 'custom:k', at: at(2) } }, at(2))
  assert.equal(bosses(d, at(2)).main?.name, '3 longos')
  d = step(d, (x) => { for (const i of [1, 2]) x.posts.push(P({ id: 'n' + i, title: 'N' + i, format: 'longo', stage: 'publicado', date: at(3), at: { stage: at(3) } })) }, at(3))
  assert.ok(d.journey.defeated['custom:k'] && !d.journey.defeated['custom:k'].hist)
})
test('sincronização: conquista da festa vence o reconhecimento do outro aparelho; escolhas e dispensas juntam', () => {
  const a = { events: {}, learn: {}, badges: { x: { at: at(5) } }, defeated: {}, custom: {}, boss: { id: 'shorts', at: at(9) }, dismissed: { m: '2026-12-21' } }
  const b = { events: {}, learn: {}, badges: { x: { at: at(1), hist: true }, y: { at: at(2), hist: true } }, defeated: {}, custom: {}, boss: { id: 'longos', at: at(3) }, dismissed: { n: '2026-12-22' } }
  for (const m of [mergeJourney(a, b), mergeJourney(b, a)]) {
    assert.deepEqual(m.badges.x, { at: at(5) }); assert.ok(m.badges.y.hist)
    assert.equal(m.boss?.id, 'shorts'); assert.deepEqual(m.dismissed, { m: '2026-12-21', n: '2026-12-22' })
  }
})
test('campanha de vídeo antigo: encerrar não rende XP, e não vira a campanha atual', async () => {
  const { currentCampaign } = await import('../src/lib/missoes')
  let d = base((x) => { x.posts.push(P({ id: 'old', title: 'De março', format: 'longo', stage: 'publicado', date: '2026-03-01T20:00:00.000Z' })) })
  assert.equal(currentCampaign(d, +new Date(T0)), undefined)
  d = step(d, (x) => { x.posts[0].closedAt = at(3) }, at(3))
  assert.ok(d.journey.events['campanha:old'].hist); assert.equal(xpOf(d.journey), 0)
})
