import { create } from 'zustand'
import type { Channel, Data, DayStat, Post, YtStats, YtVideo } from '../types'
import { addDays, dayOf } from './date'
import { canYt, gfetch, refreshGoogle, useGoogle, YT_SCOPES } from './google'
import { plain } from './text'

const DATA = 'https://www.googleapis.com/youtube/v3/'
const ANALYTICS = 'https://youtubeanalytics.googleapis.com/v2/'
/** No PC e na versão web. No Expo Go, não. */
export const ytAvailable = typeof document !== 'undefined'

interface YtUi { connected: boolean; clientId: string; busy: '' | 'conectando' | 'atualizando' }
export const useYt = create<YtUi>(() => ({ connected: false, clientId: '', busy: '' }))
/** YouTube "conectado" = a conta do Google autorizou as permissões do YouTube neste aparelho. */
function fromGoogle() {
  const g = useGoogle.getState()
  useYt.setState({ connected: g.connected && YT_SCOPES.every((x) => g.scopes.includes(x)), clientId: g.clientId })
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

export interface Pulled { channel: Channel; videos: YtVideo[]; stats: Record<string, YtStats>; daily: DayStat[]; warning?: string }
/** Lê o canal, até 200 envios recentes, as estatísticas por vídeo e os últimos 28 dias. */
export async function pull(tz: string): Promise<Pulled> {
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
  } catch (e) {
    if (e instanceof YtError && e.reconnect) throw e
    warning = (e as Error).message
  }
  return { channel, videos, stats, daily, warning }
}

const norm = (s: string) => plain(s).replace(/[^a-z0-9]+/g, ' ').trim()
/**
 * Junta o que veio do YouTube às postagens. Liga por ID; sem ID, por título igual.
 * Vídeos novos no canal viram postagens. Nada que o criador escreveu é apagado.
 */
export function merge(d: Data, p: Pulled, mk: (x: Partial<Post>) => Post) {
  const byId = new Map(d.posts.filter((x) => x.yt).map((x) => [x.yt!.id, x]))
  const loose = d.posts.filter((x) => !x.yt && x.stage !== 'publicado')
  let created = 0, published = 0
  const t = new Date().toISOString()
  for (const v of p.videos) {
    let post = byId.get(v.id)
    let fresh = false
    if (!post) {
      if (d.posts.some((x) => x.ytIgnored === v.id)) continue
      const i = loose.findIndex((x) => norm(x.title) && norm(x.title) === norm(v.title))
      if (i >= 0) post = loose.splice(i, 1)[0]
    }
    if (!post) {
      if (!isOut(v) && !isScheduled(v)) continue
      // ID fixo por vídeo: PC e celular criam a mesma postagem, sem duplicar na sincronização.
      const id = 'yt-' + v.id
      const old = d.posts.find((x) => x.id === id)
      if (old) post = old
      else {
        d.posts.push(mk({ id, title: v.title, format: v.seconds <= 180 ? 'short' : 'longo', stage: 'fazendo', createdAt: v.publishedAt ?? v.publishAt }))
        post = d.posts[d.posts.length - 1]
        created++
        fresh = true
      }
    }
    const mine = own(post), theirs = JSON.stringify([post.yt, post.stats])
    post.yt = v
    if (!post.format) post.format = v.seconds <= 180 ? 'short' : 'longo'
    if (p.stats[v.id]) post.stats = p.stats[v.id]
    if (isOut(v)) {
      if (post.stage !== 'publicado' && !fresh) published++
      post.stage = 'publicado'
      post.date = v.publishedAt
    } else if (isScheduled(v)) {
      post.stage = 'agendado'
      post.date = v.publishAt
    }
    if (own(post) !== mine) post.updatedAt = t
    if (JSON.stringify([post.yt, post.stats]) !== theirs) post.ytAt = t
  }
  d.youtube = { channel: p.channel, daily: p.daily.length ? p.daily : d.youtube.daily, syncedAt: t, warning: p.warning }
  return { created, published }
}
/** O que o criador edita, sem os números do YouTube. */
const own = (x: Post) => JSON.stringify({ ...x, yt: 0, stats: 0, ytAt: 0, updatedAt: 0 })
