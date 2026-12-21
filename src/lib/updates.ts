import { create } from 'zustand'
import { desktop, type UpdateInfo } from './kv'
import { flush } from '../store'

interface U { info?: UpdateInfo; checking: boolean; open: boolean; checkedAt?: number; installing?: number; installError?: string; installed?: boolean }
export const useUpdates = create<U>(() => ({ checking: false, open: false }))
export const canUpdate = !!desktop?.checkUpdate

/** Consulta o GitHub. Devolve a resposta para quem pediu na mão poder avisar o resultado. */
export async function checkUpdate() {
  if (!desktop?.checkUpdate || useUpdates.getState().checking) return useUpdates.getState().info
  useUpdates.setState({ checking: true })
  try {
    const info = await desktop.checkUpdate()
    useUpdates.setState({ info, checkedAt: Date.now() })
    return info
  } finally {
    useUpdates.setState({ checking: false })
  }
}

/** Baixa e abre a versão nova. O programa fecha sozinho quando ela abre. */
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
