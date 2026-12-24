/**
 * Missões no canto da tela (estilo painel de missões de jogo).
 * Um botão de tinta fica no canto; passar o mouse (ou tocar) abre o painel com um pulo de mola.
 * Abas: Diárias, Semanais e Objetivos (campanha atual e chefão).
 */
import { useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import { create } from 'zustand'
import { gameOn, levelOf, titleOf, xpOf } from '../lib/jornada'
import { missions, type Mission } from '../lib/missoes'
import { play } from '../lib/som'
import { setDayDone, today, useData } from '../store'
import { ON_PINK, PINK, useColors, useWide, web } from '../theme'
import { F, Row, Txt } from './base'
import { FillSheet } from './constancia'
import { BossCard } from './conquistas'
import { Icon } from './Icon'
import { LevelAvatar, useJourneyUi } from './jornada'
import { rain, reduced } from './juice'
import { CampaignCard, doneText, MissionRow, run, XpPill } from './missoes'
import { toast } from './overlay'
import { nf } from './post'
import { inkOf, LiquidBar, splatPath } from './tinta'

type Tab = 'diarias' | 'semanais' | 'objetivos'
export const useDock = create<{ open: boolean; pinned: boolean; tab: Tab }>(() => ({ open: false, pinned: false, tab: 'diarias' }))
const close = () => useDock.setState({ open: false, pinned: false })

export function MissionsDock({ bottom }: { bottom: number }) {
  const d = useData()
  const c = useColors()
  const wide = useWide()
  const { open, pinned, tab } = useDock()
  const [fill, setFill] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const root = useRef<any>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const t = today()
  const game = gameOn(d) && !!d.journey.introAt
  const m = missions(d, t)
  const allDone = !m.daily.length && m.doneToday.length > 0

  // Missões do dia acabaram: festa uma vez por dia (mesmo com o painel fechado).
  useEffect(() => {
    if (!game || !allDone || d.journey.dayDone === t) return
    setDayDone(t); play('meta'); rain(40); toast('Missões do dia concluídas. Bom descanso!')
  }, [game, allDone, t])

  const show = () => { clearTimeout(timer.current); setLeaving(false); if (!useDock.getState().open) { useDock.setState({ open: true }); play('open') } }
  const hide = (now = false) => {
    clearTimeout(timer.current)
    if (useDock.getState().pinned && !now) return
    if (!useDock.getState().open) return
    if (reduced()) { close(); return }
    setLeaving(true)
    timer.current = setTimeout(() => { close(); setLeaving(false) }, 170)
  }
  // Passar o mouse abre; sair do botão e do painel fecha depois de um instante (dá tempo de chegar no painel).
  useEffect(() => {
    if (!web) return
    const el = root.current as unknown as HTMLElement | null
    if (!el?.addEventListener) return
    const enter = (e: PointerEvent) => { if (e.pointerType === 'mouse') show() }
    const leave = (e: PointerEvent) => { if (e.pointerType === 'mouse') { clearTimeout(timer.current); timer.current = setTimeout(() => hide(), 320) } }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && useDock.getState().open) { e.stopPropagation(); hide(true) } }
    el.addEventListener('pointerenter', enter); el.addEventListener('pointerleave', leave); window.addEventListener('keydown', key, true)
    return () => { el.removeEventListener('pointerenter', enter); el.removeEventListener('pointerleave', leave); window.removeEventListener('keydown', key, true) }
  }, [game])
  useEffect(() => () => clearTimeout(timer.current), [])
  if (!game) return null

  const pending = m.daily.length
  const total = pending + m.doneToday.length
  const pct = total ? m.doneToday.length / total : 0
  const act = (x: Mission) => { run(x, setFill); if (x.act !== 'nada') hide(true) }
  const xp = xpOf(d.journey)
  const L = levelOf(xp)
  const W = wide ? 392 : 340
  const tabs: [Tab, string, number][] = [['diarias', 'Diárias', pending], ['semanais', 'Semanais', m.weekly.filter((w) => !w.progress || w.progress[0] < w.progress[1]).length], ['objetivos', 'Objetivos', 0]]
  const Group = ({ title, xs }: { title: string; xs: Mission[] }) => xs.length ? (
    <View>
      <Txt v="meta" bold sub style={{ marginTop: 8 }}>{title}</Txt>
      {xs.map((x, i) => <View key={x.id} dataSet={{ mrow: String(Math.min(9, i + 1)) }}><MissionRow m={x} onRun={() => act(x)} /></View>)}
    </View>
  ) : null

  return (
    <View ref={root} pointerEvents="box-none" style={{ position: 'absolute', right: wide ? 28 : 14, bottom, zIndex: 60, alignItems: 'flex-end', gap: 12 }}>
      {open && (
        <View role="dialog" aria-label="Missões" dataSet={{ missoesPainel: leaving ? 'saindo' : 'aberto' }}
          style={{ width: W, maxHeight: wide ? 600 : 470, borderRadius: 26, backgroundColor: c.raised, borderWidth: 1, borderColor: c.dark ? '#ffffff1a' : c.line, overflow: 'hidden',
            shadowColor: '#000', shadowOpacity: c.dark ? 0.5 : 0.18, shadowRadius: 30, shadowOffset: { width: 0, height: 14 } }}>
          {/* Cabeçalho de tinta: nível e XP */}
          <Pressable role="button" aria-label="Abrir a jornada do criador" onPress={() => { useJourneyUi.setState({ open: true }); hide(true) }}
            style={{ backgroundColor: inkOf(c.dark), paddingHorizontal: 18, paddingTop: 16, paddingBottom: 20 }}>
            <Row style={{ gap: 12 }}>
              <LevelAvatar d={d} size={44} ring={inkOf(c.dark)} />
              <View style={{ flex: 1, gap: 4 }}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
                  <Txt color="#FFFFFF" numberOfLines={1} style={{ fontFamily: F.p, fontSize: 22, lineHeight: 24, flexShrink: 1 }}>Missões</Txt>
                  <Txt v="meta" bold color={PINK}>{m.xpToday > 0 ? `+${nf(m.xpToday)} XP hoje` : `Nível ${L.level}`}</Txt>
                </Row>
                <LiquidBar pct={L.pct} height={8} track="#ffffff22" label={`${titleOf(L.level)}: ${Math.round(L.pct * 100)}% do nível ${L.level}`} />
              </View>
            </Row>
          </Pressable>
          <Row role="tablist" aria-label="Tipo de missão" style={{ gap: 4, paddingHorizontal: 12, paddingTop: 10 }}>
            {tabs.map(([k, l, n]) => {
              const on = tab === k
              return (
                <Pressable key={k} role="tab" aria-selected={on} onPress={() => { useDock.setState({ tab: k }); play('tap') }}
                  style={({ hovered }: any) => ({ flex: 1, minHeight: 38, borderRadius: 12, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.sel : hovered ? c.soft : 'transparent' })}>
                  <Txt v="meta" bold={on}>{l}</Txt>
                  {n > 0 && <View style={{ minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, backgroundColor: PINK, alignItems: 'center', justifyContent: 'center' }}><Txt v="meta" bold color={ON_PINK} style={{ fontSize: 11, lineHeight: 13 }}>{n}</Txt></View>}
                </Pressable>
              )
            })}
          </Row>
          <ScrollView key={tab} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 18, paddingTop: 4 }}>
            {tab === 'diarias' && <>
              {m.main && (
                <View dataSet={{ mrow: '0' }} style={{ marginTop: 8, padding: 12, borderRadius: 16, backgroundColor: c.sel, gap: 2 }}>
                  <Row style={{ justifyContent: 'space-between' }}><Txt v="meta" bold color={c.link}>Missão principal</Txt>{m.main.xp ? <XpPill xp={m.main.xp} /> : null}</Row>
                  <Pressable role="button" aria-label={m.main.title} onPress={() => act(m.main!)}><Txt bold numberOfLines={2}>{m.main.title}</Txt>{m.main.sub ? <Txt v="meta" sub numberOfLines={1}>{m.main.sub}</Txt> : null}</Pressable>
                </View>
              )}
              {!m.daily.length && !m.doneToday.length && !m.main && <Txt sub style={{ marginTop: 12 }}>Nada urgente hoje. Um dia tranquilo também faz parte.</Txt>}
              {allDone && !m.main && <Txt sub style={{ marginTop: 12 }}>Tudo feito por hoje. Aproveite o descanso.</Txt>}
              <Group title="Para hoje" xs={m.daily} />
              <Group title="Se der tempo" xs={m.side} />
              {m.doneToday.length > 0 && (
                <View>
                  <Txt v="meta" bold sub style={{ marginTop: 8 }}>Feito hoje</Txt>
                  {m.doneToday.slice(0, 5).map((e, i) => (
                    <Row key={e.id} dataSet={{ mrow: String(Math.min(9, i + 3)) }} style={{ gap: 10, paddingVertical: 5 }}>
                      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: PINK, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={14} color={ON_PINK} /></View>
                      <Txt numberOfLines={1} style={{ flex: 1, color: c.sub, textDecorationLine: 'line-through' }}>{doneText(d, e)}</Txt>
                      <XpPill xp={e.xp} done />
                    </Row>
                  ))}
                </View>
              )}
            </>}
            {tab === 'semanais' && (m.weekly.length ? <Group title="Esta semana" xs={m.weekly} /> : <Txt sub style={{ marginTop: 12 }}>Sem metas da semana. Marque suas metas em Ajustes.</Txt>)}
            {tab === 'objetivos' && <View style={{ gap: 10, marginTop: 8 }}><View dataSet={{ mrow: '1' }}><CampaignCard /></View><View dataSet={{ mrow: '2' }}><BossCard /></View></View>}
          </ScrollView>
        </View>
      )}
      <Pressable role="button" aria-label={`Missões: ${pending ? `${pending} para hoje` : 'nada pendente hoje'}`} aria-expanded={open} dataSet={{ missoesBotao: '1' }}
        onPress={() => { if (open && pinned) hide(true); else { show(); useDock.setState({ pinned: true }) } }}
        style={{ width: 66, height: 66, alignItems: 'center', justifyContent: 'center' }}>
        {({ hovered }: any) => (
          <>
            <View dataSet={{ missoesBlob: hovered || open ? 'on' : 'off' }} style={{ position: 'absolute' }}>
              <Svg width={66} height={66}>
                <Path d={splatPath(33, 33, 26, 41, 7)} fill={PINK} />
                <Circle cx={33} cy={33} r={31} stroke={c.dark ? '#ffffff22' : '#00000014'} strokeWidth={3} fill="none" />
                {pct > 0 && <Circle cx={33} cy={33} r={31} stroke={c.ink} strokeWidth={3} fill="none" strokeLinecap="round" strokeDasharray={`${pct * 194.8} 194.8`} transform="rotate(-90 33 33)" />}
              </Svg>
            </View>
            <Icon name="target" size={26} color={ON_PINK} />
            {pending > 0 && (
              <View dataSet={{ missoesBadge: String(pending) }} style={{ position: 'absolute', top: 0, right: 0, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: inkOf(c.dark), borderWidth: 2, borderColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
                <Txt v="meta" bold color="#FFFFFF" style={{ fontSize: 12, lineHeight: 14 }}>{pending}</Txt>
              </View>
            )}
          </>
        )}
      </Pressable>
      {fill && <FillSheet onClose={() => setFill(false)} />}
    </View>
  )
}
