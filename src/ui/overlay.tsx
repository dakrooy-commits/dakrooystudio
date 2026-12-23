import { memo, useEffect, useId, useRef, type ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { create } from 'zustand'
import { accentTones, useColors, useWide, web } from '../theme'
import { Btn, IconBtn, Row, Txt } from './base'
import { play } from '../lib/som'
import { markUndo } from './juice'

interface Layer { id: string; node: ReactNode; close: () => void }
const useLayers = create<{ layers: Layer[] }>(() => ({ layers: [] }))
// Abrir e fechar painel tem um sopro de ar.
useLayers.subscribe((s, p) => { if (s.layers.length > p.layers.length) play('open'); else if (s.layers.length < p.layers.length) play('close') })
/** Fecha o painel de cima. Devolve false se não havia nenhum. */
export function closeTop() {
  const l = useLayers.getState().layers.at(-1)
  l?.close()
  return !!l
}

export function Sheet({ title, onClose, children, width = 520, footer }: { title: string; onClose: () => void; children: ReactNode; width?: number; footer?: ReactNode }) {
  const id = useId()
  const node = <Panel title={title} onClose={onClose} width={width} footer={footer}>{children}</Panel>
  useEffect(() => {
    useLayers.setState((s) => {
      const i = s.layers.findIndex((l) => l.id === id)
      const layer = { id, node, close: onClose }
      return { layers: i < 0 ? [...s.layers, layer] : s.layers.map((l, k) => (k === i ? layer : l)) }
    })
  })
  useEffect(() => () => useLayers.setState((s) => ({ layers: s.layers.filter((l) => l.id !== id) })), [id])
  return null
}
function Panel({ title, onClose, children, width, footer }: { title: string; onClose: () => void; children: ReactNode; width: number; footer?: ReactNode }) {
  const c = useColors()
  const wide = useWide()
  const inset = useSafeAreaInsets()
  const ref = useRef<any>(null)
  useEffect(() => {
    if (!web) return
    const el = ref.current as unknown as HTMLElement
    const prev = document.activeElement as HTMLElement | null
    const items = () => [...el.querySelectorAll<HTMLElement>('input,textarea,button,[tabindex="0"]')].filter((x) => x.offsetParent && !(x as any).disabled)
    if (!el.contains(document.activeElement)) (el.querySelector<HTMLElement>('input,textarea') ?? items()[1] ?? items()[0])?.focus()
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const xs = items()
      const at = document.activeElement
      if (e.shiftKey && at === xs[0]) { e.preventDefault(); xs.at(-1)?.focus() }
      else if (!e.shiftKey && at === xs.at(-1)) { e.preventDefault(); xs[0]?.focus() }
    }
    el.addEventListener('keydown', trap)
    return () => { el.removeEventListener('keydown', trap); prev?.isConnected && prev.focus() }
  }, [])
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ position: 'absolute', inset: 0, justifyContent: wide ? 'center' : 'flex-end', alignItems: 'center' }}>
      <Pressable accessible={false} tabIndex={-1} onPress={onClose} dataSet={{ backdrop: '1' }} style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(28,24,31,0.55)' }} />
      <View ref={ref} role="dialog" aria-modal aria-label={title}
        style={{ width: '100%', maxWidth: wide ? width : undefined, maxHeight: '90%', backgroundColor: c.dark ? c.raised : c.bg, borderRadius: 24, ...(wide ? {} : { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }), paddingBottom: wide ? 0 : inset.bottom }}>
        <Row style={{ paddingLeft: 24, paddingRight: 12, paddingTop: 16, justifyContent: 'space-between' }}>
          <Txt v="h3" style={{ flex: 1 }} role="heading" aria-level={2}>{title}</Txt>
          <IconBtn icon="x" label="Fechar" onPress={onClose} />
        </Row>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, paddingTop: 12, gap: 16 }} style={{ flexGrow: 0, flexShrink: 1 }}>{children}</ScrollView>
        {footer && <Row wrap style={{ padding: 24, paddingTop: 8, gap: 8 }}>{footer}</Row>}
      </View>
    </KeyboardAvoidingView>
  )
}

/* ---------- perguntas e menus ---------- */
export interface Option { label: string; value: string; primary?: boolean; danger?: boolean; icon?: string; on?: boolean }
interface Ask { title: string; body?: string; options: Option[]; done: (v: string | null) => void }
const useAsk = create<{ q: Ask[] }>(() => ({ q: [] }))
export const ask = (title: string, options: Option[], body?: string) =>
  new Promise<string | null>((ok) => {
    const a: Ask = { title, body, options, done: (v) => { useAsk.setState((s) => ({ q: s.q.filter((x) => x !== a) })); ok(v) } }
    useAsk.setState((s) => ({ q: [...s.q, a] }))
  })
export const confirm = async (title: string, yes: string, body?: string) => (await ask(title, [{ label: yes, value: 's', danger: true }, { label: 'Cancelar', value: 'n' }], body)) === 's'

/* ---------- avisos ---------- */
interface Toast { id: number; text: string; action?: string; run?: () => void }
const useToast = create<{ t?: Toast }>(() => ({}))
let hide: ReturnType<typeof setTimeout>
export function toast(text: string, action?: string, run?: () => void) {
  clearTimeout(hide)
  useToast.setState({ t: { id: Date.now(), text, action, run } })
  hide = setTimeout(() => useToast.setState({ t: undefined }), action ? 7000 : 3500)
}

/** Separado de Overlays: abrir um painel daqui não pode redesenhar a própria lista de painéis. */
const AskHost = memo(function AskHost() {
  const q = useAsk((s) => s.q)[0]
  if (!q) return null
  return (
    <Sheet key={q.title} title={q.title} onClose={() => q.done(null)} width={440}>
      {q.body ? <Txt sub>{q.body}</Txt> : null}
      <View style={{ gap: 8 }}>
        {q.options.map((o) => (
          <Btn key={o.value} label={o.label} kind={o.primary ? 'pink' : o.danger ? 'danger' : 'line'} icon={o.on ? 'check' : o.icon} onPress={() => q.done(o.value)} />
        ))}
      </View>
    </Sheet>
  )
})

export function Overlays() {
  const layers = useLayers((s) => s.layers)
  const t = useToast((s) => s.t)
  const c = useColors()
  const wide = useWide()
  const inset = useSafeAreaInsets()
  return (
    <>
      <AskHost />
      {layers.map((l) => <View key={l.id} style={{ position: 'absolute', inset: 0, zIndex: 10 }}>{l.node}</View>)}
      {t && (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: (wide ? 24 : 92) + inset.bottom, alignItems: 'center', zIndex: 20 }}>
          <Row key={t.id} role="status" dataSet={{ toast: '1' }} style={{ backgroundColor: c.solid, borderRadius: 12, paddingLeft: 16, paddingRight: t.action ? 4 : 16, minHeight: 48, gap: 8, maxWidth: 520 }}>
            <Txt v="meta" color={c.onSolid} style={{ flexShrink: 1, paddingVertical: 8 }}>{t.text}</Txt>
            {t.action && (
              <Pressable role="button" onPress={() => { useToast.setState({ t: undefined }); if (/^desfazer/i.test(t.action ?? '')) markUndo(); t.run?.() }} style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' }}>
                <Txt v="meta" bold color={c.dark ? accentTones().lightLink : accentTones().darkLink}>{t.action}</Txt>
              </Pressable>
            )}
          </Row>
        </View>
      )}
    </>
  )
}
