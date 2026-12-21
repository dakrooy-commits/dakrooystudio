/**
 * Famílias de conteúdo: o vídeo longo é a ficha principal e os Shorts cortados dele ficam ligados por parentId.
 * Também os passos de produção e a "próxima ação" de cada ficha. Tudo puro, sem tela.
 */
import type { Data, Post } from '../types'

export const LONG_STEPS = [['roteiro', 'Roteiro'], ['gravacao', 'Gravação'], ['edicao', 'Edição'], ['thumb', 'Thumbnail'], ['envio', 'Envio ao YouTube']] as const
export const SHORT_STEPS = [['producao', 'Produção do Short'], ['preparo', 'Preparação'], ['envio', 'Envio ao YouTube']] as const
const NEXT: Record<string, string> = { roteiro: 'escrever o roteiro', gravacao: 'gravar', edicao: 'editar', thumb: 'fazer a thumbnail', envio: 'enviar ao YouTube', producao: 'produzir o Short', preparo: 'preparar a publicação' }

/** Short derivado (tem origem) ou Short solto usam os passos de Short; o resto, os de vídeo longo. */
export const isShort = (p: Post) => p.format === 'short' || !!p.parentId
export const stepsOf = (p: Post) => (isShort(p) ? SHORT_STEPS : LONG_STEPS)

export interface Progress { done: number; total: number; next?: string; ready: boolean }
/** Só faz sentido enquanto a ficha está em produção. */
export function progress(p: Post): Progress | undefined {
  if (p.stage !== 'fazendo' && p.stage !== 'agendado') return undefined
  const st = stepsOf(p)
  const done = st.filter(([k]) => p.steps?.[k]).length
  const ready = !!p.ready || done === st.length
  const first = st.find(([k]) => !p.steps?.[k])
  return { done, total: st.length, ready, next: ready ? undefined : first ? NEXT[first[0]] : undefined }
}
export function nextLabel(p: Post) {
  const g = progress(p)
  if (!g) return undefined
  if (g.ready) return 'Pronto para publicar'
  if (!g.done) return `Próximo: ${g.next}`
  return `Próximo: ${g.next} · ${g.done}/${g.total}`
}

/** Origem válida (a ficha do longo ainda existe). */
export const parentOf = (d: Data, p: Post) => (p.parentId ? d.posts.find((x) => x.id === p.parentId && x.id !== p.id) : undefined)
export const childrenOf = (d: Data, id: string) => d.posts.filter((x) => x.parentId === id && x.id !== id)
export interface FamilyCount { total: number; publicado: number; agendado: number; fazendo: number; ideia: number }
export function familyCount(d: Data, id: string): FamilyCount {
  const xs = childrenOf(d, id)
  const n = (s: string) => xs.filter((x) => x.stage === s).length
  return { total: xs.length, publicado: n('publicado'), agendado: n('agendado'), fazendo: n('fazendo'), ideia: n('ideia') }
}
/** Pode ser vídeo de origem: é longo e não é Short de ninguém. */
export const canBeParent = (p: Post) => p.format !== 'short' && !p.parentId
/** Shorts que podem ser ligados a este longo (sem origem ainda). */
export const linkable = (d: Data, parent: Post) => d.posts.filter((x) => x.id !== parent.id && !x.parentId && x.format === 'short' && !childrenOf(d, x.id).length)

/** Cor discreta da família, fixa para cada vídeo longo (não usa o rosa, que é de ação). */
const COLORS = ['#7C6CF2', '#2FA4A9', '#E5A03A', '#5B8DEF', '#C46BD6', '#4CAF7A', '#D9705B', '#8E9AAF']
export function familyColor(id: string) {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return COLORS[h % COLORS.length]
}
/** Id da família de uma ficha: o próprio id se ela tem Shorts; o da origem se é Short derivado. */
export function familyId(d: Data, p: Post) {
  const par = parentOf(d, p)
  if (par) return par.id
  return childrenOf(d, p.id).length ? p.id : undefined
}

/** O que um Short novo herda da origem: tema, referências e o vínculo. Nunca o roteiro. */
export const inherit = (parent: Post): Partial<Post> => ({ parentId: parent.id, tema: parent.tema, links: [...parent.links], format: 'short', stage: 'fazendo' })
