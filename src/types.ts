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
  /** Título, descrição e capítulos que o AutoEdit mandou e o criador ainda não aceitou. */
  sugestao?: Sugestao
  /** Quando yt ou stats mudaram pela última vez (separado das edições do criador). */
  ytAt?: string
  /** Vídeo longo de origem (Shorts derivados). */
  parentId?: string
  /** Passos de produção marcados (ver lib/familia.ts). */
  steps?: Record<string, boolean>
  /** Pronto para publicar, mesmo sem todos os passos marcados. */
  ready?: boolean
  /** Fixada no topo de Hoje. */
  pinned?: boolean
  /** Campanha (vídeo longo): quantos Shorts você planeja cortar dele. */
  plannedShorts?: number
  /** Campanha encerrada à mão (distribuição terminou). */
  closedAt?: string
  /** Quando cada campo foi editado (sincronização campo a campo). Sem a chave, vale updatedAt. */
  at?: Record<string, string>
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
/** Vídeo do YouTube que pode ser de uma ficha existente, mas não com certeza: o criador confirma. */
export interface YtPending { video: YtVideo; stats?: YtStats; candidates: string[] }
/** Visualizações nos 2 e nos 7 primeiros dias de um vídeo. done = período fechado (não precisa buscar de novo). */
export interface YtEarly { d2: number; d7?: number; done: boolean }
export interface YoutubeState {
  pending?: YtPending[]
  early?: Record<string, YtEarly>
  /** Visualizações de cada vídeo por dia (uma anotação por atualização, até 40 dias), para ver quem voltou a crescer. */
  hist?: Record<string, [string, number][]>
  /** Total do canal uma vez por dia (dia, inscritos, visualizações), até 40 dias: completa os dias que o Analytics ainda não fechou. */
  snap?: [string, number, number][]
  channel?: Channel
  daily: DayStat[]
  syncedAt?: string
  error?: string
  warning?: string
}

/** Jornada do criador. */
export type JKind = 'ideia' | 'producao' | 'passo' | 'publicado' | 'meta' | 'experimento' | 'aprendizado' | 'campanha'
/** Uma recompensa. A chave (id) é fixa: a mesma ação nunca rende duas vezes, em nenhum aparelho. */
export interface JEvent {
  id: string
  kind: JKind
  ref?: string
  step?: string
  /** Dia da ideia (limite diário). */
  day?: string
  at: string
  xp: number
  /** Já existia antes da jornada começar: registrado, sem XP. */
  hist?: boolean
  /** Desligado (passo desmarcado, por exemplo). */
  off?: string
  /** Última mudança, para juntar PC e iPhone. Vazio no histórico. */
  t: string
  v: number
}
export interface Journey {
  startedAt?: string
  events: Record<string, JEvent>
  /** Aprendizado escrito por semana (início da semana). */
  learn: Record<string, { text: string; at: string }>
  /** Maior nível já comemorado (não repete em outro aparelho). */
  level?: number
  /** Quando a apresentação da jornada foi vista. */
  introAt?: string
  /** Conquistas desbloqueadas (permanentes). `hist`: reconhecida do histórico, sem festa. */
  badges: Record<string, Unlock>
  /** Quando as conquistas foram avaliadas pela primeira vez (o que já valia vira histórico). */
  badgesAt?: string
  /** Quando o resumo das conquistas reconhecidas foi dispensado. */
  badgesSeen?: string
  /** Chefões derrotados (permanentes, mesmo se o número cair depois). */
  defeated: Record<string, Unlock>
  /** Chefão principal escolhido. */
  boss?: { id: string; at: string }
  /** Chefões personalizados. */
  custom: Record<string, CustomBoss>
  /** Missões: sugestões dispensadas (até o dia indicado) e o dia já comemorado. */
  dismissed?: Record<string, string>
  dayDone?: string
}
export interface Unlock { at: string; hist?: boolean }
export type BossMetric = 'inscritos' | 'views' | 'longos' | 'shorts' | 'campanhas' | 'semanas'
export interface CustomBoss { id: string; name: string; metric: BossMetric; target: number; at: string; off?: boolean }

/** Hipótese testada com vídeos do próprio canal (tela Números). */
export interface Experiment {
  id: string
  title: string
  metric: 'd2' | 'd7' | 'views' | 'retencao' | 'inscritos'
  format: 'short' | 'longo'
  ids: string[]
  conclusion: string
  createdAt: string
  updatedAt: string
}
export interface Settings {
  channel: string
  avatarId?: string
  formats: 'short' | 'longo' | 'ambos'
  days: number[]
  goalShort: number
  goalLongo: number
  theme: 'claro' | 'escuro' | 'sistema' | 'meianoite'
  /** Cor de destaque (rosa quando não definida). */
  accent?: import('./theme').Accent
  /** Fundo atrás das telas: liso, gotas paradas ou bolhas que se mexem devagar. */
  backdrop?: 'liso' | 'gotas' | 'bolhas'
  density?: 'confortavel' | 'compacta'
  /** Animações: seguir o sistema, todas ou reduzidas (o antigo reduceMotion vira "reduzidas"). */
  motion?: 'sistema' | 'todas' | 'reduzidas'
  reduceMotion: boolean
  timezone: string
  onboarded: boolean
  /** Efeitos sonoros (ligados quando não definido). */
  sounds?: boolean
  /** Volume dos efeitos. */
  volume?: 'baixo' | 'medio' | 'alto'
  /** Clique suave ao tocar em botões (ligado quando não definido). */
  taps?: boolean
  /** Modo jogo: perfil, XP e níveis à mostra (ligado quando não definido). */
  game?: boolean
  /** Atalho global de captura no Windows ('' = desligado). */
  hotkey?: string
}
export interface UiPrefs {
  ideas: { q: string; format: string; fav: boolean }
  posts: { format: string; stage: Stage; allPublished: boolean; group: boolean }
  agenda: { view: 'semana' | 'mes' }
  draft: { text: string; format: Format }
  read: { size: number }
  /** Semana (segunda) em que a meta já foi comemorada neste aparelho. */
  meta: { celebrated: string }
  /** Fichas abertas por último (mais recente primeiro). */
  recent: { ids: string[] }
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
  /** Quando cada ajuste mudou (sincronização campo a campo). */
  sAt: Record<string, string>
  experiments: Experiment[]
  /** Jornada do criador (XP e níveis). Sincroniza. */
  journey: Journey
  /** Formato dos dados: 1 = com datas por campo (2.5). */
  rev?: number
}
