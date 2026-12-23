import { create } from 'zustand'
import { desktop, type UpdateInfo, type UpdatePrefs } from './kv'
import { flush } from '../store'

interface U { info?: UpdateInfo; checking: boolean; open: boolean; checkedAt?: number; installing?: number; installError?: string; installed?: boolean; prefs?: UpdatePrefs }
export const useUpdates = create<U>(() => ({ checking: false, open: false }))
export const canUpdate = !!desktop?.checkUpdate

/**
 * Procura versão nova. `github: false` olha só a pasta release do PC (rápido).
 * Devolve a resposta para quem pediu na mão poder avisar o resultado.
 */
export async function checkUpdate(o: { github?: boolean } = {}) {
  if (!desktop?.checkUpdate || useUpdates.getState().checking) return useUpdates.getState().info
  if (o.github !== false) useUpdates.setState({ checking: true })
  try {
    const info = await desktop.checkUpdate(o)
    useUpdates.setState({ info, checkedAt: Date.now() })
    return info
  } finally {
    useUpdates.setState({ checking: false })
  }
}

export async function loadUpdatePrefs() {
  const prefs = await desktop?.updatePrefs?.()
  if (prefs) useUpdates.setState({ prefs })
  return prefs
}
export async function setUpdatePrefs(p: Partial<UpdatePrefs>) {
  const prefs = await desktop?.updatePrefs?.(p)
  if (prefs) useUpdates.setState({ prefs })
  checkUpdate({ github: false })
}
export async function chooseUpdateFolder() {
  const prefs = await desktop?.chooseUpdateFolder?.()
  if (prefs) { useUpdates.setState({ prefs }); await checkUpdate({ github: false }) }
  return prefs
}

/** Prepara (se ainda não estiver pronta) e abre a versão nova. O programa fecha sozinho quando ela abre. */
export async function installUpdate() {
  if (!desktop?.installUpdate || useUpdates.getState().installing != null) return
  useUpdates.setState({ installing: 0, installError: undefined })
  const off = desktop.onUpdateProgress((p) => useUpdates.setState({ installing: p }))
  try {
    await flush()
    const r = await desktop.installUpdate()
    if (r.ok) useUpdates.setState({ installed: true })
    else useUpdates.setState({ installError: r.error })
  } finally {
    off()
    useUpdates.setState({ installing: undefined })
  }
}

/** Uma vez por versão: avisa que tem versão nova (com "ao fechar", diz que ela entra sozinha). */
let told = ''
export function announce(info: UpdateInfo | undefined, toast: (m: string, action?: string, run?: () => void) => void) {
  if (!info?.available || !info.latest || told === info.latest) return
  told = info.latest
  if (info.auto === 'fechar' && info.canInstall) toast(`Versão ${info.latest} chegou. Ela entra sozinha quando você fechar o programa.`, 'Ver', () => useUpdates.setState({ open: true }))
  else toast(`Versão ${info.latest} disponível`, 'Ver', () => useUpdates.setState({ open: true }))
}

/** Depois de atualizar (inclusive em silêncio, ao fechar): avisa uma vez na primeira abertura. */
export function welcomeNewVersion(current: string, toast: (m: string) => void) {
  try {
    const k = 'orchid-versao'
    const before = localStorage.getItem(k)
    localStorage.setItem(k, current)
    if (before && before !== current) toast(`OrchidStudio atualizado para a versão ${current}`)
  } catch {}
}
