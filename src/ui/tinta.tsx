/**
 * Visual "tinta": blocos que escorrem, gotas e manchas, no rosa e no tom escuro do app.
 * Usado só nas peças especiais (jornada, nível, cartaz), para o dia a dia continuar limpo.
 */
import { useState, type ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import { PINK, useColors } from '../theme'

/** Sequência pseudoaleatória fixa: a mesma forma a cada desenho. */
function rand(seed: number) {
  let s = seed * 9301 + 49297
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280 }
}
export const inkOf = (dark: boolean) => (dark ? '#1A171D' : '#2B282F')

export interface Drip { x: number; len: number; w: number; drop: boolean }
export function drips(w: number, seed: number, count = Math.min(5, Math.max(3, Math.round(w / 240))), maxLen = 34): Drip[] {
  const r = rand(seed)
  const out: Drip[] = []
  for (let i = 0; i < count; i++) {
    // Longe dos cantos arredondados, para a borda não voltar sobre si mesma.
    const x = 48 + ((w - 96) * (i + 0.2 + r() * 0.6)) / count
    // Uma gota comprida, as outras curtas e desiguais: tinta de verdade não escorre em fila.
    const long = i === Math.floor(count * 0.4)
    out.push({ x, len: long ? maxLen * (0.9 + r() * 0.3) : 6 + r() * maxLen * 0.55, w: long ? 16 + r() * 6 : 10 + r() * 10, drop: long || r() > 0.6 })
  }
  return out
}

/**
 * Retângulo de cantos redondos com a borda de baixo escorrendo: cada gota é uma língua de tinta
 * com ponta redonda, unida à borda por curvas suaves (sem quinas).
 */
export function dripPath(w: number, h: number, ds: Drip[], r = 24) {
  let d = `M0 ${r} Q0 0 ${r} 0 H${w - r} Q${w} 0 ${w} ${r} V${h - r} Q${w} ${h} ${w - r} ${h}`
  for (const g of [...ds].sort((a, b) => b.x - a.x)) {
    const half = g.w / 2, neck = g.w * 0.75
    const x0 = g.x + half + neck, x1 = g.x - half - neck
    d += ` H${x0} C${g.x + half} ${h} ${g.x + half} ${h + 2} ${g.x + half} ${h + g.len - half}`
    d += ` A${half} ${half} 0 0 1 ${g.x - half} ${h + g.len - half}`
    d += ` C${g.x - half} ${h + 2} ${g.x - half} ${h} ${x1} ${h}`
  }
  d += ` H${r} Q0 ${h} 0 ${h - r} Z`
  return d
}

/** Mancha com lóbulos, para o nível e os fundos de avatar. */
export function splatPath(cx: number, cy: number, r: number, seed: number, lobes = 9) {
  const g = rand(seed)
  const pts = Array.from({ length: lobes * 2 }, (_, i) => {
    const a = (i / (lobes * 2)) * Math.PI * 2
    const k = i % 2 ? 0.78 + g() * 0.1 : 1 + g() * 0.22
    return [cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k]
  })
  let d = `M${(pts[0][0] + pts[1][0]) / 2} ${(pts[0][1] + pts[1][1]) / 2}`
  for (let i = 1; i <= pts.length; i++) {
    const p = pts[i % pts.length], q = pts[(i + 1) % pts.length]
    d += ` Q${p[0]} ${p[1]} ${(p[0] + q[0]) / 2} ${(p[1] + q[1]) / 2}`
  }
  return d + ' Z'
}

/** Bloco de tinta que escorre por baixo. O conteúdo fica dentro da parte reta. */
export function InkBlock({ children, seed = 3, color, style, pad = 20, maxLen = 30 }: { children: ReactNode; seed?: number; color?: string; style?: StyleProp<ViewStyle>; pad?: number; maxLen?: number }) {
  const c = useColors()
  const ink = color ?? inkOf(c.dark)
  const [s, set] = useState({ w: 0, h: 0 })
  const ds = s.w ? drips(s.w, seed, undefined, maxLen) : []
  const extra = maxLen + 16
  return (
    <View style={[{ marginBottom: extra - 20 }, style]}>
      <View onLayout={(e) => set({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ padding: pad, backgroundColor: s.w ? 'transparent' : ink, borderRadius: 24 }}>
        {s.w > 0 && (
          <Svg width={s.w} height={s.h + extra} style={{ position: 'absolute', left: 0, top: 0 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Path d={dripPath(s.w, s.h, ds)} fill={ink} />
            {ds.filter((g) => g.drop).map((g, i) => <Circle key={i} cx={g.x} cy={s.h + g.len + 9} r={g.w * 0.2} fill={ink} />)}
          </Svg>
        )}
        {children}
      </View>
    </View>
  )
}

/** Barra de XP como líquido: enche com mola e tem uma onda de brilho correndo por cima. */
export function LiquidBar({ pct, height = 14, track, label }: { pct: number; height?: number; track?: string; label: string }) {
  const c = useColors()
  const p = Math.max(0, Math.min(1, pct))
  return (
    <View role="progressbar" aria-label={label} aria-valuenow={Math.round(p * 100)} aria-valuemin={0} aria-valuemax={100}
      style={{ height, borderRadius: height / 2, backgroundColor: track ?? (c.dark ? '#ffffff22' : c.line), overflow: 'hidden' }}>
      <View dataSet={{ liquid: '1' }} style={{ width: `${Math.max(p * 100, p > 0 ? 4 : 0)}%`, height, borderRadius: height / 2, backgroundColor: PINK }} />
    </View>
  )
}

/**
 * Fundo atrás das telas (Ajustes → Aparência): manchas de tinta bem clarinhas na cor de destaque.
 * "gotas" ficam paradas; "bolhas" flutuam devagar (param com animações reduzidas).
 * Fica atrás de tudo e não recebe toques; os cartões continuam com o fundo liso por cima.
 */
const SPOTS: [number, number, number, number][] = [
  // x, y (fração da tela), raio (fração do menor lado), opacidade relativa
  [0.92, 0.08, 0.34, 1], [0.04, 0.9, 0.4, 0.9], [0.1, 0.32, 0.12, 0.7], [0.78, 0.84, 0.2, 0.8], [0.45, 0.02, 0.09, 0.6],
]
export function InkBackdrop({ kind }: { kind?: 'liso' | 'gotas' | 'bolhas' }) {
  const c = useColors()
  const [s, set] = useState({ w: 0, h: 0 })
  if (!kind || kind === 'liso') return null
  const base = c.midnight ? 0.11 : c.dark ? 0.1 : 0.075
  const m = Math.min(s.w, s.h)
  return (
    <View pointerEvents="none" aria-hidden dataSet={{ backdrop: kind }} onLayout={(e) => set({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
      {s.w > 0 && SPOTS.map(([x, y, r, o], i) => {
        const R = Math.max(40, r * m)
        return (
          <View key={i} dataSet={kind === 'bolhas' ? { drift: String(i) } : undefined} style={{ position: 'absolute', left: x * s.w - R * 1.3, top: y * s.h - R * 1.3, width: R * 2.6, height: R * 2.6 }}>
            <Svg width={R * 2.6} height={R * 2.6}>
              <Path d={splatPath(R * 1.3, R * 1.3, R, 11 + i * 7, 7 + (i % 3))} fill={PINK} opacity={base * o} />
              {i < 2 && <Circle cx={R * 1.3 + R * 1.05} cy={R * 1.3 + R * 0.95} r={R * 0.1} fill={PINK} opacity={base * o} />}
            </Svg>
          </View>
        )
      })}
    </View>
  )
}
