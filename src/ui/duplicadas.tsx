/** Duplicadas: mesclar fichas, procurar fichas repetidas e confirmar vídeos do YouTube em dúvida. */
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { create } from 'zustand'
import { dayOf, shortDay } from '../lib/date'
import { STAGE } from '../lib/labels'
import { norm, similar } from '../lib/youtube'
import { clash, conflicts, type MergeChoice, type MergeField } from '../model'
import { openPost } from '../nav'
import { mergePosts, useData } from '../store'
import { resolvePending } from '../sync'
import { PINK, useColors } from '../theme'
import type { Data, Post } from '../types'
import { Btn, Cover, Field, Pick, Row, Txt } from './base'
import { Sheet, toast } from './overlay'

interface M { a?: string; b?: string; list?: boolean; pending?: boolean }
export const useDup = create<M>(() => ({}))
export const startMerge = (a: string, b?: string) => useDup.setState({ a, b, list: false })

const LABEL: Record<MergeField, string> = { title: 'Título', format: 'Formato', stage: 'Etapa', date: 'Data', notes: 'Anotações', script: 'Roteiro', tema: 'Tema', coverId: 'Capa' }
const cut = (s: string, n = 42) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s)
function show(p: Post, k: MergeField, z: string) {
  const v = p[k]
  if (k === 'format') return v === 'short' ? 'Short' : 'Longo'
  if (k === 'stage') return STAGE[p.stage]
  if (k === 'date') return shortDay(dayOf(p.date!, z))
  if (k === 'coverId') return 'esta capa'
  return cut(String(v).replace(/\s+/g, ' '))
}

/** Pares de fichas que parecem a mesma: mesmo vídeo do YouTube ou título quase igual. */
export function dupes(d: Data, only?: string): [Post, Post][] {
  const out: [Post, Post][] = []
  const xs = d.posts
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) {
    const a = xs[i], b = xs[j]
    if (only && a.id !== only && b.id !== only) continue
    if (clash(a, b)) continue
    const sameVideo = !!a.yt && a.yt.id === b.yt?.id
    const sameTitle = !!norm(a.title) && (norm(a.title) === norm(b.title) || similar(a.title, b.title) >= 0.75)
    if (sameVideo || sameTitle) out.push([a, b])
  }
  return out.slice(0, 30)
}

const Row2 = ({ p, right }: { p: Post; right: React.ReactNode }) => {
  const c = useColors()
  return (
    <Row style={{ gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderColor: c.line }}>
      <View style={{ flex: 1 }}>
        <Txt numberOfLines={2}>{p.title || 'Sem título'}</Txt>
        <Txt v="meta" sub>{STAGE[p.stage]}{p.format ? ` · ${p.format === 'short' ? 'Short' : 'Longo'}` : ''}{p.yt ? ' · no YouTube' : ''}</Txt>
      </View>
      {right}
    </Row>
  )
}

export function MergeSheet() {
  const { a, b } = useDup()
  const d = useData()
  const [q, setQ] = useState('')
  const [choice, setChoice] = useState<MergeChoice>({})
  const A = d.posts.find((x) => x.id === a)
  if (!a || !A) return null
  const close = () => { useDup.setState({ a: undefined, b: undefined }); setChoice({}); setQ('') }
  const B = d.posts.find((x) => x.id === b)
  if (!B) {
    const sug = dupes(d, a).map(([x, y]) => (x.id === a ? y : x))
    const others = d.posts.filter((x) => x.id !== a && !sug.includes(x) && (!q.trim() || norm(x.title).includes(norm(q))))
    return (
      <Sheet title="Mesclar com qual ficha?" onClose={close} width={600}>
        <Txt sub>“{cut(A.title || 'Sem título', 60)}” fica, com o que a outra tiver de diferente. A outra some.</Txt>
        {sug.length > 0 && <View><Txt v="meta" bold>Parecem a mesma</Txt>{sug.map((x) => <Row2 key={x.id} p={x} right={<Btn small label="Escolher" onPress={() => useDup.setState({ b: x.id })} />} />)}</View>}
        <Field label="Buscar ficha" value={q} onChangeText={setQ} placeholder="Título" />
        <View>{others.slice(0, 12).map((x) => <Row2 key={x.id} p={x} right={<Btn small label="Escolher" onPress={() => useDup.setState({ b: x.id })} />} />)}</View>
      </Sheet>
    )
  }
  if (clash(A, B)) return (
    <Sheet title="Não dá para mesclar" onClose={close} footer={<Btn kind="pink" label="Voltar" onPress={() => useDup.setState({ b: undefined })} />}>
      <Txt>As duas fichas estão ligadas a vídeos diferentes do YouTube. Cada vídeo precisa da sua própria ficha.</Txt>
    </Sheet>
  )
  const z = d.settings.timezone
  const cs = conflicts(A, B)
  const go = () => {
    const undo = mergePosts(A.id, B.id, choice)
    close()
    toast('Fichas mescladas', 'Desfazer', undo)
  }
  return (
    <Sheet title="Mesclar fichas" onClose={close} width={640}
      footer={<><Btn kind="pink" label="Mesclar fichas" onPress={go} /><Btn label="Escolher outra" onPress={() => useDup.setState({ b: undefined })} /></>}>
      <Txt sub>Fica uma ficha só. O que só uma das duas tem é mantido. Links e favorito se juntam{A.yt || B.yt ? ', e o vínculo com o YouTube continua' : ''}.</Txt>
      {cs.length === 0 ? <Txt>As duas não têm nada em conflito.</Txt> : cs.map((k) => {
        const latest = (B.at?.[k] ?? B.updatedAt) > (A.at?.[k] ?? A.updatedAt) ? 'b' : 'a'
        const opts: [string, string][] = [['a', show(A, k, z)], ['b', show(B, k, z)]]
        if (k === 'notes' || k === 'script') opts.push(['ambos', 'Manter os dois'])
        return <Pick key={k} label={LABEL[k]} value={choice[k] ?? latest} options={opts as any} onChange={(v) => setChoice({ ...choice, [k]: v as any })} />
      })}
    </Sheet>
  )
}

export function DupesSheet() {
  const open = useDup((s) => s.list)
  const d = useData()
  if (!open) return null
  const xs = dupes(d)
  const close = () => useDup.setState({ list: false })
  return (
    <Sheet title="Fichas duplicadas" onClose={close} width={640} footer={<Btn kind="pink" label="Fechar" onPress={close} />}>
      {xs.length ? <Txt sub>Pares com o mesmo vídeo do YouTube ou título quase igual. Confira antes de mesclar.</Txt> : <Txt>Nenhuma ficha parece repetida.</Txt>}
      {xs.map(([a, b]) => (
        <View key={a.id + b.id} style={{ gap: 4, paddingVertical: 8 }}>
          <Txt numberOfLines={1}>{a.title || 'Sem título'}</Txt>
          <Txt numberOfLines={1} sub>{b.title || 'Sem título'}</Txt>
          <Row style={{ gap: 8 }}><Btn small label="Mesclar" onPress={() => useDup.setState({ list: false, a: a.yt ? a.id : b.yt ? b.id : a.id, b: a.yt ? b.id : b.yt ? a.id : b.id })} /></Row>
        </View>
      ))}
    </Sheet>
  )
}

/** Card em Hoje quando há vídeo do YouTube em dúvida. */
export function PendingCard() {
  const n = useData().youtube.pending?.length ?? 0
  const c = useColors()
  if (!n) return null
  return (
    <Pressable role="button" onPress={() => useDup.setState({ pending: true })} style={({ hovered }: any) => ({ padding: 12, borderRadius: 16, borderWidth: 2, borderColor: PINK, backgroundColor: hovered ? c.soft : 'transparent', gap: 2 })}>
      <Txt bold>{n === 1 ? '1 vídeo do YouTube precisa de você' : `${n} vídeos do YouTube precisam de você`}</Txt>
      <Txt v="meta" sub>Não deu para saber com certeza de qual ficha {n === 1 ? 'ele é' : 'eles são'}. Toque para escolher.</Txt>
    </Pressable>
  )
}
export function PendingSheet() {
  const open = useDup((s) => s.pending)
  const d = useData()
  if (!open) return null
  const xs = d.youtube.pending ?? []
  const close = () => useDup.setState({ pending: false })
  const z = d.settings.timezone
  return (
    <Sheet title="Vídeos para confirmar" onClose={close} width={640} footer={<Btn kind="pink" label="Fechar" onPress={close} />}>
      {!xs.length && <Txt>Tudo confirmado.</Txt>}
      {xs.map((q) => {
        const when = q.video.publishAt ?? q.video.publishedAt
        return (
          <View key={q.video.id} style={{ gap: 8, paddingVertical: 8 }}>
            <Row style={{ gap: 12, alignItems: 'flex-start' }}>
              <View style={{ width: 120 }}><Cover uri={q.video.thumb} title={q.video.title} ratio={16 / 9} bare /></View>
              <View style={{ flex: 1 }}>
                <Txt bold numberOfLines={2}>{q.video.title}</Txt>
                <Txt v="meta" sub>{q.video.seconds <= 180 ? 'Short' : 'Longo'}{when ? ` · ${shortDay(dayOf(when, z))}` : ''} · no YouTube</Txt>
              </View>
            </Row>
            <Txt v="meta" bold>É uma destas fichas?</Txt>
            {q.candidates.map((id) => d.posts.find((p) => p.id === id)).filter((p): p is Post => !!p && !p.yt).map((p) => (
              <Row2 key={p.id} p={p} right={<Row style={{ gap: 4 }}><Btn small label="Abrir" kind="ghost" onPress={() => { close(); openPost(p.id) }} /><Btn small kind="pink" label="É esta" onPress={() => { resolvePending(q.video.id, p.id); toast('Vídeo ligado à ficha') }} /></Row>} />
            ))}
            <Btn small label="Nenhuma: criar ficha nova" onPress={() => { resolvePending(q.video.id); toast('Ficha nova criada') }} style={{ alignSelf: 'flex-start' }} />
          </View>
        )
      })}
    </Sheet>
  )
}
