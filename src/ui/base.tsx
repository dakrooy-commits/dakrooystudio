import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Animated, Image, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewProps, type ViewStyle } from 'react-native'
import Svg from 'react-native-svg'
import { useMedia } from '../lib/media'
import { scrollPos } from '../store'
import { mix, ON_PINK, PINK, PLUM, sp, tap, useColors, useReduced, useWide, web } from '../theme'
import type { Format } from '../types'
import { Icon, type IconName } from './Icon'
import { Stains } from './Mascot'

export const F = { r: 'PlusJakartaSans_400Regular', m: 'PlusJakartaSans_600SemiBold', b: 'PlusJakartaSans_700Bold', p: 'BarlowCondensed_800ExtraBold' }
const T = {
  poster: { fontFamily: F.p, fontSize: 40, lineHeight: 40, textTransform: 'uppercase' },
  h1: { fontFamily: F.b, fontSize: 26, lineHeight: 34, letterSpacing: -0.4 },
  h2: { fontFamily: F.b, fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  h3: { fontFamily: F.b, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: F.r, fontSize: 16, lineHeight: 24 },
  meta: { fontFamily: F.r, fontSize: 14, lineHeight: 20 },
  script: { fontFamily: F.r, fontSize: 18, lineHeight: 29 },
} satisfies Record<string, TextStyle>

export function Txt({ v = 'body', sub, bold, color, style, ...p }: TextProps & { v?: keyof typeof T; sub?: boolean; bold?: boolean; color?: string }) {
  const c = useColors()
  return <Text {...p} style={[T[v], { color: color ?? (sub ? c.sub : c.ink) }, bold && { fontFamily: F.m }, style]} />
}
export const Row = ({ wrap, style, ...p }: ViewProps & { wrap?: boolean }) => <View {...p} style={[{ flexDirection: 'row', alignItems: 'center' }, wrap && { flexWrap: 'wrap' }, style]} />

type Kind = 'pink' | 'solid' | 'line' | 'ghost' | 'danger'
export function Btn({ label, onPress, kind = 'line', icon, disabled, small, style }: { label: string; onPress: () => void; kind?: Kind; icon?: string; disabled?: boolean; small?: boolean; style?: StyleProp<ViewStyle> }) {
  const c = useColors()
  const fg = kind === 'pink' ? ON_PINK : kind === 'solid' ? c.onSolid : kind === 'danger' ? c.link : c.ink
  return (
    <Pressable role="button" aria-disabled={disabled} disabled={disabled} onPress={onPress}
      style={({ pressed, hovered }: any) => [{
        minHeight: tap(44), paddingHorizontal: sp(small ? 12 : 20), paddingVertical: sp(10), borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        backgroundColor: kind === 'pink' ? (hovered ? mix(PINK, '#FFFFFF', 0.15) : PINK) : kind === 'solid' ? c.solid : hovered ? c.sel : 'transparent',
        borderWidth: kind === 'line' || kind === 'danger' ? 1 : 0, borderColor: c.field, opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
      }, style]}>
      {icon && <Icon name={icon as IconName} size={18} color={fg} />}
      <Txt v={small ? 'meta' : 'body'} bold color={fg} style={{ textAlign: 'center', flexShrink: 1 }}>{label}</Txt>
    </Pressable>
  )
}
export function IconBtn({ icon, label, onPress, on, color, disabled }: { icon: IconName; label: string; onPress: () => void; on?: boolean; color?: string; disabled?: boolean }) {
  const c = useColors()
  return (
    <Pressable role="button" aria-label={label} aria-pressed={on} disabled={disabled} onPress={onPress} {...(web ? { title: label } as any : {})}
      style={({ pressed, hovered }: any) => ({ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : pressed ? 0.6 : 1, backgroundColor: hovered ? c.sel : 'transparent' })}>
      <Icon name={icon} color={color ?? (on ? PINK : c.ink)} fill={on} />
    </Pressable>
  )
}
export function Link({ label, onPress, style }: { label: string; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  const c = useColors()
  return (
    <Pressable role="link" onPress={onPress} style={[{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', maxWidth: '100%' }, style]}>
      <Txt v="body" color={c.link} style={{ textDecorationLine: 'underline', fontFamily: F.m }} numberOfLines={2}>{label}</Txt>
    </Pressable>
  )
}
export function Chip({ label, on, onPress, icon }: { label: string; on?: boolean; onPress: () => void; icon?: IconName }) {
  const c = useColors()
  return (
    <Pressable role="button" aria-pressed={!!on} onPress={onPress} style={{ minHeight: 44, justifyContent: 'center' }}>
      <Row style={{ height: 36, borderRadius: 18, paddingHorizontal: 14, gap: 6, borderWidth: 1.5, borderColor: on ? c.solid : c.field, backgroundColor: on ? c.solid : 'transparent' }}>
        {icon && <Icon name={icon} size={16} color={on ? c.onSolid : c.ink} />}
        <Txt v="meta" bold={on} color={on ? c.onSolid : undefined} numberOfLines={1}>{label}</Txt>
      </Row>
    </Pressable>
  )
}
/** Escolha única em linha. */
export function Pick<V extends string>({ label, value, options, onChange }: { label?: string; value: V; options: [V, string][]; onChange: (v: V) => void }) {
  return (
    <View style={{ gap: 4 }} role="group" aria-label={label}>
      {label && <Txt v="meta" bold>{label}</Txt>}
      <Row wrap style={{ gap: 6 }}>{options.map(([k, l]) => <Chip key={k} label={l} on={value === k} onPress={() => onChange(k)} />)}</Row>
    </View>
  )
}
export function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  const c = useColors()
  return (
    <Pressable role="switch" aria-checked={on} aria-label={label} onPress={() => onChange(!on)} style={{ minHeight: tap(44), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
      <Txt style={{ flex: 1 }}>{label}</Txt>
      <View dataSet={{ track: '1' }} style={{ width: 48, height: 28, borderRadius: 14, padding: 3, backgroundColor: on ? PINK : c.field }}>
        <View dataSet={{ thumb: '1' }} style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', transform: [{ translateX: on ? 20 : 0 }], boxShadow: '0 1px 3px rgba(0,0,0,.25)' } as any} />
      </View>
    </Pressable>
  )
}
export function Field({ label, hint, error, style, inputStyle, hideLabel, onFocus, onBlur, ...p }: TextInputProps & { label: string; hint?: string; error?: string; hideLabel?: boolean; inputStyle?: StyleProp<TextStyle> }) {
  const c = useColors()
  const [f, setF] = useState(false)
  const el = useRef<any>(null)
  const { width } = useWindowDimensions()
  useEffect(() => {
    // Na web o campo não cresce sozinho: mede sem altura fixa e aplica o resultado.
    const t = el.current as HTMLTextAreaElement | null
    if (!web || !p.multiline || !t) return
    t.style.height = 'auto'
    t.style.height = t.scrollHeight + 4 + 'px'
  }, [p.value, width])
  return (
    <View style={[{ gap: 6 }, style as any]}>
      {!hideLabel && <Txt v="meta" bold>{label}</Txt>}
      <TextInput aria-label={label} placeholderTextColor={c.sub} {...p} ref={el} {...(web && p.multiline ? { rows: 1 } : {})}
        onFocus={(e) => { setF(true); onFocus?.(e) }} onBlur={(e) => { setF(false); onBlur?.(e) }}
        style={[{
          fontFamily: F.r, fontSize: 16, color: c.ink, minHeight: p.multiline ? 88 : 48, borderRadius: 12, borderWidth: f ? 2 : 1, borderColor: error ? c.link : f ? PINK : c.field,
          paddingHorizontal: f ? 13 : 14, paddingVertical: sp(f ? 10 : 11), backgroundColor: c.bg, textAlignVertical: p.multiline ? 'top' : 'center',
        },  web ? ({ outlineStyle: 'none', lineHeight: 24 } as any) : null, inputStyle]} />
      {error ? <Txt v="meta" color={c.link} role="alert">{error}</Txt> : hint ? <Txt v="meta" sub>{hint}</Txt> : null}
    </View>
  )
}
export function Check({ on, label, onPress, children, right, keep }: { keep?: boolean; on: boolean; label: string; onPress: () => void; children?: ReactNode; right?: ReactNode }) {
  const c = useColors()
  const reduced = useReduced()
  const s = useRef(new Animated.Value(1)).current
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (reduced || !on) return
    s.setValue(0.6)
    Animated.timing(s, { toValue: 1, duration: 200, useNativeDriver: !web }).start()
  }, [on])
  return (
    <Row style={{ minHeight: tap(48), gap: 4 }}>
      <Pressable role="checkbox" aria-checked={on} aria-label={label} onPress={onPress} style={{ width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View dataSet={{ box: '1' }} style={{ width: 24, height: 24, borderRadius: 8, borderWidth: 2, borderColor: on ? PINK : c.field, backgroundColor: on ? PINK : 'transparent', alignItems: 'center', justifyContent: 'center', transform: [{ scale: s }] }}>
          {on && <Icon name="check" size={16} color={ON_PINK} />}
        </Animated.View>
      </Pressable>
      <View style={{ flex: 1, paddingVertical: sp(8) }}>
        <Txt style={on && !keep ? { color: c.sub, textDecorationLine: 'line-through' } : null}>{label}</Txt>
        {children}
      </View>
      {right}
    </Row>
  )
}
export function Tag({ icon, label, strong }: { icon?: IconName; label: string; strong?: boolean }) {
  const c = useColors()
  return (
    <Row style={{ gap: 4 }}>
      {icon && <Icon name={icon} size={16} color={strong ? c.link : c.sub} />}
      <Txt v="meta" bold={strong} color={strong ? c.link : c.sub}>{label}</Txt>
    </Row>
  )
}
export function Bar({ done, total }: { done: number; total: number }) {
  const c = useColors()
  return (
    <Row style={{ gap: 8 }} role="progressbar" aria-valuenow={done} aria-valuemax={total} aria-label={`${done} de ${total} concluídas`}>
      <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: c.line, overflow: 'hidden' }}><View style={{ width: `${total ? (done / total) * 100 : 0}%`, height: 4, backgroundColor: c.dark ? '#fff' : PLUM }} /></View>
      <Txt v="meta" sub>{done}/{total}</Txt>
    </Row>
  )
}
/** Miniatura. Sem imagem, mostra o título sobre uma faixa estampada. */
export function Cover({ id, uri: remote, title, format = 'longo', ratio, fit = 'cover', radius = 12, big, bare }: { bare?: boolean; id?: string; uri?: string; title: string; format?: Format; ratio?: number; fit?: 'cover' | 'contain'; radius?: number; big?: boolean }) {
  const c = useColors()
  const mine = useMedia(id)
  const uri = mine ?? remote
  const ar = ratio ?? (format === 'short' ? 9 / 16 : 16 / 9)
  return (
    <View style={{ width: '100%', aspectRatio: ar, borderRadius: radius, overflow: 'hidden', backgroundColor: c.sel }}>
      {uri ? <Image source={{ uri }} style={{ width: '100%', height: '100%' }} resizeMode={fit} accessibilityLabel={`Capa de ${title}`} /> : (
        <>
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '34%', backgroundColor: c.tint }} aria-hidden>
            <Svg width="100%" height="100%" viewBox="0 0 400 110" preserveAspectRatio="xMidYMid slice"><Stains color={PLUM} opacity={c.dark ? 0.4 : 0.12} /></Svg>
          </View>
          {!bare && <Txt v={big ? 'h2' : 'h3'} numberOfLines={ar < 1 ? 6 : 3} style={{ padding: big ? 20 : 12, fontSize: big ? 22 : 16, lineHeight: big ? 28 : 21 }}>{title}</Txt>}
        </>
      )}
    </View>
  )
}
export function Avatar({ id, uri: remote, name, size = 36 }: { id?: string; uri?: string; name: string; size?: number }) {
  const uri = useMedia(id) ?? remote
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: PINK, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {uri ? <Image source={{ uri }} style={{ width: size, height: size }} /> : <Text style={{ fontFamily: F.b, color: ON_PINK, fontSize: size * 0.42 }}>{(name.trim()[0] ?? 'E').toUpperCase()}</Text>}
    </View>
  )
}
export function Empty({ title, body, cta, onPress, art }: { title: string; body?: string; cta?: string; onPress?: () => void; art?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 40, gap: 12, maxWidth: 420, alignSelf: 'center' }}>
      {art}
      <Txt v="h3" style={{ textAlign: 'center' }}>{title}</Txt>
      {body && <Txt sub style={{ textAlign: 'center' }}>{body}</Txt>}
      {cta && <Btn label={cta} kind="pink" onPress={onPress!} style={{ marginTop: 8 }} />}
    </View>
  )
}
/** Página com rolagem lembrada por chave, inclusive depois de fechar o app. */
export const Page = (p: PageProps) => <PageIn key={p.k} {...p} />
interface PageProps { k: string; children: ReactNode; max?: number; pad?: boolean; style?: StyleProp<ViewStyle> }
function PageIn({ k, children, max = 1120, pad = true, style }: PageProps) {
  const wide = useWide()
  const ref = useRef<any>(null)
  const want = useRef(scrollPos[k] ?? 0)
  useEffect(() => { const t = setTimeout(() => { want.current = 0 }, 700); return () => clearTimeout(t) }, [])
  return (
    <ScrollView ref={ref} dataSet={{ page: k }} keyboardShouldPersistTaps="handled" scrollEventThrottle={64} style={{ flex: 1 }}
      onScroll={(e) => { if (!want.current) scrollPos[k] = Math.round(e.nativeEvent.contentOffset.y) }}
      onContentSizeChange={(_, h) => {
        if (want.current && h > want.current) { const y = want.current; ref.current?.scrollTo({ y, animated: false }); setTimeout(() => { want.current = 0 }, 120) }
      }}
      onScrollBeginDrag={() => { want.current = 0 }}
      contentContainerStyle={[{ paddingHorizontal: pad ? sp(wide ? 32 : 20) : 0, paddingTop: sp(wide ? 28 : 16), paddingBottom: 48, width: '100%', maxWidth: max, alignSelf: wide ? 'flex-start' : 'center', gap: sp(20) }, style]}>
      {children}
    </ScrollView>
  )
}
export function Section({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: sp(8) }}>
      <Row style={{ justifyContent: 'space-between', minHeight: tap(44), gap: 8 }}><Txt v="h3" role="heading" aria-level={2} style={{ flex: 1 }}>{title}</Txt>{right}</Row>
      {children}
    </View>
  )
}
export const Line = () => { const c = useColors(); return <View style={{ height: 1, backgroundColor: c.line }} /> }
export function Card({ style, ...p }: ViewProps) {
  const c = useColors()
  return <View {...p} style={[{ backgroundColor: c.raised, borderWidth: 1, borderColor: c.dark ? c.raised : c.line, borderRadius: 16, padding: sp(16) }, style]} />
}
/** Arrastar com o mouse; no toque use os botões de mover. */
export function useDrag(data: string | null, onDrop?: (data: string) => void) {
  const ref = useRef<any>(null)
  const cb = useRef(onDrop)
  cb.current = onDrop
  const [over, setOver] = useState(false)
  useEffect(() => {
    const el = ref.current as HTMLElement | null
    if (!web || !el) return
    const start = (e: DragEvent) => {
      e.dataTransfer!.setData('text/plain', data!); e.dataTransfer!.effectAllowed = 'move'; e.stopPropagation()
      // Cartão "levantado": cópia inclinada com sombra segue o mouse; o original fica apagado no lugar.
      const g = el.cloneNode(true) as HTMLElement
      g.classList.add('e-fantasma'); g.style.width = el.offsetWidth + 'px'; g.style.background = getComputedStyle(el).backgroundColor
      document.body.appendChild(g)
      const r = el.getBoundingClientRect()
      e.dataTransfer!.setDragImage(g, Math.min(e.clientX - r.left, r.width), Math.min(e.clientY - r.top, r.height))
      setTimeout(() => g.remove(), 0)
      el.classList.add('e-origem')
    }
    const end = () => el.classList.remove('e-origem')
    const ov = (e: DragEvent) => { e.preventDefault(); setOver(true) }
    const lv = (e: DragEvent) => { if (!el.contains(e.relatedTarget as Node)) setOver(false) }
    const dp = (e: DragEvent) => { e.preventDefault(); setOver(false); cb.current?.(e.dataTransfer!.getData('text/plain')) }
    if (data) { el.draggable = true; el.addEventListener('dragstart', start); el.addEventListener('dragend', end) }
    if (onDrop) { el.addEventListener('dragover', ov); el.addEventListener('dragleave', lv); el.addEventListener('drop', dp) }
    return () => { el.removeEventListener('dragstart', start); el.removeEventListener('dragend', end); el.removeEventListener('dragover', ov); el.removeEventListener('dragleave', lv); el.removeEventListener('drop', dp) }
  }, [data, !!onDrop])
  return { ref, over }
}

/** Título de seção com a explicação escondida: "?" abre uma linha curta (menos texto na tela). */
export function InfoHead({ t, info, right }: { t: string; info?: string; right?: ReactNode }) {
  const c = useColors()
  const [open, setOpen] = useState(false)
  return (
    <View style={{ gap: 4 }}>
      <Row style={{ gap: 8, justifyContent: 'space-between' }}>
        <Row style={{ gap: 6, flexShrink: 1 }}>
          <Txt v="h3" role="heading" numberOfLines={1}>{t}</Txt>
          {info ? <Pressable role="button" aria-label={`Como funciona: ${t}`} aria-expanded={open} onPress={() => setOpen(!open)} hitSlop={10}
            style={({ hovered }: any) => ({ width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: open || hovered ? c.ink : c.field, alignItems: 'center', justifyContent: 'center' })}>
            <Txt v="meta" bold style={{ fontSize: 12, lineHeight: 14 }} color={open ? c.ink : c.sub}>?</Txt>
          </Pressable> : null}
        </Row>
        {right}
      </Row>
      {open && info ? <Txt v="meta" sub dataSet={{ anim: 'pop' }}>{info}</Txt> : null}
    </View>
  )
}
