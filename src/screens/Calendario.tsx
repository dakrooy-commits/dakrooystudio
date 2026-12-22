import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { addDays, addMonths, longDay, monthGrid, monthTitle, shortDay, toIso, WD, weekDays, weekStart } from '../lib/date'
import { plural } from '../lib/text'
import { openPost } from '../nav'
import { onDay, posts } from '../select'
import { addPost, setPost, setUi, today, useData } from '../store'
import { ON_PINK, PINK, useColors, useWide } from '../theme'
import { Btn, Chip, IconBtn, Page, Row, Section, Txt } from '../ui/base'
import { Icon } from '../ui/Icon'
import { Sheet } from '../ui/overlay'
import { PostCard } from '../ui/post'
import { WeekStrip } from './Hoje'
import { familyColor, familyId } from '../lib/familia'
import { Dot } from '../ui/familia'
import { DaySuggestions } from '../ui/constancia'

let remembered: string | undefined
export function Calendario() {
  const d = useData()
  const c = useColors()
  const wide = useWide()
  const t = today()
  const z = d.settings.timezone
  const [day, setD] = useState(remembered ?? t)
  const [plan, setPlan] = useState(false)
  // Família em destaque: os outros conteúdos ficam apagados no calendário.
  const [fam, setFam] = useState<string>()
  const set = (x: string) => { remembered = x; setD(x) }
  const month = d.ui.agenda.view === 'mes'
  const step = (n: number) => set(month ? addMonths(day, n) : addDays(day, n * 7))
  const ws = weekStart(day)
  const items = onDay(d, day)
  const free = posts(d).filter((p) => p.stage !== 'publicado' && !p.date)
  const at = toIso(day, '18:00', z)
  const Cell = ({ x }: { x: string }) => {
    const xs = onDay(d, x)
    const on = x === day
    const dim = month && x.slice(0, 7) !== day.slice(0, 7)
    const pubday = d.settings.days.includes(new Date(x + 'T00:00Z').getUTCDay())
    return (
      <Pressable role="button" aria-pressed={on} aria-label={`${longDay(x)}. ${plural(xs.length, 'postagem', 'postagens')}`} onPress={() => set(x)}
        style={({ hovered }: any) => ({ width: `${100 / 7}%`, minHeight: wide ? (month ? 108 : 200) : 60, padding: wide ? 8 : 4, gap: 4, borderTopWidth: 1, borderColor: c.line, backgroundColor: on ? c.sel : hovered ? c.soft : 'transparent', opacity: dim ? 0.55 : 1 })}>
        <Row style={{ gap: 4, justifyContent: wide ? 'flex-start' : 'center' }}>
          <View style={{ minWidth: 28, height: 28, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: x === t ? PINK : 'transparent' }}><Txt bold color={x === t ? ON_PINK : undefined}>{+x.slice(8)}</Txt></View>
          {wide && pubday && <Icon name="flag" size={14} color={c.sub} />}
        </Row>
        {wide ? xs.slice(0, month ? 3 : 6).map((p) => {
          const f = familyId(d, p)
          return (
            <Row key={p.id} style={{ gap: 4, opacity: fam && f !== fam ? 0.3 : 1, borderLeftWidth: f ? 3 : 0, borderColor: f ? familyColor(f) : 'transparent', paddingLeft: f ? 4 : 0 }}>
              <Icon name={p.stage === 'publicado' ? 'check' : 'play'} size={14} color={c.ink} /><Txt v="meta" bold={p.stage !== 'publicado'} numberOfLines={month ? 1 : 3} style={{ flex: 1 }}>{p.format === 'short' ? 'S · ' : p.format === 'longo' ? 'L · ' : ''}{p.title}</Txt>
            </Row>
          )
        }) : <Row style={{ justifyContent: 'center', gap: 2 }}>{xs.slice(0, 3).map((p) => { const f = familyId(d, p); return f ? <Dot key={p.id} color={familyColor(f)} size={7} /> : <Icon key={p.id} name="play" size={11} color={c.ink} fill={p.stage !== 'publicado'} /> })}</Row>}
      </Pressable>
    )
  }
  return (
    <Page k="calendario" max={1240}>
      <Row wrap style={{ justifyContent: 'space-between', gap: 8 }}>
        <Txt v="h1" role="heading">Calendário</Txt>
        <Row style={{ gap: 6 }}><Chip label="Semana" on={!month} onPress={() => setUi('agenda', { view: 'semana' })} /><Chip label="Mês" on={month} onPress={() => setUi('agenda', { view: 'mes' })} /></Row>
      </Row>
      <Row>
        <IconBtn icon="chevron-left" label="Anterior" onPress={() => step(-1)} />
        <Txt v="h3" style={{ minWidth: 180, textAlign: 'center' }}>{month ? monthTitle(day) : `${shortDay(ws)} a ${shortDay(addDays(ws, 6))}`}</Txt>
        <IconBtn icon="chevron-right" label="Próximo" onPress={() => step(1)} />
        {day !== t && <Btn small kind="ghost" label="Hoje" onPress={() => set(t)} />}
      </Row>
      {!month && !wide ? <WeekStrip selected={day} onPick={set} /> : (
        <View>
          <Row>{[1, 2, 3, 4, 5, 6, 0].map((x) => <Txt key={x} v="meta" sub style={{ width: `${100 / 7}%`, textAlign: wide ? 'left' : 'center', paddingHorizontal: wide ? 8 : 0 }}>{WD[x]}</Txt>)}</Row>
          <Row wrap style={{ alignItems: 'stretch' }}>{(month ? monthGrid(day) : weekDays(day)).map((x) => <Cell key={x} x={x} />)}</Row>
        </View>
      )}
      <View style={{ maxWidth: 720 }}>
        <Section title={longDay(day).replace(/^./, (x) => x.toUpperCase())} right={<Btn small icon="plus" label="Planejar neste dia" onPress={() => setPlan(true)} />}>
          {items.length ? <View style={{ gap: 8 }}>
            <Row wrap style={{ gap: 6 }}>{[...new Set(items.map((p) => familyId(d, p)).filter((x): x is string => !!x))].map((f) => (
              <Chip key={f} icon="layers" label={fam === f ? 'Mostrar tudo' : `Destacar família: ${d.posts.find((x) => x.id === f)?.title ?? ''}`} on={fam === f} onPress={() => setFam(fam === f ? undefined : f)} />
            ))}</Row>
            {items.map((p) => <PostCard key={p.id} p={p} row />)}</View> : <View style={{ gap: 12 }}><Txt sub>{d.settings.days.includes(new Date(day + 'T00:00Z').getUTCDay()) ? 'Dia de postar, ainda sem nada marcado.' : 'Nada marcado.'}</Txt>{day >= t && <DaySuggestions day={day} />}</View>}
        </Section>
      </View>
      {plan && (
        <Sheet title={`Planejar para ${shortDay(day, t)}, 18h`} onClose={() => setPlan(false)}>
          <Btn kind="pink" icon="plus" label="Nova postagem neste dia" onPress={() => { setPlan(false); openPost(addPost({ stage: 'fazendo', date: at })) }} />
          {free.length > 0 && <Txt v="meta" bold>Ou escolha uma sem data</Txt>}
          {free.map((p) => <Btn key={p.id} label={p.title || 'Sem título'} onPress={() => { setPlan(false); setPost(p.id, { date: at }) }} />)}
          <Txt v="meta" sub>Dá para mudar o horário depois, na postagem.</Txt>
        </Sheet>
      )}
    </Page>
  )
}
