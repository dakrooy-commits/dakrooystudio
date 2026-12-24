import { useEffect, useState, type ReactElement } from 'react'
import { AppState, BackHandler, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import { copy } from './lib/copy'
import { dayOf } from './lib/date'
import { desktop } from './lib/kv'
import { refreshStatus, useYt } from './lib/youtube'
import { announce, canUpdate, checkUpdate, useUpdates, welcomeNewVersion } from './lib/updates'
import { startPonte } from './lib/ponte'
import { back, openPost, root, useNav, type RootName } from './nav'
import { posts } from './select'
import { stale, sync } from './sync'
import { startCloud } from './cloud'
import { CloudBanner, CloudTag } from './ui/nuvem'
import { capture, flush, flushNow, get, setUi, today, useData, useStore } from './store'
import { ACCENT, motionReduced, ON_PINK, PINK, tap, useColors, useOsReduced, useWide, web } from './theme'
import { Avatar, Btn, Row, Tag, Txt } from './ui/base'
import { Icon, type IconName } from './ui/Icon'
import { closeTop, Overlays, toast } from './ui/overlay'
import { PostSheet } from './ui/post'
import { sugerir } from './ui/autoedit'
import { DupesSheet, MergeSheet, PendingSheet } from './ui/duplicadas'
import { reading } from './ui/roteiro'
import { flyTo, installJuice } from './ui/juice'
import { applyIcon } from './ui/icone'
import { MissionsDock } from './ui/dock'
import { JourneySheet, LevelAvatar, LevelUpHost, useJourneyUi } from './ui/jornada'
import { BadgeToastHost, BossSheet } from './ui/conquistas'
import { CampaignResultsHost } from './ui/missoes'
import { InkBackdrop, LiquidBar } from './ui/tinta'
import { gameOn, levelOf, titleOf, xpOf } from './lib/jornada'
import { play } from './lib/som'
import { Calendario } from './screens/Calendario'
import { Hoje } from './screens/Hoje'
import { Ideias } from './screens/Ideias'
import { Numeros } from './screens/Numeros'
import { Ajustes, BoasVindas, Busca, Captura, EXTRA, Mais, UpdateSheet, YoutubeSheet } from './screens/Outros'
import { Postagens } from './screens/Postagens'

const MAIN: [RootName, string, IconName][] = [['hoje', 'Hoje', 'house'], ['ideias', 'Ideias', 'lightbulb'], ['postagens', 'Postagens', 'layout-grid'], ['calendario', 'Calendário', 'calendar']]
const SCREENS: Record<RootName, () => ReactElement> = { hoje: Hoje, ideias: Ideias, postagens: Postagens, calendario: Calendario, numeros: Numeros, ajustes: Ajustes, mais: Mais }
const newIdea = () => useNav.setState({ capture: true })

function Side() {
  const d = useData()
  const c = useColors()
  const at = useNav((s) => s.at)
  const save = useStore((s) => s.save)
  // Posição de cada item: a pílula do item atual escorrega de um para o outro.
  const [pos, setPos] = useState<Record<string, { y: number; h: number }>>({})
  const here = pos[at]
  const item = ([k, l, i]: [RootName, string, IconName]) => {
    const on = at === k
    return (
      <Pressable key={k} role="link" aria-label={l} aria-current={on ? 'page' : undefined} dataSet={{ nav: k }} onPress={() => root(k)}
        onLayout={(e) => { const { y, height } = e.nativeEvent.layout; setPos((p) => (p[k]?.y === y && p[k]?.h === height ? p : { ...p, [k]: { y, h: height } })) }}
        style={({ hovered }: any) => ({ minHeight: tap(44), borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, backgroundColor: on ? (here ? 'transparent' : c.sel) : hovered ? c.soft : 'transparent' })}>
        <Icon name={i} color={c.ink} fill={on} /><Txt bold={on}>{l}</Txt>
      </Pressable>
    )
  }
  return (
    <View role="navigation" style={{ width: 224, borderRightWidth: 1, borderColor: c.line, padding: 12, gap: 4 }}>
      {here && <View aria-hidden dataSet={{ navpill: '1' }} style={{ position: 'absolute', left: 12, right: 12, top: 0, height: here.h, transform: [{ translateY: here.y }] }}><View key={at} dataSet={{ goo: '1' }} style={{ flex: 1, borderRadius: 12, backgroundColor: c.sel }} /></View>}
      {gameOn(d) ? (
        <Pressable role="button" aria-label="Abrir a jornada do criador" onPress={() => useJourneyUi.setState({ open: true })} style={({ hovered }: any) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 56, padding: 4, borderRadius: 14, backgroundColor: hovered ? c.soft : 'transparent' })}>
          <LevelAvatar d={d} size={44} ring={c.bg} nav />
          <View style={{ flex: 1, gap: 4 }}>
            <Txt bold numberOfLines={1}>{d.settings.channel || 'Seu canal'}</Txt>
            <Txt v="meta" sub numberOfLines={1}>{titleOf(levelOf(xpOf(d.journey)).level)}</Txt>
            <LiquidBar pct={levelOf(xpOf(d.journey)).pct} height={6} label="Progresso do nível" />
          </View>
        </Pressable>
      ) : <Row style={{ gap: 10, minHeight: 56, paddingHorizontal: 4 }}><Avatar id={d.settings.avatarId} uri={d.youtube.channel?.thumb} name={d.settings.channel} /><Txt bold numberOfLines={2} style={{ flex: 1 }}>{d.settings.channel || 'Seu canal'}</Txt></Row>}
      <Pressable role="button" aria-label="Nova ideia" onPress={newIdea} style={({ pressed }) => ({ minHeight: 48, borderRadius: 12, backgroundColor: PINK, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginVertical: 8, opacity: pressed ? 0.8 : 1 })}><Icon name="plus" color={ON_PINK} /><Txt bold color={ON_PINK}>Nova ideia</Txt></Pressable>
      {MAIN.map(item)}
      <View style={{ height: 1, backgroundColor: c.line, marginVertical: 8 }} />
      {EXTRA.map(item)}
      <View style={{ flex: 1 }} />
      <UpdateButton />
      <CloudTag />
      <View style={{ paddingHorizontal: 12 }} role="status"><Tag icon={save === 'salvo' ? 'check' : undefined} label={save === 'salvo' ? 'Salvo' : save === 'falha' ? 'Falha ao salvar' : 'Salvando'} strong={save === 'falha'} /></View>
    </View>
  )
}
/** Aparece só quando existe versão nova. */
function UpdateButton() {
  const info = useUpdates((s) => s.info)
  const c = useColors()
  if (!info?.available) return null
  return (
    <Pressable role="button" aria-label={`Atualizar para a versão ${info.latest}`} onPress={() => useUpdates.setState({ open: true })}
      style={({ hovered }: any) => ({ minHeight: 56, borderRadius: 12, borderWidth: 2, borderColor: PINK, padding: 10, gap: 2, marginBottom: 8, backgroundColor: hovered ? c.sel : 'transparent' })}>
      <Row style={{ gap: 8 }}><Icon name="download" size={18} color={PINK} /><Txt bold>Atualizar</Txt></Row>
      <Txt v="meta" sub>Versão {info.latest} disponível</Txt>
    </Pressable>
  )
}
function TopSearch() {
  const c = useColors()
  return (
    <View style={{ paddingHorizontal: 32, paddingTop: 12 }}>
      <Pressable role="button" aria-label="Buscar" onPress={() => useNav.setState({ searching: true })} style={({ hovered }: any) => ({ height: 44, maxWidth: 480, borderRadius: 12, borderWidth: 1, borderColor: c.field, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, backgroundColor: hovered ? c.soft : 'transparent' })}>
        <Icon name="search" size={18} color={c.sub} /><Txt sub style={{ flex: 1 }}>Buscar</Txt><Txt v="meta" sub>Ctrl + K</Txt>
      </Pressable>
    </View>
  )
}
function Tabs() {
  const c = useColors()
  const inset = useSafeAreaInsets()
  const at = useNav((s) => s.at)
  const item = ([k, l, i]: [RootName, string, IconName]) => {
    const on = at === k
    return (
      <Pressable key={k} role="tab" aria-selected={on} aria-label={l} dataSet={{ nav: k }} onPress={() => root(k)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 60, gap: 2 }}>
        <View style={{ width: 60, height: 32, alignItems: 'center', justifyContent: 'center' }}>
          {on && <View dataSet={{ tabblob: '1' }} style={{ position: 'absolute' }}><Svg width={60} height={34} viewBox="0 0 60 34"><Path d="M4 18 C2 5 16 -2 30 2 C42 5 58 2 58 16 C58 30 44 28 32 32 C18 36 6 31 4 18 Z" fill={c.tint} /></Svg></View>}
          <Icon name={i} size={22} color={c.ink} fill={on} />
        </View>
        <Txt v="meta" bold={on} numberOfLines={1} style={{ fontSize: 12, lineHeight: 16 }}>{l}</Txt>
      </Pressable>
    )
  }
  return (
    <Row role="tablist" style={{ borderTopWidth: 1, borderColor: c.line, backgroundColor: c.bg, paddingBottom: inset.bottom, paddingHorizontal: 4 }}>
      {MAIN.slice(0, 2).map(item)}
      <View style={{ flex: 1, alignItems: 'center' }}><Pressable role="button" aria-label="Nova ideia" onPress={newIdea} style={({ pressed }) => ({ width: 56, height: 56, marginTop: -14, borderRadius: 20, backgroundColor: PINK, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}><Icon name="plus" size={28} color={ON_PINK} /></Pressable></View>
      {MAIN.slice(2).map(item)}
    </Row>
  )
}
function SaveBanner() {
  const s = useStore((x) => x.save)
  if (s !== 'falha') return null
  return (
    <Row wrap role="alert" style={{ gap: 8, padding: 12, justifyContent: 'center' }}>
      <Txt v="meta" bold>Suas últimas mudanças ainda não foram salvas.</Txt>
      <Btn small label="Tentar de novo" onPress={flush} />
      <Btn small icon="copy" label="Copiar tudo" onPress={() => copy(get().posts.map((p) => `${p.title}\n${p.notes}`).join('\n\n---\n\n'), 'Copiado')} />
    </Row>
  )
}

/** Avisos no PC enquanto o programa está aberto: postagem em menos de 1 hora. */
const told = new Set<string>()
function remind() {
  const d = get()
  if (!desktop || !d.settings.onboarded) return
  for (const p of posts(d)) {
    if (p.stage === 'publicado' || !p.date || dayOf(p.date, d.settings.timezone) !== today()) continue
    const left = +new Date(p.date) - Date.now()
    const k = p.id + p.date
    if (left > 0 && left < 36e5 && !told.has(k)) { told.add(k); desktop.notify('Postagem em menos de 1 hora', p.title) }
  }
}

export function Shell() {
  const d = useData()
  const c = useColors()
  const wide = useWide()
  const inset = useSafeAreaInsets()
  const { at, capture: cap, searching } = useNav()
  const connected = useYt((s) => s.connected)
  const reducedNow = motionReduced(d.settings, useOsReduced())
  const [, tick] = useState(0)
  useEffect(() => {
    refreshStatus().catch(() => {}).finally(startCloud)
    // Versões novas: a pasta release do PC a cada 2 minutos (é só ler um arquivo), o GitHub a cada 6 horas.
    const found = (i?: Parameters<typeof announce>[0]) => announce(i, toast)
    const u = canUpdate ? setTimeout(() => checkUpdate().then((i) => { if (i) welcomeNewVersion(i.current, toast); found(i) }), 6000) : undefined
    const uu = canUpdate ? setInterval(() => checkUpdate().then(found), 6 * 3600e3) : undefined
    const ul = canUpdate ? setInterval(() => checkUpdate({ github: false }).then(found), 120e3) : undefined
    const focus = () => { if (canUpdate) checkUpdate({ github: false }).then(found) }
    if (web) addEventListener('focus', focus)
    const t = setInterval(() => { tick((n) => n + 1); remind(); if (stale()) sync(true) }, 60000)
    const s = AppState.addEventListener('change', (x) => { if (x !== 'active') flushNow(); else tick((n) => n + 1) })
    const b = BackHandler.addEventListener('hardwareBackPress', () => closeTop() || back())
    return () => { clearInterval(t); clearTimeout(u); clearInterval(uu); clearInterval(ul); if (web) removeEventListener('focus', focus); s.remove(); b.remove() }
  }, [])
  useEffect(() => installJuice(), [])
  // Ícone na cor de destaque (o Shell é recriado quando a cor muda).
  useEffect(() => { applyIcon(PINK, ACCENT === 'rosa') }, [])
  useEffect(() => { if (connected && stale()) sync(true) }, [connected])
  // Ponte com o AutoEdit: só no programa do PC (no celular e no navegador não faz nada)
  useEffect(() => startPonte({
    posts: () => (useStore.getState().ready ? get().posts : null),
    onChange: (cb) => useStore.subscribe((s, prev) => { if (s.d.posts !== prev.d.posts || s.ready !== prev.ready) cb() }),
    sugerir,
  }), [])
  // Atalho global (Windows): ideia digitada na janelinha chega aqui.
  useEffect(() => desktop?.onQuickCapture?.((text) => { const id = capture(text, ''); play('pop'); flyTo('ideias'); toast('Ideia salva pelo atalho', 'Abrir', () => openPost(id)) }), [])
  useEffect(() => { desktop?.setHotkey?.(d.settings.hotkey ?? 'Control+Alt+I').then((ok) => { if (!ok && d.settings.hotkey !== '') toast('Esse atalho já é usado por outro programa. Escolha outro em Ajustes.') }) }, [d.settings.hotkey])
  // Link de captura (Atalho do iPhone): ...?nova=texto salva a ideia e limpa o endereço.
  useEffect(() => {
    if (!web || desktop || typeof location === 'undefined') return
    const q = new URLSearchParams(location.search).get('nova')
    if (!q?.trim()) return
    history.replaceState(null, '', location.pathname + location.hash)
    const id = capture(q.trim(), '')
    toast('Ideia salva', 'Abrir', () => openPost(id))
  }, [])
  useEffect(() => {
    if (!web) return
    const key = (e: KeyboardEvent) => {
      if (!get().settings.onboarded) return
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); useNav.setState({ searching: true }) }
      else if (mod && /^[1-6]$/.test(e.key)) { e.preventDefault(); root((['hoje', 'ideias', 'postagens', 'calendario', 'numeros', 'ajustes'] as const)[+e.key - 1]) }
      else if (mod && e.key === 'Enter' && useNav.getState().capture) {
        e.preventDefault()
        const dr = get().ui.draft
        if (dr.text.trim()) { const id = capture(dr.text, dr.format); setUi('draft', { text: '', format: '' }); useNav.setState({ capture: false }); toast('Ideia salva', 'Abrir', () => openPost(id)) }
      } else if (e.key === 'Escape' && !e.isComposing && !reading.open) closeTop()
    }
    addEventListener('keydown', key, true)
    addEventListener('pagehide', flushNow)
    addEventListener('beforeunload', flushNow)
    return () => { removeEventListener('keydown', key, true); removeEventListener('pagehide', flushNow); removeEventListener('beforeunload', flushNow) }
  }, [])
  useEffect(() => {
    if (!web) return
    document.documentElement.style.colorScheme = c.dark ? 'dark' : 'light'
    document.documentElement.classList.toggle('reduz', reducedNow)
    document.documentElement.classList.toggle('meianoite', c.midnight)
    document.body.style.backgroundColor = c.bg
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', c.bg)
  }, [c.dark, c.bg, reducedNow])
  if (!d.settings.onboarded) return <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: inset.top, paddingBottom: inset.bottom }}><BoasVindas /><Overlays /></View>
  const Screen = SCREENS[at]
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: inset.top }}>
      <InkBackdrop kind={d.settings.backdrop} />
      <SaveBanner />
      <CloudBanner />
      <View style={{ flex: 1, flexDirection: 'row' }}>
        {wide && <Side />}
        <View style={{ flex: 1, minWidth: 0 }} role="main">
          {wide && <TopSearch />}
          <Screen key={at} />
        </View>
      </View>
      {!wide && <Tabs />}
      {at === 'hoje' && <MissionsDock bottom={wide ? 26 : 78 + inset.bottom} />}
      <PostSheet />
      <MergeSheet />
      <DupesSheet />
      <PendingSheet />
      {cap && <Captura />}
      {searching && <Busca />}
      <YoutubeSheet />
      <UpdateSheet />
      <JourneySheet />
      <BossSheet />
      <CampaignResultsHost />
      <Overlays />
      <LevelUpHost />
      <BadgeToastHost />
    </View>
  )
}
