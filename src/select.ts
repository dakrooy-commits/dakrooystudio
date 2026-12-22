import type { Data, Format, Post } from './types'
import { addDays, dayOf, weekStart, when } from './lib/date'
import { plain } from './lib/text'
import { STAGE } from './lib/labels'

export const isLate = (p: Post) => p.stage !== 'publicado' && p.stage !== 'ideia' && !!p.date && +new Date(p.date) < Date.now()
export const posts = (d: Data) => d.posts.filter((p) => p.stage !== 'ideia')
export const ideas = (d: Data) => d.posts.filter((p) => p.stage === 'ideia')

export type Focus =
  | { kind: 'late'; post: Post }
  | { kind: 'next'; post: Post }
  | { kind: 'doing'; post: Post }
  | { kind: 'first' }
  | { kind: 'clear' }
/** Atrasado primeiro, depois o próximo lançamento, depois o que está em andamento. */
export function focus(d: Data): Focus {
  const xs = posts(d).filter((p) => p.stage !== 'publicado')
  const late = xs.filter(isLate).sort((a, b) => a.date!.localeCompare(b.date!))[0]
  if (late) return { kind: 'late', post: late }
  const next = xs.filter((p) => p.date).sort((a, b) => a.date!.localeCompare(b.date!))[0]
  if (next) return { kind: 'next', post: next }
  const doing = [...xs].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
  if (doing) return { kind: 'doing', post: doing }
  return d.posts.length ? { kind: 'clear' } : { kind: 'first' }
}

export function weekPublished(d: Data, format: Format, day = dayOf(new Date(), d.settings.timezone)) {
  const s = weekStart(day)
  const e = addDays(s, 6)
  return d.posts.filter((p) => {
    if (p.stage !== 'publicado' || p.format !== format || !p.date) return false
    const x = dayOf(p.date, d.settings.timezone)
    return x >= s && x <= e
  })
}
export const onDay = (d: Data, day: string) =>
  posts(d).filter((p) => p.date && dayOf(p.date, d.settings.timezone) === day).sort((a, b) => a.date!.localeCompare(b.date!))

export interface Hit { title: string; sub: string; id: string }
export function search(d: Data, q: string): Hit[] {
  const s = plain(q.trim())
  if (!s) return []
  return d.posts
    .filter((p) => [p.title, p.notes, p.script, p.tema, ...p.links, p.yt?.title].some((x) => x && plain(x).includes(s)))
    .slice(0, 30)
    .map((p) => ({ id: p.id, title: p.title, sub: p.stage === 'ideia' ? 'Ideia' : `${STAGE[p.stage]}${p.date ? ', ' + when(p.date, d.settings.timezone) : ''}` }))
}
