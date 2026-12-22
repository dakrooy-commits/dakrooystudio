/** Ações rápidas da rotina (puras): adiar datas e montar o texto para colar no YouTube Studio. */
import type { Data, Post } from '../types'
import { addDays, dayOf, timeOf, toIso, weekday } from './date'

export type Postpone = 'amanha' | 'proximo' | 'semana'
export const POSTPONE: [Postpone, string][] = [['amanha', 'Amanhã'], ['proximo', 'Próximo dia de postar'], ['semana', 'Próxima semana']]
/** Nova data mantendo o horário. Sem data: parte de hoje às 18h. */
export function postponed(d: Data, p: Post, kind: Postpone, today: string) {
  const z = d.settings.timezone
  const base = p.date ? dayOf(p.date, z) : today
  const time = p.date ? timeOf(p.date, z) : '18:00'
  const from = base < today ? today : base
  let day = addDays(from, kind === 'semana' ? 7 : 1)
  if (kind === 'proximo' && d.settings.days.length) {
    day = addDays(from, 1)
    for (let i = 0; i < 7 && !d.settings.days.includes(weekday(day)); i++) day = addDays(day, 1)
  }
  return toIso(day, time, z)
}

export interface Prep { title: string; description: string; hashtags: string; when?: string; full: string }
/** Título, descrição (anotações sem as hashtags), hashtags e data, para copiar no Studio. Nada é enviado. */
export function prep(d: Data, p: Post): Prep {
  const tags = [...new Set((p.notes.match(/#[\p{L}\p{N}_]+/gu) ?? []))]
  const description = p.notes.replace(/#[\p{L}\p{N}_]+/gu, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  const z = d.settings.timezone
  const when = p.date ? `${dayOf(p.date, z).split('-').reverse().join('/')} às ${timeOf(p.date, z)}` : undefined
  const hashtags = tags.join(' ')
  return { title: p.title, description, hashtags, when, full: [description, hashtags].filter(Boolean).join('\n\n') }
}
