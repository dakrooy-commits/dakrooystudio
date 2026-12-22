import { produce } from 'immer'
import { create } from 'zustand'
const now = () => new Date().toISOString()
import type { Data, Experiment, Format, Post, Settings, Stage } from './types'
import { dayOf } from './lib/date'
import { combine, emptyData, FIELDS, hydrate, newPost, touch, type MergeChoice } from './model'
import { inherit } from './lib/familia'
import { reconcile } from './lib/jornada'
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
/** Há mudança ainda não gravada. Ao fechar, só grava se houver (não sobrescreve o arquivo à toa). */
let dirty = false
export async function flush() {
  clearTimeout(timer)
  timer = undefined
  const mine = ++seq
  useStore.setState({ save: 'salvando' })
  try {
    await kv.set('dados', JSON.stringify(get()))
    if (mine === seq && !timer) { dirty = false; useStore.setState({ save: 'salvo' }) }
  } catch {
    if (mine === seq) useStore.setState({ save: 'falha' })
  }
}
export function flushNow() {
  if (!useStore.getState().ready || !dirty) return
  clearTimeout(timer)
  timer = undefined
  try { kv.setNow('dados', JSON.stringify(get())); dirty = false } catch { useStore.setState({ save: 'falha' }) }
}
export function mut(fn: (d: Data) => void) {
  useStore.setState((s) => ({ d: produce(s.d, (x) => { fn(x as Data); reconcile(x as Data) }), save: 'salvando' }))
  dirty = true
  clearTimeout(timer)
  timer = setTimeout(flush, 400)
}
export async function load() {
  try {
    const t = await kv.get('dados')
    // A jornada acerta o registro já ao abrir (na primeira vez, guarda o que já existia sem XP).
    const d = produce(t ? hydrate(JSON.parse(t)) : emptyData(), (x) => { reconcile(x as Data) })
    if (t && JSON.parse(t).version === 1) await kv.set('dados-versao-1', t)
    // Cópia antes da mudança de formato da 2.5 (datas por campo), uma vez só.
    if (t && !JSON.parse(t).rev && !(await kv.get('dados-antes-2-5'))) await kv.set('dados-antes-2-5', t)
    useStore.setState({ d, ready: true, loadError: false })
    // Jornada começando agora: grava já o início e o histórico, para não recomeçar a cada abertura.
    if (t && !JSON.parse(t).journey?.startedAt) { dirty = true; clearTimeout(timer); timer = setTimeout(flush, 400) }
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
export function capture(text: string, format: Format, extra: { title?: string; script?: string } = {}) {
  if (extra.script) return addPost({ title: extra.title || 'Roteiro colado', script: extra.script, format })
  const { url, text: t } = splitCapture(text)
  let host = ''
  try { host = url ? new URL(url).hostname.replace(/^www\./, '') : '' } catch {}
  return addPost({ title: t || extra.title || `Ideia de ${host || 'link'}`, links: url ? [url] : [], format })
}
export const setPost = (id: string, p: Partial<Post>) => mut((d) => {
  const x = d.posts.find((k) => k.id === id)
  if (!x) return
  const t = now()
  Object.assign(x, p)
  touch(x, Object.keys(p), t)
  if ('yt' in p || 'stats' in p) x.ytAt = t
})
export function setStage(id: string, stage: Stage) {
  mut((d) => {
    const x = d.posts.find((k) => k.id === id)
    if (!x || x.stage === stage) return
    // Publicado sem data ganha a data de agora; voltar atrás mantém a data como previsão.
    const keys = ['stage']
    if (stage === 'publicado' && (!x.date || +new Date(x.date) > Date.now())) { x.date = now(); keys.push('date') }
    x.stage = stage
    touch(x, keys)
  })
}
export function removePost(id: string) {
  const x = get().posts.find((k) => k.id === id)
  mut((d) => { d.posts = d.posts.filter((k) => k.id !== id); d.deleted[id] = now() })
  return () => { if (x) mut((d) => { const y = { ...x }; touch(y, [...FIELDS]); d.posts.push(y); delete d.deleted[id] }) }
}
/** Mescla a ficha `dropId` em `keepId`. Devolve uma função para desfazer. */
export function mergePosts(keepId: string, dropId: string, choice: MergeChoice) {
  const d0 = get()
  const a = d0.posts.find((x) => x.id === keepId), b = d0.posts.find((x) => x.id === dropId)
  if (!a || !b || a === b) return () => {}
  mut((d) => {
    const i = d.posts.findIndex((x) => x.id === keepId)
    d.posts[i] = combine(a, b, choice)
    d.posts = d.posts.filter((x) => x.id !== dropId)
    d.deleted[dropId] = now()
  })
  return () => mut((d) => {
    const t = now()
    const back = [a, b].map((x) => { const y = { ...x }; touch(y, [...FIELDS], t); return y })
    d.posts = [...d.posts.filter((x) => x.id !== keepId && x.id !== dropId), ...back]
    delete d.deleted[dropId]
  })
}
/* ---------- famílias ---------- */
/** Cria um Short ligado ao vídeo longo, herdando tema e referências (não o roteiro). */
export function createShort(parentId: string, title: string) {
  const par = get().posts.find((x) => x.id === parentId)
  if (!par) return ''
  return addPost({ ...inherit(par), title })
}
export const linkShort = (childId: string, parentId?: string) => setPost(childId, { parentId })
export function toggleStep(id: string, k: string) {
  const x = get().posts.find((p) => p.id === id)
  if (x) setPost(id, { steps: { ...x.steps, [k]: !x.steps?.[k] } })
}
/** Exclui o vídeo longo; os Shorts ficam (soltos) ou vão junto. Devolve desfazer. */
export function removeFamily(id: string, withShorts: boolean) {
  const kids = get().posts.filter((x) => x.parentId === id)
  const undos = withShorts ? kids.map((k) => removePost(k.id)) : []
  if (!withShorts) for (const k of kids) setPost(k.id, { parentId: undefined })
  const u = removePost(id)
  return () => { u(); undos.forEach((f) => f()); if (!withShorts) for (const k of kids) setPost(k.id, { parentId: id }) }
}
/* ---------- experimentos ---------- */
export function addExperiment(x: Pick<Experiment, 'title' | 'metric' | 'format'>) {
  const t = now()
  const e: Experiment = { id: newPost({}).id, ids: [], conclusion: '', createdAt: t, updatedAt: t, ...x }
  mut((d) => { d.experiments.push(e) })
  return e.id
}
export const setExperiment = (id: string, p: Partial<Experiment>) => mut((d) => { const e = d.experiments.find((x) => x.id === id); if (e) Object.assign(e, p, { updatedAt: now() }) })
export function removeExperiment(id: string) {
  const e = get().experiments.find((x) => x.id === id)
  mut((d) => { d.experiments = d.experiments.filter((x) => x.id !== id); d.deleted[id] = now() })
  return () => { if (e) mut((d) => { d.experiments.push({ ...e, updatedAt: now() }); delete d.deleted[id] }) }
}
/** Nova ideia ligada a um conteúdo publicado: herda tema e referências, com o link do vídeo original. */
export function createContinuation(id: string) {
  const p = get().posts.find((x) => x.id === id)
  if (!p) return ''
  const links = [...p.links, ...(p.yt ? [`https://youtu.be/${p.yt.id}`] : [])]
  return addPost({ stage: 'ideia', title: `Continuação: ${p.title}`, tema: p.tema, links: [...new Set(links)], notes: `Continuação de “${p.title}”.`, format: p.format })
}
/** Lembra as fichas abertas por último (neste aparelho). */
export const rememberOpen = (id: string) => setUi('recent', { ids: [id, ...get().ui.recent.ids.filter((x) => x !== id)].slice(0, 8) })
export const setSettings = (p: Partial<Settings>) => mut((d) => {
  const t = now()
  Object.assign(d.settings, p)
  d.settingsAt = t
  for (const k of Object.keys(p)) d.sAt[k] = t
})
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
    if (fresh || prefer === 'backup') { d.settings = { ...b.data.settings, onboarded: true }; d.settingsAt = now(); for (const k of Object.keys(d.settings)) d.sAt[k] = d.settingsAt }
    for (const x of d.posts) if (b.data.posts.some((y) => y.id === x.id)) { touch(x, [...FIELDS]); delete d.deleted[x.id] }
  })
}

/* ---------- jornada ---------- */
/** Aprendizado da semana (início da semana). */
export const setLearn = (week: string, text: string) => mut((d) => { d.journey.learn[week] = { text, at: new Date().toISOString() } })
/** Nível comemorado: a festa não se repete, nem no outro aparelho. */
export const celebrated = (level: number) => mut((d) => { if ((d.journey.level ?? 0) < level) d.journey.level = level })
export const introSeen = () => mut((d) => { d.journey.introAt ??= new Date().toISOString() })
export const setBoss = (id: string) => mut((d) => { d.journey.boss = { id, at: new Date().toISOString() } })
export function addCustomBoss(name: string, metric: import('./types').BossMetric, target: number) {
  const id = Math.random().toString(36).slice(2, 10)
  mut((d) => { d.journey.custom[id] = { id, name, metric, target, at: new Date().toISOString() }; d.journey.boss = { id: `custom:${id}`, at: new Date().toISOString() } })
  return id
}
export const removeCustomBoss = (id: string) => mut((d) => { const c = d.journey.custom[id]; if (c) { c.off = true; c.at = new Date().toISOString() } })
/** Missão secundária dispensada até o fim do dia. */
export const dismissMission = (id: string, day: string) => mut((d) => { (d.journey.dismissed ??= {})[id] = day })
export const setDayDone = (day: string) => mut((d) => { d.journey.dayDone = day })
export const badgesSeen = () => mut((d) => { d.journey.badgesSeen ??= new Date().toISOString() })
/** Campanha: Shorts planejados e encerrar/reabrir à mão. */
export const setPlanned = (id: string, n: number | undefined) => setPost(id, { plannedShorts: n && n > 0 ? n : undefined })
export const closeCampaign = (id: string, on: boolean) => setPost(id, { closedAt: on ? new Date().toISOString() : undefined })
