import { create } from 'zustand'
import type { Channel, Data, DayStat, Post, YtEarly, YtPending, YtStats, YtVideo } from '../types'
import { touch } from '../model'
import { addDays, dayOf } from './date'
import { canYt, gfetch, refreshGoogle, useGoogle } from './google'
import { plain } from './text'

const DATA = 'https://www.googleapis.com/youtube/v3/'
const ANALYTICS = 'https://youtubeanalytics.googleapis.com/v2/'
/** No PC e na versão web. No Expo Go, não. */
export const ytAvailable = typeof document !== 'undefined'

interface YtUi { connected: boolean; clientId: string; busy: '' | 'conectando' | 'atualizando' }
export const useYt = create<YtUi>(() => ({ connected: false, clientId: '', busy: '' }))
/** YouTube "conectado" = a conta do canal já autorizou neste aparelho (na web, pode precisar renovar). */
function fromGoogle() {
  const g = useGoogle.getState()
  useYt.setState({ connected: g.yt !== 'off', clientId: g.clientId })
}
useGoogle.subscribe(fromGoogle)
export async function refreshStatus() {
  await refreshGoogle()
  fromGoogle()
}
export const ytReady = canYt

export class YtError extends Error {
  constructor(message: string, public reconnect = false) { super(message) }
}
/** Traduz os erros do Google para o que o criador precisa fazer. */
function explain(status: number, body: any, api: 'dados' | 'analytics'): YtError {
  const e = body?.error ?? {}
  const reason: string = e.errors?.[0]?.reason ?? e.details?.find((x: any) => x.reason)?.reason ?? e.status ?? ''
  const msg: string = e.message ?? ''
  const name = api === 'dados' ? 'YouTube Data API v3' : 'YouTube Analytics API'
  if (status === 0) return new YtError('Sem internet. Os números atualizam quando a conexão voltar.')
  if (status === 401) return new YtError(msg === 'desconectado' ? 'O YouTube não está conectado.' : 'O acesso ao YouTube expirou. Conecte de novo em Ajustes.', true)
  if (/accessNotConfigured|SERVICE_DISABLED/i.test(reason + msg)) return new YtError(`Ative a ${name} no Google Cloud e atualize de novo.`)
  if (/quota/i.test(reason)) return new YtError('O limite diário do YouTube acabou. Os números voltam a atualizar amanhã.')
  if (/insufficient|forbidden/i.test(reason) || status === 403) return new YtError('Faltou uma permissão. Conecte de novo e marque todas as caixas na tela do Google.', true)
  return new YtError(`O YouTube respondeu com erro ${status}. Tente de novo em alguns minutos.`)
}
async function call(base: string, path: string, q: Record<string, string | number>, api: 'dados' | 'analytics') {
  const r = await gfetch('GET', base + path + '?' + new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)])))
  if (r.status !== 200) throw explain(r.status, r.body, api)
  return r.body
}

/** PT1M5S → 65 */
export function seconds(iso: string) {
  const m = iso.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  return m ? (+(m[1] ?? 0)) * 86400 + (+(m[2] ?? 0)) * 3600 + (+(m[3] ?? 0)) * 60 + +(m[4] ?? 0) : 0
}
const thumb = (t: any) => t?.medium?.url ?? t?.high?.url ?? t?.default?.url ?? ''
export const isOut = (v: YtVideo) => v.privacy !== 'private' && !!v.publishedAt
export const isScheduled = (v: YtVideo) => v.privacy === 'private' && !!v.publishAt && +new Date(v.publishAt) > Date.now()

export interface Pulled { channel: Channel; videos: YtVideo[]; stats: Record<string, YtStats>; daily: DayStat[]; warning?: string; early?: Record<string, YtEarly> }
/** Lê o canal, até 200 envios recentes, as estatísticas por vídeo e os últimos 28 dias. */
export async function pull(tz: string, known: Record<string, YtEarly> = {}): Promise<Pulled> {
  const ch = (await call(DATA, 'channels', { part: 'snippet,contentDetails,statistics', mine: 'true' }, 'dados')).items?.[0]
  if (!ch) throw new YtError('Essa conta do Google não tem canal no YouTube. Conecte com a conta do canal.', true)
  const channel: Channel = {
    id: ch.id, title: ch.snippet.title, thumb: thumb(ch.snippet.thumbnails), subs: +(ch.statistics.subscriberCount ?? 0),
    views: +(ch.statistics.viewCount ?? 0), videos: +(ch.statistics.videoCount ?? 0),
  }
  const ids: string[] = []
  let page = ''
  for (let i = 0; i < 4; i++) {
    const r = await call(DATA, 'playlistItems', { part: 'contentDetails', playlistId: ch.contentDetails.relatedPlaylists.uploads, maxResults: 50, ...(page ? { pageToken: page } : {}) }, 'dados')
    ids.push(...(r.items ?? []).map((x: any) => x.contentDetails.videoId))
    page = r.nextPageToken
    if (!page) break
  }
  const videos: YtVideo[] = []
  for (let i = 0; i < ids.length; i += 50) {
    const r = await call(DATA, 'videos', { part: 'snippet,contentDetails,statistics,status', id: ids.slice(i, i + 50).join(','), maxResults: 50 }, 'dados')
    for (const v of r.items ?? []) videos.push({
      id: v.id, title: v.snippet.title, thumb: thumb(v.snippet.thumbnails), privacy: v.status.privacyStatus,
      publishedAt: v.status.privacyStatus === 'private' ? undefined : v.snippet.publishedAt, publishAt: v.status.publishAt,
      seconds: seconds(v.contentDetails.duration ?? ''), views: +(v.statistics.viewCount ?? 0), likes: +(v.statistics.likeCount ?? 0), comments: +(v.statistics.commentCount ?? 0),
    })
  }
  const stats: Record<string, YtStats> = {}
  let daily: DayStat[] = []
  let warning: string | undefined
  let early: Record<string, YtEarly> | undefined
  const end = dayOf(new Date(), tz)
  try {
    const r = await call(ANALYTICS, 'reports', {
      ids: 'channel==MINE', startDate: '2005-04-23', endDate: end, dimensions: 'video', sort: '-views', maxResults: 200,
      metrics: 'views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,likes,shares',
    }, 'analytics')
    for (const row of r.rows ?? []) {
      const [id, views, minutes, avgSec, avgPct, subs, likes, shares] = row
      stats[id] = { views, minutes, avgSec, avgPct, subs, likes, shares }
    }
    const t = await call(ANALYTICS, 'reports', {
      ids: 'channel==MINE', startDate: addDays(end, -27), endDate: end, dimensions: 'day', sort: 'day', metrics: 'views,subscribersGained,subscribersLost,estimatedMinutesWatched',
    }, 'analytics')
    daily = (t.rows ?? []).map(([day, views, gained, lost, minutes]: any[]) => ({ day, views, subs: gained - lost, minutes }))
    early = await earlyViews(videos, known, tz, end)
  } catch (e) {
    if (e instanceof YtError && e.reconnect) throw e
    warning = (e as Error).message
  }
  return { channel, videos, stats, daily, warning, early }
}
/**
 * Visualizações dos primeiros dias de cada vídeo (para comparar vídeos na mesma idade).
 * Uma consulta por vídeo, só para os publicados nos últimos 180 dias e ainda não fechados; até 25 por atualização.
 * O YouTube leva uns 3 dias para fechar os números de um dia, então "fechado" = 7.º dia há mais de 3 dias.
 */
async function earlyViews(videos: YtVideo[], known: Record<string, YtEarly>, tz: string, end: string) {
  const out: Record<string, YtEarly> = {}
  const todo = videos.filter((v) => isOut(v) && v.publishedAt && !known[v.id]?.done && dayOf(v.publishedAt, tz) >= addDays(end, -180) && dayOf(v.publishedAt, tz) <= addDays(end, -2)).slice(0, 25)
  for (const v of todo) {
    const start = dayOf(v.publishedAt!, tz)
    const last = addDays(start, 6) < end ? addDays(start, 6) : end
    const r = await call(ANALYTICS, 'reports', { ids: 'channel==MINE', startDate: start, endDate: last, dimensions: 'day', sort: 'day', metrics: 'views', filters: `video==${v.id}` }, 'analytics')
    const rows: [string, number][] = r.rows ?? []
    const upto = (n: number) => rows.filter(([x]) => x <= addDays(start, n - 1)).reduce((s, [, x]) => s + x, 0)
    const closed = addDays(start, 6) <= addDays(end, -3)
    out[v.id] = { d2: upto(2), d7: last === addDays(start, 6) ? upto(7) : undefined, done: closed }
  }
  return out
}

export const norm = (s: string) => plain(s).replace(/[^a-z0-9]+/g, ' ').trim()
/** Parecença entre dois títulos (0 a 1): palavras em comum sobre o total. */
export function similar(a: string, b: string) {
  const x = new Set(norm(a).split(' ').filter((w) => w.length > 1)), y = new Set(norm(b).split(' ').filter((w) => w.length > 1))
  if (!x.size || !y.size) return 0
  let both = 0
  for (const w of x) if (y.has(w)) both++
  return both / (x.size + y.size - both)
}
const fmtOf = (v: YtVideo) => (v.seconds <= 180 ? 'short' : 'longo')
const DAY = 864e5
/**
 * Fichas que podem ser este vídeo. `sure` só quando há um candidato claro;
 * `maybe` quando há dúvida (o criador confirma); nenhum dos dois: vídeo novo.
 */
export function match(v: YtVideo, loose: Post[]): { sure?: Post; maybe: Post[] } {
  const when = +new Date(v.publishAt ?? v.publishedAt ?? 0)
  const fit = loose.filter((p) => !p.format || p.format === fmtOf(v))
  const near = (p: Post) => !!p.date && !!when && Math.abs(+new Date(p.date) - when) <= 3 * DAY
  const scored = fit.map((p) => ({ p, s: similar(p.title, v.title), near: near(p) }))
  const strong = scored.filter((x) => x.s >= 0.6)
  if (strong.length === 1 && !scored.some((x) => x !== strong[0] && x.s >= 0.45)) return { sure: strong[0].p, maybe: [] }
  const dated = scored.filter((x) => x.near && x.s >= 0.3)
  if (!strong.length && dated.length === 1) return { sure: dated[0].p, maybe: [] }
  const maybe = scored.filter((x) => x.s >= 0.3 || (x.near && x.p.stage === 'agendado')).sort((a, b) => b.s - a.s).slice(0, 4).map((x) => x.p)
  return { maybe }
}

/** Aplica os dados do vídeo à ficha. Marca o que mudou (campos do criador e números, separados). */
export function linkVideo(post: Post, v: YtVideo, st: YtStats | undefined, t: string) {
  const before = own(post), nums = JSON.stringify([post.yt, post.stats])
  const keys: string[] = []
  const set = <K extends keyof Post>(k: K, x: Post[K]) => { if (JSON.stringify(post[k]) !== JSON.stringify(x)) { post[k] = x; keys.push(k) } }
  post.yt = v
  if (!post.format) set('format', fmtOf(v))
  if (st) post.stats = st
  if (isOut(v)) { set('stage', 'publicado'); set('date', v.publishedAt) }
  else if (isScheduled(v)) { set('stage', 'agendado'); set('date', v.publishAt) }
  if (own(post) !== before) touch(post, keys, t)
  if (JSON.stringify([post.yt, post.stats]) !== nums) post.ytAt = t
}

/**
 * Ficha criada sozinha pelo YouTube que ficou repetida (o outro aparelho ligou o mesmo vídeo a uma ficha sua).
 * Se ninguém escreveu nada nela, some; se escreveu, fica para mesclar.
 */
const untouched = (p: Post) => p.id.startsWith('yt-') && !p.notes && !p.script && !p.links.length && !p.tema && !p.coverId && !p.fav
export function dedupe(d: Data, t = new Date().toISOString()) {
  const by = new Map<string, Post[]>()
  for (const p of d.posts) if (p.yt) by.set(p.yt.id, [...(by.get(p.yt.id) ?? []), p])
  let removed = 0
  for (const xs of by.values()) {
    if (xs.length < 2) continue
    const keep = xs.find((p) => !untouched(p)) ? xs.filter((p) => !untouched(p)) : xs.slice(0, 1)
    for (const p of xs) if (!keep.includes(p)) { d.posts = d.posts.filter((x) => x !== p); d.deleted[p.id] = t; removed++ }
  }
  return removed
}

/**
 * Junta o que veio do YouTube às postagens. Liga pelo ID do vídeo; sem ID, por título igual ou parecido
 * (com formato e data ajudando). Na dúvida, não cria nada: pergunta. Nada que o criador escreveu é apagado.
 */
export function merge(d: Data, p: Pulled, mk: (x: Partial<Post>) => Post) {
  const byId = new Map(d.posts.filter((x) => x.yt).map((x) => [x.yt!.id, x]))
  const loose = d.posts.filter((x) => !x.yt && x.stage !== 'publicado')
  let created = 0, published = 0
  const pending: YtPending[] = []
  const t = new Date().toISOString()
  for (const v of p.videos) {
    let post = byId.get(v.id)
    let fresh = false
    if (!post) {
      if (d.posts.some((x) => x.ytIgnored === v.id)) continue
      post = d.posts.find((x) => x.id === 'yt-' + v.id)
      if (!post) {
        const i = loose.findIndex((x) => norm(x.title) && norm(x.title) === norm(v.title))
        if (i >= 0) post = loose.splice(i, 1)[0]
      }
    }
    if (!post) {
      if (!isOut(v) && !isScheduled(v)) continue
      const m = match(v, loose)
      if (m.sure) { post = m.sure; loose.splice(loose.indexOf(m.sure), 1) }
      else if (m.maybe.length) { pending.push({ video: v, stats: p.stats[v.id], candidates: m.maybe.map((x) => x.id) }); continue }
    }
    if (!post) {
      // ID fixo por vídeo: PC e celular criam a mesma postagem, sem duplicar na sincronização.
      d.posts.push(mk({ id: 'yt-' + v.id, title: v.title, format: fmtOf(v), stage: 'fazendo', createdAt: v.publishedAt ?? v.publishAt }))
      post = d.posts[d.posts.length - 1]
      created++
      fresh = true
    }
    const was = post.stage
    linkVideo(post, v, p.stats[v.id], t)
    if (post.stage === 'publicado' && was !== 'publicado' && !fresh) published++
  }
  dedupe(d, t)
  // Histórico de visualizações: uma anotação por dia por vídeo, últimos 40 dias.
  const day = dayOf(new Date(t), d.settings.timezone)
  const hist: Record<string, [string, number][]> = { ...d.youtube.hist }
  for (const v of p.videos) {
    const xs = (hist[v.id] ?? []).filter(([x]) => x !== day && x >= addDays(day, -40))
    hist[v.id] = [...xs, [day, Math.max(p.stats[v.id]?.views ?? 0, v.views)]]
  }
  // Total do canal no dia (o primeiro registro do dia fica: é o mais perto do fim do último dia fechado).
  const snap = (d.youtube.snap ?? []).filter(([x]) => x >= addDays(day, -40))
  if (!snap.some(([x]) => x === day)) snap.push([day, p.channel.subs, p.channel.views])
  d.youtube = { channel: p.channel, daily: p.daily.length ? p.daily : d.youtube.daily, syncedAt: t, warning: p.warning, pending, hist, snap, early: { ...d.youtube.early, ...p.early } }
  return { created, published, pending: pending.length }
}
/** O que o criador edita, sem os números do YouTube. */
const own = (x: Post) => JSON.stringify({ ...x, yt: 0, stats: 0, ytAt: 0, updatedAt: 0, at: 0 })
