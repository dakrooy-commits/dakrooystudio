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
export const PINK = '#FB3C79'
export const PLUM = '#2B282F'
export const ON_PINK = '#1C181F'
export type Colors = typeof light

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
