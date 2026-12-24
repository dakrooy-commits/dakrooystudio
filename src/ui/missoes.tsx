/** Missões de hoje, campanha atual e a parte de campanha da ficha do vídeo longo (com a tela de resultados). */
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { create } from 'zustand'
import { campaign, isCampaign, results, type Campaign } from '../lib/campanha'
import { gameOn, LABEL, stepLabel } from '../lib/jornada'
import { currentCampaign, missions, type Mission } from '../lib/missoes'
import { play } from '../lib/som'
import { useNav } from '../nav'
import { openPost } from '../nav'
import { closeCampaign, dismissMission, setDayDone, setPlanned, today, useData } from '../store'
import { ON_PINK, PINK, useColors, useWide } from '../theme'
import type { Data, JEvent, Post } from '../types'
import { continuation } from './acoes'
import { Btn, Card, Cover, F, IconBtn, Row, Txt } from './base'
import { FillSheet } from './constancia'
import { Icon } from './Icon'
import { useJourneyUi } from './jornada'
import { rain } from './juice'
import { Sheet, toast } from './overlay'
import { compact, nf } from './post'
import { InkBlock, inkOf, LiquidBar } from './tinta'

const PHASES: [Campaign['phase'], string][] = [['producao', 'Produção'], ['distribuicao', 'Distribuição'], ['resultados', 'Resultados']]

export function XpPill({ xp, done }: { xp: number; done?: boolean }) {
  const c = useColors()
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: done ? c.sel : inkOf(c.dark) }}>
      <Txt v="meta" bold color={done ? c.link : PINK} style={{ fontFamily: F.p, fontSize: 14, lineHeight: 16 }}>+{xp} XP</Txt>
    </View>
  )
}

export function run(m: Mission, setFill: (v: boolean) => void) {
  if (m.act === 'abrir' && m.postId) openPost(m.postId)
  else if (m.act === 'ideia') useNav.setState({ capture: true })
  else if (m.act === 'estoque') setFill(true)
  else if (m.act === 'aprendizado') useJourneyUi.setState({ open: true })
}

export function MissionRow({ m, onRun }: { m: Mission; onRun: () => void }) {
  const c = useColors()
  const t = today()
  const w = m.progress ? `${m.progress[0]}/${m.progress[1]}` : undefined
  const done = m.kind === 'semanal' && m.progress && m.progress[0] >= m.progress[1]
  return (
    <Row style={{ gap: 10, paddingVertical: 6 }}>
      <Pressable role="button" aria-label={m.title} disabled={m.act === 'nada'} onPress={onRun} style={({ hovered }: any) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, borderRadius: 12, paddingHorizontal: 6, marginHorizontal: -6, backgroundColor: hovered && m.act !== 'nada' ? c.soft : 'transparent' })}>
        <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: done ? PINK : c.field, backgroundColor: done ? PINK : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {done && <Icon name="check" size={14} color={ON_PINK} />}
        </View>
        <View style={{ flex: 1 }}>
          <Txt numberOfLines={2} style={done ? { color: c.sub, textDecorationLine: 'line-through' } : null}>{m.title}</Txt>
          {(m.sub || (m.kind === 'semanal' && w)) && <Txt v="meta" sub numberOfLines={1}>{m.kind === 'semanal' ? w : m.sub}</Txt>}
        </View>
        {m.xp ? <XpPill xp={m.xp} done={!!done} /> : null}
      </Pressable>
      {m.dismissable && <IconBtn icon="x" label={`Dispensar: ${m.title}`} onPress={() => { dismissMission(m.id, t); toast('Missão dispensada por hoje') }} />}
    </Row>
  )
}

export function doneText(d: Data, e: JEvent) {
  const p = e.ref ? d.posts.find((x) => x.id === e.ref) : undefined
  return `${e.kind === 'passo' ? stepLabel(e.step ?? '') : LABEL[e.kind]}${p ? ` · ${p.title}` : ''}`
}

/** Central de missões: diárias, oportunidades e semanais, mais o que já foi feito hoje. */
export function MissionsCard() {
  const d = useData()
  const c = useColors()
  const [fill, setFill] = useState(false)
  const t = today()
  const m = missions(d, t)
  const game = gameOn(d) && !!d.journey.introAt
  const allDone = !m.daily.length && m.doneToday.length > 0
  useEffect(() => {
    if (!game || !allDone || d.journey.dayDone === t) return
    setDayDone(t); play('meta'); rain(40); toast('Missões do dia concluídas. Bom descanso!')
  }, [game, allDone, t])
  if (!game) return null
  const Group = ({ title, xs }: { title: string; xs: Mission[] }) => xs.length ? (
    <View>
      <Txt v="meta" bold sub style={{ marginTop: 6 }}>{title}</Txt>
      {xs.map((x) => <MissionRow key={x.id} m={x} onRun={() => run(x, setFill)} />)}
    </View>
  ) : null
  return (
    <Card style={{ gap: 4, borderWidth: 1.5, borderColor: c.dark ? '#ffffff1a' : c.line }}>
      <Row style={{ justifyContent: 'space-between', gap: 8 }}>
        <Txt v="h3" role="heading" aria-level={2}>Missões de hoje</Txt>
        {m.xpToday > 0 && <Txt v="meta" bold color={c.link}>+{nf(m.xpToday)} XP hoje</Txt>}
      </Row>
      {!m.daily.length && !m.doneToday.length && <Txt sub>Nada urgente para hoje. Um dia tranquilo também faz parte.</Txt>}
      {allDone && <Txt sub>Tudo feito por hoje. Aproveite o descanso.</Txt>}
      <Group title="Para hoje" xs={m.daily} />
      <Group title="Se der tempo" xs={m.side} />
      <Group title="Esta semana" xs={m.weekly} />
      {m.doneToday.length > 0 && (
        <View>
          <Txt v="meta" bold sub style={{ marginTop: 6 }}>Feito hoje</Txt>
          {m.doneToday.slice(0, 5).map((e) => (
            <Row key={e.id} style={{ gap: 10, paddingVertical: 5 }}>
              <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: PINK, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={14} color={ON_PINK} /></View>
              <Txt numberOfLines={1} style={{ flex: 1, color: c.sub, textDecorationLine: 'line-through' }}>{doneText(d, e)}</Txt>
              <XpPill xp={e.xp} done />
            </Row>
          ))}
        </View>
      )}
      {fill && <FillSheet onClose={() => setFill(false)} />}
    </Card>
  )
}

/** Faixa das três fases da campanha. */
function PhaseStrip({ c: k }: { c: Campaign }) {
  const c = useColors()
  const i = PHASES.findIndex(([p]) => p === k.phase)
  return (
    <Row style={{ gap: 6 }}>
      {PHASES.map(([p, l], j) => (
        <Row key={p} style={{ gap: 6, flexShrink: 1 }}>
          <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1.5, borderColor: j <= i ? c.solid : c.field, backgroundColor: j < i ? c.solid : j === i ? (k.done ? c.solid : 'transparent') : 'transparent' }}>
            <Txt v="meta" bold={j === i} color={j < i || (j === i && k.done) ? c.onSolid : j === i ? c.ink : c.sub} numberOfLines={1}>{j < i || (k.done && j === i) ? '✓ ' : ''}{l}</Txt>
          </View>
        </Row>
      ))}
    </Row>
  )
}
function campaignLine(k: Campaign) {
  if (k.phase === 'producao') return `Produção: ${k.prod.done}/${k.prod.total} passos`
  if (k.phase === 'distribuicao') return k.dist.planned ? `${k.dist.published}/${k.dist.planned} Shorts publicados` : `${k.dist.published} Short${k.dist.published === 1 ? '' : 's'} publicado${k.dist.published === 1 ? '' : 's'}${k.dist.created > k.dist.published ? ` de ${k.dist.created}` : ''}`
  return 'Campanha concluída'
}

/** Campanha atual (Hoje, modo jogo). */
export function CampaignCard() {
  const d = useData()
  const c = useColors()
  if (!gameOn(d) || !d.journey.introAt) return null
  const k = currentCampaign(d)
  if (!k) return null
  return (
    <Pressable role="button" aria-label={`Abrir a campanha ${k.post.title}`} onPress={() => openPost(k.post.id)} style={({ hovered }: any) => ({ flex: 1, minWidth: 260, padding: 16, gap: 10, borderRadius: 20, borderWidth: 1.5, borderColor: hovered ? c.solid : c.dark ? '#ffffff1a' : c.line, backgroundColor: c.raised })}>
      <Row style={{ justifyContent: 'space-between', gap: 8 }}>
        <Txt v="meta" bold sub>Campanha atual</Txt>
        <Txt v="meta" bold color={c.link}>{Math.round(k.pct * 100)}%</Txt>
      </Row>
      <Txt v="h3" numberOfLines={2}>{k.post.title || 'Sem título'}</Txt>
      <PhaseStrip c={k} />
      <LiquidBar pct={k.pct} label={`Campanha ${Math.round(k.pct * 100)}% concluída`} />
      <Txt v="meta" sub>{campaignLine(k)}</Txt>
    </Pressable>
  )
}

/** Na ficha do vídeo longo: fases, Shorts planejados, encerrar ou reabrir, ver resultados. */
export function CampaignSection({ p }: { p: Post }) {
  const d = useData()
  const c = useColors()
  if (!isCampaign(p) || p.stage === 'ideia') return null
  const k = campaign(d, p)
  const n = p.plannedShorts ?? 0
  return (
    <View style={{ gap: 10, padding: 14, borderRadius: 16, borderWidth: 1.5, borderColor: c.dark ? '#ffffff1a' : c.line }}>
      <Row style={{ justifyContent: 'space-between', gap: 8 }}>
        <Txt v="meta" bold>Campanha</Txt>
        <Txt v="meta" bold color={c.link}>{Math.round(k.pct * 100)}%</Txt>
      </Row>
      <PhaseStrip c={k} />
      <LiquidBar pct={k.pct} label={`Campanha ${Math.round(k.pct * 100)}% concluída`} />
      <Txt v="meta" sub>{campaignLine(k)}</Txt>
      <Row wrap style={{ gap: 8, alignItems: 'center' }}>
        <Txt v="meta">Shorts planejados:</Txt>
        <IconBtn icon="chevron-left" label="Menos Shorts planejados" disabled={n <= 0} onPress={() => setPlanned(p.id, n - 1)} />
        <Txt bold aria-label={`${n} Shorts planejados`} style={{ minWidth: 24, textAlign: 'center' }}>{n || '–'}</Txt>
        <IconBtn icon="chevron-right" label="Mais Shorts planejados" onPress={() => setPlanned(p.id, n + 1)} />
        <View style={{ flex: 1 }} />
        {p.stage === 'publicado' && !k.done && <Btn small kind="ghost" icon="flag" label="Encerrar campanha" onPress={() => { closeCampaign(p.id, true) }} />}
        {k.closed && <Btn small kind="ghost" label="Reabrir" onPress={() => { closeCampaign(p.id, false); toast('Campanha reaberta') }} />}
        {k.done && <Btn small icon="award" label="Ver resultados" onPress={() => useCampaignUi.setState({ id: p.id })} />}
      </Row>
      {!n && p.stage === 'publicado' && !k.done && <Txt v="meta" sub>Sem número planejado, encerre quando a distribuição terminar. Shorts novos depois disso continuam contando.</Txt>}
    </View>
  )
}

/* ---------- resultados da campanha ---------- */
export const useCampaignUi = create<{ id?: string }>(() => ({}))
export function CampaignResultsHost() {
  const id = useCampaignUi((s) => s.id)
  const d = useData()
  const wide = useWide()
  const c = useColors()
  const p = id ? d.posts.find((x) => x.id === id) : undefined
  if (!p) return null
  const k = campaign(d, p)
  const r = results(d, k)
  const close = () => useCampaignUi.setState({ id: undefined })
  const tiles: [string, string][] = [
    ['Publicações', String(r.published)],
    ['Shorts publicados', String(k.dist.published)],
    ['XP conquistado', `+${nf(r.xp)}`],
    ...(r.views.total ? [['Visualizações somadas', compact(r.views.total)] as [string, string]] : []),
    ...(r.subs !== undefined ? [['Inscritos ganhos', nf(r.subs)] as [string, string]] : []),
  ]
  return (
    <Sheet title="Resultados da campanha" onClose={close} width={620}
      footer={<><Btn kind="pink" icon="plus" label="Criar continuação" onPress={() => { close(); continuation(p) }} /><Btn label="Fechar" onPress={close} /></>}>
      <InkBlock seed={19} pad={18} maxLen={40}>
        <Row style={{ gap: 16, alignItems: 'center' }}>
          {(p.coverId || p.yt?.thumb) ? <View style={{ width: wide ? 160 : 110 }}><Cover id={p.coverId} uri={p.yt?.thumb} title={p.title} /></View> : null}
          <View style={{ flex: 1, gap: 4 }}>
            <Txt color={PINK} style={{ fontFamily: F.p, fontSize: 16, letterSpacing: 1.5 }}>CAMPANHA CONCLUÍDA</Txt>
            <Txt color="#FFFFFF" numberOfLines={3} style={{ fontFamily: F.p, fontSize: wide ? 30 : 24, lineHeight: wide ? 32 : 26 }}>{p.title || 'Sem título'}</Txt>
          </View>
        </Row>
      </InkBlock>
      <Row wrap style={{ gap: 10 }}>
        {tiles.map(([l, v]) => (
          <View key={l} dataSet={{ card: '1' }} style={{ flexGrow: 1, flexBasis: 130, padding: 14, borderRadius: 16, borderWidth: 1.5, borderColor: c.line }}>
            <Txt v="h2" dataSet={{ count: '1' }}>{v}</Txt><Txt v="meta" sub>{l}</Txt>
          </View>
        ))}
      </Row>
      {r.views.total > 0 && <Txt v="meta" sub>Longo: {compact(r.views.long)} · Shorts: {compact(r.views.shorts)}. Visualizações somadas não são espectadores únicos.</Txt>}
      {r.best && <Pressable role="button" onPress={() => { close(); openPost(r.best!.id) }}><Txt>Melhor Short: <Txt bold>{r.best.title}</Txt> ({compact(r.best.yt?.views ?? 0)} visualizações)</Txt></Pressable>}
      {r.missing.map((x) => <Txt key={x} v="meta" sub>{x}</Txt>)}
    </Sheet>
  )
}
