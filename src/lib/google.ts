/**
 * Uma conta do Google para o YouTube e para a sincronização.
 * No PC, o login e o token ficam no programa (electron/youtube.cjs).
 * Na versão web, o login é feito por redirecionamento e o token dura cerca de 1 hora.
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
interface G {
  kind: Kind
  clientId: string
  /** Já autorizou neste aparelho. */
  connected: boolean
  scopes: string[]
  /** Na web: o acesso de 1 hora acabou e precisa entrar de novo. */
  expired: boolean
  error?: string
}
export const useGoogle = create<G>(() => ({ kind: desktop?.yt ? 'desktop' : 'web', clientId: '', connected: false, scopes: [], expired: false }))
export const canDrive = () => { const g = useGoogle.getState(); return g.connected && !g.expired && g.scopes.includes(DRIVE) }
export const canYt = () => { const g = useGoogle.getState(); return g.connected && !g.expired && YT_SCOPES.every((s) => g.scopes.includes(s)) }

export interface Res { status: number; body: any }

/* ---------- web ---------- */
interface Saved { clientId?: string; token?: string; until?: number; scopes?: string[]; connected?: boolean; tried?: number; state?: string; error?: string }
const KEY = 'estudio-google'
const saved = (): Saved => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} } }
const store = (s: Saved) => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch {} }
const webClient = (s = saved()) => BAKED || s.clientId || ''
const fresh = (s: Saved) => !!s.token && Date.now() < (s.until ?? 0)
const real = (url: string) => (MOCK ? url.replace('https://www.googleapis.com', MOCK).replace('https://youtubeanalytics.googleapis.com', MOCK) : url)
export const redirectUri = () => location.origin + BASE + '/'
const webState = () => {
  const s = saved()
  useGoogle.setState({ clientId: webClient(s), connected: !!s.connected, scopes: s.scopes ?? [], expired: !!s.connected && !fresh(s), error: s.error })
}

/** Lê a volta do login (no endereço, depois do #). Devolve true se vai sair para entrar de novo sem pedir nada. */
export function initGoogle(): boolean {
  if (desktop?.yt || typeof location === 'undefined') return false
  const s = saved()
  const h = new URLSearchParams(location.hash.slice(1))
  if (h.get('state') || h.get('access_token') || h.get('error')) {
    history.replaceState(null, '', location.pathname + location.search)
    if (!s.state || h.get('state') !== s.state) s.error = 'O login não foi reconhecido. Tente entrar de novo.'
    else if (h.get('access_token')) {
      Object.assign(s, { token: h.get('access_token')!, until: Date.now() + (+(h.get('expires_in') ?? 3600) - 60) * 1000, scopes: (h.get('scope') ?? '').split(' ').filter(Boolean), connected: true, error: undefined })
    } else {
      const e = h.get('error') ?? ''
      s.token = undefined
      // Login silencioso recusado: fica pendente até a pessoa tocar em Entrar.
      s.error = /interaction|login_required|consent|account_selection/.test(e) ? undefined : e === 'access_denied' ? 'Você não autorizou o acesso.' : 'Não deu para entrar: ' + e
    }
    s.state = undefined
    store(s)
  } else if (s.connected && !fresh(s) && Date.now() - (s.tried ?? 0) > 5 * 60e3 && navigator.onLine !== false) {
    webState()
    webLogin(true)
    return true
  }
  webState()
  return false
}
/** Sai para a tela do Google e volta para o app. `silent` só funciona se já autorizou antes. */
export function webLogin(silent = false) {
  const s = saved()
  const id = webClient(s)
  if (!id) return
  s.state = Math.random().toString(36).slice(2) + Date.now().toString(36)
  s.tried = Date.now()
  store(s)
  const q = new URLSearchParams({ client_id: id, redirect_uri: redirectUri(), response_type: 'token', scope: [DRIVE, ...YT_SCOPES].join(' '), include_granted_scopes: 'true', state: s.state, ...(silent ? { prompt: 'none' } : {}) })
  location.assign((MOCK ? MOCK + '/auth' : 'https://accounts.google.com/o/oauth2/v2/auth') + '?' + q)
}
/** Ao voltar para o app depois de um tempo, renova o acesso sem pedir nada (recarrega a página). */
export function renewIfNeeded(beforeLeave: () => void) {
  if (useGoogle.getState().kind !== 'web') return
  const s = saved()
  if (!s.connected || fresh(s) || Date.now() - (s.tried ?? 0) < 5 * 60e3 || navigator.onLine === false) return
  beforeLeave()
  webLogin(true)
}
export function setWebClient(id: string) {
  const s = saved()
  s.clientId = id.trim()
  store(s)
  webState()
}
async function webFetch(method: string, url: string, type?: string, body?: string): Promise<Res> {
  const s = saved()
  if (!fresh(s)) { webState(); return { status: 401, body: { error: { message: 'entrar' } } } }
  let r: Response
  try { r = await fetch(real(url), { method, headers: { authorization: 'Bearer ' + s.token, ...(type ? { 'content-type': type } : {}) }, body }) } catch { return { status: 0, body: { error: { message: 'sem conexão' } } } }
  if (r.status === 401) { s.token = undefined; store(s); webState() }
  const t = await r.text()
  try { return { status: r.status, body: JSON.parse(t) } } catch { return { status: r.status, body: t } }
}

/* ---------- comum ---------- */
export async function refreshGoogle() {
  if (desktop?.yt) {
    const s = await desktop.yt.status()
    useGoogle.setState({ kind: 'desktop', clientId: s.clientId, connected: s.connected, scopes: s.scopes ?? YT_SCOPES, expired: false })
  } else webState()
}
export function gfetch(method: string, url: string, type?: string, body?: string): Promise<Res> {
  if (desktop?.yt) return desktop.yt.request(method, url, type, body)
  return webFetch(method, url, type, body)
}
export function webDisconnect() {
  const s = saved()
  if (s.token) fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(s.token), { method: 'POST' }).catch(() => {})
  store({ clientId: s.clientId })
  webState()
}
