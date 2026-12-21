import { produce } from 'immer'
import { create } from 'zustand'
const now = () => new Date().toISOString()
import type { Data, Format, Post, Settings, Stage } from './types'
import { dayOf } from './lib/date'
import { emptyData, hydrate, newPost } from './model'
export { emptyData, hydrate, newPost }
import { kv } from './lib/kv'
import { getMedia, putMedia } from './lib/media'
import { splitCapture } from './lib/text'

type Save = 'salvo' | 'salvando' | 'falha'
interface Store { d: Data; ready: boolean; loadError: boolean; save: Save }
export const useStore = create<Store>(() => ({ d: emptyData(), ready: false, loadError: false, save: 'salvo' }))
export const useData = () => useStore((s) => s.d)
export const get = () => useStore.getState().d

let timer: ReturnType<typeof setTimeout> | undefined
let seq = 0
export async function flush() {
  clearTimeout(timer)
  timer = undefined
  const mine = ++seq
  useStore.setState({ save: 'salvando' })
  try {
    await kv.set('dados', JSON.stringify(get()))
    if (mine === seq && !timer) useStore.setState({ save: 'salvo' })
  } catch {
    if (mine === seq) useStore.setState({ save: 'falha' })
  }
}
export function flushNow() {
  if (!useStore.getState().ready) return
  clearTimeout(timer)
  timer = undefined
  try { kv.setNow('dados', JSON.stringify(get())) } catch { useStore.setState({ save: 'falha' }) }
}
export function mut(fn: (d: Data) => void) {
  useStore.setState((s) => ({ d: produce(s.d, (x) => { fn(x as Data) }), save: 'salvando' }))
  clearTimeout(timer)
  timer = setTimeout(flush, 400)
}
export async function load() {
  try {
    const t = await kv.get('dados')
    const d = t ? hydrate(JSON.parse(t)) : emptyData()
    if (t && JSON.parse(t).version === 1) await kv.set('dados-versao-1', t)
    useStore.setState({ d, ready: true, loadError: false })
  } catch {
    // Não seguir com dados vazios: o próximo salvamento apagaria o arquivo existente.
    useStore.setState({ loadError: true })
  }
}

/** Rolagem das telas, para voltar ao mesmo ponto. */
export const scrollPos: Record<string, number> = {}
export const tz = () => get().settings.timezone
export const today = () => dayOf(new Date(), tz())

export function addPost(p: Partial<Post>) {
  const x = newPost(p)
  mut((d) => { d.posts.push(x) })
  return x.id
}
/** Captura rápida: uma frase, um link ou os dois. */
export function capture(text: string, format: Format) {
  const { url, text: t } = splitCapture(text)
  let host = ''
  try { host = url ? new URL(url).hostname.replace(/^www\./, '') : '' } catch {}
  return addPost({ title: t || `Ideia de ${host || 'link'}`, links: url ? [url] : [], format })
}
export const setPost = (id: string, p: Partial<Post>) => mut((d) => {
  const x = d.posts.find((k) => k.id === id)
  if (!x) return
  const t = now()
  Object.assign(x, p, { updatedAt: t })
  if ('yt' in p || 'stats' in p) x.ytAt = t
})
export function setStage(id: string, stage: Stage) {
  mut((d) => {
    const x = d.posts.find((k) => k.id === id)
    if (!x || x.stage === stage) return
    // Publicado sem data ganha a data de agora; voltar atrás mantém a data como previsão.
    if (stage === 'publicado' && (!x.date || +new Date(x.date) > Date.now())) x.date = now()
    x.stage = stage
    x.updatedAt = now()
  })
}
export function removePost(id: string) {
  const x = get().posts.find((k) => k.id === id)
  mut((d) => { d.posts = d.posts.filter((k) => k.id !== id); d.deleted[id] = now() })
  return () => { if (x) mut((d) => { d.posts.push({ ...x, updatedAt: now() }); delete d.deleted[id] }) }
}
export const setSettings = (p: Partial<Settings>) => mut((d) => { Object.assign(d.settings, p); d.settingsAt = now() })
export const setUi = <K extends keyof Data['ui']>(k: K, p: Partial<Data['ui'][K]>) => mut((d) => { Object.assign(d.ui[k], p) })

/* ---------- backup ---------- */
export async function makeBackup() {
  const d = get()
  const ids = [d.settings.avatarId, ...d.posts.map((p) => p.coverId)].filter((x): x is string => !!x)
  const media: Record<string, string> = {}
  for (const id of ids) { const m = await getMedia(id); if (m) media[id] = m }
  return JSON.stringify({ app: 'estudio-do-canal', exportedAt: now(), data: d, media })
}
export interface Backup { data: Data; media: Record<string, string>; exportedAt: string; added: number; clash: number }
export function readBackup(text: string): Backup {
  const j = JSON.parse(text)
  if (j.app !== 'estudio-do-canal') throw new Error('formato')
  const data = hydrate(j.data)
  const mine = new Map(get().posts.map((p) => [p.id, JSON.stringify(p)]))
  return {
    data, media: j.media ?? {}, exportedAt: j.exportedAt,
    added: data.posts.filter((p) => !mine.has(p.id)).length,
    clash: data.posts.filter((p) => mine.has(p.id) && mine.get(p.id) !== JSON.stringify(p)).length,
  }
}
export async function restoreBackup(b: Backup, prefer: 'backup' | 'atual') {
  for (const [id, m] of Object.entries(b.media)) if (typeof m === 'string' && m.startsWith('data:image/') && /^[\w-]+$/.test(id)) await putMedia(m, id)
  mut((d) => {
    const fresh = !d.posts.length
    for (const x of b.data.posts) {
      const n = d.posts.findIndex((y) => y.id === x.id)
      if (n < 0) d.posts.push(x)
      else if (prefer === 'backup') d.posts[n] = x
    }
    if (fresh || prefer === 'backup') { d.settings = { ...b.data.settings, onboarded: true }; d.settingsAt = now() }
    for (const x of d.posts) if (b.data.posts.some((y) => y.id === x.id)) { x.updatedAt = now(); delete d.deleted[x.id] }
  })
}
