import { FIELDS } from './model'
import type { Data, Experiment, Journey, Post, Settings, YoutubeState } from './types'
import { mergeJourney } from './lib/jornada'

/** O que vai para a nuvem. Preferências de tela (filtros, rascunho) ficam em cada aparelho. */
export interface Synced {
  app: 'estudio-do-canal'
  v: 1
  posts: Post[]
  deleted: Record<string, string>
  settings: Settings
  settingsAt: string
  sAt?: Record<string, string>
  youtube: YoutubeState
  experiments?: Experiment[]
  journey?: Journey
}

const KEEP_DELETED = 120 * 864e5

export function pick(d: Data): Synced {
  const { error, ...youtube } = d.youtube
  return { app: 'estudio-do-canal', v: 1, posts: d.posts, deleted: d.deleted, settings: d.settings, settingsAt: d.settingsAt, sAt: d.sAt, youtube, experiments: d.experiments, journey: d.journey }
}

/** Texto estável para comparar duas versões: mesma ordem de postagens e de chaves. */
export function canonical(s: Synced) {
  const sort = (x: any): any => Array.isArray(x) ? x.map(sort) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).filter((k) => x[k] !== undefined).sort().map((k) => [k, sort(x[k])])) : x
  return JSON.stringify(sort({ ...s, posts: [...s.posts].sort((a, b) => (a.id < b.id ? -1 : 1)) }))
}

const newer = <T,>(a: T, b: T, at: (x: T) => string) => {
  const x = at(a) ?? '', y = at(b) ?? ''
  if (x !== y) return x > y ? a : b
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b
}
/**
 * Quando um campo foi editado. Sem registro do campo: se a ficha mudou depois do último registro
 * (editada por uma versão antiga do app), vale updatedAt; senão o campo não mudou desde a 2.5.
 */
function when(at: Record<string, string> | undefined, k: string, updated: string) {
  if (!at) return updated
  if (at[k]) return at[k]
  const last = Object.values(at).reduce((m, x) => (x > m ? x : m), '')
  return updated > last ? updated : ''
}
const same = (x: unknown, y: unknown) => JSON.stringify(x ?? null) === JSON.stringify(y ?? null)
/**
 * Campo a campo: cada campo vem da versão em que foi editado por último. Assim, roteiro editado no PC
 * e anotação editada no iPhone ficam os dois. Números do YouTube vêm da versão que atualizou por último.
 */
function mergePost(a: Post, b: Post): Post {
  const base = newer(a, b, (x) => x.updatedAt)
  const out: any = { ...base }
  const at: Record<string, string> = {}
  for (const k of FIELDS) {
    const ta = when(a.at, k, a.updatedAt), tb = when(b.at, k, b.updatedAt)
    const va = (a as any)[k], vb = (b as any)[k]
    const pickA = same(va, vb) ? true : ta !== tb ? ta > tb : JSON.stringify(va ?? null) >= JSON.stringify(vb ?? null)
    out[k] = pickA ? va : vb
    if (out[k] === undefined) delete out[k]
    const t = ta > tb ? ta : tb
    if (a.at?.[k] || b.at?.[k]) at[k] = t
  }
  if (Object.keys(at).length) out.at = at
  else delete out.at
  out.updatedAt = a.updatedAt > b.updatedAt ? a.updatedAt : b.updatedAt
  out.createdAt = a.createdAt < b.createdAt ? a.createdAt : b.createdAt
  const yt = newer(a, b, (x) => x.ytAt ?? '')
  out.yt = yt.yt; out.stats = yt.stats; out.ytAt = yt.ytAt
  for (const k of ['yt', 'stats', 'ytAt'] as const) if (out[k] === undefined) delete out[k]
  return out as Post
}
/** Ajustes campo a campo, como as fichas. */
function mergeSettings(l: Synced, r: Synced) {
  const out: any = {}
  const sAt: Record<string, string> = {}
  for (const k of new Set([...Object.keys(l.settings), ...Object.keys(r.settings)])) {
    const ta = when(l.sAt && Object.keys(l.sAt).length ? l.sAt : undefined, k, l.settingsAt ?? ''), tb = when(r.sAt && Object.keys(r.sAt).length ? r.sAt : undefined, k, r.settingsAt ?? '')
    const va = (l.settings as any)[k], vb = (r.settings as any)[k]
    out[k] = same(va, vb) || ta > tb || (ta === tb && JSON.stringify(va ?? null) >= JSON.stringify(vb ?? null)) ? va : vb
    if (l.sAt?.[k] || r.sAt?.[k]) sAt[k] = ta > tb ? ta : tb
  }
  return { settings: out as Settings, sAt, settingsAt: l.settingsAt > r.settingsAt ? l.settingsAt : r.settingsAt }
}

/**
 * Junta o que está no aparelho com o que está na nuvem. Postagem a postagem, vence a mais recente;
 * apagar vence só se foi depois da última edição. O resultado é o mesmo nos dois aparelhos.
 */
export function mergeCloud(local: Synced, remote: Synced, now = Date.now()): Synced {
  const deleted: Record<string, string> = {}
  for (const src of [remote.deleted, local.deleted]) for (const [id, t] of Object.entries(src ?? {})) {
    if (now - +new Date(t) > KEEP_DELETED) continue
    if (!deleted[id] || t > deleted[id]) deleted[id] = t
  }
  const theirs = new Map(remote.posts.map((p) => [p.id, p]))
  const ours = new Map(local.posts.map((p) => [p.id, p]))
  const posts: Post[] = []
  const seen = new Set<string>()
  // Mantém a ordem deste aparelho e acrescenta as que só existem na nuvem.
  for (const p of [...local.posts, ...remote.posts]) {
    if (seen.has(p.id)) continue
    seen.add(p.id)
    const mine = ours.get(p.id)
    const other = theirs.get(p.id)
    const x = mine && other ? mergePost(mine, other) : p
    const gone = deleted[x.id]
    if (gone && gone >= x.updatedAt) continue
    posts.push(x)
  }
  // Ajustes de quem já passou pelas boas-vindas valem mais que os padrões de um aparelho novo.
  const s = local.settings.onboarded !== remote.settings.onboarded
    ? (({ settings, settingsAt, sAt }) => ({ settings, settingsAt, sAt: sAt ?? {} }))(local.settings.onboarded ? local : remote)
    : mergeSettings(local, remote)
  const y = newer(local, remote, (x) => x.youtube?.syncedAt ?? '')
  // Experimentos: o mais recente de cada um; apagados não voltam.
  const exps = new Map<string, Experiment>()
  for (const e of [...(local.experiments ?? []), ...(remote.experiments ?? [])]) {
    const o = exps.get(e.id)
    if (!o || e.updatedAt > o.updatedAt || (e.updatedAt === o.updatedAt && JSON.stringify(e) > JSON.stringify(o))) exps.set(e.id, e)
  }
  const experiments = [...exps.values()].filter((e) => !(deleted[e.id] && deleted[e.id] >= e.updatedAt)).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  return { app: 'estudio-do-canal', v: 1, posts, deleted, settings: s.settings, settingsAt: s.settingsAt, sAt: s.sAt, youtube: y.youtube, experiments, journey: mergeJourney(local.journey, remote.journey) }
}

/** Escreve o resultado no estado do app, sem mexer nas preferências de tela. */
export function apply(d: Data, m: Synced) {
  d.posts = m.posts
  d.deleted = m.deleted
  d.settings = m.settings
  d.settingsAt = m.settingsAt
  d.sAt = m.sAt ?? {}
  d.experiments = m.experiments ?? []
  if (m.journey) d.journey = m.journey
  d.youtube = { ...m.youtube, error: d.youtube.error }
}

export function readSynced(raw: any): Synced {
  if (raw?.app !== 'estudio-do-canal' || raw.v !== 1 || !Array.isArray(raw.posts)) throw new Error('formato')
  return { ...raw, deleted: raw.deleted ?? {}, settingsAt: raw.settingsAt ?? '', sAt: raw.sAt ?? {}, youtube: raw.youtube ?? { daily: [] } }
}

/** Imagens usadas pelas postagens e pelo avatar. */
export const imageIds = (s: Synced) => [...new Set([s.settings.avatarId, ...s.posts.map((p) => p.coverId)].filter((x): x is string => !!x && /^[\w-]+$/.test(x)))]
