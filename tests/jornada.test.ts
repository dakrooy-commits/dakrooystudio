import { test } from 'node:test'
import assert from 'node:assert/strict'
import { produce } from 'immer'
import { levelOf, mergeJourney, need, reconcile, titleOf, XP, xpOf } from '../src/lib/jornada'
import { canonical, mergeCloud, pick } from '../src/cloudMerge'
import { emptyData, newPost } from '../src/model'
import type { Data } from '../src/types'

const T0 = '2026-12-21T12:00:00.000Z'
const at = (min: number) => new Date(+new Date(T0) + min * 6e4).toISOString()
/** Aplica uma mudança e acerta a jornada, como o app faz a cada toque. */
const step = (d: Data, fn: (x: Data) => void, now: string) => produce(d, (x) => { fn(x); reconcile(x, now) })
function base() {
  let d = emptyData()
  d.settings.timezone = 'America/Sao_Paulo'
  d.settings.goalShort = 0; d.settings.goalLongo = 1; d.settings.formats = 'ambos'
  d.posts.push(newPost({ id: 'velho', title: 'Vídeo antigo', format: 'longo', stage: 'publicado', date: '2026-06-01T20:00:00.000Z', createdAt: '2026-05-01T00:00:00.000Z', steps: { roteiro: true } } as any))
  d = produce(d, (x) => { reconcile(x, T0) })
  return d
}

test('níveis: curva e títulos', () => {
  assert.equal(need(1), 0); assert.equal(need(2), 100)
  assert.ok(need(10) > 4000 && need(10) < 6000); assert.ok(need(50) > 100000)
  assert.deepEqual([levelOf(0).level, levelOf(99).level, levelOf(100).level], [1, 1, 2])
  assert.equal(titleOf(1), 'Criador Iniciante'); assert.equal(titleOf(12), 'Arquiteto de Conteúdo'); assert.equal(titleOf(60), 'Lenda do Canal')
})
test('na primeira vez, o que já existia fica registrado sem XP', () => {
  const d = base()
  assert.equal(xpOf(d.journey), 0)
  assert.ok(d.journey.events['publicado:velho'].hist && d.journey.events['passo:velho:roteiro'].hist)
  assert.equal(d.journey.startedAt, T0); assert.equal(d.journey.level, 1)
})
test('ideias: 10 XP para as 3 primeiras do dia, depois só registro', () => {
  let d = base()
  for (let i = 0; i < 5; i++) d = step(d, (x) => { x.posts.push(newPost({ id: 'i' + i, title: 'Ideia ' + i, createdAt: at(i + 1) } as any)) }, at(i + 1))
  assert.equal(xpOf(d.journey), 3 * XP.ideia)
})
test('passo: dá uma vez; desmarcar desliga; marcar de novo religa sem XP novo', () => {
  let d = step(base(), (x) => { x.posts.push(newPost({ id: 'L', title: 'Longo', format: 'longo', stage: 'fazendo', createdAt: at(1) } as any)) }, at(1))
  const x0 = xpOf(d.journey)
  d = step(d, (x) => { x.posts.find((p) => p.id === 'L')!.steps = { edicao: true } }, at(2))
  assert.equal(xpOf(d.journey), x0 + 150 + XP.producao, 'edição + virou produção')
  d = step(d, (x) => { x.posts.find((p) => p.id === 'L')!.steps = { edicao: false } }, at(3))
  assert.equal(xpOf(d.journey), x0, 'desmarcar corrige o registro')
  for (let i = 0; i < 5; i++) {
    d = step(d, (x) => { x.posts.find((p) => p.id === 'L')!.steps = { edicao: true } }, at(4 + i * 2))
    d = step(d, (x) => { x.posts.find((p) => p.id === 'L')!.steps = { edicao: false } }, at(5 + i * 2))
  }
  d = step(d, (x) => { x.posts.find((p) => p.id === 'L')!.steps = { edicao: true } }, at(20))
  assert.equal(xpOf(d.journey), x0 + 150 + XP.producao, 'marcar e desmarcar não gera XP infinito')
  assert.equal(Object.keys(d.journey.events).filter((k) => k.startsWith('passo:L')).length, 1)
})
test('publicar: XP uma vez, mesmo quando a ficha liga ao vídeo do YouTube depois; excluir não tira', () => {
  let d = step(base(), (x) => { x.posts.push(newPost({ id: 'P', title: 'Publi', format: 'longo', stage: 'agendado', date: at(30), createdAt: at(1) } as any)) }, at(1))
  const x0 = xpOf(d.journey)
  d = step(d, (x) => { const p = x.posts.find((p) => p.id === 'P')!; p.stage = 'publicado'; p.at = { stage: at(40) } }, at(40))
  assert.equal(xpOf(d.journey), x0 + XP.publicarLongo + XP.producao + XP.meta, 'publicação, produção e a meta da semana (1 longo)')
  d = step(d, (x) => { x.posts.find((p) => p.id === 'P')!.yt = { id: 'vid1', title: 'Publi', thumb: '', privacy: 'public', seconds: 600, views: 1, likes: 0, comments: 0 } }, at(50))
  assert.equal(xpOf(d.journey), x0 + XP.publicarLongo + XP.producao + XP.meta, 'ligar ao YouTube não dá XP de novo')
  d = step(d, (x) => { x.posts = x.posts.filter((p) => p.id !== 'P') }, at(60))
  assert.equal(xpOf(d.journey), x0 + XP.publicarLongo + XP.producao, 'excluir a ficha não tira XP (a meta da semana volta a ficar aberta)')
})
test('vídeo antigo importado do YouTube depois do início não dá XP', () => {
  const d = step(base(), (x) => { x.posts.push(newPost({ id: 'yt-abc', title: 'De 2025', format: 'short', stage: 'publicado', date: '2025-03-01T20:00:00.000Z', createdAt: at(5), at: { stage: at(5) }, yt: { id: 'abc', title: 'De 2025', thumb: '', privacy: 'public', seconds: 30, views: 1, likes: 0, comments: 0 } } as any)) }, at(5))
  assert.equal(xpOf(d.journey), 0)
  assert.ok(d.journey.events['publicado:yt:abc'].hist)
})
test('aprendizado da semana: 50 XP com texto de verdade', () => {
  let d = step(base(), (x) => { x.journey.learn['2026-12-21'] = { text: 'curto', at: at(1) } }, at(1))
  assert.equal(xpOf(d.journey), 0)
  d = step(d, (x) => { x.journey.learn['2026-12-21'] = { text: 'Shorts com gancho nos 2 primeiros segundos seguraram mais', at: at(2) } }, at(2))
  assert.equal(xpOf(d.journey), XP.aprendizado)
})
test('acertar duas vezes não muda nada (idempotente)', () => {
  const d = step(base(), (x) => { x.posts.push(newPost({ id: 'i', title: 'Ideia', createdAt: at(1) } as any)) }, at(1))
  const again = produce(d, (x) => { reconcile(x, at(9)) })
  assert.equal(again, d)
})
test('PC e iPhone: a mesma recompensa nunca soma duas vezes, e o histórico de um não apaga o XP do outro', () => {
  // PC começa a jornada e marca a edição
  let pc = step(base(), (x) => { x.posts.push(newPost({ id: 'L', title: 'Longo', format: 'longo', stage: 'fazendo', createdAt: at(1), steps: { edicao: true } } as any)) }, at(1))
  // iPhone atualiza depois, já com a ficha sincronizada: a primeira vez dele registra tudo como histórico
  let ip = emptyData(); ip.settings.timezone = 'America/Sao_Paulo'; ip.posts = JSON.parse(JSON.stringify(pc.posts))
  ip = produce(ip, (x) => { reconcile(x, at(10)) })
  assert.equal(xpOf(ip.journey), 0)
  const m1 = mergeCloud(pick(pc), pick(ip)), m2 = mergeCloud(pick(ip), pick(pc))
  assert.equal(canonical(m1), canonical(m2), 'mesmo resultado nos dois sentidos')
  assert.equal(xpOf(m1.journey!), xpOf(pc.journey), 'o XP do PC fica')
  assert.equal(m1.journey!.startedAt, T0, 'começo da jornada: o mais antigo')
  // os dois dão a mesma recompensa offline (mesma ideia) → conta uma vez
  const idea = newPost({ id: 'X', title: 'Ideia', createdAt: at(20) } as any)
  pc = step(pc, (x) => { x.posts.push(idea) }, at(21)); ip = step(ip, (x) => { x.posts.push(JSON.parse(JSON.stringify(idea))) }, at(22))
  const j = mergeJourney(pc.journey, ip.journey)
  assert.equal(Object.keys(j.events).filter((k) => k === 'ideia:X').length, 1)
  assert.equal(xpOf(j), xpOf(pc.journey))
})
