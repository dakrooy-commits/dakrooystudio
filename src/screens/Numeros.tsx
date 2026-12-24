import { useEffect, useRef, useState } from 'react'
import { reduced } from '../ui/juice'
import { Image, Pressable, View } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import { addDays, dayOf, shortDay, when } from '../lib/date'
import { subs28, views28, viewsOf } from '../lib/visualizacoes'
import { FORMAT } from '../lib/labels'
import { useYt, ytAvailable } from '../lib/youtube'
import { openPost, useNav } from '../nav'
import { sync } from '../sync'
import { ReuseSection } from '../ui/constancia'
import { ExperimentsSection, FamiliesSection, InsightsSection, OutliersSection, ThemesSection } from '../ui/analise'
import { openYoutube } from './Outros'
import { useData } from '../store'
import { PINK, useColors, useWide, web } from '../theme'
import type { Post } from '../types'
import { Btn, Chip, Empty, F, InfoHead, Link, Page, Row, Tag, Txt } from '../ui/base'
import { Icon, type IconName } from '../ui/Icon'
import { compact, nf } from '../ui/post'

const ago = (iso: string) => { const m = Math.round((Date.now() - +new Date(iso)) / 6e4); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} dias` }
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : undefined }

/**
 * Visualizações por dia. Linha cheia = dias fechados pelo YouTube. Se tem visualização que ainda não entrou
 * nos dias fechados, uma linha tracejada leva até "hoje" com a média por dia desse período.
 */
function Chart({ days, h = 140, pending = 0, gap = 0 }: { days: { day: string; views: number }[]; h?: number; pending?: number; gap?: number }) {
  const c = useColors()
  const [w, setW] = useState(0)
  const tail = pending > 0 && gap > 0 ? pending / gap : 0
  const n = days.length + (tail ? gap : 0)
  const max = Math.max(...days.map((x) => x.views), tail, 1)
  const X = (i: number) => 8 + (i / Math.max(1, n - 1)) * (w - 16)
  const Y = (v: number) => h - 8 - (v / max) * (h - 28)
  const P = days.map((x, i) => [X(i), Y(x.views)])
  const best = days.reduce((a, b) => (b.views > a.views ? b : a), days[0])
  const line = 'M' + P.map((p) => p.join(' ')).join(' L')
  const end = tail ? [X(n - 1), Y(tail)] : P.at(-1)!
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={`Visualizações por dia. Maior dia fechado: ${best.views} em ${shortDay(best.day)}${tail ? `. Dias ainda não fechados: cerca de ${Math.round(tail)} por dia` : ''}`} style={{ gap: 4 }}>
      {w > 0 && <Svg width={w} height={h}>
        <Path d={`${line} L${P.at(-1)![0]} ${h} L${P[0][0]} ${h} Z`} fill={PINK} opacity={0.1} />
        <Path d={line} stroke={PINK} strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        {tail ? <>
          <Path d={`M${P.at(-1)![0]} ${P.at(-1)![1]} L${end[0]} ${end[1]} L${end[0]} ${h} L${P.at(-1)![0]} ${h} Z`} fill={PINK} opacity={0.05} />
          <Path d={`M${P.at(-1)![0]} ${P.at(-1)![1]} L${end[0]} ${end[1]}`} stroke={PINK} strokeWidth={3} strokeDasharray="2 7" strokeLinecap="round" fill="none" />
        </> : null}
        <Circle cx={end[0]} cy={end[1]} r={5} fill={PINK} />
      </Svg>}
      <Row style={{ justifyContent: 'space-between' }}><Txt v="meta" sub>{shortDay(days[0].day)}</Txt><Txt v="meta" sub>{tail ? 'hoje' : shortDay(days.at(-1)!.day)}</Txt></Row>
    </View>
  )
}

/** Número que sobe contando até o valor (some com Reduzir animações). */
function CountUp({ n, fmt, big }: { n: number; fmt: (x: number) => string; big?: boolean }) {
  const [v, setV] = useState(() => (web && !reduced() ? 0 : n))
  const from = useRef(v)
  useEffect(() => {
    if (!web || reduced()) { setV(n); return }
    const a = from.current, t0 = performance.now(), dur = 900
    let raf = 0
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur)
      const e = 1 - (1 - k) ** 4
      const x = a + (n - a) * e
      setV(k < 1 ? x : n); from.current = x
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [n])
  return <Txt v="h1" dataSet={{ count: '1' }} style={[{ fontVariant: ['tabular-nums'] }, big ? { fontSize: 44, lineHeight: 48 } : null]}>{fmt(Math.round(v))}</Txt>
}

type Tab = 'resumo' | 'videos' | 'analises'
let lastTab: Tab = 'resumo'

export function Numeros() {
  const d = useData()
  const c = useColors()
  const wide = useWide()
  const { connected, busy } = useYt()
  const [fmt, setFmt] = useState<'short' | 'longo' | ''>('')
  const [per, setPer] = useState<'28' | '90' | ''>('')
  const [tab, setTabState] = useState<Tab>(lastTab)
  const setTab = (t: Tab) => { lastTab = t; setTabState(t) }
  const y = d.youtube
  if (!ytAvailable) return <Page k="numeros"><Txt v="h1" role="heading">Números</Txt><Empty title="Os números do YouTube ficam no programa do PC" body="Conecte o seu canal no OrchidStudio para Windows, em Ajustes." /></Page>
  if (!connected) return (
    <Page k="numeros"><Txt v="h1" role="heading">Números</Txt>
      <Empty title="Conecte o seu canal" body="O app passa a marcar sozinho o que foi publicado e mostra visualizações, retenção e inscritos de cada vídeo." cta="Conectar o YouTube" onPress={() => openYoutube()} />
      {y.error && <Txt sub style={{ textAlign: 'center' }}>{y.error}</Txt>}
    </Page>
  )
  const days = y.daily
  const sum = (k: 'views' | 'subs' | 'minutes') => days.reduce((s, x) => s + x[k], 0)
  const since = per ? Date.now() - +per * 864e5 : 0
  const all = d.posts.filter((p): p is Post & { yt: NonNullable<Post['yt']> } => !!p.yt && p.stage === 'publicado')
  const vids = all.filter((p) => (!fmt || p.format === fmt) && (!since || (!!p.date && +new Date(p.date) >= since))).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  const med = median(vids.map(viewsOf))
  const top = [...all].filter((p) => !!p.date && +new Date(p.date) >= Date.now() - 90 * 864e5).sort((a, b) => viewsOf(b) - viewsOf(a)).slice(0, 3)
  const card = { padding: 18, borderRadius: 20, borderWidth: 1, borderColor: c.dark ? '#ffffff1a' : c.line, backgroundColor: c.raised }
  const t = dayOf(new Date().toISOString(), d.settings.timezone)
  const w28 = views28(d, t)
  const s28 = subs28(d, t)
  const small: [string, number, (x: number) => string, IconName][] = [
    ['Inscritos no canal', y.channel?.subs ?? 0, compact, 'users'],
    ['Inscritos ganhos em 28 dias', s28.total, (x) => (x >= 0 ? '+' : '') + nf(x), 'trending-up'],
    ['Horas assistidas em 28 dias', Math.round(sum('minutes') / 60), compact, 'clock'],
  ]
  const Row1 = ({ p, i }: { p: (typeof all)[number]; i: number }) => (
    <Pressable role="button" aria-label={`Abrir ${p.title}`} onPress={() => openPost(p.id)} style={({ hovered }: any) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingHorizontal: 8, marginHorizontal: -8, borderRadius: 12, backgroundColor: hovered ? c.soft : 'transparent' })}>
      <Txt bold style={{ width: 18, fontFamily: F.p, fontSize: 20, color: i === 0 ? c.link : c.sub }}>{i + 1}</Txt>
      <Image source={{ uri: p.yt.thumb }} style={{ width: 72, aspectRatio: 16 / 9, borderRadius: 8, backgroundColor: c.sel }} accessibilityLabel="" />
      <View style={{ flex: 1 }}><Txt v="meta" bold numberOfLines={1}>{p.title}</Txt><Txt v="meta" sub>{p.format ? FORMAT[p.format] : ''}</Txt></View>
      <Txt bold style={{ fontVariant: ['tabular-nums'] }}>{compact(viewsOf(p))}</Txt>
    </Pressable>
  )
  return (
    <Page k="numeros" max={1080}>
      <Row wrap style={{ gap: 12, justifyContent: 'space-between' }}>
        <Row style={{ gap: 12, flexShrink: 1 }}>
          {y.channel?.thumb ? <Image source={{ uri: y.channel.thumb }} style={{ width: 48, height: 48, borderRadius: 24 }} accessibilityLabel="" /> : null}
          <View style={{ flexShrink: 1 }}><Txt v="h1" role="heading" numberOfLines={1}>{y.channel?.title ?? 'Números'}</Txt><Txt v="meta" sub>{busy ? 'Atualizando…' : y.syncedAt ? `Atualizado ${ago(y.syncedAt)}` : 'Ainda não atualizado'}</Txt></View>
        </Row>
        <Btn small icon="rotate-ccw" label={busy ? 'Atualizando' : 'Atualizar'} disabled={!!busy} onPress={() => sync(false)} />
      </Row>
      {(y.error || y.warning) && <View role="alert" style={{ padding: 12, borderRadius: 12, backgroundColor: c.sel }}><Tag icon="triangle-alert" strong label={(y.error ?? y.warning)!} /></View>}
      <Row role="tablist" aria-label="Partes dos números" style={{ gap: 4, padding: 4, borderRadius: 16, backgroundColor: c.soft, alignSelf: wide ? 'flex-start' : 'stretch' }}>
        {([['resumo', 'Resumo'], ['videos', 'Vídeos'], ['analises', 'Análises']] as [Tab, string][]).map(([k, l]) => (
          <Pressable key={k} role="tab" aria-selected={tab === k} onPress={() => setTab(k)}
            style={({ hovered }: any) => ({ flex: wide ? undefined : 1, minHeight: 40, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: tab === k ? c.raised : hovered ? c.bg : 'transparent', shadowColor: '#000', shadowOpacity: tab === k ? 0.08 : 0, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } })}>
            <Txt bold={tab === k} color={tab === k ? c.ink : c.sub}>{l}</Txt>
          </Pressable>
        ))}
      </Row>

      {tab === 'resumo' && <View key="resumo" dataSet={{ aba: 'resumo' }} style={{ gap: 20 }}>
        <Row wrap style={{ gap: 12, alignItems: 'stretch' }}>
          <View dataSet={{ card: '1' }} style={{ ...card, flexGrow: 2, flexBasis: wide ? 420 : 300, gap: 6 }}>
            <Txt v="meta" sub>Visualizações em 28 dias</Txt>
            <CountUp n={w28.total} fmt={compact} big />
            {w28.pending > 0 && <Txt v="meta" sub>{compact(w28.pending)} {w28.pending === 1 ? 'é' : 'são'} dos últimos dias, que o YouTube ainda está fechando</Txt>}
            {days.length > 1 && <Chart days={days.filter((x) => x.day >= addDays(t, -27))} h={wide ? 120 : 96} pending={w28.pending} gap={w28.gap} />}
          </View>
          <View style={{ flexGrow: 1, flexBasis: wide ? 220 : 300, gap: 12 }}>
            {small.map(([l, n, f, ic]) => (
              <View key={l} dataSet={{ card: '1' }} style={{ ...card, flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.sel, alignItems: 'center', justifyContent: 'center' }}><Icon name={ic} size={17} color={c.link} /></View>
                <View style={{ flex: 1 }}><CountUp n={n} fmt={f} /><Txt v="meta" sub numberOfLines={1}>{l}</Txt></View>
              </View>
            ))}
          </View>
        </Row>
        <InsightsSection max={3} />
        {top.length > 0 && <View style={{ gap: 4 }}>
          <InfoHead t="Melhores dos últimos 90 dias" right={<Link label="Ver todos" onPress={() => setTab('videos')} />} />
          {top.map((p, i) => <Row1 key={p.id} p={p} i={i} />)}
        </View>}
        {days.length > 1 && <Txt v="meta" sub>O YouTube fecha cada dia com 2 ou 3 dias de atraso. Enquanto isso, o app soma o que cada vídeo ganhou (o trecho tracejado). Horas assistidas contam só os dias fechados.</Txt>}
      </View>}

      {tab === 'videos' && <View key="videos" dataSet={{ aba: 'videos' }} style={{ gap: 14 }}>
        <Row wrap style={{ gap: 6 }} role="group" aria-label="Filtros">
          {[['', 'Todos'], ['short', 'Shorts'], ['longo', 'Longos']].map(([k, l]) => <Chip key={k} label={l} on={fmt === k} onPress={() => setFmt(k as any)} />)}
          <View style={{ width: 8 }} />
          {[['28', '28 dias'], ['90', '90 dias'], ['', 'Tudo']].map(([k, l]) => <Chip key={'p' + k} label={l} on={per === k} onPress={() => setPer(k as any)} />)}
        </Row>
        {med != null && fmt && <Txt v="meta" sub>Mediana dos {fmt === 'short' ? 'Shorts' : 'longos'}: {compact(med)} visualizações</Txt>}
        <View>
          {wide && <Row style={{ gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderColor: c.line }}><Txt v="meta" sub style={{ flex: 1 }}>Vídeo</Txt>{['Visualizações', 'Assistido', 'Inscritos'].map((h) => <Txt key={h} v="meta" sub style={{ width: 110, textAlign: 'right' }}>{h}</Txt>)}</Row>}
          {vids.map((p) => {
            const v = viewsOf(p)
            const above = med != null && fmt ? v >= med : undefined
            return (
              <Pressable key={p.id} role="button" aria-label={`Abrir ${p.title}`} onPress={() => openPost(p.id)} style={({ hovered }: any) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: c.line, backgroundColor: hovered ? c.soft : 'transparent' })}>
                <Image source={{ uri: p.yt.thumb }} style={{ width: wide ? 96 : 72, aspectRatio: 16 / 9, borderRadius: 8, backgroundColor: c.sel }} accessibilityLabel="" />
                <View style={{ flex: 1, gap: 2 }}><Txt v="meta" bold numberOfLines={2}>{p.title}</Txt><Txt v="meta" sub>{[p.format && FORMAT[p.format], p.date && when(p.date, d.settings.timezone)].filter(Boolean).join(', ')}</Txt>
                  {!wide && <Txt v="meta">{compact(v)} visualizações{p.stats ? `, ${nf(p.stats.avgPct)}% assistido` : ''}</Txt>}</View>
                {wide && <>
                  <Txt bold={above} style={{ width: 110, textAlign: 'right' }}>{compact(v)}</Txt>
                  <Txt style={{ width: 110, textAlign: 'right' }}>{p.stats ? `${nf(p.stats.avgPct)}%` : '—'}</Txt>
                  <Txt style={{ width: 110, textAlign: 'right' }}>{p.stats ? (p.stats.subs >= 0 ? '+' : '') + nf(p.stats.subs) : '—'}</Txt>
                </>}
              </Pressable>
            )
          })}
          {!vids.length && <Txt sub>Nenhum vídeo publicado {fmt || per ? 'com esses filtros' : 'ainda'}.</Txt>}
        </View>
      </View>}

      {tab === 'analises' && <View key="analises" dataSet={{ aba: 'analises' }} style={{ gap: 26 }}>
        <Row wrap style={{ gap: 6 }} role="group" aria-label="Formato">
          {[['', 'Todos'], ['short', 'Shorts'], ['longo', 'Longos']].map(([k, l]) => <Chip key={k} label={l} on={fmt === k} onPress={() => setFmt(k as any)} />)}
        </Row>
        <OutliersSection fmt={fmt} />
        <FamiliesSection />
        <ThemesSection fmt={fmt} />
        <ReuseSection />
        <ExperimentsSection />
      </View>}
    </Page>
  )
}
