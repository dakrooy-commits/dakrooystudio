import { test } from 'node:test'
import assert from 'node:assert/strict'
import { childrenOf, familyColor, familyCount, familyId, inherit, isShort, linkable, nextLabel, progress } from '../src/lib/familia'
import { combine, emptyData, newPost } from '../src/model'
import { canonical, mergeCloud, pick } from '../src/cloudMerge'

const d = emptyData()
const longo = newPost({ id: 'L', title: 'As skins mais caras do CS2', format: 'longo', stage: 'publicado', tema: 'skins', links: ['https://ref'], script: 'roteiro grande' })
const s1 = newPost({ id: 's1', title: 'A luva mais cara', ...inherit(longo), stage: 'publicado' })
const s2 = newPost({ id: 's2', title: 'A AK que custa um carro', ...inherit(longo), stage: 'agendado' })
const s3 = newPost({ id: 's3', title: 'A faca de 100 mil', ...inherit(longo) })
const solto = newPost({ id: 'x', title: 'Short solto', format: 'short', stage: 'fazendo' })
d.posts.push(longo, s1, s2, s3, solto)

test('Short herda tema, referências e vínculo, mas não o roteiro', () => {
  assert.equal(s3.tema, 'skins'); assert.deepEqual(s3.links, ['https://ref']); assert.equal(s3.parentId, 'L'); assert.equal(s3.script, undefined); assert.equal(s3.format, 'short')
})
test('contagem da família', () => {
  assert.deepEqual(familyCount(d, 'L'), { total: 3, publicado: 1, agendado: 1, fazendo: 1, ideia: 0 })
  assert.deepEqual(childrenOf(d, 'L').map((x) => x.id), ['s1', 's2', 's3'])
  assert.equal(familyId(d, s2), 'L'); assert.equal(familyId(d, longo), 'L'); assert.equal(familyId(d, solto), undefined)
  assert.equal(familyColor('L'), familyColor('L'))
  assert.deepEqual(linkable(d, longo).map((x) => x.id), ['x'])
})
test('passos e próxima ação: Short tem passos próprios, sem roteiro nem gravação', () => {
  assert.ok(isShort(s3))
  assert.equal(nextLabel(s3), 'Próximo: produzir o Short')
  const l = newPost({ format: 'longo', stage: 'fazendo', steps: { roteiro: true } })
  assert.equal(nextLabel(l), 'Próximo: gravar · 1/5')
  assert.equal(progress({ ...l, ready: true })!.ready, true)
  assert.equal(nextLabel({ ...l, ready: true }), 'Pronto para publicar')
  assert.equal(progress(longo), undefined)
})
test('vínculo e passos sincronizam campo a campo e sobrevivem à mescla', () => {
  const T = (m: number) => new Date(Date.UTC(2026, 11, 20, 12, m)).toISOString()
  const a = { ...s3, steps: { producao: true }, updatedAt: T(5), at: { steps: T(5) } }
  const b = { ...s3, parentId: undefined, updatedAt: T(4), at: { parentId: T(4) } }
  const da = emptyData(); da.posts = [a]; const db = emptyData(); db.posts = [b as any]
  const m = mergeCloud(pick(da), pick(db))
  assert.equal(m.posts[0].steps?.producao, true); assert.equal(m.posts[0].parentId, undefined)
  assert.equal(canonical(mergeCloud(pick(da), pick(db))), canonical(mergeCloud(pick(db), pick(da))))
  assert.equal(combine(newPost({ id: 'n' }), s2).parentId, 'L')
})
