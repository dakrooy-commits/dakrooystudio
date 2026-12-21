import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { FORMAT } from '../lib/labels'
import { plain } from '../lib/text'
import { openPost } from '../nav'
import { ideas } from '../select'
import { capture, setPost, setUi, useData } from '../store'
import { useColors } from '../theme'
import type { Post } from '../types'
import { Btn, Chip, Empty, Field, IconBtn, Page, Row, Txt } from '../ui/base'
import { Mascot } from '../ui/Mascot'
import { cardAnim, recently } from '../ui/motion'
import { moveTo } from '../ui/post'
import { goodTheme } from '../lib/analise'
import { Icon } from '../ui/Icon'

function Idea({ p }: { p: Post }) {
  const c = useColors()
  const d = useData()
  return (
    <Row dataSet={{ anim: cardAnim(p) }} style={{ borderBottomWidth: 1, borderColor: c.line, minHeight: 64, gap: 4 }}>
      <Pressable role="button" aria-label={`Abrir ideia ${p.title}`} onPress={() => openPost(p.id)} style={({ hovered }: any) => ({ flex: 1, paddingVertical: 10, paddingHorizontal: 8, marginLeft: -8, borderRadius: 12, backgroundColor: hovered ? c.soft : 'transparent' })}>
        <Txt numberOfLines={2}>{p.title || 'Sem título'}</Txt>
        {p.tema && goodTheme(d, p.tema) ? <Row style={{ gap: 4 }}><Icon name="chart-line" size={12} color={c.link} /><Txt v="meta" color={c.link}>tema que costuma ir bem</Txt></Row> : null}
        {(p.format || p.tema || p.links.length > 0 || p.notes) ? <Txt v="meta" sub numberOfLines={1}>{[p.format && FORMAT[p.format], p.tema, p.links.length && `${p.links.length} link${p.links.length > 1 ? 's' : ''}`, p.notes && 'com anotações'].filter(Boolean).join(', ')}</Txt> : null}
      </Pressable>
      <View dataSet={{ anim: p.fav && recently(p.at?.fav, 800) ? 'pop' : undefined }}><IconBtn icon="star" label="Favorita" on={!!p.fav} onPress={() => setPost(p.id, { fav: !p.fav })} /></View>
      <Btn small label="Fazer" onPress={() => moveTo(p, 'fazendo')} />
    </Row>
  )
}
export function Ideias() {
  const d = useData()
  const u = d.ui.ideas
  const [text, setText] = useState('')
  const all = ideas(d)
  const xs = all
    .filter((p) => (!u.format || p.format === u.format) && (!u.fav || p.fav) && (!u.q || plain(p.title + ' ' + p.notes + ' ' + p.tema).includes(plain(u.q))))
    .sort((a, b) => Number(!!b.fav) - Number(!!a.fav) || b.updatedAt.localeCompare(a.updatedAt))
  const add = () => { if (text.trim()) { capture(text, (u.format as any) || ''); setText('') } }
  const filtered = !!(u.format || u.fav || u.q)
  return (
    <Page k="ideias" max={760}>
      <Txt v="h1" role="heading">Ideias</Txt>
      <Row style={{ gap: 8 }}>
        <Field label="Adicionar ideia" hideLabel placeholder="Escreva uma ideia ou cole um link e aperte Enter" value={text} onChangeText={setText} onSubmitEditing={add} submitBehavior="submit" style={{ flex: 1 }} />
        <Btn kind="pink" label="Salvar" disabled={!text.trim()} onPress={add} />
      </Row>
      {all.length > 0 && (
        <Row wrap style={{ gap: 6 }}>
          <Chip label="Shorts" on={u.format === 'short'} onPress={() => setUi('ideas', { format: u.format === 'short' ? '' : 'short' })} />
          <Chip label="Longos" on={u.format === 'longo'} onPress={() => setUi('ideas', { format: u.format === 'longo' ? '' : 'longo' })} />
          <Chip label="Favoritas" icon="star" on={u.fav} onPress={() => setUi('ideas', { fav: !u.fav })} />
          {all.length > 8 && <Field label="Buscar ideias" hideLabel placeholder="Buscar" value={u.q} onChangeText={(q) => setUi('ideas', { q })} style={{ flexGrow: 1, flexBasis: 160 }} />}
        </Row>
      )}
      {xs.length ? <View>{xs.map((p) => <Idea key={p.id} p={p} />)}</View>
        : filtered ? <Empty title="Nenhuma ideia com esses filtros" cta="Limpar filtros" onPress={() => setUi('ideas', { format: '', fav: false, q: '' })} />
          : <Empty art={<Mascot mood="ideia" size={130} />} title="Uma frase ou um link já basta" body="Quando decidir fazer, toque em Fazer e ela vai para Postagens." />}
    </Page>
  )
}
