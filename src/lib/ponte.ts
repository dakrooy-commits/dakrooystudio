/** Ponte com o AutoEdit (programa de edição do PC). Só existe no programa do Windows: no celular e no navegador tudo aqui fica quieto. */
import { create } from 'zustand'
import type { Post, Sugestao } from '../types'
import { desktop } from './kv'

export const PASSOS = ['entender', 'decupar', 'montagem', 'blocos', 'legendas', 'publicacao'] as const
export type Passo = (typeof PASSOS)[number]
export const PASSO: Record<Passo, string> = { entender: 'Entender', decupar: 'Decupar', montagem: 'Montagem', blocos: 'Inserts', legendas: 'Legendas', publicacao: 'Publicação' }
export interface AeVideo {
  id: string
  name: string
  postId: string | null
  steps: Record<Passo, 'feito' | 'pendente' | 'erro'>
  progress: number
  durationFinal: number | null
  updatedAt: string
  publicacao: { titulos: string[]; descricao: string; capitulos: string } | null
}
export interface Pedido { arquivo: string; acao: string; dados: { postId: string; titulos: string[]; descricao: string; capitulos: string } }
export interface PonteApi {
  status(): Promise<{ instalado: boolean; online: boolean; version: string; videos: number }>
  videos(): Promise<{ instalado: boolean; online: boolean; videos: AeVideo[] }>
  publicar(posts: unknown[]): Promise<boolean>
  abrirNoAutoEdit(post: { id: string; title: string; notes: string; script?: string }): Promise<{ ok: boolean; abriu?: boolean; erro?: string }>
  feito(arquivo: string): Promise<boolean>
  onPedido(cb: (p: Pedido) => void): () => void
}
export const ponte: PonteApi | undefined = (desktop as any)?.ponte

interface P { instalado: boolean; online: boolean; videos: AeVideo[] }
export const usePonte = create<P>(() => ({ instalado: false, online: false, videos: [] }))

/* ---------- regras (testadas em tests/ponte.test.ts) ---------- */
/** O vídeo do AutoEdit ligado ao post (o mais recente, se houver mais de um). */
export function videoDoPost(videos: AeVideo[], postId: string) {
  return videos.filter((v) => v.postId === postId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
}
export const feitos = (v: AeVideo) => PASSOS.filter((k) => v.steps[k] === 'feito').length
/** Uma frase sobre onde o vídeo está. */
export function resumo(v: AeVideo) {
  const erro = PASSOS.find((k) => v.steps[k] === 'erro')
  if (erro) return `Deu erro em ${PASSO[erro]}`
  const prox = PASSOS.find((k) => v.steps[k] !== 'feito')
  return prox ? `Próxima etapa: ${PASSO[prox]}` : 'Edição pronta'
}
/** Vídeos ainda em edição (o post não foi publicado e falta etapa). */
export function emEdicao(videos: AeVideo[], posts: Post[]) {
  const pub = new Set(posts.filter((p) => p.stage === 'publicado').map((p) => p.id))
  return videos.filter((v) => v.progress < 1 && !(v.postId && pub.has(v.postId)))
}
/** O progresso aparece em longos (ou sem formato) que estão em Fazendo. */
export const mostraProgresso = (p: Post) => p.stage === 'fazendo' && p.format !== 'short'
export const mostraAutoEdit = (p: Post) => (p.stage === 'fazendo' || p.stage === 'agendado') && p.format !== 'short'

const SECAO = /^##[ \t]*Publica[çc][ãa]o[ \t]*$/im
/** Coloca descrição e capítulos numa seção "## Publicação" das anotações, trocando a que já existir. */
export function aplicarPublicacao(notes: string, descricao: string, capitulos: string) {
  const corpo = [descricao.trim(), capitulos.trim() && `Capítulos:\n${capitulos.trim()}`].filter(Boolean).join('\n\n')
  const sec = `## Publicação\n\n${corpo}`.trim()
  const m = SECAO.exec(notes)
  if (!m) return notes.trim() ? `${notes.replace(/\s+$/, '')}\n\n${sec}\n` : `${sec}\n`
  const rest = notes.slice(m.index + m[0].length)
  const next = /^##[ \t]/m.exec(rest)
  const depois = next ? `\n\n${rest.slice(next.index)}` : '\n'
  return `${notes.slice(0, m.index)}${sec}${depois}`
}
export function sugestaoDe(p: Pedido['dados']): Sugestao {
  return { titulos: p.titulos, descricao: p.descricao, capitulos: p.capitulos, em: new Date().toISOString() }
}

/* ---------- ligar no programa ---------- */
/** Liga a ponte: publica as postagens, acompanha o AutoEdit e recebe as sugestões. Devolve a função de desligar. */
export function startPonte(o: { posts: () => Post[] | null; onChange: (cb: () => void) => () => void; sugerir: (postId: string, s: Sugestao) => boolean }) {
  const api = ponte
  if (!api) return () => {}
  let t: ReturnType<typeof setTimeout> | undefined
  const publicar = () => {
    clearTimeout(t)
    t = setTimeout(() => {
      const xs = o.posts()
      // null = dados ainda não carregados: nunca publicar uma lista vazia por engano
      if (xs) api.publicar(xs.map((p) => ({ id: p.id, title: p.title, format: p.format, stage: p.stage, date: p.date, notes: p.notes, tema: p.tema, yt: p.yt ? { id: p.yt.id } : undefined, updatedAt: p.updatedAt }))).catch(() => {})
    }, 800)
  }
  const ler = () => api.videos().then((r) => {
    const s = usePonte.getState()
    if (s.instalado !== r.instalado || s.online !== r.online || JSON.stringify(s.videos) !== JSON.stringify(r.videos)) usePonte.setState(r)
  }, () => {})
  // só escuta os pedidos depois que as postagens carregaram: antes disso sugerir() não acha o post
  // e a sugestão que esperava o Estúdio abrir seria apagada sem aparecer
  let offP: (() => void) | undefined
  const ouvir = () => {
    if (offP || !o.posts()) return
    offP = api.onPedido((p) => {
      if (p.acao === 'atualizarPost' && p.dados) o.sugerir(p.dados.postId, sugestaoDe(p.dados))
      api.feito(p.arquivo).catch(() => {})
    })
  }
  publicar()
  ler()
  ouvir()
  const off = o.onChange(() => { publicar(); ouvir() })
  const i = setInterval(ler, 5000)
  return () => { off(); offP?.(); clearInterval(i); clearTimeout(t) }
}
