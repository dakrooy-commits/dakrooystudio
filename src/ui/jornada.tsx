/** Jornada do criador na tela: card de perfil, painel com detalhes, subir de nível e aprendizado da semana. */
import { memo, useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import { create } from 'zustand'
import { weekStart } from '../lib/date'
import { gameOn, historyOf, LABEL, levelOf, need, recent, stepLabel, titleOf, TITLES, XP, xpOf } from '../lib/jornada'
import { play } from '../lib/som'
import { introSeen, setLearn, setSettings, today, useData } from '../store'
import { ON_PINK, PINK, useColors, useWide, web } from '../theme'
import type { Data, JEvent } from '../types'
import { Avatar, Btn, F, Field, Row, Switch, Txt } from './base'
import { burst, reduced } from './juice'
import { Sheet } from './overlay'
import { compact, nf } from './post'
import { InkBlock, inkOf, LiquidBar, splatPath } from './tinta'
import { Icon } from './Icon'
import { BadgeGrid, Monster, RecognizedNote, useBossUi } from './conquistas'
import { bosses } from '../lib/chefes'

const nfmt = (n: number) => n.toLocaleString('pt-BR')
export const useJourneyUi = create<{ open: boolean }>(() => ({ open: false }))
const dias = (iso?: string) => (iso ? Math.max(1, Math.round((Date.now() - +new Date(iso)) / 864e5)) : 0)

/** Avatar com anel de tinta e o selo do nível embaixo. */
export function LevelAvatar({ d, size = 72, ring = '#FFFFFF', nav }: { d: Data; size?: number; ring?: string; nav?: boolean }) {
  const lv = levelOf(xpOf(d.journey)).level
  return (
    <View dataSet={nav ? { nav: 'jornada' } : undefined} style={{ alignItems: 'center', width: size + 8 }}>
      <View style={{ padding: 3, borderRadius: size, backgroundColor: ring }}>
        <View style={{ padding: 2, borderRadius: size, backgroundColor: PINK }}>
          <Avatar id={d.settings.avatarId} uri={d.youtube.channel?.thumb} name={d.settings.channel} size={size - 10} />
        </View>
      </View>
      <View style={{ marginTop: -12, paddingHorizontal: 10, minWidth: 34, height: 22, borderRadius: 11, backgroundColor: PINK, borderWidth: 2, borderColor: ring, alignItems: 'center', justifyContent: 'center' }}>
        <Txt color={ON_PINK} style={{ fontFamily: F.p, fontSize: 14, lineHeight: 16 }} aria-label={`Nível ${lv}`}>{lv}</Txt>
      </View>
    </View>
  )
}

/** Card da jornada no topo de Hoje (modo jogo). Na primeira vez, apresenta a ideia. */
export function JourneyCard() {
  const d = useData()
  const wide = useWide()
  if (!gameOn(d)) return null
  const xp = xpOf(d.journey)
  const L = levelOf(xp)
  const h = historyOf(d)
  const intro = !d.journey.introAt
  const W = '#FFFFFF', SUB = '#D9D2DD'
  // Depois de começar, nível e XP ficam no painel de missões (canto) e na barra lateral.
  // Aqui sobra só o aviso das conquistas reconhecidas do histórico, se ainda não foi visto.
  if (!intro) {
    const j = d.journey
    const hist = Object.values(j.badges).some((u) => u.hist) || Object.values(j.defeated).some((u) => u.hist)
    if (!j.badgesAt || j.badgesSeen || !hist) return null
    return <InkBlock seed={7} pad={wide ? 18 : 14} maxLen={30} style={{ marginTop: 8 }}><RecognizedNote onSee={() => useJourneyUi.setState({ open: true })} /></InkBlock>
  }
  return (
    <InkBlock seed={7} pad={wide ? 22 : 16} maxLen={44} style={{ marginTop: 8 }}>
      <Pressable role="button" aria-label="Abrir a jornada do criador" onPress={() => useJourneyUi.setState({ open: true })}>
        <Row style={{ gap: wide ? 20 : 14, alignItems: 'center' }}>
          <LevelAvatar d={d} size={wide ? 84 : 64} ring={inkOf(false)} nav />
          <View style={{ flex: 1, gap: 6 }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', gap: 8 }}>
              <View style={{ flexShrink: 1 }}>
                <Txt v="meta" color={SUB}>Nível {L.level}</Txt>
                <Txt color={W} numberOfLines={1} style={{ fontFamily: F.p, fontSize: wide ? 34 : 26, lineHeight: wide ? 36 : 28 }}>{titleOf(L.level)}</Txt>
              </View>
              <Txt v="meta" color={SUB} style={{ fontVariant: ['tabular-nums'] }}>{nfmt(xp)} XP</Txt>
            </Row>
            <LiquidBar pct={L.pct} track="#ffffff22" label={`${nfmt(L.into)} de ${nfmt(L.span)} XP para o nível ${L.level + 1}`} />
            <Txt v="meta" color={SUB}>Faltam {nfmt(L.to - xp)} XP para o nível {L.level + 1}</Txt>
          </View>
        </Row>
      </Pressable>
      {intro ? (
        <View style={{ marginTop: 16, gap: 10 }}>
          <Txt bold color={W}>Sua jornada começa agora.</Txt>
          <Txt v="meta" color={SUB}>
            {h.longos || h.shorts ? `O canal já tem ${h.longos} vídeo${h.longos === 1 ? '' : 's'} longo${h.longos === 1 ? '' : 's'} e ${h.shorts} Short${h.shorts === 1 ? '' : 's'} publicados: isso fica reconhecido no histórico, sem XP. ` : ''}
            Daqui pra frente, cada passo feito, publicação e meta da semana rendem XP. Nada se perde por descansar, e desmarcar um passo só corrige o registro.
          </Txt>
          <Row wrap style={{ gap: 8 }}>
            <Btn small kind="pink" label="Começar a jornada" onPress={() => { introSeen(); play('levelup'); burst(undefined, undefined, 24, 1.2) }} />
            <Pressable role="button" onPress={() => { introSeen(); setSettings({ game: false }) }} style={{ minHeight: 44, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1.5, borderColor: '#ffffff40', justifyContent: 'center' }}>
              <Txt v="meta" bold color={W}>Prefiro o modo produtividade</Txt>
            </Pressable>
          </Row>
        </View>
      ) : (
        <>
        <RecognizedNote onSee={() => useJourneyUi.setState({ open: true })} />
        <Row wrap style={{ gap: 6, marginTop: 14 }}>
          {[[`${Object.keys(d.journey.badges).length} conquista${Object.keys(d.journey.badges).length === 1 ? '' : 's'}`], [`${dias(d.journey.startedAt)} dia${dias(d.journey.startedAt) === 1 ? '' : 's'} de jornada`], [`${h.longos} longos`], [`${h.shorts} Shorts`], ...(h.inscritos !== undefined ? [[`${compact(h.inscritos)} inscritos`]] : [])].map(([t]) => (
            <View key={t} style={{ borderWidth: 1.5, borderColor: '#ffffff40', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 }}><Txt v="meta" color={W}>{t}</Txt></View>
          ))}
        </Row>
        </>
      )}
    </InkBlock>
  )
}

/** "O que aprendi esta semana": 50 XP com um texto de verdade (20 letras ou mais). */
export function LearnField() {
  const d = useData()
  const w = weekStart(today())
  const cur = d.journey.learn[w]?.text ?? ''
  const [t, setT] = useState(cur)
  useEffect(() => setT(cur), [w])
  return (
    <Field label="O que aprendi esta semana" value={t} multiline placeholder="Ex.: Shorts com gancho nos 2 primeiros segundos seguraram mais."
      onChangeText={setT} onBlur={() => { if (t !== cur) setLearn(w, t) }}
      hint={gameOn(d) ? `Rende ${XP.aprendizado} XP uma vez por semana (a partir de 20 letras).` : undefined} />
  )
}

function eventText(d: Data, e: JEvent) {
  const p = e.ref ? d.posts.find((x) => x.id === e.ref) : undefined
  const ex = e.kind === 'experimento' ? d.experiments.find((x) => x.id === e.ref) : undefined
  const what = e.kind === 'passo' ? stepLabel(e.step ?? '') : LABEL[e.kind]
  return { what, about: p?.title || ex?.title || (e.kind === 'meta' || e.kind === 'aprendizado' ? `semana de ${e.id.split(':')[1].slice(8, 10)}/${e.id.split(':')[1].slice(5, 7)}` : '') }
}

/** Painel da jornada: nível, ganhos recentes, como ganhar XP, títulos e o histórico do canal. */
export const JourneySheet = memo(function JourneySheet() {
  const open = useJourneyUi((s) => s.open)
  const d = useData()
  const c = useColors()
  if (!open) return null
  const close = () => useJourneyUi.setState({ open: false })
  const xp = xpOf(d.journey)
  const L = levelOf(xp)
  const h = historyOf(d)
  const rec = recent(d.journey)
  const rows: [string, string][] = [
    ['Ideia registrada', `${XP.ideia} XP (as ${XP.ideiasPorDia} primeiras do dia)`],
    ['Ideia virou produção', `${XP.producao} XP`],
    ['Roteiro · Gravação · Edição · Thumbnail · Envio', Object.values(XP.passoLongo).join(' · ') + ' XP'],
    ['Short: Produção · Preparação · Envio', Object.values(XP.passoShort).join(' · ') + ' XP'],
    ['Publicar vídeo longo · Short', `${XP.publicarLongo} · ${XP.publicarShort} XP`],
    ['Meta da semana', `${XP.meta} XP`],
    ['Experimento com conclusão', `${XP.experimento} XP`],
    ['Aprendizado da semana', `${XP.aprendizado} XP`],
    ['Campanha concluída', `${XP.campanha} XP`],
  ]
  return (
    <Sheet title="Jornada do criador" onClose={close} width={640}>
      <InkBlock seed={11} pad={18}>
        <Row style={{ gap: 16 }}>
          <LevelAvatar d={d} size={76} ring={inkOf(false)} />
          <View style={{ flex: 1, gap: 6 }}>
            <Txt color="#FFFFFF" style={{ fontFamily: F.p, fontSize: 30, lineHeight: 32 }}>{titleOf(L.level)}</Txt>
            <LiquidBar pct={L.pct} track="#ffffff22" label={`Progresso para o nível ${L.level + 1}`} />
            <Txt v="meta" color="#D9D2DD">Nível {L.level} · {nfmt(xp)} XP · faltam {nfmt(L.to - xp)} para o {L.level + 1}</Txt>
          </View>
        </Row>
      </InkBlock>
      <View style={{ gap: 6 }}>
        <Txt v="h3">Últimos ganhos</Txt>
        {!rec.length && <Txt sub>Ainda nada por aqui. Marque um passo de produção ou publique algo para ver o XP chegar.</Txt>}
        {rec.map((e) => { const t = eventText(d, e); return (
          <Row key={e.id} style={{ gap: 10, paddingVertical: 6, borderBottomWidth: 1, borderColor: c.line }}>
            <View style={{ minWidth: 64, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: c.sel }}><Txt v="meta" bold color={c.link} style={{ textAlign: 'center' }}>+{e.xp}</Txt></View>
            <View style={{ flex: 1 }}><Txt numberOfLines={1}>{t.what}</Txt>{t.about ? <Txt v="meta" sub numberOfLines={1}>{t.about}</Txt> : null}</View>
          </Row>
        ) })}
      </View>
      <LearnField />
      <BadgeGrid />
      {(() => { const b = bosses(d).main; return b ? (
        <Pressable role="button" aria-label="Abrir os chefões" onPress={() => { close(); useBossUi.setState({ open: true }) }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, borderWidth: 1.5, borderColor: c.line }}>
          <Monster color={b.color || PINK} size={56} seed={b.target % 97} />
          <View style={{ flex: 1 }}><Txt v="meta" bold sub>Chefão principal</Txt><Txt bold>{b.name}</Txt></View>
          <Icon name="chevron-right" size={20} color={c.sub} />
        </Pressable>
      ) : null })()}
      <View style={{ gap: 4 }}>
        <Txt v="h3">Como ganhar XP</Txt>
        <Txt v="meta" sub>Só o trabalho conta: vídeo que foi mal rende o mesmo XP. Cada coisa rende uma vez; desmarcar corrige; nada se perde por descansar.</Txt>
        {rows.map(([a, b]) => <Row key={a} style={{ justifyContent: 'space-between', gap: 12, paddingVertical: 4 }}><Txt v="meta" style={{ flex: 1 }}>{a}</Txt><Txt v="meta" bold>{b}</Txt></Row>)}
      </View>
      <View style={{ gap: 4 }}>
        <Txt v="h3">Títulos</Txt>
        {TITLES.map(([n, t], i) => { const now = L.level >= n && (TITLES[i + 1] ? L.level < TITLES[i + 1][0] : true); return (
          <Row key={t} style={{ gap: 10, paddingVertical: 4, opacity: L.level >= n ? 1 : 0.5 }}>
            <Txt v="meta" sub style={{ width: 92 }}>Nível {n}{TITLES[i + 1] ? `–${TITLES[i + 1][0] - 1}` : '+'}</Txt>
            <Txt bold={now} color={now ? c.link : undefined}>{t}</Txt>
            <Txt v="meta" sub>{L.level >= n ? '' : `${nfmt(need(n))} XP`}</Txt>
          </Row>
        ) })}
      </View>
      <View style={{ gap: 4 }}>
        <Txt v="h3">Antes da jornada</Txt>
        <Txt v="meta" sub>Reconhecido, sem XP: o XP conta a partir de {d.journey.startedAt ? new Date(d.journey.startedAt).toLocaleDateString('pt-BR') : 'hoje'}.</Txt>
        <Txt>{h.longos} vídeos longos e {h.shorts} Shorts publicados{h.desde ? `, desde ${new Date(h.desde).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}` : ''}.</Txt>
        {h.inscritos !== undefined && <Txt>{nf(h.inscritos)} inscritos e {compact(h.views ?? 0)} visualizações no canal.</Txt>}
      </View>
      <Switch label="Modo jogo (perfil, XP e níveis à mostra)" on={gameOn(d)} onChange={(game) => setSettings({ game })} />
    </Sheet>
  )
})

/* ---------- subir de nível ---------- */
interface Up { level: number; title: string; newTitle: boolean; id: number; boss?: { name: string; color: string } }
export const useLevelUp = create<{ up?: Up }>(() => ({}))
export function showLevelUp(level: number) {
  const title = titleOf(level)
  useLevelUp.setState({ up: { level, title, newTitle: titleOf(level - 1) !== title, id: Date.now() } })
  play('levelup')
  if (web && !reduced()) setTimeout(() => burst(innerWidth / 2, innerHeight / 2, 34, 2.2, [PINK, '#2B282F', '#FFFFFF']), 220)
  setTimeout(() => useLevelUp.setState((s) => (s.up?.level === level ? { up: undefined } : s)), 3200)
}
/** Chefão derrotado: mancha na cor dele, o monstro com olhos em X e o troféu. */
export function showBossDefeat(name: string, color: string) {
  const id = Date.now()
  useLevelUp.setState({ up: { level: 0, title: name, newTitle: false, id, boss: { name, color } } })
  play('chefao')
  if (web && !reduced()) setTimeout(() => { burst(innerWidth / 2, innerHeight / 2, 40, 2.6, [color, '#2B282F', PINK, '#FFFFFF']) }, 380)
  setTimeout(() => useLevelUp.setState((s) => (s.up?.id === id ? { up: undefined } : s)), 3600)
}
/** Mancha de tinta que explode no centro com o novo nível. Não bloqueia: dá para seguir clicando. */
export function LevelUpHost() {
  const up = useLevelUp((s) => s.up)
  if (!up) return null
  const S = 340
  return (
    <View pointerEvents="none" role="alert" aria-label={up.boss ? `Chefão derrotado: ${up.boss.name}` : `Subiu para o nível ${up.level}: ${up.title}`} style={{ position: 'absolute', inset: 0, zIndex: 30, alignItems: 'center', justifyContent: 'center' }}>
      <View key={up.id} dataSet={{ levelup: '1' }} style={{ width: S, height: S, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={S} height={S} style={{ position: 'absolute' }}>
          <Path d={splatPath(S / 2, S / 2, S * 0.4, up.level + 3, 11)} fill={inkOf(false)} />
          <Path d={splatPath(S / 2, S / 2, S * 0.27, up.level + 8, 8)} fill={up.boss?.color ?? PINK} opacity={0.95} />
          <Circle cx={S * 0.1} cy={S * 0.22} r={9} fill={inkOf(false)} />
          <Circle cx={S * 0.9} cy={S * 0.75} r={12} fill={inkOf(false)} />
          <Circle cx={S * 0.83} cy={S * 0.12} r={6} fill={PINK} />
        </Svg>
        {up.boss ? (
          <>
            <View dataSet={{ lvnum: '1' }}><Monster color={up.boss.color} size={120} seed={7} down /></View>
            <Txt color="#FFFFFF" style={{ fontFamily: F.p, fontSize: 26, letterSpacing: 1.5 }}>CHEFÃO DERROTADO</Txt>
            <View style={{ marginTop: 4, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14, backgroundColor: inkOf(false), flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Icon name="trophy" size={18} color={PINK} /><Txt bold color="#FFFFFF">{up.boss.name}</Txt>
            </View>
          </>
        ) : (
          <>
            <Txt color="#FFFFFF" style={{ fontFamily: F.p, fontSize: 18, letterSpacing: 2 }}>NÍVEL</Txt>
            <Txt dataSet={{ lvnum: '1' }} color={ON_PINK} style={{ fontFamily: F.p, fontSize: 112, lineHeight: 112 }}>{up.level}</Txt>
            <View style={{ marginTop: 4, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14, backgroundColor: inkOf(false) }}>
              <Txt bold color="#FFFFFF">{up.newTitle ? `Novo título: ${up.title}` : up.title}</Txt>
            </View>
          </>
        )}
      </View>
    </View>
  )
}
