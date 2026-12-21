import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addDays, dayOf, monthGrid, toIso, weekStart, when } from '../src/lib/date'
import { csv, normUrl, shiftRange, splitCapture } from '../src/lib/text'

const T = 'Abre. Só essa skin já custa mais. Fim.'
const S = T.indexOf('Só'), E = S + 'Só essa skin já custa mais.'.length
const at = (t: string, r: [number, number] | null) => r && t.slice(...r)
test('a passagem acompanha edições em volta dela', () => {
  for (const t of ['Nova frase. ' + T, T + ' Mais.', T.replace('Abre. ', '')]) assert.equal(at(t, shiftRange(T, t, S, E)), 'Só essa skin já custa mais.')
  const dentro = T.replace('essa', 'aquela')
  assert.equal(at(dentro, shiftRange(T, dentro, S, E)), 'Só aquela skin já custa mais.')
})
test('remover a frase inteira solta o insert', () => {
  assert.equal(shiftRange(T, 'Abre.  Fim.', S, E), null)
  assert.equal(shiftRange(T, '', S, E), null)
})
test('datas no fuso do canal', () => {
  const z = 'America/Sao_Paulo'
  const iso = toIso('2026-12-25', '18:00', z)
  assert.equal(iso, '2026-12-25T21:00:00.000Z')
  assert.equal(dayOf('2026-12-26T01:00:00Z', z), '2026-12-25')
  assert.equal(when(iso, z, new Date('2026-12-20T18:00:00Z')), 'sex., 18h')
  assert.equal(toIso('2026-07-01', '12:00', 'Europe/Lisbon'), '2026-07-01T11:00:00.000Z')
  assert.equal(weekStart('2026-12-20'), '2026-12-14')
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(monthGrid('2026-12-10').length % 7, 0)
  assert.ok(monthGrid('2026-12-10').includes('2026-12-31'))
})
test('captura e links repetidos', () => {
  assert.deepEqual(splitCapture('Olha https://a.com/x isso'), { url: 'https://a.com/x', text: 'Olha isso' })
  assert.equal(normUrl('https://youtu.be/abc?si=zz'), normUrl('http://www.youtube.com/watch?v=abc&feature=share'))
})
test('CSV escapa aspas e fórmulas', () => { assert.ok(csv([['a"b', '=1+1']]).includes('"a""b";"\'=1+1"')) })
