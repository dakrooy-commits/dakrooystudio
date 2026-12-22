import { useEffect, useState } from 'react'
import { Image, Linking, Pressable, View } from 'react-native'
import { dayOf, shortDay, timeOf, toIso, when } from '../lib/date'
import { FORMAT, STAGE, STAGES } from '../lib/labels'
import { pickImage } from '../lib/media'
import { splitCapture } from '../lib/text'
import { closePost, openPost, useNav } from '../nav'
import { isLate } from '../select'
import { rememberOpen, removeFamily, removePost, setPost, setStage, today, useData, get } from '../store'
import { contextMenu, FichaActions, PostponeRow, PrepSheet } from './acoes'
import { web } from '../theme'
import { PINK, useColors } from '../theme'
import type { Format, Post, Stage } from '../types'
import { AeBloco, AeCard, SugestaoBanner } from './autoedit'
import { Btn, Chip, Cover, Field, IconBtn, Link, Pick, Row, Tag, Txt, useDrag } from './base'
import { ReadMode, ScriptTab } from './roteiro'
import { startMerge } from './duplicadas'
import { cardAnim } from './motion'
import { CardFamily, ParentLine, ShortsSection, Steps } from './familia'
import { CampaignSection } from './missoes'
import { childrenOf, familyColor, familyId } from '../lib/familia'
import { DateButton } from './dates'
import { Icon } from './Icon'
import { ask, confirm, Sheet, toast } from './overlay'

export const openUrl = (u: string) => Linking.openURL(/^https?:\/\//i.test(u) ? u : 'https://' + u).catch(() => toast('Não deu para abrir o link'))
export const nf = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
export const compact = (n: number) => n >= 1e6 ? nf(n / 1e6) + ' mi' : n >= 1e4 ? nf(n / 1e3) + ' mil' : nf(n)

export function moveTo(p: Post, stage: Stage) {
  if (p.stage === stage) return
  const from = p.stage
  setStage(p.id, stage)
  toast(`Movido para ${STAGE[stage]}`, 'Desfazer', () => setPost(p.id, { stage: from, date: p.date }))
}
export async function deletePost(p: Post) {
  const kids = childrenOf(get(), p.id)
  if (kids.length) {
    const v = await ask(`Excluir “${p.title || 'Sem título'}”?`, [
      { label: 'Excluir só o vídeo longo', value: 'so', danger: true },
      { label: `Excluir com os ${kids.length} Shorts`, value: 'todos', danger: true },
      { label: 'Cancelar', value: 'n' },
    ], `Ele tem ${kids.length} Short${kids.length > 1 ? 's' : ''} ligado${kids.length > 1 ? 's' : ''}. Excluindo só o longo, os Shorts continuam, soltos.`)
    if (v !== 'so' && v !== 'todos') return
    const undo = removeFamily(p.id, v === 'todos')
    closePost()
    toast(v === 'todos' ? 'Vídeo e Shorts excluídos' : 'Vídeo longo excluído', 'Desfazer', undo)
    return
  }
  const undo = removePost(p.id)
  closePost()
  toast(p.stage === 'ideia' ? 'Ideia excluída' : 'Postagem excluída', 'Desfazer', undo)
}

/** Linha de data: atrasado em destaque, publicado com check. */
export function When({ p }: { p: Post }) {
  const z = useData().settings.timezone
  if (!p.date) return p.stage === 'ideia' ? null : <Tag icon="calendar" label="Sem data" />
  if (p.stage === 'publicado') return <Tag icon="check" label={`Publicado ${when(p.date, z)}`} />
  if (isLate(p)) return <Tag icon="clock" strong label={`Atrasado, era ${when(p.date, z)}`} />
  return <Tag icon="calendar" label={when(p.date, z)} />
}

export function PostCard({ p, row }: { p: Post; row?: boolean }) {
  const c = useColors()
  const drag = useDrag(p.id)
  const d = useData()
  const img = p.yt?.thumb
  const fam = familyId(d, p)
  // Botão direito no PC abre o menu rápido do cartão.
  useEffect(() => {
    const el = drag.ref.current as HTMLElement | null
    if (!web || !el) return
    const f = (e: MouseEvent) => { e.preventDefault(); contextMenu(get().posts.find((x) => x.id === p.id) ?? p) }
    el.addEventListener('contextmenu', f)
    return () => el.removeEventListener('contextmenu', f)
  }, [p.id])
  return (
    <View ref={drag.ref} dataSet={{ card: '1', anim: cardAnim(p) }} style={{ borderLeftWidth: fam ? 4 : 1, borderLeftColor: fam ? familyColor(fam) : undefined, borderRadius: 16, borderWidth: 1, borderColor: c.dark ? c.raised : c.line, backgroundColor: c.raised, overflow: 'hidden' }}>
      <Pressable role="button" aria-label={`Abrir ${p.title}`} onPress={() => openPost(p.id)} onLongPress={() => contextMenu(p)} delayLongPress={450} style={({ hovered }: any) => [{ padding: 10, gap: 8, backgroundColor: hovered ? c.soft : 'transparent' }, row && { flexDirection: 'row', alignItems: 'center' }]}>
        {(img || p.coverId) && <View style={row ? { width: 96 } : null}><Cover uri={img} id={p.coverId} title={p.title} ratio={16 / 9} bare /></View>}
        <View style={{ gap: 4, flex: row ? 1 : undefined }}>
          <Txt bold numberOfLines={2}>{p.title || 'Sem título'}</Txt>
          <Row wrap style={{ gap: 12, rowGap: 2 }}>
            {p.format ? <Txt v="meta" sub>{FORMAT[p.format]}</Txt> : null}
            <When p={p} />
            {p.stage === 'publicado' && p.yt && <Tag icon="play" label={`${compact(p.yt.views)} visualizações`} />}
            {p.stage !== 'publicado' && p.script?.trim() ? <Tag icon="pencil" label="Com roteiro" /> : null}
          </Row>
          <AeCard p={p} />
          <CardFamily p={p} />
        </View>
      </Pressable>
    </View>
  )
}

/** Ficha única: ideia e postagem, tudo numa tela. */
export function PostSheet() {
  const id = useNav((s) => s.post)
  const d = useData()
  const p = d.posts.find((x) => x.id === id)
  useEffect(() => { if (id && p) rememberOpen(id) }, [id])
  if (!p) return null
  return <Ficha key={p.id} p={p} />
}
function Ficha({ p }: { p: Post }) {
  return <FichaIn p={p} />
}
function FichaIn({ p }: { p: Post }) {
  const d = useData()
  const c = useColors()
  const z = d.settings.timezone
  const [link, setLink] = useState('')
  const [tab, setTab] = useState<'post' | 'roteiro'>(p.stage === 'fazendo' && p.script ? 'roteiro' : 'post')
  const [reading, setReading] = useState(false)
  const [prepping, setPrepping] = useState(false)
  const set = (x: Partial<Post>) => setPost(p.id, x)
  const addLink = () => { const u = splitCapture(link).url || link.trim(); if (u) set({ links: [...p.links, u] }); setLink('') }
  const v = p.yt
  return (
    <>
    <Sheet title={p.stage === 'ideia' ? 'Ideia' : 'Postagem'} onClose={closePost} width={640}
      footer={<>
        <Btn kind="pink" label="Pronto" onPress={closePost} />
        {p.stage === 'ideia' && <Btn icon="play" label="Mover para Fazendo" onPress={() => moveTo(p, 'fazendo')} />}
        <View style={{ flex: 1 }} />
        <Btn icon="layers" label="Mesclar" onPress={() => { closePost(); startMerge(p.id) }} />
        <Btn kind="danger" icon="trash-2" label="Excluir" onPress={async () => { if (!v || await confirm('Excluir esta postagem?', 'Excluir', 'Ela some daqui, mas o vídeo continua no YouTube. Na próxima atualização ele volta como postagem nova.')) deletePost(p) }} />
      </>}>
      <SugestaoBanner p={p} />
      {p.stage !== 'ideia' || p.script ? (
        <Row role="tablist" style={{ gap: 4, borderBottomWidth: 1, borderColor: c.line, marginTop: -8 }}>
          {([['post', 'Postagem'], ['roteiro', p.script ? 'Roteiro' : 'Roteiro (vazio)']] as const).map(([k, l]) => (
            <Pressable key={k} role="tab" aria-selected={tab === k} onPress={() => setTab(k)} style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', borderBottomWidth: 3, borderColor: tab === k ? PINK : 'transparent', marginBottom: -1 }}>
              <Txt bold={tab === k} sub={tab !== k}>{l}</Txt>
            </Pressable>
          ))}
        </Row>
      ) : null}
      {tab === 'roteiro' ? <ScriptTab p={p} onRead={() => setReading(true)} /> : <>
      <FichaActions p={p} onPrep={() => setPrepping(true)} />
      <Field label="Título" value={p.title} onChangeText={(title) => set({ title: title.replace(/\n/g, ' ') })} multiline inputStyle={{ fontSize: 20, lineHeight: 28, minHeight: 56 }} placeholder="Do que é o vídeo?" />
      <Pick label="Etapa" value={p.stage} options={STAGES.map((s) => [s, STAGE[s]])} onChange={(s) => moveTo(p, s)} />
      <Pick label="Formato" value={p.format} options={[['short', 'Short'], ['longo', 'Longo']] as [Format, string][]} onChange={(format) => set({ format: p.format === format ? '' : format })} />
      {(p.stage !== 'ideia' || p.date) && (
        <View style={{ gap: 6, alignItems: 'flex-start' }}>
          <Txt v="meta" bold>{p.stage === 'publicado' ? 'Publicado em' : 'Data de postagem'}</Txt>
          <Row style={{ gap: 12 }}>
            <DateButton label={p.stage === 'publicado' ? 'Data de publicação' : 'Marcar data'} day={p.date ? dayOf(p.date, z) : undefined} time={p.date ? timeOf(p.date, z) : undefined}
              onSave={(day, time) => set({ date: toIso(day, time || '18:00', z) })} onClear={() => set({ date: undefined })} />
            <When p={p} />
          </Row>
          <PostponeRow p={p} />
        </View>
      )}
      <ParentLine p={p} />
      <Steps p={p} />
      <CampaignSection p={p} />
      <ShortsSection p={p} />
      {v && <YtBlock p={p} />}
      <AeBloco p={p} />
      <Field label="Anotações" value={p.notes} onChangeText={(notes) => set({ notes })} multiline placeholder="Legenda, hashtags, o que quiser" inputStyle={{ minHeight: 120 }} />
      <View style={{ gap: 4 }}>
        <Txt v="meta" bold>Links</Txt>
        {p.links.map((u, i) => (
          <Row key={u + i} style={{ gap: 4 }}>
            <Pressable role="link" onPress={() => openUrl(u)} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}><Txt color={c.link} numberOfLines={1} style={{ textDecorationLine: 'underline' }}>{u.replace(/^https?:\/\/(www\.)?/, '')}</Txt></Pressable>
            <IconBtn icon="x" label="Remover link" onPress={() => set({ links: p.links.filter((_, k) => k !== i) })} />
          </Row>
        ))}
        <Row style={{ gap: 8 }}><Field label="Adicionar link" hideLabel placeholder="Colar link de referência" value={link} onChangeText={setLink} onSubmitEditing={addLink} autoCapitalize="none" style={{ flex: 1 }} /><Btn label="Adicionar" disabled={!link.trim()} onPress={addLink} /></Row>
      </View>
      {!v && (
        <View style={{ gap: 8, alignItems: 'flex-start' }}>
          <Txt v="meta" bold>Capa</Txt>
          {p.coverId && <View style={{ width: 240 }}><Cover id={p.coverId} title={p.title} ratio={p.format === 'short' ? 9 / 16 : 16 / 9} /></View>}
          <Row style={{ gap: 8 }}>
            <Btn small icon="image" label={p.coverId ? 'Trocar capa' : 'Adicionar capa'} onPress={async () => { try { const x = await pickImage(); if (x) set({ coverId: x }) } catch { toast('Não deu para abrir a imagem') } }} />
            {p.coverId && <Btn small kind="ghost" label="Remover capa" onPress={() => set({ coverId: undefined })} />}
          </Row>
        </View>
      )}
      <Field label="Tema" value={p.tema} onChangeText={(tema) => set({ tema })} placeholder="CS2, Minecraft, vlog..." />
      </>}
    </Sheet>
    {prepping && <PrepSheet p={p} onClose={() => setPrepping(false)} />}
    {reading && <ReadMode p={p} onClose={() => setReading(false)} />}
    </>
  )
}
function YtBlock({ p }: { p: Post }) {
  const c = useColors()
  const v = p.yt!
  const s = p.stats
  const mm = (x: number) => `${Math.floor(x / 60)}:${String(Math.round(x % 60)).padStart(2, '0')}`
  const nums: [string, string][] = [
    ['Visualizações', nf(s?.views ?? v.views)], ['Curtidas', nf(v.likes)], ['Comentários', nf(v.comments)],
    ...(s ? [['Assistido em média', `${nf(s.avgPct)}% (${mm(s.avgSec)})`], ['Inscritos ganhos', nf(s.subs)]] as [string, string][] : []),
  ]
  return (
    <View style={{ gap: 12, padding: 16, borderRadius: 16, backgroundColor: c.soft }}>
      <Row style={{ gap: 12, alignItems: 'flex-start' }}>
        <View style={{ width: 120 }}><Image source={{ uri: v.thumb }} style={{ width: 120, aspectRatio: 16 / 9, borderRadius: 8, backgroundColor: c.sel }} accessibilityLabel={`Miniatura de ${v.title}`} /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <Row style={{ gap: 6 }}><Icon name="play" size={16} color={PINK} fill /><Txt v="meta" bold>No YouTube</Txt></Row>
          <Txt v="meta" numberOfLines={2}>{v.title}</Txt>
          <Txt v="meta" sub>{v.privacy === 'unlisted' ? 'Não listado' : v.privacy === 'private' ? (v.publishAt ? 'Agendado' : 'Privado') : 'Público'}</Txt>
        </View>
      </Row>
      {p.stage === 'publicado' && <Row wrap style={{ gap: 20, rowGap: 8 }}>{nums.map(([l, n]) => <View key={l}><Txt v="h3">{n}</Txt><Txt v="meta" sub>{l}</Txt></View>)}</Row>}
      <Row wrap style={{ gap: 8 }}>
        <Btn small icon="external-link" label="Abrir no YouTube" onPress={() => openUrl(`https://youtu.be/${v.id}`)} />
        <Btn small icon="external-link" label="Abrir no Studio" onPress={() => openUrl(`https://studio.youtube.com/video/${v.id}/edit`)} />
        <Link label="Desligar do YouTube" onPress={() => setPost(p.id, { yt: undefined, stats: undefined, ytIgnored: v.id })} />
      </Row>
    </View>
  )
}
export const shortWhen = (iso: string, z: string) => shortDay(dayOf(iso, z), today())
