/**
 * Efeitos sonoros feitos na hora (Web Audio), sem arquivos: curtos, suaves e com uma leve variação
 * de altura a cada toque para não cansar. Ajustes → Sons (ligado por padrão) e Volume.
 */
import { get } from '../store'

export type Som =
  | 'tap' | 'toggleOn' | 'toggleOff' | 'pop' | 'check' | 'uncheck' | 'move' | 'publicado' | 'meta'
  | 'delete' | 'undo' | 'copy' | 'open' | 'close' | 'lift' | 'drop' | 'pin' | 'whoosh' | 'erro' | 'xp' | 'levelup' | 'conquista' | 'chefao'

let ctx: AudioContext | undefined
let master: GainNode | undefined
let noise: AudioBuffer | undefined
const last: Partial<Record<Som, number>> = {}
const VOL = { baixo: 0.35, medio: 0.7, alto: 1 } as const

export const soundsOn = () => get().settings.sounds !== false
const level = () => VOL[get().settings.volume ?? 'medio'] ?? 0.7

function audio() {
  if (typeof window === 'undefined') return
  const AC = window.AudioContext || (window as any).webkitAudioContext
  if (!AC) return
  if (!ctx) {
    ctx = new AC()
    master = ctx.createGain()
    // Compressor leve: vários sons juntos não estouram.
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -18; comp.ratio.value = 4
    master.connect(comp).connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate)
    const ch = noise.getChannelData(0)
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  master!.gain.value = level()
  return ctx
}
/** O navegador só libera o som depois de um toque: chamado no primeiro toque. */
export const unlock = () => { if (soundsOn()) audio() }

const jitter = (f: number, cents = 30) => f * 2 ** (((Math.random() * 2 - 1) * cents) / 1200)

interface Tone { f: number; at?: number; dur?: number; type?: OscillatorType; vol?: number; to?: number; attack?: number }
function tone(a: AudioContext, { f, at = 0, dur = 0.12, type = 'sine', vol = 0.2, to, attack = 0.004 }: Tone) {
  const t = a.currentTime + at
  const o = a.createOscillator(), g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(f, t)
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(master!)
  o.start(t); o.stop(t + dur + 0.02)
}
/** Sopro de ar filtrado (abrir, fechar, deslizar). */
function air(a: AudioContext, { at = 0, dur = 0.18, from = 600, to = 2400, vol = 0.08, q = 1.2 }) {
  const t = a.currentTime + at
  const s = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain()
  s.buffer = noise!
  bp.type = 'bandpass'; bp.Q.value = q
  bp.frequency.setValueAtTime(from, t); bp.frequency.exponentialRampToValueAtTime(to, t + dur)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(bp).connect(g).connect(master!)
  s.start(t); s.stop(t + dur + 0.02)
}
/** Notas de um acorde de Mi maior, para que tudo combine. */
const N = { E5: 659.3, Gs5: 830.6, B5: 987.8, E6: 1318.5, Gs6: 1661.2, B6: 1975.5, E4: 329.6, B4: 493.9, Gs4: 415.3 }

/** `progress` (0 a 1) sobe a altura do som do passo: cada passo feito soa um pouco mais alto. */
export function play(kind: Som, progress = 0) {
  if (!soundsOn()) return
  const now = performance.now()
  if (now - (last[kind] ?? 0) < (kind === 'tap' ? 45 : 70)) return
  last[kind] = now
  let a: AudioContext | undefined
  try { a = audio() } catch { return }
  if (!a) return
  try {
    switch (kind) {
      case 'tap': tone(a, { f: jitter(1900, 80), dur: 0.035, type: 'triangle', vol: 0.05, to: 1400 }); break
      case 'toggleOn': tone(a, { f: jitter(N.B5), dur: 0.08, type: 'triangle', vol: 0.11, to: N.E6 }); tone(a, { f: N.E6, at: 0.05, dur: 0.1, vol: 0.07 }); break
      case 'toggleOff': tone(a, { f: jitter(N.E6), dur: 0.09, type: 'triangle', vol: 0.09, to: N.B5 }); break
      case 'pop':
        tone(a, { f: jitter(420), to: 1100, dur: 0.09, vol: 0.2 })
        tone(a, { f: N.E6, at: 0.07, dur: 0.18, vol: 0.08 }); tone(a, { f: N.B6, at: 0.11, dur: 0.2, vol: 0.05 }); break
      case 'check': {
        const f = N.E5 * 2 ** (Math.min(1, progress) * 12 / 12)
        tone(a, { f: jitter(f, 10), dur: 0.16, type: 'triangle', vol: 0.15 })
        tone(a, { f: f * 2, at: 0.02, dur: 0.14, vol: 0.05 })
        if (progress >= 1) { tone(a, { f: N.Gs6, at: 0.09, dur: 0.18, vol: 0.08 }); tone(a, { f: N.B6, at: 0.16, dur: 0.26, vol: 0.08 }) }
        break
      }
      case 'uncheck': tone(a, { f: jitter(N.B5, 10), to: N.E5, dur: 0.1, type: 'triangle', vol: 0.08 }); break
      case 'move': air(a, { dur: 0.16, from: 900, to: 2600, vol: 0.05 }); tone(a, { f: jitter(N.B5), at: 0.08, dur: 0.1, type: 'triangle', vol: 0.09 }); break
      case 'publicado': [N.E5, N.Gs5, N.B5, N.E6].forEach((f, i) => tone(a!, { f, at: i * 0.07, dur: 0.32, type: 'triangle', vol: 0.12 })); tone(a, { f: N.B6, at: 0.3, dur: 0.5, vol: 0.06 }); break
      case 'meta':
        [N.E5, N.Gs5, N.B5, N.E6, N.Gs6].forEach((f, i) => tone(a!, { f, at: i * 0.075, dur: 0.4, type: 'triangle', vol: 0.12 }))
        ;[N.E4, N.B4].forEach((f) => tone(a!, { f, at: 0.38, dur: 0.7, vol: 0.08 })); tone(a, { f: N.E6, at: 0.38, dur: 0.8, vol: 0.07 })
        air(a, { at: 0.36, dur: 0.6, from: 3000, to: 8000, vol: 0.03, q: 0.7 }); break
      case 'delete': tone(a, { f: jitter(520), to: 160, dur: 0.18, vol: 0.12 }); air(a, { dur: 0.2, from: 2000, to: 400, vol: 0.04 }); break
      case 'undo': tone(a, { f: 300, to: 900, dur: 0.12, type: 'triangle', vol: 0.09 }); tone(a, { f: N.B5, at: 0.1, dur: 0.12, vol: 0.06 }); break
      case 'copy': tone(a, { f: jitter(2400, 40), dur: 0.03, type: 'square', vol: 0.025 }); tone(a, { f: jitter(N.E6), at: 0.04, dur: 0.1, vol: 0.07 }); break
      case 'open': air(a, { dur: 0.16, from: 500, to: 1800, vol: 0.045 }); break
      case 'close': air(a, { dur: 0.13, from: 1800, to: 500, vol: 0.035 }); break
      case 'lift': tone(a, { f: jitter(330), to: 520, dur: 0.08, vol: 0.09 }); break
      case 'drop': tone(a, { f: jitter(220), to: 110, dur: 0.1, vol: 0.18 }); tone(a, { f: N.B5, at: 0.03, dur: 0.08, type: 'triangle', vol: 0.05 }); break
      case 'pin': tone(a, { f: jitter(1500), dur: 0.04, type: 'square', vol: 0.03 }); tone(a, { f: N.Gs5, at: 0.03, dur: 0.14, type: 'triangle', vol: 0.1 }); break
      case 'whoosh': air(a, { dur: 0.32, from: 400, to: 3000, vol: 0.06 }); break
      case 'xp': [N.B5, N.E6, N.Gs6].forEach((f, i) => tone(a!, { f: jitter(f, 8), at: i * 0.045, dur: 0.12, type: 'sine', vol: 0.07 })); break
      case 'levelup':
        air(a, { dur: 0.45, from: 300, to: 4000, vol: 0.07 })
        ;[N.E4, N.Gs4, N.B4, N.E5, N.Gs5, N.B5, N.E6].forEach((f, i) => tone(a!, { f, at: 0.1 + i * 0.055, dur: 0.3, type: 'triangle', vol: 0.1 }))
        ;[N.E5, N.Gs5, N.B5, N.E6].forEach((f) => tone(a!, { f, at: 0.55, dur: 1.1, type: 'triangle', vol: 0.07 }))
        tone(a, { f: N.E4 / 2, at: 0.55, dur: 0.9, vol: 0.16 }); air(a, { at: 0.55, dur: 0.9, from: 4000, to: 9000, vol: 0.03, q: 0.6 }); break
      case 'conquista':
        air(a, { dur: 0.5, from: 2500, to: 9000, vol: 0.04, q: 0.8 })
        ;[N.B5, N.E6, N.Gs6, N.B6].forEach((f, i) => tone(a!, { f, at: i * 0.06, dur: 0.5, type: 'sine', vol: 0.08 }))
        tone(a, { f: N.E5, at: 0.24, dur: 0.7, type: 'triangle', vol: 0.08 }); break
      case 'chefao':
        tone(a, { f: 110, to: 40, dur: 0.5, vol: 0.3 }); air(a, { dur: 0.35, from: 3000, to: 200, vol: 0.09, q: 0.5 })
        ;[N.E4, N.B4, N.E5, N.Gs5, N.B5, N.E6].forEach((f, i) => tone(a!, { f, at: 0.35 + i * 0.07, dur: 0.35, type: 'triangle', vol: 0.11 }))
        ;[N.E5, N.Gs5, N.B5, N.E6].forEach((f) => tone(a!, { f, at: 0.8, dur: 1.3, type: 'triangle', vol: 0.08 })); tone(a, { f: N.E4 / 2, at: 0.8, dur: 1.1, vol: 0.16 }); break
      case 'erro': tone(a, { f: 196, dur: 0.12, type: 'triangle', vol: 0.12 }); tone(a, { f: 185, at: 0.13, dur: 0.16, type: 'triangle', vol: 0.1 }); break
    }
  } catch {}
}
