/**
 * Dois logins do Google, separados de propósito:
 * - YouTube: com a conta do canal (que pode ser uma Conta de Marca);
 * - Sincronização: com a conta pessoal, porque Contas de Marca não têm Google Drive.
 * No PC, os logins e tokens ficam no programa (electron/youtube.cjs).
 * Na versão web, o login é por redirecionamento e cada acesso dura cerca de 1 hora.
 */
import { create } from 'zustand'
import { desktop } from './kv'

export const DRIVE = 'https://www.googleapis.com/auth/drive.appdata'
export const YT_SCOPES = ['https://www.googleapis.com/auth/youtube.readonly', 'https://www.googleapis.com/auth/yt-analytics.readonly']
const MOCK = process.env.EXPO_PUBLIC_GOOGLE_MOCK || ''
const BASE = process.env.EXPO_PUBLIC_BASE || ''
/** ID do cliente web, gravado na versão publicada. Não é segredo. */
const BAKED = process.env.EXPO_PUBLIC_GOOGLE_CLIENT || ''
/** Endereço da versão para iPhone. */
export const WEB_URL = 'https://dakrooy-commits.github.io/dakrooystudio/'

export type Kind = 'desktop' | 'web' | 'none'
export type Which = 'yt' | 'drive'
/** off: nunca entrou; on: pronto; expired: na web, o acesso de 1 hora acabou. */
export type Access = 'off' | 'on' | 'expired'
interface G { kind: Kind; clientId: string; yt: Access; drive: Access; error?: string }
export const useGoogle = create<G>(() => ({ kind: desktop?.yt ? 'desktop' : 'web', clientId: '', yt: 'off', drive: 'off' }))
export const canDrive = () => useGoogle.getState().drive === 'on'
export const canYt = () => useGoogle.getState().yt === 'on'

export interface Res { status: number; body: any }
const whichOf = (url: string): Which => (url.includes('/drive/v3/') ? 'drive' : 'yt')

/* ---------- web ---------- */
interface Tok { token?: string; until?: number; connected?: boolean; tried?: number }
interface Saved { clientId?: string; yt?: Tok; drive?: Tok; state?: string; pending?: Which; error?: string }
const KEY = 'estudio-google'
const saved = (): Saved => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} } }
const store = (s: Saved) => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch {} }
const webClient = (s = saved()) => BAKED || s.clientId || ''
const fresh = (t?: Tok) => !!t?.token && Date.now() < (t.until ?? 0)
const state = (t?: Tok): Access => (!t?.connected ? 'off' : fresh(t) ? 'on' : 'expired')
const real = (url: string) => (MOCK ? url.replace('https://www.googleapis.com', MOCK).replace('https://youtubeanalytics.googleapis.com', MOCK) : url)
export const redirectUri = () => location.origin + BASE + '/'
const webState = () => {
  const s = saved()
  useGoogle.setState({ clientId: webClient(s), yt: state(s.yt), drive: state(s.drive), error: s.error })
}
/** Qual acesso venceu e pode ser renovado sem pedir nada agora (um por vez, para não entrar em laço). */
function due(s: Saved): Which | undefined {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return
  for (const w of ['drive', 'yt'] as Which[]) {
    const t = s[w]
    if (t?.connected && !fresh(t) && Date.now() - (t.tried ?? 0) > 5 * 60e3) return w
  }
}

/** Lê a volta do login (no endereço, depois do #). Devolve true se vai sair para renovar um acesso sem pedir nada. */
export function initGoogle(): boolean {
  if (desktop?.yt || typeof location === 'undefined') return false
  const s = saved()
  const h = new URLSearchParams(location.hash.slice(1))
  if (h.get('state') || h.get('access_token') || h.get('error')) {
    history.replaceState(null, '', location.pathname + location.search)
    const w = s.pending
    if (!w || !s.state || h.get('state') !== s.state) s.error = 'O login não foi reconhecido. Tente entrar de novo.'
    else if (h.get('access_token')) {
      const granted = (h.get('scope') ?? '').split(' ')
      const need = w === 'drive' ? [DRIVE] : YT_SCOPES
      if (need.every((x) => granted.includes(x))) {
        s[w] = { ...s[w], token: h.get('access_token')!, until: Date.now() + (+(h.get('expires_in') ?? 3600) - 60) * 1000, connected: true }
        s.error = undefined
      } else s.error = w === 'drive' ? 'A permissão do Google Drive ficou desmarcada. Entre de novo e marque a caixa.' : 'Faltou uma permissão do YouTube. Conecte de novo e marque todas as caixas.'
    } else {
      const e = h.get('error') ?? ''
      if (s[w]) s[w]!.token = undefined
      // Renovação silenciosa recusada: fica pendente até a pessoa tocar em Entrar.
      s.error = /interaction|login_required|consent|account_selection/.test(e) ? undefined : e === 'access_denied' ? 'Você não autorizou o acesso.' : 'Não deu para entrar: ' + e
    }
    s.state = undefined
    s.pending = undefined
    store(s)
  }
  const w = due(s)
  webState()
  if (w) { webLogin(w, true); return true }
  return false
}
/** Sai para a tela do Google e volta para o app. `silent` só funciona se já autorizou antes. */
export function webLogin(w: Which, silent = false) {
  const s = saved()
  const id = webClient(s)
  if (!id) return
  s.state = Math.random().toString(36).slice(2) + Date.now().toString(36)
  s.pending = w
  s[w] = { ...s[w], tried: Date.now() }
  store(s)
  const q = new URLSearchParams({ client_id: id, redirect_uri: redirectUri(), response_type: 'token', scope: (w === 'drive' ? [DRIVE] : YT_SCOPES).join(' '), state: s.state, prompt: silent ? 'none' : 'select_account' })
  location.assign((MOCK ? MOCK + '/auth' : 'https://accounts.google.com/o/oauth2/v2/auth') + '?' + q)
}
/** Ao voltar para o app depois de um tempo, renova o acesso sem pedir nada (recarrega a página). */
export function renewIfNeeded(beforeLeave: () => void) {
  if (useGoogle.getState().kind !== 'web') return
  const w = due(saved())
  if (!w) return
  beforeLeave()
  webLogin(w, true)
}
export function setWebClient(id: string) {
  const s = saved()
  s.clientId = id.trim()
  store(s)
  webState()
}
async function webFetch(method: string, url: string, type?: string, body?: string): Promise<Res> {
  const s = saved()
  const w = whichOf(url)
  if (!fresh(s[w])) { webState(); return { status: 401, body: { error: { message: 'entrar' } } } }
  let r: Response
  try { r = await fetch(real(url), { method, headers: { authorization: 'Bearer ' + s[w]!.token, ...(type ? { 'content-type': type } : {}) }, body }) } catch { return { status: 0, body: { error: { message: 'sem conexão' } } } }
  if (r.status === 401) { s[w]!.token = undefined; store(s); webState() }
  const t = await r.text()
  try { return { status: r.status, body: JSON.parse(t) } } catch { return { status: r.status, body: t } }
}
export function webDisconnect(w: Which) {
  const s = saved()
  const t = s[w]?.token
  if (t) fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(t), { method: 'POST' }).catch(() => {})
  delete s[w]
  store(s)
  webState()
}

/* ---------- comum ---------- */
export async function refreshGoogle() {
  if (desktop?.yt) {
    const s = await desktop.yt.status()
    useGoogle.setState({ kind: 'desktop', clientId: s.clientId, yt: s.connected ? 'on' : 'off', drive: s.drive ? 'on' : 'off' })
  } else webState()
}
export function gfetch(method: string, url: string, type?: string, body?: string): Promise<Res> {
  if (desktop?.yt) return desktop.yt.request(method, url, type, body)
  return webFetch(method, url, type, body)
}
