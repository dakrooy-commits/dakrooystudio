import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg'
import { PINK, PLUM } from '../theme'
import { BORDA, EXPRESSAO, ROSTO } from './retrato'

export type Mood = 'ideia' | 'foco' | 'festa'
/** Retrato do canal com contorno de adesivo. A linha ameixa separa o branco do fundo claro. Ocupa 200 x 200. */
export function Face({ mood }: { mood: Mood }) {
  const p = { ...ROSTO, ...EXPRESSAO[mood] }
  return (
    <G transform="scale(0.1)">
      <Path d={BORDA} fill={PLUM} stroke={PLUM} strokeWidth={44} strokeLinejoin="round" />
      <Path d={BORDA} fill="#fff" />
      {Object.entries(p).map(([k, d]) => <Path key={k} d={d} fill={PINK} fillRule="evenodd" />)}
    </G>
  )
}
export function Mascot({ mood, size }: { mood: Mood; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="4 4 192 188" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Face mood={mood} />
    </Svg>
  )
}

/** Manchas orgânicas derivadas do fundo da imagem de referência. */
export const STAINS = [
  'M-10 20 C30 -10 60 30 96 14 C120 4 128 36 98 44 C70 52 66 84 34 74 C8 66 -20 60 -10 20 Z',
  'M150 -14 C190 -20 214 8 248 -4 C276 -10 280 24 252 30 C224 36 214 58 186 46 C160 36 126 12 150 -14 Z',
  'M128 70 C150 56 168 84 194 80 C226 74 232 106 204 116 C180 124 172 150 144 138 C116 128 106 88 128 70 Z',
  'M20 108 C44 92 62 120 84 122 C108 124 104 156 78 160 C54 164 40 190 16 174 C-8 160 -4 124 20 108 Z',
  'M284 62 C312 44 330 76 358 70 C388 64 394 98 364 106 C338 112 326 140 298 126 C268 114 260 80 284 62 Z',
  'M228 150 C256 136 276 164 304 158 C330 154 336 186 306 194 C278 202 262 220 236 206 C210 194 206 164 228 150 Z',
  'M332 -8 C356 -24 392 0 410 -6 L410 34 C388 44 372 26 352 34 C326 40 314 10 332 -8 Z',
  'M356 160 C376 146 396 160 410 154 L410 206 L350 206 C340 190 342 170 356 160 Z',
  'M120 176 C138 166 160 178 176 172 C196 168 196 200 176 208 L110 208 C102 196 106 184 120 176 Z',
]
export function Stains({ color, opacity }: { color: string; opacity: number }) {
  return <G fill={color} opacity={opacity}>{STAINS.map((d) => <Path key={d} d={d} />)}</G>
}
/** Contorno do cartaz: topo arredondado e base em onda assimétrica. */
export const wave = (w: number, h: number, top = 0, r = 24) =>
  `M0 ${top + r} Q0 ${top} ${r} ${top} H${w - r} Q${w} ${top} ${w} ${top + r} V${h - 26} C${w * 0.86} ${h + 12} ${w * 0.7} ${h - 2} ${w * 0.55} ${h - 14} C${w * 0.38} ${h - 28} ${w * 0.22} ${h - 4} ${w * 0.1} ${h} C${w * 0.03} ${h + 2} 0 ${h - 8} 0 ${h - 24} Z`

/** Altura da borda de baixo do cartaz (a curva de `wave`) em cada ponto, para as gotas nascerem nela. */
function edgeY(w: number, h: number, x: number) {
  const segs = [[[w, h - 26], [w * 0.86, h + 12], [w * 0.7, h - 2], [w * 0.55, h - 14]], [[w * 0.55, h - 14], [w * 0.38, h - 28], [w * 0.22, h - 4], [w * 0.1, h]], [[w * 0.1, h], [w * 0.03, h + 2], [0, h - 8], [0, h - 24]]]
  let best = h, dist = Infinity
  for (const [a, b, c, d] of segs) for (let i = 0; i <= 40; i++) {
    const t = i / 40, u = 1 - t
    const px = u ** 3 * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t ** 3 * d[0]
    const py = u ** 3 * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t ** 3 * d[1]
    if (Math.abs(px - x) < dist) { dist = Math.abs(px - x); best = py }
  }
  return best
}
/** Gotas de tinta rosa escorrendo da borda do cartaz (longe do mascote, à direita). */
function posterDrips(w: number, h: number) {
  return ([[0.14, 22, 16], [0.31, 34, 20], [0.46, 14, 13]] as const).map(([fx, len, dw]) => {
    const x = w * fx, y = edgeY(w, h, x) - 2, r = dw / 2, tip = y + len
    const drop = `M${x + w * 0.012} ${tip + r + 9} a${r * 0.45} ${r * 0.45} 0 1 0 0.01 0 Z`
    return `M${x - r - 8} ${y} C${x - r} ${y} ${x - r} ${y + 6} ${x - r} ${y + 12} V${tip} A${r} ${r} 0 0 0 ${x + r} ${tip} V${y + 12} C${x + r} ${y + 6} ${x + r} ${y} ${x + r + 8} ${y} Z ` + (len > 20 ? drop : '')
  })
}

export function PosterArt({ w, h, mood, face }: { w: number; h: number; mood: Mood; face: number }) {
  const pop = 30
  const path = wave(w, h + pop, pop)
  return (
    <Svg width={w} height={h + pop + 56} style={{ position: 'absolute', top: -pop, left: 0 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <ClipPath id="card"><Path d={path} /></ClipPath>
        <ClipPath id="pop"><Path d={`M0 -20 H${w + 20} V${pop + 24} H0 Z`} /><Path d={path} /></ClipPath>
      </Defs>
      <Path d={path} fill={PINK} />
      {posterDrips(w, h + pop).map((p, i) => <Path key={i} d={p} fill={PINK} />)}
      <G clipPath="url(#card)">
        <G transform={`scale(${Math.max(w / 400, (h + pop) / 200)})`}><Stains color={PLUM} opacity={0.09} /></G>
      </G>
      <G clipPath="url(#pop)">
        <G transform={`translate(${w - face * 0.98} ${h + pop - face * 0.94}) scale(${face / 200})`}><Face mood={mood} /></G>
      </G>
    </Svg>
  )
}
