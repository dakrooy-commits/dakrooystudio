import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { dayOf, longDay, WD, weekDays, when } from '../lib/date'
import { FORMAT } from '../lib/labels'
import { plural } from '../lib/text'
import { useYt } from '../lib/youtube'
import { PendingCard } from '../ui/duplicadas'
import { EstoqueCard, OportunidadeCard, RecapCard, RitmoCard } from '../ui/constancia'
import { openPost, root, useNav } from '../nav'
import { focus, isLate, onDay, posts, weekPublished } from '../select'
import { setStage, today, useData } from '../store'
import { ON_PINK, PINK, useColors, useWide } from '../theme'
import type { Format } from '../types'
import { AeHoje } from '../ui/autoedit'
import { Avatar, F, IconBtn, Link, Page, Row, Section, Txt } from '../ui/base'
import { Icon } from '../ui/Icon'
import { PosterArt } from '../ui/Mascot'
import { JourneyCard } from '../ui/jornada'
import { CampaignCard, MissionsCard } from '../ui/missoes'
import { BossCard } from '../ui/conquistas'
import { missions } from '../lib/missoes'
import { gameOn } from '../lib/jornada'
import { Sheet, toast } from '../ui/overlay'
import { compact, PostCard } from '../ui/post'

function Poster() {
  const d = useData()
  const wide = useWide()
  const f = focus(d)
  const z = d.settings.timezone
  const [size, setSize] = useState({ w: 0, h: 0 })
  const c = (() => {
    if (f.kind === 'first') return { head: 'Qual é a próxima?', title: 'Seu banco de ideias está vazio.', meta: '', cta: 'Salvar primeira ideia', run: () => useNav.setState({ capture: true }) }
    if (f.kind === 'clear') return { head: 'Tudo em dia', title: 'Nada em andamento agora.', meta: '', cta: 'Ver ideias', run: () => root('ideias') }
    const p = f.post
    const meta = [p.format && FORMAT[p.format]].filter(Boolean).join(', ')
    if (f.kind === 'late') return {
      head: 'Já saiu?', title: p.title, meta: `${meta ? meta + ', ' : ''}era para ${when(p.date!, z)}`, cta: 'Marcar como publicado',
      run: () => { setStage(p.id, 'publicado'); toast('Marcado como publicado', 'Abrir', () => openPost(p.id)) },
    }
    if (f.kind === 'next') return { head: `Sai ${when(p.date!, z)}`, title: p.title, meta, cta: 'Abrir postagem', run: () => openPost(p.id) }
    return { head: 'Em andamento', title: p.title, meta: meta || 'Sem data', cta: 'Marcar data', run: () => openPost(p.id) }
  })()
  const mm = gameOn(d) && d.journey.introAt && 'post' in f ? missions(d, today()).main : undefined
  const face = size.w ? Math.min(size.w * 0.42, (size.h + 26) / 0.88, wide ? 310 : 150) : 0
  const long = c.head.length > 22
  return (
    <View style={{ marginTop: 30, marginBottom: 22 }}>
      <View onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ minHeight: wide ? 236 : 184, backgroundColor: size.w ? undefined : PINK, borderRadius: 24 }}>
        {size.w > 0 && <PosterArt w={size.w} h={size.h} face={face} mood={f.kind === 'first' ? 'ideia' : f.kind === 'clear' ? 'festa' : 'foco'} />}
        <View style={{ width: '64%', padding: wide ? 28 : 18, paddingBottom: wide ? 48 : 40, gap: 6, flex: 1 }}>
          {mm && <View style={{ alignSelf: 'flex-start', flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: '#2B282F' }}>
            <Txt v="meta" bold color="#FFFFFF" numberOfLines={1} style={{ flexShrink: 1 }}>{wide ? `Missão principal: ${mm.title.split(' “')[0].toLowerCase()}` : 'Missão principal'}</Txt>{mm.xp ? <Txt v="meta" bold color={PINK} numberOfLines={1} style={{ fontFamily: F.p, fontSize: 14, flexShrink: 0 }}>+{mm.xp} XP</Txt> : null}
          </View>}
          <Txt v="poster" role="heading" aria-level={1} color={ON_PINK} numberOfLines={long ? 3 : 2} style={{ fontSize: long ? (wide ? 36 : 30) : wide ? 48 : 38, lineHeight: long ? (wide ? 38 : 32) : wide ? 48 : 38 }}>{c.head}</Txt>
          <Txt bold color={ON_PINK} numberOfLines={2}>{c.title}</Txt>
          {c.meta ? <Txt v="meta" color={ON_PINK}>{c.meta}</Txt> : null}
          <Pressable role="button" onPress={c.run} style={({ pressed }) => ({ alignSelf: 'flex-start', marginTop: 6, minHeight: 44, borderRadius: 12, paddingHorizontal: wide ? 16 : 12, paddingVertical: 10, justifyContent: 'center', backgroundColor: '#2B282F', opacity: pressed ? 0.8 : 1 })}>
            <Txt bold color="#FFFFFF" numberOfLines={1}>{c.cta}</Txt>
          </Pressable>
        </View>
      </View>
    </View>
  )
}

export function WeekStrip({ selected, onPick }: { selected?: string; onPick: (d: string) => void }) {
  const d = useData()
  const c = useColors()
  const t = today()
  return (
    <Row style={{ gap: 4 }}>
      {weekDays(selected ?? t).map((x) => {
        const xs = onDay(d, x)
        const on = x === (selected ?? t)
        return (
          <Pressable key={x} role="button" aria-label={`${longDay(x)}. ${plural(xs.length, 'postagem', 'postagens')}`} onPress={() => onPick(x)}
            style={({ hovered }: any) => ({ flex: 1, alignItems: 'center', minHeight: 84, paddingVertical: 8, borderRadius: 16, gap: 2, backgroundColor: on ? c.sel : hovered ? c.soft : 'transparent' })}>
            <Txt v="meta" sub>{WD[new Date(x + 'T00:00Z').getUTCDay()]}</Txt>
            <Txt v="h3">{+x.slice(8)}</Txt>
            <Row style={{ gap: 3, height: 16 }}>
              {xs.slice(0, 3).map((p) => <Icon key={p.id} name={p.stage === 'publicado' ? 'check' : 'play'} size={13} color={p.stage === 'publicado' ? c.sub : c.ink} fill={p.stage !== 'publicado'} />)}
            </Row>
          </Pressable>
        )
      })}
    </Row>
  )
}

export function Hoje() {
  const d = useData()
  const c = useColors()
  const wide = useWide()
  const z = d.settings.timezone
  const yt = useYt((s) => s.connected)
  const open = posts(d).filter((p) => p.stage !== 'publicado')
  const late = open.filter(isLate)
  const next = open.filter((p) => p.date && !isLate(p)).sort((a, b) => a.date!.localeCompare(b.date!)).slice(0, 6)
  const loose = open.filter((p) => !p.date)
  const days = d.youtube.daily
  const lists = (
    <>
      {late.length > 0 && <Section title="Atrasados"><View style={{ gap: 8 }}>{late.map((p) => <PostCard key={p.id} p={p} row />)}</View></Section>}
      <Section title="Próximos" right={<Link label="Ver calendário" onPress={() => root('calendario')} />}>
        {next.length ? <View style={{ gap: 8 }}>{next.map((p) => <PostCard key={p.id} p={p} row />)}</View> : <Txt sub>Nenhuma postagem com data marcada.</Txt>}
      </Section>
      {loose.length > 0 && <Section title="Sem data"><View style={{ gap: 8 }}>{loose.slice(0, 6).map((p) => <PostCard key={p.id} p={p} row />)}</View></Section>}
    </>
  )
  const week = (
    <Section title="Sua semana">
      <WeekStrip onPick={() => root('calendario')} />
      <View style={{ gap: 8, marginTop: 8 }}>
        <RitmoCard />
        <EstoqueCard />
        <OportunidadeCard />
        {yt && days.length > 0 && (
          <Pressable role="link" onPress={() => root('numeros')} style={({ hovered }: any) => ({ padding: 12, borderRadius: 16, borderWidth: 1, borderColor: c.line, backgroundColor: hovered ? c.soft : 'transparent' })}>
            <Txt v="meta" sub>Últimos 28 dias no YouTube</Txt>
            <Txt bold>{compact(days.reduce((s, x) => s + x.views, 0))} visualizações, {days.reduce((s, x) => s + x.subs, 0) >= 0 ? '+' : ''}{nf0(days.reduce((s, x) => s + x.subs, 0))} inscritos</Txt>
          </Pressable>
        )}
        <RecapCard />
        <AeHoje />
      </View>
    </Section>
  )
  return (
    <Page k="hoje" max={1080}>
      <Row style={{ gap: 12 }}>
        {!wide && <Pressable role="button" aria-label="Mais telas" onPress={() => root('mais')} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}><Avatar id={d.settings.avatarId} name={d.settings.channel} size={40} /></Pressable>}
        <Txt v={wide ? 'h1' : 'h3'} style={{ flex: 1 }}>{longDay(today()).replace(/^./, (x) => x.toUpperCase())}</Txt>
        {!wide && <IconBtn icon="search" label="Buscar" onPress={() => useNav.setState({ searching: true })} />}
      </Row>
      <JourneyCard />
      <PendingCard />
      <Poster />
      <MissionsCard />
      <Row wrap style={{ gap: 12, alignItems: 'stretch' }}><CampaignCard /><BossCard /></Row>
      {d.posts.some((p) => p.pinned) && <Section title="Fixadas"><View style={{ gap: 8 }}>{d.posts.filter((p) => p.pinned).map((p) => <PostCard key={p.id} p={p} row />)}</View></Section>}
      {wide ? <Row style={{ alignItems: 'flex-start', gap: 48 }}><View style={{ flex: 1.2, gap: 20 }}>{lists}</View><View style={{ flex: 1 }}>{week}</View></Row> : <>{week}{lists}</>}
    </Page>
  )
}
const nf0 = (n: number) => n.toLocaleString('pt-BR')
