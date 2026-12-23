import { useEffect, useState } from 'react'
import { AccessibilityInfo, Platform, useColorScheme, useWindowDimensions } from 'react-native'
import { useData } from './store'

const light = {
  dark: false, bg: '#FFFFFF', ink: '#2B282F', raised: '#FFFFFF', sel: '#FFE8F0', sub: '#655E69', link: '#B51950', line: '#E3DDE6', field: '#8F8695',
  soft: '#F6F3F7', solid: '#2B282F', onSolid: '#FFFFFF', tint: '#FFC4D8', midnight: false,
}
const dark: typeof light = {
  dark: true, bg: '#2B282F', ink: '#FFFFFF', raised: '#37333C', sel: '#492D3D', sub: '#D0C9D4', link: '#FF95B7', line: '#4B4652', field: '#8E8695',
  soft: '#332F38', solid: '#FFFFFF', onSolid: '#2B282F', tint: '#6A3350', midnight: false,
}
/** Meia-noite: escuro bem fundo, quase preto (no iPhone com tela OLED gasta menos bateria). */
const midnight: typeof light = {
  dark: true, bg: '#000000', ink: '#FFFFFF', raised: '#141217', sel: '#3A1323', sub: '#CFC8D3', link: '#FF95B7', line: '#2A262F', field: '#7F7786',
  soft: '#0E0C10', solid: '#FFFFFF', onSolid: '#000000', tint: '#5A1A33', midnight: true,
}
export const PLUM = '#2B282F'
export type Colors = typeof light

/* ---------- cor de destaque (Ajustes → Aparência) ---------- */
export type AccentId = 'rosa' | 'orquidea' | 'azul' | 'turquesa' | 'verde' | 'laranja'
/** Uma das prontas ou uma cor livre (#RRGGBB). */
export type Accent = AccentId | string
export const ACCENTS: [AccentId, string, string][] = [
  ['rosa', 'Rosa', '#FB3C79'], ['orquidea', 'Orquídea', '#B45CF0'], ['azul', 'Azul', '#3D8BFF'],
  ['turquesa', 'Turquesa', '#14B8C6'], ['verde', 'Verde', '#22B573'], ['laranja', 'Laranja', '#FF7A30'],
]
export const isHex = (x: unknown): x is string => typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x)
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const toHex = (c: number[]) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase()
export const mix = (a: string, b: string, t: number) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)) }
const lum = (h: string) => { const [r, g, b] = hex(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
/** Mistura com o fundo até o texto ficar legível (contraste 4,5:1 ou mais). */
function readable(c: string, bg: string, toward: string) {
  for (let t = 0; t <= 1; t += 0.04) { const x = mix(c, toward, t); if (contrast(x, bg) >= 4.5) return x }
  return toward
}
/** Texto em cima de uma cor: escuro ou branco, o que tiver mais contraste. */
export const onColor = (c: string) => (contrast(c, '#1C181F') >= contrast(c, '#FFFFFF') ? '#1C181F' : '#FFFFFF')
/**
 * Cor livre: quase branca some no tema claro e quase preta some no escuro.
 * Escurece ou clareia só o bastante para aparecer nos dois (a escolha continua reconhecível).
 */
export function usable(c: string) {
  let x = c.toUpperCase()
  for (let i = 0; i < 25 && contrast(x, '#FFFFFF') < 1.5; i++) x = mix(x, '#000000', 0.06)
  for (let i = 0; i < 25 && contrast(x, '#2B282F') < 1.5; i++) x = mix(x, '#FFFFFF', 0.06)
  return x
}
/** Cor atual de destaque. Muda em Ajustes; os componentes leem na hora de desenhar. */
export let PINK = '#FB3C79'
/** Texto em cima do destaque: escuro ou branco, o que tiver mais contraste. */
export let ON_PINK = '#1C181F'
export let ACCENT: Accent = 'rosa'
let applied = false
export function applyAccent(id: Accent | undefined) {
  const preset = ACCENTS.find(([k]) => k === id)
  const key: Accent = preset ? preset[0] : isHex(id) ? id.toUpperCase() : 'rosa'
  if (applied && key === ACCENT) return
  applied = true
  ACCENT = key
  PINK = preset ? preset[2] : isHex(key) ? usable(key) : ACCENTS[0][2]
  ON_PINK = onColor(PINK)
  // Rosa mantém exatamente os tons de sempre; as outras cores calculam os seus.
  const rosa = key === 'rosa'
  light.sel = rosa ? '#FFE8F0' : mix(PINK, '#FFFFFF', 0.88); light.link = rosa ? '#B51950' : readable(PINK, '#FFFFFF', '#000000'); light.tint = rosa ? '#FFC4D8' : mix(PINK, '#FFFFFF', 0.68)
  dark.sel = rosa ? '#492D3D' : mix(PINK, dark.bg, 0.7); dark.link = rosa ? '#FF95B7' : readable(PINK, dark.bg, '#FFFFFF'); dark.tint = rosa ? '#6A3350' : mix(PINK, dark.bg, 0.55)
  midnight.sel = mix(PINK, '#000000', 0.74); midnight.link = rosa ? '#FF95B7' : readable(PINK, '#000000', '#FFFFFF'); midnight.tint = mix(PINK, '#000000', 0.6)
  if (typeof document !== 'undefined') document.documentElement.style.setProperty('--accent', PINK)
}
export const accentTones = () => ({ lightLink: light.link, darkLink: dark.link })

/* ---------- densidade (Ajustes → Aparência) ---------- */
/** Compacta: menos espaço entre as coisas, mais coisas por tela. */
export let DENSE = false
export function applyDensity(d: 'confortavel' | 'compacta' | undefined) { DENSE = d === 'compacta' }
/** Espaçamento: no modo compacto, uns 30% menor. */
export const sp = (n: number) => (DENSE ? Math.round(n * 0.7) : n)
/** Altura mínima de botões e linhas: no compacto encolhe, mas nunca abaixo de 36 px (dá para tocar). */
export const tap = (n: number) => (DENSE ? Math.max(36, Math.round(n * 0.85)) : n)

export function useColors(): Colors {
  const t = useData().settings.theme
  const sys = useColorScheme()
  return t === 'meianoite' ? midnight : t === 'escuro' || (t === 'sistema' && sys === 'dark') ? dark : light
}
/** Animações reduzidas? "Seguir o sistema" usa a preferência do aparelho; o antigo "Reduzir animações" conta como reduzidas. */
export function motionReduced(s: { motion?: 'sistema' | 'todas' | 'reduzidas'; reduceMotion?: boolean }, os: boolean) {
  const m = s.motion ?? (s.reduceMotion ? 'reduzidas' : 'sistema')
  return m === 'reduzidas' || (m === 'sistema' && os)
}
export function useOsReduced() {
  const [os, set] = useState(false)
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(set, () => {})
    const l = AccessibilityInfo.addEventListener('reduceMotionChanged', set)
    return () => l.remove()
  }, [])
  return os
}
export function useReduced() {
  const s = useData().settings
  return motionReduced(s, useOsReduced())
}
/** Computador: barra lateral, quadro em colunas e painéis lado a lado. */
export function useWide() { return useWindowDimensions().width >= 900 }
export const web = Platform.OS === 'web'
