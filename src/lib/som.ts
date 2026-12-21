/** Sons curtos e opcionais (Ajustes → Sons ao concluir), feitos na hora, sem arquivos. */
let ctx: AudioContext | undefined
type Kind = 'check' | 'publicado' | 'meta'
const NOTES: Record<Kind, number[]> = { check: [880], publicado: [660, 990], meta: [660, 830, 990, 1320] }
export function play(kind: Kind, on: boolean | undefined) {
  if (!on || typeof window === 'undefined') return
  try {
    ctx ??= new (window.AudioContext || (window as any).webkitAudioContext)()
    const t0 = ctx.currentTime
    NOTES[kind].forEach((f, i) => {
      const o = ctx!.createOscillator(), g = ctx!.createGain()
      o.type = 'sine'; o.frequency.value = f
      const t = t0 + i * 0.08
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)
      o.connect(g).connect(ctx!.destination); o.start(t); o.stop(t + 0.16)
    })
  } catch {}
}
