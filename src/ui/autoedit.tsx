/** O que o AutoEdit mostra no Estúdio: progresso da edição, botão para abrir e a sugestão de publicação. Só no programa do PC. */
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { plural } from '../lib/text'
import { aplicarPublicacao, emEdicao, feitos, mostraAutoEdit, mostraProgresso, PASSOS, ponte, resumo, usePonte, videoDoPost } from '../lib/ponte'
import { openPost, root } from '../nav'
import { get, setPost, useData } from '../store'
import { PINK, useColors } from '../theme'
import type { Post, Sugestao } from '../types'
import { Bar, Btn, Pick, Row, Tag, Txt } from './base'
import { Icon } from './Icon'
import { toast } from './overlay'

const dur = (s: number) => { const t = Math.round(s); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` }

/** Guarda a sugestão no post. Devolve false se o post não existe mais. */
export function sugerir(postId: string, s: Sugestao) {
  const p = get().posts.find((x) => x.id === postId)
  if (!p) return false
  setPost(postId, { sugestao: s })
  toast('O AutoEdit sugeriu título, descrição e capítulos', 'Abrir', () => openPost(postId))
  return true
}

export async function abrirNoAutoEdit(p: Post) {
  if (!ponte) return
  try {
    const r = await ponte.abrirNoAutoEdit({ id: p.id, title: p.title, notes: p.notes, script: p.script })
    if (!r.ok) toast(r.erro ?? 'Não deu para abrir o AutoEdit')
    else if (r.erro) toast(r.erro)
    else toast(r.abriu ? 'Abrindo o AutoEdit…' : 'Abrindo no AutoEdit')
  } catch { toast('Não deu para abrir o AutoEdit') }
}

/** Linha fininha no cartão: "AutoEdit ▬▬▬ 3/5". */
export function AeCard({ p }: { p: Post }) {
  const videos = usePonte((s) => s.videos)
  const v = ponte && mostraProgresso(p) ? videoDoPost(videos, p.id) : undefined
  if (!v && !p.sugestao) return null
  return (
    <View style={{ gap: 4 }}>
      {v && <Row style={{ gap: 8 }} aria-label={`AutoEdit: ${feitos(v)} de ${PASSOS.length} etapas. ${resumo(v)}`}>
        <Icon name="scissors" size={14} color={PINK} />
        <View style={{ flex: 1 }}><Bar done={feitos(v)} total={PASSOS.length} /></View>
      </Row>}
      {p.sugestao && <Tag icon="send" strong label="Sugestão do AutoEdit" />}
    </View>
  )
}

/** Bloco da ficha: progresso, onde parou e "Editar no AutoEdit". */
export function AeBloco({ p }: { p: Post }) {
  const c = useColors()
  const { instalado, online, videos } = usePonte()
  if (!ponte || !mostraAutoEdit(p)) return null
  const v = videoDoPost(videos, p.id)
  const sub = v ? [resumo(v), v.durationFinal ? `vídeo final ${dur(v.durationFinal)}` : ''].filter(Boolean).join(' · ')
    : instalado ? 'Nenhum vídeo ligado a esta postagem ainda.' : 'Abra o AutoEdit uma vez neste PC para ligar os dois.'
  return (
    <View style={{ gap: 10, padding: 16, borderRadius: 16, backgroundColor: c.soft }}>
      <Row style={{ gap: 8 }}>
        <Icon name="scissors" size={18} color={PINK} />
        <Txt v="meta" bold style={{ flex: 1 }}>AutoEdit</Txt>
        {instalado && <Txt v="meta" sub>{online ? 'aberto' : 'fechado'}</Txt>}
      </Row>
      {v && mostraProgresso(p) && <Bar done={feitos(v)} total={PASSOS.length} />}
      <Txt v="meta" sub>{sub}</Txt>
      {instalado && <Btn small kind={v ? 'line' : 'pink'} icon="scissors" label="Editar no AutoEdit" onPress={() => abrirNoAutoEdit(p)} style={{ alignSelf: 'flex-start' }} />}
    </View>
  )
}

/** "O AutoEdit sugeriu título, descrição e capítulos", com Aplicar e Ignorar. */
export function SugestaoBanner({ p }: { p: Post }) {
  const c = useColors()
  const s = p.sugestao
  const [titulo, setTitulo] = useState<string>('')
  if (!s) return null
  const opts: [string, string][] = [['', 'Manter o atual'], ...s.titulos.map((t) => [t, t] as [string, string])]
  const aplicar = () => {
    const x: Partial<Post> = { sugestao: undefined }
    if (s.descricao || s.capitulos) x.notes = aplicarPublicacao(p.notes, s.descricao, s.capitulos)
    if (titulo) x.title = titulo
    const antes = { notes: p.notes, title: p.title, sugestao: s }
    setPost(p.id, x)
    toast(titulo ? 'Título e publicação aplicados' : 'Publicação aplicada nas anotações', 'Desfazer', () => setPost(p.id, antes))
  }
  const caps = s.capitulos ? s.capitulos.split('\n').filter((l) => l.trim()).length : 0
  return (
    <View role="region" aria-label="Sugestão do AutoEdit" style={{ gap: 10, padding: 16, borderRadius: 16, borderWidth: 2, borderColor: PINK, backgroundColor: c.sel }}>
      <Row style={{ gap: 8 }}><Icon name="send" size={18} color={c.ink} /><Txt bold style={{ flex: 1 }}>O AutoEdit sugeriu título, descrição e capítulos</Txt></Row>
      {s.titulos.length > 0 && <Pick label="Título" value={titulo} options={opts} onChange={setTitulo} />}
      {!!s.descricao && <Txt v="meta" sub numberOfLines={3}>{s.descricao}</Txt>}
      {caps > 0 && <Txt v="meta" sub>{plural(caps, 'capítulo', 'capítulos')} · vão para as anotações em “## Publicação”</Txt>}
      <Row wrap style={{ gap: 8 }}>
        <Btn small kind="pink" label="Aplicar" onPress={aplicar} />
        <Btn small kind="ghost" label="Ignorar" onPress={() => { setPost(p.id, { sugestao: undefined }); toast('Sugestão ignorada', 'Desfazer', () => setPost(p.id, { sugestao: s })) }} />
      </Row>
    </View>
  )
}

/** No Hoje: "AutoEdit: 1 vídeo em edição". */
export function AeHoje() {
  const d = useData()
  const c = useColors()
  const { instalado, online, videos } = usePonte()
  if (!ponte || !instalado) return null
  const xs = emEdicao(videos, d.posts)
  const ligado = xs.length === 1 && xs[0].postId && d.posts.some((p) => p.id === xs[0].postId) ? xs[0].postId : null
  const sug = d.posts.filter((p) => p.sugestao).length
  const txt = `AutoEdit: ${xs.length ? plural(xs.length, 'vídeo em edição', 'vídeos em edição') : 'nada em edição'}`
  return (
    <Pressable role="link" aria-label={txt} onPress={() => (ligado ? openPost(ligado) : root('postagens'))}
      style={({ hovered }: any) => ({ marginTop: 8, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: c.line, backgroundColor: hovered ? c.soft : 'transparent', gap: 2 })}>
      <Row style={{ gap: 8 }}><Icon name="scissors" size={16} color={PINK} /><Txt bold style={{ flex: 1 }}>{txt}</Txt><Txt v="meta" sub>{online ? 'aberto' : 'fechado'}</Txt></Row>
      {xs.length === 1 && <Txt v="meta" sub numberOfLines={1}>{xs[0].name} · {feitos(xs[0])} de {PASSOS.length} etapas</Txt>}
      {sug > 0 && <Txt v="meta" sub>{plural(sug, 'sugestão de publicação esperando', 'sugestões de publicação esperando')}</Txt>}
    </Pressable>
  )
}
