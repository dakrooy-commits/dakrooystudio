import type { Data, Post, Settings, YoutubeState } from './types'

/** O que vai para a nuvem. Preferências de tela (filtros, rascunho) ficam em cada aparelho. */
export interface Synced {
  app: 'estudio-do-canal'
  v: 1
  posts: Post[]
  deleted: Record<string, string>
  settings: Settings
  settingsAt: string
  youtube: YoutubeState
}

const KEEP_DELETED = 120 * 864e5

export function pick(d: Data): Synced {
  const { error, ...youtube } = d.youtube
  return { app: 'estudio-do-canal', v: 1, posts: d.posts, deleted: d.deleted, settings: d.settings, settingsAt: d.settingsAt, youtube }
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
/** Edições do criador vêm da versão mais recente; números do YouTube, da que atualizou por último. */
function mergePost(a: Post, b: Post): Post {
  const base = newer(a, b, (x) => x.updatedAt)
  const yt = newer(a, b, (x) => x.ytAt ?? '')
  const out: Post = { ...base, yt: yt.yt, stats: yt.stats, ytAt: yt.ytAt }
  for (const k of ['yt', 'stats', 'ytAt'] as const) if (out[k] === undefined) delete out[k]
  return out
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
  const s = local.settings.onboarded !== remote.settings.onboarded ? (local.settings.onboarded ? local : remote) : newer(local, remote, (x) => x.settingsAt)
  const y = newer(local, remote, (x) => x.youtube?.syncedAt ?? '')
  return { app: 'estudio-do-canal', v: 1, posts, deleted, settings: s.settings, settingsAt: s.settingsAt, youtube: y.youtube }
}

/** Escreve o resultado no estado do app, sem mexer nas preferências de tela. */
export function apply(d: Data, m: Synced) {
  d.posts = m.posts
  d.deleted = m.deleted
  d.settings = m.settings
  d.settingsAt = m.settingsAt
  d.youtube = { ...m.youtube, error: d.youtube.error }
}

export function readSynced(raw: any): Synced {
  if (raw?.app !== 'estudio-do-canal' || raw.v !== 1 || !Array.isArray(raw.posts)) throw new Error('formato')
  return { ...raw, deleted: raw.deleted ?? {}, settingsAt: raw.settingsAt ?? '', youtube: raw.youtube ?? { daily: [] } }
}

/** Imagens usadas pelas postagens e pelo avatar. */
export const imageIds = (s: Synced) => [...new Set([s.settings.avatarId, ...s.posts.map((p) => p.coverId)].filter((x): x is string => !!x && /^[\w-]+$/.test(x)))]
