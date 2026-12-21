/** No Expo Go a conta do Google não é usada: a sincronização fica no PC e na versão web. */
import { create } from 'zustand'
import type { Kind, Res } from './google'
export type { Kind, Res }
export const DRIVE = 'https://www.googleapis.com/auth/drive.appdata'
export const YT_SCOPES = ['https://www.googleapis.com/auth/youtube.readonly', 'https://www.googleapis.com/auth/yt-analytics.readonly']
export const WEB_URL = 'https://dakrooy-commits.github.io/dakrooystudio/'
export const useGoogle = create(() => ({ kind: 'none' as Kind, clientId: '', connected: false, scopes: [] as string[], expired: false, error: undefined as string | undefined }))
export const canDrive = () => false
export const canYt = () => false
export const initGoogle = () => false
export const webLogin = (_silent = false) => {}
export const renewIfNeeded = (_f: () => void) => {}
export const setWebClient = (_id: string) => {}
export const redirectUri = () => ''
export const refreshGoogle = async () => {}
export const gfetch = async (_m: string, _u: string, _t?: string, _b?: string): Promise<Res> => ({ status: 401, body: {} })
export const webDisconnect = () => {}
