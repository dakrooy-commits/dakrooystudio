/** Telas das famílias de conteúdo: Shorts do vídeo longo, origem do Short, passos e próxima ação. */
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { dayOf, shortDay, timeOf, toIso, when } from '../lib/date'
import { canBeParent, childrenOf, familyColor, familyCount, linkable, nextLabel, parentOf, progress, stepsOf } from '../lib/familia'
import { STAGE } from '../lib/labels'
import { openPost } from '../nav'
import { createShort, get, linkShort, setPost, setStage, toggleStep, useData } from '../store'
import { play } from '../lib/som'
import { PINK, useColors } from '../theme'
import type { Post, Stage } from '../types'
import { Btn, Field, IconBtn, Row, Switch, Txt } from './base'
import { DateButton } from './dates'
import { Icon } from './Icon'
import { ask, toast } from './overlay'
import { DistribuirSheet } from './constancia'

export const Dot = ({ color, size = 8 }: { color: string; size?: number }) => <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />

/** Barra fina de progresso (rosa = progresso). */
export function Bar({ value, total, label }: { value: number; total: number; label: string }) {
  const c = useColors()
  const pct = total ? Math.round((value / total) * 100) : 0
  return (
    <View role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemax={total} style={{ height: 4, borderRadius: 2, backgroundColor: c.line, overflow: 'hidden' }}>
      <View dataSet={{ bar: '1' }} style={{ width: `${pct}%`, height: 4, borderRadius: 2, backgroundColor: PINK }} />
    </View>
  )
}

/** Passos de produção na ficha: marcar com um toque, e "Pronto para publicar" sem exigir todos. */
export function Steps({ p }: { p: Post }) {
  const c = useColors()
  const g = progress(p)
  if (!g) return null
  return (
    <View style={{ gap: 8 }}>
      <Row style={{ justifyContent: 'space-between' }}><Txt v="meta" bold>Produção</Txt><Txt v="meta" sub>{nextLabel(p)}</Txt></Row>
      <Bar value={g.ready ? g.total : g.done} total={g.total} label="Progresso da produção" />
      <Row wrap style={{ gap: 6 }}>
        {stepsOf(p).map(([k, l]) => {
          const on = !!p.steps?.[k]
          return (
            <Pressable key={k} role="checkbox" aria-checked={on} onPress={() => { toggleStep(p.id, k); if (!on) play('check', get().settings.sounds) }}
              style={({ hovered }: any) => ({ minHeight: 36, paddingHorizontal: 12, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: on ? PINK : c.line, backgroundColor: on ? c.sel : hovered ? c.soft : 'transparent' })}>
              <View key={String(on)} dataSet={{ anim: on ? 'pop' : undefined }}><Icon name={on ? 'check' : 'plus'} size={14} color={on ? PINK : c.sub} /></View>
              <Txt v="meta" bold={on}>{l}</Txt>
            </Pressable>
          )
        })}
      </Row>
      <Switch label="Pronto para publicar" on={!!p.ready} onChange={(ready) => setPost(p.id, { ready: ready || undefined })} />
    </View>
  )
}

/** Na ficha de um Short: de qual vídeo longo ele saiu. */
export function ParentLine({ p }: { p: Post }) {
  const d = useData()
  const c = useColors()
  const par = parentOf(d, p)
  if (!par) return null
  return (
    <Row style={{ gap: 8, padding: 10, borderRadius: 12, backgroundColor: c.soft }}>
      <Dot color={familyColor(par.id)} />
      <Txt v="meta" sub>Short de</Txt>
      <Pressable role="link" onPress={() => openPost(par.id)} style={{ flex: 1 }}><Txt v="meta" bold numberOfLines={1} style={{ textDecorationLine: 'underline' }}>{par.title || 'Sem título'}</Txt></Pressable>
      <IconBtn icon="x" label="Desligar do vídeo longo" onPress={() => { linkShort(p.id, undefined); toast('Short desligado do vídeo longo', 'Desfazer', () => linkShort(p.id, par.id)) }} />
    </Row>
  )
}

const STAGE_OPTS: Stage[] = ['fazendo', 'agendado', 'publicado']
function ChildRow({ k }: { k: Post }) {
  const d = useData()
  const c = useColors()
  const z = d.settings.timezone
  const changeStage = async () => {
    const v = await ask(`Etapa de “${k.title || 'Sem título'}”`, STAGE_OPTS.map((s) => ({ label: STAGE[s], value: s, on: k.stage === s })))
    if (v && v !== k.stage) setStage(k.id, v as Stage)
  }
  const unlink = () => { linkShort(k.id, undefined); toast('Short desligado', 'Desfazer', () => linkShort(k.id, k.parentId)) }
  return (
    <Row wrap style={{ gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderColor: c.line }}>
      <Pressable role="button" aria-label={`Abrir ${k.title}`} onPress={() => openPost(k.id)} style={{ flexGrow: 1, flexBasis: 200, minHeight: 40, justifyContent: 'center' }}>
        <Txt numberOfLines={1}>{k.title || 'Sem título'}</Txt>
        <Txt v="meta" sub numberOfLines={1}>{[k.date ? (k.stage === 'publicado' ? 'Publicado ' : '') + when(k.date, z) : 'Sem data', k.yt && k.stage === 'publicado' ? `${(k.stats?.views ?? k.yt.views).toLocaleString('pt-BR')} visualizações` : nextLabel(k)].filter(Boolean).join(' · ')}</Txt>
      </Pressable>
      <Btn small label={STAGE[k.stage]} onPress={changeStage} />
      <DateButton label="Data" day={k.date ? dayOf(k.date, z) : undefined} time={k.date ? timeOf(k.date, z) : undefined}
        onSave={(day, time) => setPost(k.id, { date: toIso(day, time || '18:00', z) })} onClear={() => setPost(k.id, { date: undefined })} />
      <IconBtn icon="x" label={`Desligar ${k.title}`} onPress={unlink} />
    </Row>
  )
}

/** Na ficha do vídeo longo: os Shorts cortados dele. */
export function ShortsSection({ p }: { p: Post }) {
  const d = useData()
  const [title, setTitle] = useState('')
  const [dist, setDist] = useState(false)
  if (!canBeParent(p)) return null
  const kids = childrenOf(d, p.id).sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9'))
  if (p.format !== 'longo' && !kids.length) return null
  const n = familyCount(d, p.id)
  const add = () => { const t = title.trim(); if (!t) return; createShort(p.id, t); setTitle('') }
  const link = async () => {
    const xs = linkable(d, p).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 12)
    if (!xs.length) { toast('Nenhum Short sem vínculo para ligar'); return }
    const v = await ask('Ligar qual Short a este vídeo?', xs.map((x) => ({ label: `${x.title || 'Sem título'}${x.yt ? ' (no YouTube)' : ''}`, value: x.id })), 'Aparecem os Shorts que ainda não estão ligados a nenhum vídeo longo.')
    if (v) { linkShort(v, p.id); toast('Short ligado', 'Desfazer', () => linkShort(v, undefined)) }
  }
  return (
    <View style={{ gap: 8 }}>
      <Row style={{ gap: 8 }}><Dot color={familyColor(p.id)} /><Txt v="meta" bold style={{ flex: 1 }}>Shorts deste vídeo</Txt>{n.total > 0 && <Txt v="meta" sub>{n.publicado} de {n.total} publicados</Txt>}</Row>
      {n.total > 0 && <Bar value={n.publicado} total={n.total} label="Shorts publicados" />}
      {n.total > 0 && <Txt v="meta" sub>{[n.agendado && `${n.agendado} agendado${n.agendado > 1 ? 's' : ''}`, n.fazendo && `${n.fazendo} em produção`, n.ideia && `${n.ideia} ideia${n.ideia > 1 ? 's' : ''}`].filter(Boolean).join(', ') || 'Todos publicados'}</Txt>}
      <View>{kids.map((k) => <ChildRow key={k.id} k={k} />)}</View>
      <Row style={{ gap: 8 }}>
        <Field label="Novo Short deste vídeo" hideLabel placeholder="Título do Short e Enter" value={title} onChangeText={setTitle} onSubmitEditing={add} style={{ flex: 1 }} />
        <Btn label="Criar Short" disabled={!title.trim()} onPress={add} />
      </Row>
      <Row wrap style={{ gap: 8 }}>
        <Btn small kind="ghost" icon="link" label="Ligar Short que já existe" onPress={link} />
        {kids.some((k) => !k.date && k.stage !== 'publicado' && !k.yt) && <Btn small icon="calendar" label="Distribuir Shorts" onPress={() => setDist(true)} />}
      </Row>
      {dist && <DistribuirSheet parent={p} onClose={() => setDist(false)} />}
    </View>
  )
}

/** Linhas extras do cartão: próxima ação, Shorts do longo, origem do Short. */
export function CardFamily({ p }: { p: Post }) {
  const d = useData()
  const c = useColors()
  const g = progress(p)
  const par = parentOf(d, p)
  const n = canBeParent(p) ? familyCount(d, p.id) : undefined
  return (
    <>
      {par && <Row style={{ gap: 6 }}><Dot color={familyColor(par.id)} size={6} /><Txt v="meta" sub numberOfLines={1} style={{ flex: 1 }}>de {par.title || 'Sem título'}</Txt></Row>}
      {n && n.total > 0 && <Row style={{ gap: 6 }}><Dot color={familyColor(p.id)} size={6} /><Txt v="meta" sub numberOfLines={1}>{n.total} Short{n.total > 1 ? 's' : ''} · {n.publicado} publicado{n.publicado === 1 ? '' : 's'}{n.agendado ? ` · ${n.agendado} agendado${n.agendado > 1 ? 's' : ''}` : ''}{n.fazendo ? ` · ${n.fazendo} em produção` : ''}</Txt></Row>}
      {g && <View style={{ gap: 4 }}><Txt v="meta" bold={g.ready} color={g.ready ? c.link : c.sub} numberOfLines={1}>{nextLabel(p)}</Txt><Bar value={g.ready ? g.total : g.done} total={g.total} label="Progresso" /></View>}
    </>
  )
}
