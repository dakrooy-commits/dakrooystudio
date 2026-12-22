import type { Data, Post, Settings, Stage } from './types'
import { deviceTz } from './lib/date'
import { uid } from './lib/text'

const now = () => new Date().toISOString()
export function emptyData(): Data {
  return {
    version: 2,
    posts: [],
    settings: { channel: '', formats: 'ambos', days: [], goalShort: 2, goalLongo: 1, theme: 'sistema', reduceMotion: false, timezone: deviceTz(), onboarded: false },
    youtube: { daily: [] },
    ui: {
      ideas: { q: '', format: '', fav: false },
      posts: { format: '', stage: 'fazendo', allPublished: false, group: false },
      agenda: { view: 'semana' },
      draft: { text: '', format: '' },
      read: { size: 40 },
      meta: { celebrated: '' },
      recent: { ids: [] },
    },
    deleted: {},
    settingsAt: '',
    sAt: {},
    experiments: [],
    journey: { events: {}, learn: {}, badges: {}, defeated: {}, custom: {} },
    rev: 1,
  }
}

/** Traz os dados da primeira versão (roteiro, inserts e etapas de produção) para o formato enxuto. */
function fromV1(r: any): Data {
  const d = emptyData()
  const s = r.settings ?? {}
  d.settings = { ...d.settings, ...Object.fromEntries(Object.entries(s).filter(([k]) => k in d.settings)) } as Settings
  const refUrl = (id: string) => r.refs?.find((x: any) => x.id === id && !x.deletedAt)?.url as string | undefined
  const urls = (ids: string[] = []) => [...new Set(ids.map(refUrl).filter((u): u is string => !!u))]
  const text = (...xs: (string | undefined)[]) => xs.map((x) => x?.trim()).filter(Boolean).join('\n\n')
  const t = now()
  for (const v of r.videos ?? []) {
    if (v.deletedAt) continue
    const out = v.stage === 'publicado'
    const stage: Stage = out ? 'publicado' : v.stage === 'pronto' && v.plannedAt ? 'agendado' : 'fazendo'
    d.posts.push({
      id: v.id, title: v.title, format: v.format === 'indefinido' ? '' : v.format, stage, date: out ? v.publishedAt : v.plannedAt,
      notes: text(v.promise, v.pauta), script: v.blocks?.map((b: any) => b.text?.trim()).filter(Boolean).join('\n\n') ?? '', links: urls(v.refIds), tema: v.tema ?? '',
      coverId: v.pairs?.find((p: any) => p.id === v.mainPairId)?.coverId ?? v.coverId, createdAt: v.createdAt ?? t, updatedAt: v.updatedAt ?? t,
    })
  }
  for (const i of r.ideas ?? []) {
    if (i.deletedAt || i.archived || i.videoIds?.length) continue
    d.posts.push({
      id: i.id, title: i.title, format: i.format === 'indefinido' ? '' : i.format, stage: 'ideia', notes: text(i.note, i.pauta, i.publico, i.diferencial),
      links: urls(i.refIds), tema: i.tema ?? '', coverId: i.coverId, fav: i.fav, createdAt: i.createdAt ?? t, updatedAt: i.updatedAt ?? t,
    })
  }
  return d
}
/** Completa dados salvos com os valores padrão. Lança erro se não for um arquivo deste app. */
export function hydrate(raw: any): Data {
  if (raw?.version === 1 && Array.isArray(raw.videos)) return fromV1(raw)
  if (!raw || raw.version !== 2 || !Array.isArray(raw.posts)) throw new Error('formato')
  const e = emptyData()
  const ui: any = { ...e.ui }
  for (const k of Object.keys(ui)) ui[k] = { ...ui[k], ...raw.ui?.[k] }
  return { ...e, ...raw, rev: 1, experiments: Array.isArray(raw.experiments) ? raw.experiments : [], journey: { events: {}, learn: {}, badges: {}, defeated: {}, custom: {}, ...raw.journey }, deleted: { ...raw.deleted }, settingsAt: raw.settingsAt ?? '', sAt: { ...raw.sAt }, settings: { ...e.settings, ...raw.settings }, youtube: { ...e.youtube, ...raw.youtube }, ui }
}

/** Campos que o criador edita: cada um sincroniza separado. */
export const FIELDS = ['title', 'format', 'stage', 'date', 'notes', 'script', 'links', 'tema', 'coverId', 'fav', 'ytIgnored', 'parentId', 'steps', 'ready', 'pinned', 'plannedShorts', 'closedAt'] as const
/** Marca os campos como editados agora. */
export function touch(x: Post, keys: string[], t = new Date().toISOString()) {
  x.updatedAt = t
  x.at = { ...x.at }
  for (const k of keys) if ((FIELDS as readonly string[]).includes(k)) x.at[k] = t
}
export function newPost(p: Partial<Post>): Post {
  const t = now()
  return { id: uid(), title: '', format: '', stage: 'ideia', notes: '', links: [], tema: '', createdAt: t, updatedAt: t, ...p }
}

/* ---------- mesclar fichas ---------- */
/** Campos em que as duas fichas discordam e a pessoa escolhe. Links, favorito e vínculo com o YouTube se juntam sozinhos. */
export const MERGE_FIELDS = ['title', 'format', 'stage', 'date', 'notes', 'script', 'tema', 'coverId'] as const
export type MergeField = (typeof MERGE_FIELDS)[number]
export type MergeChoice = Partial<Record<MergeField, 'a' | 'b' | 'ambos'>>
const filled = (x: unknown) => x !== undefined && x !== null && x !== ''
export function conflicts(a: Post, b: Post): MergeField[] {
  return MERGE_FIELDS.filter((k) => filled(a[k]) && filled(b[k]) && JSON.stringify(a[k]) !== JSON.stringify(b[k]))
}
/** As duas fichas estão ligadas a vídeos diferentes do YouTube: não dá para mesclar. */
export const clash = (a: Post, b: Post) => !!a.yt && !!b.yt && a.yt.id !== b.yt.id
/** Junta b em a. O que só uma tem, fica; no conflito, vale a escolha (ou a mais recente). Textos podem ficar os dois. */
export function combine(a: Post, b: Post, choice: MergeChoice = {}, t = new Date().toISOString()): Post {
  const out: Post = { ...a }
  const at = (p: Post, k: string) => p.at?.[k] ?? p.updatedAt
  for (const k of MERGE_FIELDS) {
    const va = a[k], vb = b[k]
    if (!filled(va)) { if (filled(vb)) (out as any)[k] = vb; continue }
    if (!filled(vb) || JSON.stringify(va) === JSON.stringify(vb)) continue
    const c = choice[k] ?? (at(b, k) > at(a, k) ? 'b' : 'a')
    if (c === 'b') (out as any)[k] = vb
    else if (c === 'ambos' && (k === 'notes' || k === 'script')) out[k] = `${va}\n\n---\n\n${vb}`
  }
  out.links = [...new Set([...a.links, ...b.links])]
  out.parentId = a.parentId ?? b.parentId
  if (!out.parentId) delete out.parentId
  if (a.steps || b.steps) out.steps = { ...b.steps, ...a.steps }
  out.ready = a.ready || b.ready || undefined
  if (!out.ready) delete out.ready
  out.fav = a.fav || b.fav || undefined
  if (!out.fav) delete out.fav
  if (!a.yt && b.yt) { out.yt = b.yt; out.stats = b.stats; out.ytAt = b.ytAt }
  out.ytIgnored = a.ytIgnored ?? b.ytIgnored
  if (!out.ytIgnored) delete out.ytIgnored
  out.createdAt = a.createdAt < b.createdAt ? a.createdAt : b.createdAt
  touch(out, [...FIELDS], t)
  return out
}
