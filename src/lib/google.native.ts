/** No Expo Go a conta do Google não é usada: a sincronização fica no PC e na versão web. */
import { create } from 'zustand'
import type { Access, Kind, Res, Which } from './google'
export type { Access, Kind, Res, Which }
export const DRIVE = 'https://www.googleapis.com/auth/drive.appdata'
export const YT_SCOPES = ['https://www.googleapis.com/auth/youtube.readonly', 'https://www.googleapis.com/auth/yt-analytics.readonly']
export const WEB_URL = 'https://dakrooy-commits.github.io/dakrooystudio/'
export const useGoogle = create(() => ({ kind: 'none' as Kind, clientId: '', yt: 'off' as Access, drive: 'off' as Access, error: undefined as string | undefined }))
export const canDrive = () => false
export const canYt = () => false
export const initGoogle = () => false
export const webLogin = (_w: Which, _silent = false) => {}
export const renewIfNeeded = (_f: () => void) => {}
export const setWebClient = (_id: string) => {}
export const redirectUri = () => ''
export const refreshGoogle = async () => {}
export const gfetch = async (_m: string, _u: string, _t?: string, _b?: string): Promise<Res> => ({ status: 401, body: {} })
export const webDisconnect = (_w: Which) => {}
