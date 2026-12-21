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
  links: string[]
  tema: string
  coverId?: string
  fav?: boolean
  yt?: YtVideo
  stats?: YtStats
  /** O criador desligou o vínculo: a sincronização não recria. */
  ytIgnored?: string
  /** Título, descrição e capítulos que o AutoEdit mandou e o criador ainda não aceitou. */
  sugestao?: Sugestao
  createdAt: string
  updatedAt: string
}

/** Sugestão de publicação que chega do AutoEdit. */
export interface Sugestao {
  titulos: string[]
  descricao: string
  capitulos: string
  em: string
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
}
export interface Data {
  version: 2
  posts: Post[]
  settings: Settings
  youtube: YoutubeState
  ui: UiPrefs
}
