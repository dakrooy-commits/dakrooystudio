/** Conquistas (medalhas de tinta) e chefões (monstros de tinta com barra de vida), com as festas de cada um. */
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import Svg, { Circle, G, Path } from 'react-native-svg'
import { create } from 'zustand'
import type { BossMetric } from '../types'
import { badgeById, badgeStates, CATS, type Badge } from '../lib/conquistas'
import { bosses, LADDERS, METRICS, unitOf, type Boss } from '../lib/chefes'
import { gameOn } from '../lib/jornada'
import { play } from '../lib/som'
import { addCustomBoss, badgesSeen, removeCustomBoss, setBoss, useData } from '../store'
import { ON_PINK, PINK, useColors, useWide, web } from '../theme'
import { Btn, F, Field, Pick, Row, Txt } from './base'
import { Icon, type IconName } from './Icon'
import { burst, reduced } from './juice'
import { Sheet, toast } from './overlay'
import { inkOf, LiquidBar, splatPath } from './tinta'

const nfmt = (n: number) => n.toLocaleString('pt-BR')
const date = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })

/* ---------- medalhas ---------- */
export function Medal({ badge, on, size = 64, seed = 1 }: { badge: Badge; on: boolean; size?: number; seed?: number }) {
  const c = useColors()
  const s = size
  const hidden = badge.secret && !on
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }} aria-hidden>
      <Svg width={s} height={s} style={{ position: 'absolute' }}>
        <Path d={splatPath(s / 2, s / 2, s * 0.42, seed, 9)} fill={on ? inkOf(c.dark) : 'transparent'} stroke={on ? 'none' : c.field} strokeWidth={1.5} strokeDasharray={on ? undefined : '4 4'} />
        {on && <Circle cx={s / 2} cy={s / 2} r={s * 0.27} fill={PINK} />}
      </Svg>
      <Icon name={(hidden ? 'sparkles' : on ? badge.icon : 'lock') as IconName} size={s * 0.3} color={on ? ON_PINK : c.sub} />
    </View>
  )
}

/** Coleção: por categoria, com progresso nas bloqueadas e a data nas conquistadas. */
export function BadgeGrid() {
  const d = useData()
  const c = useColors()
  const all = badgeStates(d)
  const got = all.filter((x) => x.unlocked).length
  return (
    <View style={{ gap: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt v="h3">Conquistas</Txt>
        <Txt v="meta" sub>{got} de {all.length}</Txt>
      </Row>
      <LiquidBar pct={got / all.length} height={8} label={`${got} de ${all.length} conquistas`} />
      {CATS.map(([cat, label]) => {
        const xs = all.filter((x) => x.badge.cat === cat)
        return (
          <View key={cat} style={{ gap: 6 }}>
            <Txt v="meta" bold sub>{label}</Txt>
            <Row wrap style={{ gap: 10 }}>
              {xs.map(({ badge, unlocked, value }, i) => {
                const hidden = badge.secret && !unlocked
                return (
                  <View key={badge.id} accessible aria-label={`${hidden ? 'Conquista secreta' : badge.name}: ${unlocked ? 'desbloqueada' : 'bloqueada'}`} style={{ width: 148, alignItems: 'center', gap: 4, padding: 8, borderRadius: 16, backgroundColor: unlocked ? c.soft : 'transparent' }}>
                    <Medal badge={badge} on={!!unlocked} seed={i + badge.id.length} />
                    <Txt v="meta" bold style={{ textAlign: 'center' }} numberOfLines={1}>{hidden ? '???' : badge.name}</Txt>
                    <Txt v="meta" sub style={{ textAlign: 'center', fontSize: 12, lineHeight: 15 }} numberOfLines={3}>{hidden ? 'Conquista secreta. Aparece quando acontecer.' : badge.desc}</Txt>
                    <Txt v="meta" color={unlocked ? c.link : c.sub} style={{ fontSize: 12 }}>
                      {unlocked ? (unlocked.hist ? 'Do seu histórico' : date(unlocked.at)) : hidden ? '' : value === undefined ? 'Conecte o YouTube' : badge.goal > 1 ? `${nfmt(Math.min(value, badge.goal))}/${nfmt(badge.goal)}` : ''}
                    </Txt>
                  </View>
                )
              })}
            </Row>
          </View>
        )
      })}
    </View>
  )
}

/** Uma conquista nova aparece num cartão no canto, sem travar nada. */
export const useBadgeToast = create<{ queue: string[] }>(() => ({ queue: [] }))
export const revealBadge = (id: string) => useBadgeToast.setState((s) => ({ queue: s.queue.includes(id) ? s.queue : [...s.queue, id] }))
export function BadgeToastHost() {
  const q = useBadgeToast((s) => s.queue)
  const c = useColors()
  const wide = useWide()
  const id = q[0]
  useEffect(() => {
    if (!id) return
    play('conquista')
    if (web && !reduced()) setTimeout(() => burst(wide ? innerWidth - 190 : innerWidth / 2, wide ? innerHeight - 120 : 110, 16, 0.9), 200)
    const t = setTimeout(() => useBadgeToast.setState((s) => ({ queue: s.queue.slice(1) })), 4600)
    return () => clearTimeout(t)
  }, [id])
  const b = id ? badgeById(id) : undefined
  if (!b) return null
  return (
    <View key={id} role="alert" dataSet={{ badge: '1' }} pointerEvents="box-none" style={{ position: 'absolute', zIndex: 31, right: wide ? 24 : 12, left: wide ? undefined : 12, ...(wide ? { bottom: 24 } : { top: 12 }) }}>
      <Pressable onPress={() => useBadgeToast.setState((s) => ({ queue: s.queue.slice(1) }))} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, paddingRight: 18, borderRadius: 20, backgroundColor: inkOf(c.dark), maxWidth: wide ? 380 : undefined, boxShadow: '0 12px 32px rgba(0,0,0,.25)' } as any}>
        <View dataSet={{ medal: '1' }}><Medal badge={b} on size={64} seed={3} /></View>
        <View style={{ flex: 1 }}>
          <Txt color={PINK} style={{ fontFamily: F.p, fontSize: 14, letterSpacing: 1 }}>CONQUISTA DESBLOQUEADA</Txt>
          <Txt bold color="#FFFFFF">{b.name}</Txt>
          <Txt v="meta" color="#D9D2DD" numberOfLines={2}>{b.desc}</Txt>
        </View>
      </Pressable>
    </View>
  )
}

/* ---------- chefões ---------- */
/** Monstro de tinta original: corpo em mancha, chifres, olhos bravos. Derrotado, os olhos viram X. */
export function Monster({ color, size = 90, seed = 5, down }: { color: string; size?: number; seed?: number; down?: boolean }) {
  const s = size, ink = '#2B282F'
  const ex = s * 0.36, ey = s * 0.47, gap = s * 0.28, r = s * 0.1
  return (
    <Svg width={s} height={s} aria-hidden>
      <Path d={`M${s * 0.3} ${s * 0.3} L${s * 0.22} ${s * 0.08} L${s * 0.42} ${s * 0.24} Z M${s * 0.7} ${s * 0.3} L${s * 0.8} ${s * 0.08} L${s * 0.58} ${s * 0.24} Z`} fill={ink} />
      <Path d={splatPath(s / 2, s * 0.56, s * 0.37, seed, 8)} fill={color} stroke={ink} strokeWidth={3} />
      {[ex, ex + gap].map((x, i) => down ? (
        <G key={i}><Path d={`M${x - r} ${ey - r} L${x + r} ${ey + r} M${x + r} ${ey - r} L${x - r} ${ey + r}`} stroke={ink} strokeWidth={3.5} strokeLinecap="round" /></G>
      ) : (
        <G key={i}>
          <Circle cx={x} cy={ey} r={r} fill="#FFFFFF" stroke={ink} strokeWidth={2.5} />
          <Circle cx={x + r * 0.35} cy={ey + r * 0.1} r={r * 0.45} fill={ink} />
          <Path d={i ? `M${x - r} ${ey - r * 1.5} L${x + r * 1.1} ${ey - r * 1.0}` : `M${x - r * 1.1} ${ey - r * 1.0} L${x + r} ${ey - r * 1.5}`} stroke={ink} strokeWidth={3} strokeLinecap="round" />
        </G>
      ))}
      <Path d={`M${s * 0.36} ${s * 0.7} L${s * 0.42} ${s * 0.76} L${s * 0.47} ${s * 0.7} L${s * 0.53} ${s * 0.76} L${s * 0.58} ${s * 0.7} L${s * 0.64} ${s * 0.76}`} stroke={ink} strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  )
}
const hpOf = (b: Boss) => (b.value === undefined ? 1 : Math.max(0, 1 - (Math.min(b.value, b.target) - b.start) / (b.target - b.start)))
function HpLine({ b }: { b: Boss }) {
  const c = useColors()
  if (b.value === undefined) return <Txt v="meta" sub>Conecte o YouTube em Ajustes para enfrentar este chefão.</Txt>
  const left = Math.max(0, b.target - b.value)
  return (
    <View style={{ gap: 4 }}>
      <Row style={{ justifyContent: 'space-between', gap: 8 }}>
        <Txt v="meta" bold color={c.link}>Vida do chefão</Txt>
        <Txt v="meta" sub style={{ fontVariant: ['tabular-nums'] }}>{nfmt(b.value)} / {nfmt(b.target)}</Txt>
      </Row>
      <LiquidBar pct={hpOf(b)} height={10} label={`Vida do chefão: faltam ${nfmt(left)} ${unitOf(b.metric, left)}`} />
      <Txt v="meta" sub>Faltam {nfmt(left)} {unitOf(b.metric, left)}</Txt>
    </View>
  )
}
export const useBossUi = create<{ open: boolean }>(() => ({ open: false }))
/** Chefão principal (Hoje, modo jogo). */
export function BossCard() {
  const d = useData()
  const c = useColors()
  if (!gameOn(d) || !d.journey.introAt) return null
  const b = bosses(d).main
  if (!b) return null
  return (
    <Pressable role="button" aria-label={`Chefão: ${b.name}`} onPress={() => useBossUi.setState({ open: true })} style={({ hovered }: any) => ({ flex: 1, minWidth: 260, padding: 16, gap: 10, borderRadius: 20, borderWidth: 1.5, borderColor: hovered ? c.solid : c.dark ? '#ffffff1a' : c.line, backgroundColor: c.raised, flexDirection: 'row', alignItems: 'center' })}>
      <View dataSet={{ monster: '1' }}><Monster color={b.color || PINK} size={84} seed={b.target % 97} /></View>
      <View style={{ flex: 1, gap: 6 }}>
        <Txt v="meta" bold sub>Chefão {b.custom ? 'personalizado' : `· ${LADDERS[b.metric].label}`}</Txt>
        <Txt v="h3" numberOfLines={2}>{b.name}</Txt>
        <HpLine b={b} />
      </View>
    </Pressable>
  )
}

/** Painel dos chefões: principal, próximos, objetivo personalizado e troféus. */
export function BossSheet() {
  const open = useBossUi((s) => s.open)
  const d = useData()
  const c = useColors()
  const [name, setName] = useState('')
  const [metric, setMetric] = useState<BossMetric>('inscritos')
  const [target, setTarget] = useState('')
  if (!open) return null
  const close = () => useBossUi.setState({ open: false })
  const B = bosses(d)
  const tg = Number(target.replace(/\D/g, ''))
  const create2 = () => {
    if (!name.trim() || !tg) return
    addCustomBoss(name.trim(), metric, tg); setName(''); setTarget(''); toast('Objetivo criado e escolhido como chefão principal')
  }
  return (
    <Sheet title="Chefões" onClose={close} width={620}>
      {B.main && (
        <Row style={{ gap: 16, alignItems: 'center' }}>
          <Monster color={B.main.color || PINK} size={110} seed={B.main.target % 97} />
          <View style={{ flex: 1, gap: 6 }}>
            <Txt v="meta" bold sub>Chefão principal</Txt>
            <Txt v="h2">{B.main.name}</Txt>
            <HpLine b={B.main} />
          </View>
        </Row>
      )}
      {B.others.length > 0 && (
        <View style={{ gap: 6 }}>
          <Txt v="h3">Outros chefões</Txt>
          {B.others.map((b) => (
            <Row key={b.key} style={{ gap: 12, paddingVertical: 6, borderBottomWidth: 1, borderColor: c.line }}>
              <Monster color={b.color || PINK} size={48} seed={b.target % 97} />
              <View style={{ flex: 1 }}>
                <Txt bold numberOfLines={1}>{b.name}</Txt>
                <Txt v="meta" sub>{b.value === undefined ? 'Precisa do YouTube conectado' : `${nfmt(b.value)} / ${nfmt(b.target)} ${unitOf(b.metric, b.target)}`}</Txt>
              </View>
              <Btn small kind="ghost" label="Enfrentar este" onPress={() => { setBoss(b.custom ? b.key : b.metric); toast(`Chefão principal: ${b.name}`) }} />
              {b.custom && <Btn small kind="ghost" label="Remover" onPress={() => removeCustomBoss(b.key.slice(7))} />}
            </Row>
          ))}
        </View>
      )}
      <View style={{ gap: 8 }}>
        <Txt v="h3">Objetivo personalizado</Txt>
        <Field label="Nome do chefão" value={name} onChangeText={setName} placeholder="Ex.: Os primeiros 500 inscritos" />
        <Pick label="Medido por" value={metric} options={METRICS.map((m) => [m, LADDERS[m].label] as [BossMetric, string])} onChange={setMetric} />
        <Field label="Meta" value={target} onChangeText={setTarget} keyboardType="number-pad" placeholder="Ex.: 500" />
        <Btn kind="pink" label="Criar objetivo" disabled={!name.trim() || !tg} onPress={create2} style={{ alignSelf: 'flex-start' }} />
      </View>
      <View style={{ gap: 6 }}>
        <Txt v="h3">Troféus</Txt>
        {!B.defeated.length && <Txt sub>Nenhum chefão derrotado ainda. O primeiro troféu vem aí.</Txt>}
        {B.defeated.map((x) => (
          <Row key={x.key} style={{ gap: 10, paddingVertical: 4 }}>
            <Icon name="trophy" size={20} color={PINK} />
            <Txt style={{ flex: 1 }}>{x.name}</Txt>
            <Txt v="meta" sub>{x.hist ? 'Do seu histórico' : date(x.at)}</Txt>
          </Row>
        ))}
      </View>
    </Sheet>
  )
}

/** Resumo único do que foi reconhecido do histórico (sem festa em cascata). */
export function RecognizedNote({ onSee }: { onSee: () => void }) {
  const d = useData()
  const j = d.journey
  if (!j.badgesAt || j.badgesSeen || !j.introAt) return null
  const nb = Object.values(j.badges).filter((u) => u.hist).length
  const nd = Object.values(j.defeated).filter((u) => u.hist).length
  if (!nb && !nd) return null
  return (
    <View style={{ marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: '#ffffff12', gap: 8 }}>
      <Txt color="#FFFFFF">Reconhecemos {nb} conquista{nb === 1 ? '' : 's'}{nd ? ` e ${nd} chefão${nd === 1 ? '' : 'ões'} derrotado${nd === 1 ? '' : 's'}` : ''} do seu histórico.</Txt>
      <Row style={{ gap: 8 }}>
        <Btn small kind="pink" label="Ver conquistas" onPress={() => { badgesSeen(); onSee() }} />
        <Pressable role="button" onPress={badgesSeen} style={{ minHeight: 36, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1.5, borderColor: '#ffffff40', justifyContent: 'center' }}><Txt v="meta" bold color="#FFFFFF">Ok</Txt></Pressable>
      </Row>
    </View>
  )
}

