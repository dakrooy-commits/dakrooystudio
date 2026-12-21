import { ScrollView, View } from 'react-native'
import { STAGE } from '../lib/labels'
import { openPost } from '../nav'
import { posts } from '../select'
import { addPost, get, setUi, useData } from '../store'
import { useColors, useWide } from '../theme'
import type { Post, Stage } from '../types'
import { Btn, Chip, Empty, Link, Page, Row, Txt, useDrag } from '../ui/base'
import { moveTo, PostCard } from '../ui/post'
import { familyColor, familyId } from '../lib/familia'
import { Dot } from '../ui/familia'
import type { Data } from '../types'

const COLS: Stage[] = ['fazendo', 'agendado', 'publicado']
const order = (s: Stage) => (a: Post, b: Post) => s === 'publicado' ? (b.date ?? '').localeCompare(a.date ?? '') : (a.date ?? '9').localeCompare(b.date ?? '9')
const novo = () => openPost(addPost({ stage: 'fazendo' }))
const RECENT = 30 * 864e5

/** Agrupa os Shorts com o vídeo longo de origem (opcional): família junta, com o nome do longo em cima. */
function Grouped({ xs, row }: { xs: Post[]; row?: boolean }) {
  const d = useData()
  if (!d.ui.posts.group) return <>{xs.map((p) => <PostCard key={p.id} p={p} row={row} />)}</>
  const groups = new Map<string, Post[]>()
  const solo: Post[] = []
  for (const p of xs) { const f = familyId(d, p); if (f) groups.set(f, [...(groups.get(f) ?? []), p]); else solo.push(p) }
  return (
    <>
      {[...groups].map(([f, ps]) => (
        <View key={f} style={{ gap: 8 }}>
          <Row style={{ gap: 6, paddingHorizontal: 4 }}><Dot color={familyColor(f)} /><Txt v="meta" bold numberOfLines={1} style={{ flex: 1 }}>{titleOf(d, f)}</Txt></Row>
          {ps.sort((a, b) => Number(b.id === f) - Number(a.id === f)).map((p) => <PostCard key={p.id} p={p} row={row} />)}
        </View>
      ))}
      {solo.map((p) => <PostCard key={p.id} p={p} row={row} />)}
    </>
  )
}
const titleOf = (d: Data, id: string) => d.posts.find((x) => x.id === id)?.title || 'Sem título'
function Column({ s, xs, more }: { s: Stage; xs: Post[]; more?: number }) {
  const c = useColors()
  const { ref, over } = useDrag(null, (id) => { const p = get().posts.find((x) => x.id === id); if (p) moveTo(p, s) })
  return (
    <View ref={ref} dataSet={{ over: String(over) }} style={{ flex: 1, minWidth: 260, maxWidth: 380, borderRadius: 16, backgroundColor: over ? c.sel : 'transparent', padding: 4 }}>
      <Row style={{ gap: 8, height: 44, paddingHorizontal: 4 }}><Txt v="h3" role="heading">{STAGE[s]}</Txt><Txt v="meta" sub>{xs.length + (more ?? 0)}</Txt></Row>
      <View style={{ gap: 12 }}>
        <Grouped xs={xs} />
        {!xs.length && <View style={{ borderWidth: 1, borderStyle: 'dashed', borderColor: c.line, borderRadius: 16, padding: 16 }}><Txt v="meta" sub>Arraste uma postagem para cá</Txt></View>}
        {!!more && <Link label={`Ver mais ${more} publicados`} onPress={() => setUi('posts', { allPublished: true })} />}
      </View>
    </View>
  )
}
export function Postagens() {
  const d = useData()
  const wide = useWide()
  const u = d.ui.posts
  const all = posts(d).filter((p) => !u.format || p.format === u.format)
  const of = (s: Stage) => all.filter((p) => p.stage === s).sort(order(s))
  const pub = of('publicado')
  const shown = u.allPublished ? pub : pub.filter((p) => !p.date || Date.now() - +new Date(p.date) < RECENT)
  const list = (s: Stage) => (s === 'publicado' ? shown : of(s))
  const chips = (
    <Row wrap style={{ gap: 6 }}>
      {[['', 'Todos'], ['short', 'Shorts'], ['longo', 'Longos']].map(([k, l]) => <Chip key={k} label={l} on={u.format === k} onPress={() => setUi('posts', { format: k })} />)}
      <Chip label="Agrupar por vídeo" icon="layers" on={u.group} onPress={() => setUi('posts', { group: !u.group })} />
    </Row>
  )
  const head = <Row wrap style={{ justifyContent: 'space-between', gap: 8 }}><Txt v="h1" role="heading">Postagens</Txt><Btn kind={wide ? 'pink' : 'line'} small={!wide} icon="plus" label="Nova postagem" onPress={novo} /></Row>
  if (!posts(d).length) return <Page k="postagens"><Txt v="h1" role="heading">Postagens</Txt><Empty title="Nenhuma postagem ainda" body="Mova uma ideia para Fazendo, ou crie uma postagem aqui." cta="Nova postagem" onPress={novo} /></Page>
  if (!wide) return (
    <Page k="postagens">
      {head}{chips}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 20 }}>
        {COLS.map((s) => <Chip key={s} label={`${STAGE[s]} ${of(s).length}`} on={u.stage === s} onPress={() => setUi('posts', { stage: s })} />)}
      </ScrollView>
      <View style={{ gap: 10 }}>
        <Grouped xs={list(u.stage)} row />
        {u.stage === 'publicado' && pub.length > shown.length && <Link label={`Ver mais ${pub.length - shown.length} publicados`} onPress={() => setUi('posts', { allPublished: true })} />}
        {!list(u.stage).length && <Empty title={`Nada em ${STAGE[u.stage]}`} body={u.format ? undefined : 'Escolha outra etapa acima.'} cta={u.format ? 'Limpar filtro' : undefined} onPress={() => setUi('posts', { format: '' })} />}
      </View>
    </Page>
  )
  return (
    <Page k="postagens" max={1240}>
      {head}{chips}
      <Row style={{ alignItems: 'flex-start', gap: 12 }}>
        {COLS.map((s) => <Column key={s} s={s} xs={list(s)} more={s === 'publicado' ? pub.length - shown.length : undefined} />)}
      </Row>
    </Page>
  )
}
