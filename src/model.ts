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
      posts: { format: '', stage: 'fazendo', allPublished: false },
      agenda: { view: 'semana' },
      draft: { text: '', format: '' },
      read: { size: 40 },
    },
    deleted: {},
    settingsAt: '',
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
  return { ...e, ...raw, deleted: { ...raw.deleted }, settingsAt: raw.settingsAt ?? '', settings: { ...e.settings, ...raw.settings }, youtube: { ...e.youtube, ...raw.youtube }, ui }
}

export function newPost(p: Partial<Post>): Post {
  const t = now()
  return { id: uid(), title: '', format: '', stage: 'ideia', notes: '', links: [], tema: '', createdAt: t, updatedAt: t, ...p }
}
