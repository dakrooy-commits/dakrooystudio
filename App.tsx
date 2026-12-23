import { BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed/800ExtraBold'
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular'
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold'
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold'
import { useFonts } from 'expo-font'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { Shell } from './src/Shell'
import { initGoogle } from './src/lib/google'
import { load, useData, useStore } from './src/store'
import { applyAccent, applyDensity, motionReduced, PINK, useColors, web } from './src/theme'
import { closeOpening } from './src/ui/abertura'
import { Btn, Txt } from './src/ui/base'
import { MOTION_CSS } from './src/ui/motion'

SplashScreen.preventAutoHideAsync().catch(() => {})
/** Na versão web, lê a volta do login do Google. Se o acesso venceu, sai para renovar antes de abrir. */
const leaving = initGoogle()
if (web) {
  const s = document.createElement('style')
  s.textContent = ':focus-visible{outline:3px solid var(--accent, #FB3C79);outline-offset:2px}input:focus-visible,textarea:focus-visible{outline:none}html,body,#root{height:100%}body{overflow:hidden}*{scrollbar-width:thin}' + MOTION_CSS
  document.head.append(s)
}

export default function App() {
  const [fonts, fontError] = useFonts({ BarlowCondensed_800ExtraBold, PlusJakartaSans_400Regular, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold })
  const { ready, loadError } = useStore()
  const { accent, density } = useData().settings
  applyAccent(accent)
  applyDensity(density)
  const c = useColors()
  useEffect(() => { if (!leaving) load() }, [])
  const ok = (ready || loadError) && (fonts || !!fontError)
  useEffect(() => { if (ok) { SplashScreen.hideAsync().catch(() => {}); closeOpening() } }, [ok])
  // A tela de abertura (no HTML, antes do app carregar) usa a cor e o fundo da última vez.
  const reduz = motionReduced(useData().settings, web && typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => { if (web && ready) { try { localStorage.setItem('orchid-abertura', JSON.stringify({ cor: PINK, fundo: c.bg, reduz })) } catch {} } }, [ready, accent, c.bg, reduz])
  if (!ok) return null
  return (
    <SafeAreaProvider>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      {loadError && !ready ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 16, backgroundColor: c.bg }}>
          <Txt v="h2">Não foi possível abrir seus dados</Txt>
          <Txt sub style={{ maxWidth: 440, textAlign: 'center' }}>O arquivo salvo não foi lido. Nada foi apagado. Feche outros programas que possam estar usando a pasta do app e tente de novo.</Txt>
          <Btn kind="pink" label="Tentar de novo" onPress={load} />
        </View>
      ) : <Shell key={`${accent ?? 'rosa'}-${density ?? 'confortavel'}`} />}
    </SafeAreaProvider>
  )
}
