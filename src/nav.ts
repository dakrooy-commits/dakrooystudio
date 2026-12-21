import { create } from 'zustand'

export type RootName = 'hoje' | 'ideias' | 'postagens' | 'calendario' | 'numeros' | 'ajustes' | 'mais'
interface Nav { at: RootName; back?: RootName; capture: boolean; searching: boolean; post?: string; youtube: boolean }
export const useNav = create<Nav>(() => ({ at: 'hoje', capture: false, searching: false, youtube: false }))
export const root = (at: RootName) => useNav.setState((s) => ({ at, back: at === 'numeros' || at === 'ajustes' ? s.at : undefined }))
export const openPost = (id: string) => useNav.setState({ post: id })
export const closePost = () => useNav.setState({ post: undefined })
export function back() {
  const s = useNav.getState()
  if (s.back) { useNav.setState({ at: s.back, back: undefined }); return true }
  if (s.at !== 'hoje') { root('hoje'); return true }
  return false
}
