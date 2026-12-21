export type Format = 'short' | 'longo' | ''
export type Stage = 'ideia' | 'fazendo' | 'agendado' | 'publicado'

/** Dados que vêm do YouTube. Só são escritos pela sincronização. */
export interface YtVideo {
  id: string
  title: string
  thumb: string
  privacy: 'public' | 'unlisted' | 'private'
  publishedAt?: string
  publishAt?: string
  seconds: number
  views: number
  likes: number
  comments: number
}
export interface YtStats {
  views: number
  minutes: number
  avgSec: number
  avgPct: number
  subs: number
  likes: number
  shares: number
}

/** Ideia e postagem são a mesma ficha: a etapa diz o que ela é. */
export interface Post {
  id: string
  title: string
  format: Format
  stage: Stage
  /** Data prevista ou, quando publicado, a data real. */
  date?: string
  notes: string
  /** Texto do vídeo, colado de uma vez. */
  script?: string
  links: string[]
  tema: string
  coverId?: string
  fav?: boolean
  yt?: YtVideo
  stats?: YtStats
  /** O criador desligou o vínculo: a sincronização não recria. */
  ytIgnored?: string
  /** Quando yt ou stats mudaram pela última vez (separado das edições do criador). */
  ytAt?: string
  createdAt: string
  updatedAt: string
}

export interface Channel {
  id: string
  title: string
  thumb: string
  subs: number
  views: number
  videos: number
}
export interface DayStat { day: string; views: number; subs: number; minutes: number }
export interface YoutubeState {
  channel?: Channel
  daily: DayStat[]
  syncedAt?: string
  error?: string
  warning?: string
}

export interface Settings {
  channel: string
  avatarId?: string
  formats: 'short' | 'longo' | 'ambos'
  days: number[]
  goalShort: number
  goalLongo: number
  theme: 'claro' | 'escuro' | 'sistema'
  reduceMotion: boolean
  timezone: string
  onboarded: boolean
}
export interface UiPrefs {
  ideas: { q: string; format: string; fav: boolean }
  posts: { format: string; stage: Stage; allPublished: boolean }
  agenda: { view: 'semana' | 'mes' }
  draft: { text: string; format: Format }
  read: { size: number }
}
export interface Data {
  version: 2
  posts: Post[]
  settings: Settings
  youtube: YoutubeState
  ui: UiPrefs
  /** Postagens apagadas (id → quando), para a sincronização não trazê-las de volta. */
  deleted: Record<string, string>
  /** Quando os ajustes mudaram pela última vez. */
  settingsAt: string
}
