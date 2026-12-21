/**
 * Sincronização entre o PC e o iPhone por uma pasta escondida do Google Drive (appDataFolder).
 * Só este app enxerga essa pasta; ela não aparece no Drive da pessoa.
 */
import { current } from 'immer'
import { create } from 'zustand'
import { apply, canonical, imageIds, mergeCloud, pick, readSynced, type Synced } from './cloudMerge'
import { canDrive, gfetch, refreshGoogle, renewIfNeeded, useGoogle, type Res } from './lib/google'
import { getMedia, putMedia } from './lib/media'
import { flushNow, get, mut, useStore } from './store'

const FILES = 'https://www.googleapis.com/drive/v3/files'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files'
const NAME = 'dados.json'

export type CloudState = 'off' | 'idle' | 'syncing' | 'error'
interface Cloud { state: CloudState; at?: string; error?: string }
export const useCloud = create<Cloud>(() => ({ state: 'off' }))

class CloudError extends Error { constructor(m: string, public status = 0) { super(m) } }
function explain(r: Res) {
  const e = r.body?.error ?? {}
  const why = String(e.errors?.[0]?.reason ?? e.status ?? '') + ' ' + String(e.message ?? '')
  if (r.status === 0) return new CloudError('Sem internet. Sincroniza quando a conexão voltar.')
  if (r.status === 401) return new CloudError('O acesso ao Google expirou. Entre de novo para sincronizar.', 401)
  if (/accessNotConfigured|SERVICE_DISABLED|has not been used/i.test(why)) return new CloudError('Ative a Google Drive API no Google Cloud para sincronizar.')
  if (/insufficient|scope/i.test(why) || r.status === 403) return new CloudError('Faltou a permissão do Drive. Conecte de novo e marque todas as caixas.')
  return new CloudError(`O Google Drive respondeu com erro ${r.status}. Tenta de novo sozinho em instantes.`)
}
async function call(method: string, url: string, type?: string, body?: string) {
  const r = await gfetch(method, url, type, body)
  if (r.status < 200 || r.status >= 300) throw explain(r)
  return r.body
}
const q = (o: Record<string, string>) => new URLSearchParams(o).toString()
async function list(query: string) {
  const out: { id: string; name: string; modifiedTime: string }[] = []
  let page = ''
  for (let i = 0; i < 20; i++) {
    const r = await call('GET', FILES + '?' + q({ spaces: 'appDataFolder', q: query, fields: 'nextPageToken,files(id,name,modifiedTime)', pageSize: '1000', ...(page ? { pageToken: page } : {}) }))
    out.push(...(r.files ?? []))
    page = r.nextPageToken
    if (!page) break
  }
  return out
}
async function upload(name: string, content: string, type: string) {
  const b = 'estudio' + Math.random().toString(36).slice(2)
  const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: ['appDataFolder'] })}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n${content}\r\n--${b}--`
  return call('POST', UPLOAD + '?' + q({ uploadType: 'multipart', fields: 'id,modifiedTime' }), `multipart/related; boundary=${b}`, body)
}

/** Última versão vista na nuvem, para não baixar de novo o que não mudou. */
let remote: { id: string; mod: string; data: Synced } | undefined
let remoteImages: Set<string> | undefined
let running: Promise<void> | undefined
let again = false

/** Baixa, junta, aplica aqui e envia de volta o que mudou. Seguro para chamar a qualquer momento. */
export function cloudSync(): Promise<void> {
  if (running) { again = true; return running }
  running = (async () => {
    try {
      do { again = false; await once() } while (again)
    } finally { running = undefined }
  })()
  return running
}
async function once() {
  if (!useStore.getState().ready) return
  if (!canDrive()) {
    const g = useGoogle.getState()
    useCloud.setState(g.connected && g.scopes.includes('https://www.googleapis.com/auth/drive.appdata') && g.expired ? { state: 'error', error: 'O acesso ao Google expirou. Entre de novo para sincronizar.' } : { state: 'off', error: undefined })
    return
  }
  useCloud.setState({ state: 'syncing' })
  try {
    const f = (await list(`name='${NAME}'`)).sort((a, b) => b.modifiedTime.localeCompare(a.modifiedTime))[0]
    if (f && (f.id !== remote?.id || f.modifiedTime !== remote.mod)) {
      const body = await call('GET', `${FILES}/${f.id}?alt=media`)
      remote = { id: f.id, mod: f.modifiedTime, data: readSynced(typeof body === 'string' ? JSON.parse(body) : body) }
    }
    if (!f) remote = undefined
    const local = pick(get())
    const merged = remote ? mergeCloud(local, remote.data) : local
    const m = canonical(merged)
    if (m !== canonical(local)) {
      applying = true
      // Junta de novo dentro da mudança: o que a pessoa editou durante o download não se perde.
      try { mut((d) => apply(d, mergeCloud(pick(current(d)), merged))) } finally { applying = false }
    }
    if (!remote || m !== canonical(remote.data)) {
      const text = JSON.stringify(merged)
      const r = remote
        ? await call('PATCH', `${UPLOAD}/${remote.id}?` + q({ uploadType: 'media', fields: 'id,modifiedTime' }), 'application/json', text)
        : await upload(NAME, text, 'application/json')
      remote = { id: r.id, mod: r.modifiedTime, data: merged }
    }
    await images(merged)
    useCloud.setState({ state: 'idle', at: new Date().toISOString(), error: undefined })
  } catch (e) {
    if (!(e instanceof CloudError)) console.warn('sincronização', e)
    useCloud.setState({ state: 'error', error: e instanceof CloudError ? e.message : 'Os dados da nuvem não foram lidos. Nada foi apagado.' })
    await refreshGoogle().catch(() => {})
    // No PC, acesso revogado desconecta: avisa no mesmo lugar que o YouTube avisa.
    if (e instanceof CloudError && e.status === 401 && useGoogle.getState().kind === 'desktop' && !useGoogle.getState().connected) mut((d) => { d.youtube.error = 'O acesso ao Google expirou. Conecte de novo em Ajustes.' })
  }
}
/** Capas e avatar: cada imagem é um arquivo; nunca muda depois de criada. */
async function images(s: Synced) {
  const ids = imageIds(s)
  if (!ids.length) return
  if (!remoteImages) remoteImages = new Set((await list("name contains 'img-'")).map((f) => f.name.replace(/\.txt$/, '')))
  for (const id of ids) {
    const name = 'img-' + id
    const mine = await getMedia(id)
    if (mine && !remoteImages.has(name)) { await upload(name + '.txt', mine, 'text/plain'); remoteImages.add(name) }
    else if (!mine && remoteImages.has(name)) {
      const f = (await list(`name='${name}.txt'`))[0]
      if (!f) continue
      const t = await call('GET', `${FILES}/${f.id}?alt=media`)
      if (typeof t === 'string' && t.startsWith('data:image/')) await putMedia(t, id)
    }
  }
}

let applying = false
let started = false
let timer: ReturnType<typeof setTimeout> | undefined
/** Liga os gatilhos: ao abrir, ao voltar para o app, depois de editar e a cada minuto. */
export function startCloud() {
  if (started) return
  started = true
  let last = get()
  useStore.subscribe((s) => {
    const d = s.d
    if (d.posts === last.posts && d.settings === last.settings && d.deleted === last.deleted && d.youtube === last.youtube) return
    last = d
    if (applying) return
    clearTimeout(timer)
    timer = setTimeout(cloudSync, 3000)
  })
  useGoogle.subscribe((g, p) => { if (g.connected !== p.connected || g.expired !== p.expired || g.scopes !== p.scopes) cloudSync() })
  setInterval(cloudSync, 60e3)
  if (typeof document !== 'undefined') {
    const back = () => {
      if (document.visibilityState !== 'visible') return
      renewIfNeeded(flushNow)
      cloudSync()
    }
    document.addEventListener('visibilitychange', back)
    addEventListener('focus', back)
    addEventListener('online', () => cloudSync())
  }
  cloudSync()
}
