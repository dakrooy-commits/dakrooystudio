import { useEffect, useState } from 'react'
import { AccessibilityInfo, Platform, useColorScheme, useWindowDimensions } from 'react-native'
import { useData } from './store'

const light = {
  dark: false, bg: '#FFFFFF', ink: '#2B282F', raised: '#FFFFFF', sel: '#FFE8F0', sub: '#655E69', link: '#B51950', line: '#E3DDE6', field: '#8F8695',
  soft: '#F6F3F7', solid: '#2B282F', onSolid: '#FFFFFF',
}
const dark: typeof light = {
  dark: true, bg: '#2B282F', ink: '#FFFFFF', raised: '#37333C', sel: '#492D3D', sub: '#D0C9D4', link: '#FF95B7', line: '#4B4652', field: '#8E8695',
  soft: '#332F38', solid: '#FFFFFF', onSolid: '#2B282F',
}
export const PLUM = '#2B282F'
export type Colors = typeof light

/* ---------- cor de destaque (Ajustes → Aparência) ---------- */
export type AccentId = 'rosa' | 'orquidea' | 'azul' | 'turquesa' | 'verde' | 'laranja'
export const ACCENTS: [AccentId, string, string][] = [
  ['rosa', 'Rosa', '#FB3C79'], ['orquidea', 'Orquídea', '#B45CF0'], ['azul', 'Azul', '#3D8BFF'],
  ['turquesa', 'Turquesa', '#14B8C6'], ['verde', 'Verde', '#22B573'], ['laranja', 'Laranja', '#FF7A30'],
]
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const toHex = (c: number[]) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase()
const mix = (a: string, b: string, t: number) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)) }
const lum = (h: string) => { const [r, g, b] = hex(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
/** Mistura com o fundo até o texto ficar legível (contraste 4,5:1 ou mais). */
function readable(c: string, bg: string, toward: string) {
  for (let t = 0; t <= 1; t += 0.04) { const x = mix(c, toward, t); if (contrast(x, bg) >= 4.5) return x }
  return toward
}
/** Cor atual de destaque. Muda em Ajustes; os componentes leem na hora de desenhar. */
export let PINK = '#FB3C79'
/** Texto em cima do destaque: escuro ou branco, o que tiver mais contraste. */
export let ON_PINK = '#1C181F'
export let ACCENT: AccentId = 'rosa'
let applied = false
export function applyAccent(id: AccentId | undefined) {
  const a = ACCENTS.find(([k]) => k === id) ?? ACCENTS[0]
  if (applied && a[0] === ACCENT) return
  applied = true
  ACCENT = a[0]; PINK = a[2]
  ON_PINK = contrast(PINK, '#1C181F') >= contrast(PINK, '#FFFFFF') ? '#1C181F' : '#FFFFFF'
  // Rosa mantém exatamente os tons de sempre; as outras cores calculam os seus.
  const rosa = a[0] === 'rosa'
  light.sel = rosa ? '#FFE8F0' : mix(PINK, '#FFFFFF', 0.88); light.link = rosa ? '#B51950' : readable(PINK, '#FFFFFF', '#000000')
  dark.sel = rosa ? '#492D3D' : mix(PINK, dark.bg, 0.7); dark.link = rosa ? '#FF95B7' : readable(PINK, dark.bg, '#FFFFFF')
  if (typeof document !== 'undefined') document.documentElement.style.setProperty('--accent', PINK)
}
export const accentTones = () => ({ lightLink: light.link, darkLink: dark.link })

export function useColors(): Colors {
  const t = useData().settings.theme
  const sys = useColorScheme()
  return t === 'escuro' || (t === 'sistema' && sys === 'dark') ? dark : light
}
export function useReduced() {
  const s = useData().settings.reduceMotion
  const [os, set] = useState(false)
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(set, () => {})
    const l = AccessibilityInfo.addEventListener('reduceMotionChanged', set)
    return () => l.remove()
  }, [])
  return s || os
}
/** Computador: barra lateral, quadro em colunas e painéis lado a lado. */
export function useWide() { return useWindowDimensions().width >= 900 }
export const web = Platform.OS === 'web'
