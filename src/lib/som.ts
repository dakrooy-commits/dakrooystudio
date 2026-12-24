/**
 * Efeitos sonoros feitos na hora (Web Audio), sem arquivos. Ajustes → Sons (ligado por padrão) e Volume.
 *
 * 3.7: refeitos para soar bem no PC e no iPhone.
 * - Notas uma oitava mais graves (Mi maior entre 330 e 990 Hz, quase nada acima de 1.300 Hz).
 *   Alto-falante de celular deixa agudo estridente; nessa faixa ele soa cheio.
 * - Timbre de marimba: onda senoidal com dois harmônicos que somem rápido. Nada de onda quadrada
 *   ou triangular (que têm harmônicos ásperos).
 * - Cliques viram "toques de madeira": um sopro curtinho filtrado, em vez de um bipe agudo.
 * - Saída com filtros: corta o grave que o celular não toca (e que só faz o alto-falante distorcer)
 *   e o agudo áspero; dá um corpo leve no médio. No celular o corte de agudo é um pouco mais baixo.
 */
import { get } from '../store'

export type Som =
  | 'tap' | 'toggleOn' | 'toggleOff' | 'pop' | 'check' | 'uncheck' | 'move' | 'publicado' | 'meta'
  | 'delete' | 'undo' | 'copy' | 'open' | 'close' | 'lift' | 'drop' | 'pin' | 'whoosh' | 'erro' | 'xp' | 'levelup' | 'conquista' | 'chefao'

let ctx: AudioContext | undefined
let master: GainNode | undefined
/** Para onde os sons vão (a cadeia de filtros). Trocado na hora de gravar a prévia. */
let bus: AudioNode | undefined
let noise: AudioBuffer | undefined
const last: Partial<Record<Som, number>> = {}
const VOL = { baixo: 0.35, medio: 0.7, alto: 1 } as const

export const soundsOn = () => get().settings.sounds !== false
const level = () => VOL[get().settings.volume ?? 'medio'] ?? 0.7
/** Tela de toque (iPhone, Android): alto-falante pequeno. */
const phone = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches

/** Filtros da saída: tira o grave inútil e o agudo áspero, dá corpo no médio, segura os picos. */
export function chain(a: BaseAudioContext, dest: AudioNode, small = phone()) {
  const hp = a.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = small ? 170 : 90; hp.Q.value = 0.7
  const body = a.createBiquadFilter(); body.type = 'peaking'; body.frequency.value = 520; body.Q.value = 0.9; body.gain.value = small ? 3 : 1.5
  const shelf = a.createBiquadFilter(); shelf.type = 'highshelf'; shelf.frequency.value = 2400; shelf.gain.value = small ? -7 : -4
  const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = small ? 3400 : 5200; lp.Q.value = 0.5
  const comp = a.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15
  hp.connect(body).connect(shelf).connect(lp).connect(comp).connect(dest)
  return hp
}
function makeNoise(a: BaseAudioContext) {
  const b = a.createBuffer(1, Math.floor(a.sampleRate * 0.5), a.sampleRate)
  const ch = b.getChannelData(0)
  for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1
  return b
}

function audio() {
  if (typeof window === 'undefined') return
  const AC = window.AudioContext || (window as any).webkitAudioContext
  if (!AC) return
  if (!ctx) {
    ctx = new AC()
    master = ctx.createGain()
    master.connect(chain(ctx, ctx.destination))
    noise = makeNoise(ctx)
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  master!.gain.value = level()
  bus = master
  return ctx
}
/** O navegador só libera o som depois de um toque: chamado no primeiro toque. */
export const unlock = () => { if (soundsOn()) audio() }

const jitter = (f: number, cents = 18) => f * 2 ** (((Math.random() * 2 - 1) * cents) / 1200)

/**
 * Nota de marimba: fundamental senoidal + 2º e 3º harmônicos fracos que somem antes.
 * `bright` (0 a 1) é quanto de harmônico entra; `to` faz a altura deslizar.
 */
interface Note { f: number; at?: number; dur?: number; vol?: number; to?: number; bright?: number; attack?: number }
function note(a: BaseAudioContext, { f, at = 0, dur = 0.22, vol = 0.18, to, bright = 0.35, attack = 0.007 }: Note) {
  const t = a.currentTime + at
  const parts: [number, number, number][] = [[1, 1, 1], [2, 0.32 * bright, 0.45], [3, 0.1 * bright, 0.28]]
  for (const [k, amp, life] of parts) {
    if (amp <= 0) continue
    const o = a.createOscillator(), g = a.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(f * k, t)
    if (to) o.frequency.exponentialRampToValueAtTime(to * k, t + dur * 0.9)
    const d = Math.max(0.03, dur * life)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * amp * scale), t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    o.connect(g).connect(bus!)
    o.start(t); o.stop(t + d + 0.03)
  }
}
/** Toque de madeira: sopro curtinho num filtro estreito no médio (no lugar dos bipes agudos). */
function tick(a: BaseAudioContext, { at = 0, f = 1100, dur = 0.035, vol = 0.12, q = 5 }) {
  const t = a.currentTime + at
  const s = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain()
  s.buffer = noise!
  bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * scale), t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(bp).connect(g).connect(bus!)
  s.start(t, Math.random() * 0.3); s.stop(t + dur + 0.02)
}
/** Sopro de ar filtrado (abrir, fechar, deslizar), mais grave e macio que antes. */
function air(a: BaseAudioContext, { at = 0, dur = 0.18, from = 400, to = 1400, vol = 0.07, q = 1.1 }) {
  const t = a.currentTime + at
  const s = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain()
  s.buffer = noise!
  bp.type = 'bandpass'; bp.Q.value = q
  bp.frequency.setValueAtTime(from, t); bp.frequency.exponentialRampToValueAtTime(to, t + dur)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * scale), t + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(bp).connect(g).connect(bus!)
  s.start(t, Math.random() * 0.1); s.stop(t + dur + 0.02)
}
/** Acorde de Mi maior, uma oitava abaixo do de antes: tudo combina e nada fica estridente. */
const N = { E3: 164.8, B3: 246.9, E4: 329.6, Gs4: 415.3, B4: 493.9, E5: 659.3, Gs5: 830.6, B5: 987.8, E6: 1318.5 }

/** Ganho de cada som, medido para soar tão alto quanto a versão antiga no PC (que estava boa). */
const GAIN: Record<Som, number> = {tap: 2.6, toggleOn: 0.316, toggleOff: 0.279, pop: 0.427, check: 0.257, uncheck: 0.26, move: 0.299, publicado: 0.422, meta: 0.479, delete: 0.385, undo: 0.407, copy: 0.389, open: 0.437, close: 0.452, lift: 0.313, drop: 0.347, pin: 0.32, whoosh: 0.537, erro: 0.24, xp: 0.389, levelup: 0.519, conquista: 0.468, chefao: 0.589}
let scale = 1

/** Desenha um som. Separado de `play` para poder gravar a prévia (teste) num contexto offline. */
export function render(a: BaseAudioContext, kind: Som, progress = 0) {
  scale = GAIN[kind] ?? 1
  switch (kind) {
    case 'tap': tick(a, { f: jitter(1050, 60), vol: 0.09 }); break
    case 'toggleOn': note(a, { f: jitter(N.B4), to: N.E5, dur: 0.12, vol: 0.13, bright: 0.25 }); note(a, { f: N.E5, at: 0.06, dur: 0.18, vol: 0.09 }); break
    case 'toggleOff': note(a, { f: jitter(N.E5), to: N.B4, dur: 0.14, vol: 0.11, bright: 0.2 }); break
    case 'pop':
      note(a, { f: jitter(300), to: 620, dur: 0.11, vol: 0.2, bright: 0.2 })
      note(a, { f: N.E5, at: 0.07, dur: 0.24, vol: 0.09 }); note(a, { f: N.B5, at: 0.11, dur: 0.26, vol: 0.05, bright: 0.15 }); break
    case 'check': {
      // Cada passo feito soa um pouco mais alto: de Mi5 até Si5 (uma quinta, não uma oitava).
      const f = N.E5 * 2 ** ((Math.min(1, progress) * 7) / 12)
      tick(a, { f: 900, vol: 0.06, dur: 0.025 })
      note(a, { f: jitter(f, 8), dur: 0.26, vol: 0.17, bright: 0.45 })
      note(a, { f: f / 2, at: 0.005, dur: 0.2, vol: 0.07, bright: 0 })
      if (progress >= 1) { note(a, { f: N.Gs5, at: 0.09, dur: 0.28, vol: 0.09 }); note(a, { f: N.B5, at: 0.16, dur: 0.4, vol: 0.09 }) }
      break
    }
    case 'uncheck': note(a, { f: jitter(N.B4, 8), to: N.E4, dur: 0.16, vol: 0.11, bright: 0.2 }); break
    case 'move': air(a, { dur: 0.16, from: 500, to: 1500, vol: 0.05 }); note(a, { f: jitter(N.B4), at: 0.08, dur: 0.18, vol: 0.11 }); break
    case 'publicado':
      ;[N.E4, N.Gs4, N.B4, N.E5].forEach((f, i) => note(a, { f, at: i * 0.075, dur: 0.42, vol: 0.13 }))
      note(a, { f: N.Gs5, at: 0.3, dur: 0.6, vol: 0.07, bright: 0.2 }); note(a, { f: N.E3, at: 0.3, dur: 0.6, vol: 0.09, bright: 0.6 }); break
    case 'meta':
      ;[N.E4, N.Gs4, N.B4, N.E5, N.Gs5].forEach((f, i) => note(a, { f, at: i * 0.08, dur: 0.5, vol: 0.12 }))
      ;[N.E4, N.B4, N.E5].forEach((f) => note(a, { f, at: 0.42, dur: 0.9, vol: 0.07, bright: 0.2 }))
      note(a, { f: N.E3, at: 0.42, dur: 0.9, vol: 0.1, bright: 0.6 }); note(a, { f: N.B5, at: 0.5, dur: 0.8, vol: 0.04, bright: 0 })
      air(a, { at: 0.4, dur: 0.6, from: 1200, to: 2400, vol: 0.025, q: 0.8 }); break
    case 'delete': note(a, { f: jitter(400), to: 150, dur: 0.2, vol: 0.13, bright: 0.4 }); air(a, { dur: 0.2, from: 1400, to: 350, vol: 0.04 }); break
    case 'undo': note(a, { f: 260, to: 520, dur: 0.14, vol: 0.11, bright: 0.3 }); note(a, { f: N.B4, at: 0.1, dur: 0.18, vol: 0.08 }); break
    case 'copy': tick(a, { f: jitter(1300, 40), vol: 0.07 }); note(a, { f: jitter(N.E5), at: 0.035, dur: 0.16, vol: 0.08, bright: 0.2 }); break
    case 'open': air(a, { dur: 0.17, from: 320, to: 1100, vol: 0.05 }); break
    case 'close': air(a, { dur: 0.14, from: 1100, to: 320, vol: 0.04 }); break
    case 'lift': note(a, { f: jitter(300), to: 440, dur: 0.1, vol: 0.11, bright: 0.3 }); break
    case 'drop': note(a, { f: jitter(260), to: 160, dur: 0.12, vol: 0.18, bright: 0.7 }); tick(a, { at: 0.01, f: 700, vol: 0.06 }); break
    case 'pin': tick(a, { f: jitter(1200), vol: 0.07 }); note(a, { f: N.Gs4, at: 0.03, dur: 0.2, vol: 0.12 }); break
    case 'whoosh': air(a, { dur: 0.32, from: 300, to: 1800, vol: 0.06 }); break
    case 'xp': [N.B4, N.E5, N.Gs5].forEach((f, i) => note(a, { f: jitter(f, 6), at: i * 0.05, dur: 0.18, vol: 0.08, bright: 0.25 })); break
    case 'levelup':
      air(a, { dur: 0.45, from: 250, to: 1800, vol: 0.06 })
      ;[N.E3, N.Gs4 / 2, N.B3, N.E4, N.Gs4, N.B4, N.E5].forEach((f, i) => note(a, { f, at: 0.1 + i * 0.06, dur: 0.36, vol: 0.12, bright: 0.45 }))
      ;[N.E4, N.Gs4, N.B4, N.E5].forEach((f) => note(a, { f, at: 0.58, dur: 1.2, vol: 0.075, bright: 0.25 }))
      note(a, { f: N.E3, at: 0.58, dur: 1, vol: 0.14, bright: 0.7 }); note(a, { f: N.B5, at: 0.66, dur: 1, vol: 0.035, bright: 0 }); break
    case 'conquista':
      air(a, { dur: 0.5, from: 900, to: 2200, vol: 0.03, q: 0.8 })
      ;[N.B4, N.E5, N.Gs5, N.B5].forEach((f, i) => note(a, { f, at: i * 0.065, dur: 0.6, vol: 0.09, bright: 0.3 }))
      note(a, { f: N.E4, at: 0.26, dur: 0.8, vol: 0.09 }); break
    case 'chefao':
      // Pancada grave com harmônico: no PC tem peso, no celular o harmônico é o que se ouve.
      note(a, { f: 140, to: 70, dur: 0.55, vol: 0.28, bright: 1 }); air(a, { dur: 0.35, from: 1600, to: 200, vol: 0.08, q: 0.5 })
      ;[N.E3, N.B3, N.E4, N.Gs4, N.B4, N.E5].forEach((f, i) => note(a, { f, at: 0.35 + i * 0.075, dur: 0.4, vol: 0.12, bright: 0.45 }))
      ;[N.E4, N.Gs4, N.B4, N.E5].forEach((f) => note(a, { f, at: 0.84, dur: 1.4, vol: 0.08, bright: 0.25 })); note(a, { f: N.E3, at: 0.84, dur: 1.2, vol: 0.14, bright: 0.7 }); break
    case 'erro': note(a, { f: 233, dur: 0.14, vol: 0.13, bright: 0.5 }); note(a, { f: 220, at: 0.14, dur: 0.2, vol: 0.11, bright: 0.5 }); break
  }
}

/** Para a prévia/teste: grava um som num contexto offline, com a mesma cadeia de filtros. */
export function renderTo(a: BaseAudioContext, kind: Som, small: boolean, progress = 0) {
  noise = makeNoise(a)
  const g = a.createGain(); g.gain.value = 0.7
  g.connect(chain(a, a.destination, small))
  bus = g
  render(a, kind, progress)
}

/** `progress` (0 a 1) sobe a altura do som do passo: cada passo feito soa um pouco mais alto. */
export function play(kind: Som, progress = 0) {
  if (!soundsOn()) return
  const now = performance.now()
  if (now - (last[kind] ?? 0) < (kind === 'tap' ? 45 : 70)) return
  last[kind] = now
  let a: AudioContext | undefined
  try { a = audio() } catch { return }
  if (!a) return
  try { render(a, kind, progress) } catch {}
}
