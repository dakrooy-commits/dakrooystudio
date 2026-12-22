import { useEffect, useRef, useState } from 'react'
import { reduced } from '../ui/juice'
import { Image, Pressable, View } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import { shortDay, when } from '../lib/date'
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
import { Btn, Chip, Empty, Page, Row, Section, Tag, Txt } from '../ui/base'
import { compact, nf } from '../ui/post'

const ago = (iso: string) => { const m = Math.round((Date.now() - +new Date(iso)) / 6e4); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} dias` }
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : undefined }

function Chart({ days }: { days: { day: string; views: number }[] }) {
  const c = useColors()
  const [w, setW] = useState(0)
  const max = Math.max(...days.map((x) => x.views), 1)
  const P = days.map((x, i) => [8 + (i / Math.max(1, days.length - 1)) * (w - 16), 132 - (x.views / max) * 112])
  const best = days.reduce((a, b) => (b.views > a.views ? b : a), days[0])
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={`Visualizações por dia nos últimos 28 dias. Maior dia: ${best.views} em ${shortDay(best.day)}`} style={{ gap: 4 }}>
      {w > 0 && <Svg width={w} height={140}><Path d={`M0 132 H${w}`} stroke={c.line} /><Path d={'M' + P.map((p) => p.join(' ')).join(' L')} stroke={PINK} strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />{P.length > 0 && <Circle cx={P.at(-1)![0]} cy={P.at(-1)![1]} r={5} fill={PINK} />}</Svg>}
      <Row style={{ justifyContent: 'space-between' }}><Txt v="meta" sub>{shortDay(days[0].day)}</Txt><Txt v="meta" sub>Maior dia: {compact(best.views)} em {shortDay(best.day)}</Txt><Txt v="meta" sub>{shortDay(days.at(-1)!.day)}</Txt></Row>
    </View>
  )
}

/** Número que sobe contando até o valor (some com Reduzir animações). */
function CountUp({ n, fmt }: { n: number; fmt: (x: number) => string }) {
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
  return <Txt v="h1" dataSet={{ count: '1' }} style={{ fontVariant: ['tabular-nums'] }}>{fmt(Math.round(v))}</Txt>
}

export function Numeros() {
  const d = useData()
  const c = useColors()
  const wide = useWide()
  const { connected, busy } = useYt()
  const [fmt, setFmt] = useState<'short' | 'longo' | ''>('')
  const [per, setPer] = useState<'28' | '90' | ''>('')
  const y = d.youtube
  if (!ytAvailable) return <Page k="numeros"><Txt v="h1" role="heading">Números</Txt><Empty title="Os números do YouTube ficam no programa do PC" body="Conecte o seu canal no Estúdio do canal para Windows, em Ajustes." /></Page>
  if (!connected) return (
    <Page k="numeros"><Txt v="h1" role="heading">Números</Txt>
      <Empty title="Conecte o seu canal" body="O app passa a marcar sozinho o que foi publicado e mostra visualizações, retenção e inscritos de cada vídeo." cta="Conectar o YouTube" onPress={() => openYoutube()} />
      {y.error && <Txt sub style={{ textAlign: 'center' }}>{y.error}</Txt>}
    </Page>
  )
  const days = y.daily
  const sum = (k: 'views' | 'subs' | 'minutes') => days.reduce((s, x) => s + x[k], 0)
  const since = per ? Date.now() - +per * 864e5 : 0
  const vids = d.posts.filter((p): p is Post & { yt: NonNullable<Post['yt']> } => !!p.yt && p.stage === 'publicado' && (!fmt || p.format === fmt) && (!since || (!!p.date && +new Date(p.date) >= since)))
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  const med = median(vids.map((p) => p.stats?.views ?? p.yt.views))
  const tiles: [string, number, (x: number) => string][] = [
    ['Inscritos no canal', y.channel?.subs ?? 0, compact],
    ['Visualizações em 28 dias', sum('views'), compact],
    ['Inscritos ganhos em 28 dias', sum('subs'), (x) => (x >= 0 ? '+' : '') + nf(x)],
    ['Horas assistidas em 28 dias', Math.round(sum('minutes') / 60), compact],
  ]
  return (
    <Page k="numeros" max={1080}>
      <Row wrap style={{ gap: 12, justifyContent: 'space-between' }}>
        <Row style={{ gap: 12, flexShrink: 1 }}>
          {y.channel?.thumb ? <Image source={{ uri: y.channel.thumb }} style={{ width: 48, height: 48, borderRadius: 24 }} accessibilityLabel="" /> : null}
          <View style={{ flexShrink: 1 }}><Txt v="h1" role="heading" numberOfLines={1}>{y.channel?.title ?? 'Números'}</Txt><Txt v="meta" sub>{busy ? 'Atualizando…' : y.syncedAt ? `Atualizado ${ago(y.syncedAt)}` : 'Ainda não atualizado'}</Txt></View>
        </Row>
        <Btn icon="rotate-ccw" label={busy ? 'Atualizando' : 'Atualizar'} disabled={!!busy} onPress={() => sync(false)} />
      </Row>
      {(y.error || y.warning) && <View role="alert" style={{ padding: 12, borderRadius: 12, backgroundColor: c.sel }}><Tag icon="triangle-alert" strong label={(y.error ?? y.warning)!} /></View>}
      <Row wrap style={{ gap: 8 }}>
        {tiles.map(([l, n, f]) => <View key={l} dataSet={{ card: '1' }} style={{ flexGrow: 1, flexBasis: wide ? 200 : 150, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: c.line }}><CountUp n={n} fmt={f} /><Txt v="meta" sub>{l}</Txt></View>)}
      </Row>
      <InsightsSection />
      <Row wrap style={{ gap: 6 }} role="group" aria-label="Filtros">
        {[['', 'Todos'], ['short', 'Shorts'], ['longo', 'Longos']].map(([k, l]) => <Chip key={k} label={l} on={fmt === k} onPress={() => setFmt(k as any)} />)}
        <View style={{ width: 8 }} />
        {[['28', '28 dias'], ['90', '90 dias'], ['', 'Tudo']].map(([k, l]) => <Chip key={'p' + k} label={l} on={per === k} onPress={() => setPer(k as any)} />)}
      </Row>
      <OutliersSection fmt={fmt} />
      <FamiliesSection />
      <ThemesSection fmt={fmt} />
      <ReuseSection />
      <Section title="Seus vídeos">
        {med != null && fmt && <Txt v="meta" sub>Mediana dos {fmt === 'short' ? 'Shorts' : 'longos'}: {compact(med)} visualizações</Txt>}
        <View>
          {wide && <Row style={{ gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderColor: c.line }}><Txt v="meta" sub style={{ flex: 1 }}>Vídeo</Txt>{['Visualizações', 'Assistido', 'Inscritos'].map((h) => <Txt key={h} v="meta" sub style={{ width: 110, textAlign: 'right' }}>{h}</Txt>)}</Row>}
          {vids.map((p) => {
            const v = p.stats?.views ?? p.yt.views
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
      </Section>
      <ExperimentsSection />
      {days.length > 1 && <Section title="Visualizações por dia"><Chart days={days} /><Txt v="meta" sub>O YouTube costuma fechar os números de um dia só depois de 2 ou 3 dias.</Txt></Section>}
    </Page>
  )
}
