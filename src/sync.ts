import { desktop } from './lib/kv'
import { useGoogle, webDisconnect, webLogin } from './lib/google'
import { linkVideo, merge, pull, refreshStatus, useYt, ytReady, YtError } from './lib/youtube'
import { plural } from './lib/text'
import { get, mut, newPost, tz } from './store'
import { toast } from './ui/overlay'

/** Atualiza do YouTube. `quiet` não avisa quando nada mudou (sincronização automática). */
export async function sync(quiet = false) {
  if (useYt.getState().busy || !useYt.getState().connected) return
  if (!ytReady()) { if (!quiet) toast('Entre de novo no YouTube para atualizar.', 'Entrar', () => webLogin('yt')); return }
  useYt.setState({ busy: 'atualizando' })
  try {
    const p = await pull(tz(), get().youtube.early)
    let r = { created: 0, published: 0, pending: 0 }
    const before = get().youtube.pending?.length ?? 0
    mut((d) => { r = merge(d, p, newPost); d.youtube.error = undefined })
    const parts = [r.published && plural(r.published, 'vídeo marcado como publicado', 'vídeos marcados como publicados'), r.created && plural(r.created, 'vídeo novo do canal', 'vídeos novos do canal')].filter(Boolean)
    // Avisa de vídeos em dúvida só quando aparece um novo, não a cada atualização.
    if (r.pending > before) parts.push(r.pending === 1 ? '1 vídeo precisa da sua confirmação em Hoje' : `${r.pending} vídeos precisam da sua confirmação em Hoje`)
    if (parts.length) toast(parts.join(' e ') + '.')
    else if (!quiet) toast(p.warning ?? 'Números atualizados')
  } catch (e) {
    const m = e instanceof Error ? e.message : 'Não deu para atualizar.'
    mut((d) => { d.youtube.error = m })
    if (e instanceof YtError && e.reconnect) await refreshStatus()
    if (!quiet) toast(m)
  } finally {
    useYt.setState({ busy: '' })
  }
}
/** No PC, liga a sincronização: um login à parte, só com a permissão do Drive, na conta pessoal. */
export async function connectDrive() {
  useYt.setState({ busy: 'conectando' })
  try {
    const r = await desktop!.yt.connectDrive()
    await refreshStatus()
    return r.ok ? undefined : r.error
  } finally {
    useYt.setState({ busy: '' })
  }
}
export async function disconnectDrive() {
  if (useGoogle.getState().kind === 'web') webDisconnect('drive')
  else await desktop!.yt.disconnect('drive')
  await refreshStatus()
}
export async function connect(id: string, secret: string) {
  useYt.setState({ busy: 'conectando' })
  try {
    const r = await desktop!.yt.connect(id, secret)
    await refreshStatus()
    if (!r.ok) return r.error
    useYt.setState({ busy: '' })
    await sync(false)
    if (r.missing) toast('Uma das permissões ficou desmarcada. Conecte de novo para ver retenção e inscritos.')
    return undefined
  } finally {
    useYt.setState({ busy: '' })
  }
}
export async function disconnect() {
  if (useGoogle.getState().kind === 'web') webDisconnect('yt')
  else await desktop!.yt.disconnect('yt')
  await refreshStatus()
  mut((d) => { d.youtube = { daily: [] } })
}
export const stale = () => { const s = get().youtube.syncedAt; return !s || Date.now() - +new Date(s) > 30 * 60e3 }

/** Vídeo em dúvida: liga à ficha escolhida, ou cria uma ficha nova (postId vazio). */
export function resolvePending(videoId: string, postId?: string) {
  mut((d) => {
    const q = d.youtube.pending?.find((x) => x.video.id === videoId)
    if (!q) return
    const t = new Date().toISOString()
    let post = postId ? d.posts.find((x) => x.id === postId && !x.yt) : undefined
    if (!post) {
      const v = q.video
      post = d.posts.find((x) => x.id === 'yt-' + v.id)
      if (!post) { d.posts.push(newPost({ id: 'yt-' + v.id, title: v.title, format: v.seconds <= 180 ? 'short' : 'longo', stage: 'fazendo', createdAt: v.publishedAt ?? v.publishAt })); post = d.posts[d.posts.length - 1] }
    }
    linkVideo(post, q.video, q.stats, t)
    d.youtube.pending = d.youtube.pending!.filter((x) => x.video.id !== videoId)
  })
}
