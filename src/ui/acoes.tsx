/** Rotina: fixar, preparar publicação, adiar, criar continuação e o menu de contexto dos cartões. */
import { useState } from 'react'
import { View } from 'react-native'
import { postponed, prep, POSTPONE, type Postpone } from '../lib/acoes'
import { copy } from '../lib/copy'
import { STAGE } from '../lib/labels'
import { openPost } from '../nav'
import { createContinuation, get, setPost, setStage, today, useData } from '../store'
import { useColors } from '../theme'
import type { Post, Stage } from '../types'
import { Btn, Chip, Cover, Row, Txt } from './base'
import { startMerge } from './duplicadas'
import { ask, Sheet, toast } from './overlay'
import { deletePost, openUrl } from './post'
import { play } from '../lib/som'

export function postpone(p: Post, kind: Postpone) {
  const before = p.date
  setPost(p.id, { date: postponed(get(), p, kind, today()) })
  toast('Data adiada', 'Desfazer', () => setPost(p.id, { date: before }))
}
export function togglePin(p: Post) {
  setPost(p.id, { pinned: p.pinned ? undefined : true })
  toast(p.pinned ? 'Desafixada' : 'Fixada no topo de Hoje')
}
export function continuation(p: Post) { const id = createContinuation(p.id); toast('Ideia de continuação criada'); openPost(id) }

/** Botões do topo da ficha. */
export function FichaActions({ p, onPrep }: { p: Post; onPrep: () => void }) {
  return (
    <Row wrap style={{ gap: 6 }}>
      <Chip icon="pin" label={p.pinned ? 'Fixada' : 'Fixar'} on={!!p.pinned} onPress={() => togglePin(p)} />
      {(p.stage === 'fazendo' || p.stage === 'agendado') && <Chip icon="send" label="Preparar publicação" on={false} onPress={onPrep} />}
      {p.stage === 'publicado' && <Chip icon="plus" label="Criar continuação" on={false} onPress={() => continuation(p)} />}
    </Row>
  )
}
/** Adiar rápido, ao lado da data. */
export function PostponeRow({ p }: { p: Post }) {
  if (p.stage === 'publicado' || p.stage === 'ideia') return null
  return (
    <Row wrap style={{ gap: 6 }}>
      <Txt v="meta" sub>Adiar:</Txt>
      {POSTPONE.map(([k, l]) => <Btn key={k} small kind="ghost" label={l} onPress={() => postpone(p, k)} />)}
    </Row>
  )
}

/** Tudo pronto para colar no YouTube Studio. O app não envia nada. */
export function PrepSheet({ p, onClose }: { p: Post; onClose: () => void }) {
  const d = useData()
  const c = useColors()
  const r = prep(d, p)
  const Item = ({ label, value, empty }: { label: string; value?: string; empty: string }) => (
    <View style={{ gap: 4 }}>
      <Row style={{ justifyContent: 'space-between' }}><Txt v="meta" bold>{label}</Txt>{value ? <Btn small icon="copy" label={`Copiar ${label.toLowerCase()}`} onPress={() => copy(value, `${label} copiado`)} /> : null}</Row>
      <View style={{ padding: 10, borderRadius: 12, backgroundColor: c.soft }}><Txt v={value ? 'body' : 'meta'} sub={!value} selectable>{value || empty}</Txt></View>
    </View>
  )
  return (
    <Sheet title="Preparar publicação" onClose={onClose} width={640}
      footer={<><Btn kind="pink" icon="external-link" label="Abrir o YouTube Studio" onPress={() => openUrl(p.yt ? `https://studio.youtube.com/video/${p.yt.id}/edit` : 'https://studio.youtube.com')} /><Btn icon="copy" label="Copiar descrição completa" disabled={!r.full} onPress={() => copy(r.full, 'Descrição copiada')} /></>}>
      <Txt v="meta" sub>Copie e cole no Studio. A descrição vem das Anotações; as hashtags são as que você escreveu nelas.</Txt>
      {p.coverId ? <View style={{ width: 240 }}><Cover id={p.coverId} title={p.title} ratio={p.format === 'short' ? 9 / 16 : 16 / 9} /></View> : null}
      <Item label="Título" value={r.title} empty="Sem título" />
      <Item label="Descrição" value={r.description} empty="Escreva a descrição nas Anotações da ficha." />
      <Item label="Hashtags" value={r.hashtags} empty="Nenhuma hashtag nas Anotações." />
      <Item label="Data e horário" value={r.when} empty="Sem data marcada." />
    </Sheet>
  )
}

/** Botão direito (PC) ou toque longo (celular) num cartão. */
export async function contextMenu(p: Post) {
  const opts = [
    { label: 'Abrir', value: 'abrir' },
    ...(['fazendo', 'agendado', 'publicado'] as Stage[]).filter((s) => s !== p.stage).map((s) => ({ label: `Mover para ${STAGE[s]}`, value: 'etapa:' + s })),
    ...(p.stage !== 'publicado' && p.stage !== 'ideia' ? POSTPONE.map(([k, l]) => ({ label: `Adiar: ${l.toLowerCase()}`, value: 'adiar:' + k })) : []),
    { label: p.pinned ? 'Desafixar' : 'Fixar no topo de Hoje', value: 'fixar' },
    ...(p.stage === 'publicado' ? [{ label: 'Criar continuação', value: 'continuar' }] : []),
    { label: 'Mesclar com outra ficha', value: 'mesclar' },
    { label: 'Excluir', value: 'excluir', danger: true },
  ]
  const v = await ask(p.title || 'Sem título', opts)
  if (!v) return
  if (v === 'abrir') openPost(p.id)
  else if (v.startsWith('etapa:')) { const s = v.slice(6) as Stage; setStage(p.id, s); if (s === 'publicado') play('publicado', get().settings.sounds); toast(`Movido para ${STAGE[s]}`, 'Desfazer', () => setPost(p.id, { stage: p.stage, date: p.date })) }
  else if (v.startsWith('adiar:')) postpone(p, v.slice(6) as Postpone)
  else if (v === 'fixar') togglePin(p)
  else if (v === 'continuar') continuation(p)
  else if (v === 'mesclar') startMerge(p.id)
  else if (v === 'excluir') deletePost(p)
}

