import { useEffect, useRef, useState } from 'react'
import { BackHandler, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { setPost, setUi, useData } from '../store'
import { PINK, useColors, web } from '../theme'
import type { Post } from '../types'
import { Btn, F, Field, IconBtn, Row, Txt } from './base'

/** Uns 150 palavras por minuto, ritmo comum de fala em vídeo. */
export function readTime(t: string) {
  const w = t.match(/\S+/g)?.length ?? 0
  const s = Math.round((w / 150) * 60)
  return { words: w, label: w ? (s < 60 ? `${Math.max(5, s)} s` : `${Math.floor(s / 60)} min${s % 60 >= 15 ? ` ${s % 60} s` : ''}`) : '' }
}

export function ScriptTab({ p, onRead }: { p: Post; onRead: () => void }) {
  const t = p.script ?? ''
  const r = readTime(t)
  return (
    <View style={{ gap: 12 }}>
      <Row wrap style={{ justifyContent: 'space-between', gap: 8 }}>
        <Txt v="meta" sub>{r.words ? `${r.words} palavras, cerca de ${r.label} falando` : 'Cole o roteiro inteiro aqui, do jeito que estiver.'}</Txt>
        <Btn kind="pink" icon="play" label="Ler para gravar" disabled={!t.trim()} onPress={onRead} />
      </Row>
      <Field label="Roteiro" hideLabel value={t} onChangeText={(script) => setPost(p.id, { script })} multiline placeholder="Cole o texto do vídeo" inputStyle={{ minHeight: 320, fontSize: 18, lineHeight: 29 }} />
    </View>
  )
}

/** Enquanto a leitura está aberta, Esc e Voltar fecham só ela, não a postagem. */
export const reading = { open: false }

/** Tela cheia em letra grande, para ler enquanto grava. Esc ou o X fecham. */
export function ReadMode({ p, onClose }: { p: Post; onClose: () => void }) {
  const c = useColors()
  const inset = useSafeAreaInsets()
  const size = useData().ui.read.size
  const ref = useRef<any>(null)
  const [y, setY] = useState(0)
  const [h, setH] = useState({ view: 1, content: 1 })
  const set = (n: number) => setUi('read', { size: Math.max(24, Math.min(96, n)) })
  useEffect(() => {
    reading.open = true
    const b = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true })
    return () => { reading.open = false; b.remove() }
  }, [])
  useEffect(() => {
    if (!web) return
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose() }
      else if (e.key === '+' || e.key === '=') set(size + 4)
      else if (e.key === '-') set(size - 4)
    }
    addEventListener('keydown', k, true)
    return () => removeEventListener('keydown', k, true)
  }, [size])
  const pct = h.content > h.view ? Math.min(100, Math.round((y / (h.content - h.view)) * 100)) : 100
  return (
    <View role="dialog" aria-modal aria-label={`Roteiro de ${p.title}`} style={{ position: 'absolute', inset: 0, zIndex: 30, backgroundColor: c.dark ? '#1C181F' : '#FFFFFF', paddingTop: inset.top }}>
      <Row style={{ paddingHorizontal: 12, minHeight: 56, gap: 4, borderBottomWidth: 1, borderColor: c.line }}>
        <IconBtn icon="x" label="Fechar leitura" onPress={onClose} />
        <Txt bold numberOfLines={1} style={{ flex: 1 }}>{p.title}</Txt>
        <Pressable role="button" aria-label="Diminuir letra" onPress={() => set(size - 4)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Txt bold style={{ fontSize: 16 }}>A</Txt></Pressable>
        <Pressable role="button" aria-label="Aumentar letra" onPress={() => set(size + 4)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Txt bold style={{ fontSize: 26, lineHeight: 30 }}>A</Txt></Pressable>
      </Row>
      <View style={{ height: 3, backgroundColor: c.line }}><View style={{ width: `${pct}%`, height: 3, backgroundColor: PINK }} /></View>
      <ScrollView ref={ref} scrollEventThrottle={32} onScroll={(e) => setY(e.nativeEvent.contentOffset.y)}
        onLayout={(e) => setH((x) => ({ ...x, view: e.nativeEvent.layout.height }))} onContentSizeChange={(_, ch) => setH((x) => ({ ...x, content: ch }))}
        contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 32, paddingBottom: 240, width: '100%', maxWidth: 1100, alignSelf: 'center' }}>
        <Txt selectable style={{ fontFamily: F.m, fontSize: size, lineHeight: Math.round(size * 1.45) }}>{p.script}</Txt>
      </ScrollView>
    </View>
  )
}
