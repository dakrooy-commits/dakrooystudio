import { create } from 'zustand'
import { desktop, type UpdateInfo } from './kv'

interface U { info?: UpdateInfo; checking: boolean; open: boolean; checkedAt?: number }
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
