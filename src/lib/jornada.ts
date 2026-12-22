/**
 * Jornada do criador: XP, níveis e títulos, tudo tirado do trabalho real nas fichas.
 *
 * Como não duplica: cada recompensa tem uma chave fixa (passo X da ficha Y, publicação do vídeo Z,
 * meta da semana W). A chave existe uma vez só, no PC e no iPhone. Desmarcar um passo desliga a
 * recompensa (correção, não castigo) e marcar de novo religa a mesma, sem XP novo. Excluir uma ficha
 * não tira nada. O que já existia antes de a jornada começar fica registrado sem XP.
 */
import type { Data, JEvent, JKind, Journey, Post } from '../types'
import { goalMet, history } from './constancia'
import { addDays, dayOf, weekStart } from './date'
import { isShort } from './familia'
import { campaign, isCampaign } from './campanha'
import { evaluateBadges } from './conquistas'
import { evaluateBosses } from './chefes'

/** Versão das regras: valores novos não mudam o XP já ganho (cada evento guarda o seu). */
export const RULES = 1
export const XP = {
  ideia: 10,
  /** Só as primeiras ideias do dia rendem XP: o grosso vem quando a ideia vira produção. */
  ideiasPorDia: 3,
  producao: 40,
  passoLongo: { roteiro: 50, gravacao: 75, edicao: 150, thumb: 50, envio: 25 } as Record<string, number>,
  passoShort: { producao: 40, preparo: 15, envio: 10 } as Record<string, number>,
  publicarLongo: 300,
  publicarShort: 75,
  meta: 250,
  experimento: 150,
  aprendizado: 50,
  campanha: 500,
} as const

export const LABEL: Record<JKind, string> = {
  ideia: 'Ideia registrada', producao: 'Ideia virou produção', passo: 'Passo concluído', publicado: 'Publicação',
  meta: 'Meta da semana', experimento: 'Experimento concluído', aprendizado: 'Aprendizado da semana', campanha: 'Campanha concluída',
}
const STEP_LABEL: Record<string, string> = { roteiro: 'Roteiro', gravacao: 'Gravação', edicao: 'Edição', thumb: 'Thumbnail', envio: 'Envio ao YouTube', producao: 'Produção do Short', preparo: 'Preparação' }
export const stepLabel = (k: string) => STEP_LABEL[k] ?? k

/* ---------- níveis ---------- */
/** XP total para chegar ao nível n. Começa rápido e vai alongando: nível 10 ≈ 5 mil, 20 ≈ 20 mil, 50 ≈ 110 mil. */
export const need = (n: number) => (n <= 1 ? 0 : Math.round((100 * (n - 1) ** 1.8) / 10) * 10)
export function levelOf(xp: number) {
  let n = 1
  while (need(n + 1) <= xp) n++
  const from = need(n), to = need(n + 1)
  return { level: n, from, to, into: xp - from, span: to - from, pct: (xp - from) / (to - from) }
}
export const TITLES: [number, string][] = [
  [1, 'Criador Iniciante'], [5, 'Criador em Ascensão'], [10, 'Arquiteto de Conteúdo'], [20, 'Especialista'],
  [30, 'Criador Pro'], [40, 'Mestre Criador'], [50, 'Lenda do Canal'],
]
export const titleOf = (level: number) => [...TITLES].reverse().find(([n]) => level >= n)![1]

/* ---------- estado ---------- */
export const emptyJourney = (): Journey => ({ events: {}, learn: {}, badges: {}, defeated: {}, custom: {} })
const on = (e: JEvent) => !e.off && !e.hist
const cache = new WeakMap<object, number>()
export function xpOf(j: Journey) {
  const c = cache.get(j.events)
  if (c !== undefined) return c
  const x = Object.values(j.events).reduce((s, e) => s + (on(e) ? e.xp : 0), 0)
  cache.set(j.events, x)
  return x
}
export const gameOn = (d: Data) => d.settings.game !== false

/* ---------- o que vale XP agora ---------- */
interface Want { id: string; kind: JKind; ref?: string; step?: string; xp: number; /** já existia antes da jornada? */ old: boolean; day?: string }

const pubKey = (p: Post) => (p.yt ? `publicado:yt:${p.yt.id}` : `publicado:${p.id}`)

/** Tudo que está valendo pelo estado atual das fichas. Puro: o mesmo resultado em qualquer aparelho. */
export function wanted(d: Data, now: string): Want[] {
  const start = d.journey.startedAt ?? now
  const z = d.settings.timezone
  const out: Want[] = []
  for (const p of d.posts) {
    const fromYt = p.id.startsWith('yt-')
    // Ideia: fichas criadas por você (as que vieram do YouTube não contam).
    if (!fromYt) out.push({ id: `ideia:${p.id}`, kind: 'ideia', ref: p.id, xp: XP.ideia, old: p.createdAt < start, day: dayOf(new Date(p.createdAt), z) })
    // Virou produção: saiu de ideia e tem trabalho de verdade (um passo, roteiro ou publicação).
    const worked = Object.values(p.steps ?? {}).some(Boolean) || !!p.script?.trim() || p.stage === 'publicado'
    if (!fromYt && p.stage !== 'ideia' && worked) out.push({ id: `producao:${p.id}`, kind: 'producao', ref: p.id, xp: XP.producao, old: false })
    const table = isShort(p) ? XP.passoShort : XP.passoLongo
    for (const [k, v] of Object.entries(p.steps ?? {})) if (v && table[k]) out.push({ id: `passo:${p.id}:${k}`, kind: 'passo', ref: p.id, step: k, xp: table[k], old: false })
    if (p.stage === 'publicado') {
      // Conta se foi marcado depois do início e é recente: vídeos antigos importados do YouTube não contam.
      const marked = p.at?.stage ?? p.updatedAt
      const recent = !!p.date && p.date >= new Date(+new Date(start) - 7 * 864e5).toISOString()
      out.push({ id: pubKey(p), kind: 'publicado', ref: p.id, xp: isShort(p) ? XP.publicarShort : p.format === 'longo' ? XP.publicarLongo : XP.publicarShort, old: marked < start || !recent })
    }
  }
  // Campanha concluída: longo publicado e distribuição encerrada (à mão ou com os Shorts planejados publicados).
  for (const p of d.posts) if (isCampaign(p) && p.stage === 'publicado') {
    const c = campaign(d, p)
    // Só campanhas de vídeos publicados na jornada: encerrar vídeos antigos não rende 500 XP cada.
    if (c.done) out.push({ id: `campanha:${p.id}`, kind: 'campanha', ref: p.id, xp: XP.campanha, old: (p.date ?? '') < new Date(+new Date(start) - 7 * 864e5).toISOString() })
  }
  // Meta: esta semana e a anterior (a anterior pode fechar com uma publicação atrasada).
  const t = dayOf(new Date(now), z)
  const startWeek = weekStart(dayOf(new Date(start), z))
  for (const w of history(d, t, 2)) if (goalMet(d, w)) out.push({ id: `meta:${w.start}`, kind: 'meta', xp: XP.meta, old: w.start < startWeek })
  for (const e of d.experiments) if (e.conclusion.trim().length >= 10) out.push({ id: `experimento:${e.id}`, kind: 'experimento', ref: e.id, xp: XP.experimento, old: e.updatedAt < start })
  for (const [w, l] of Object.entries(d.journey.learn)) if (l.text.trim().length >= 20) out.push({ id: `aprendizado:${w}`, kind: 'aprendizado', xp: XP.aprendizado, old: l.at < start })
  return out
}

/** Quais recompensas podem ser desligadas quando o motivo some (a ficha ainda existe). */
function stillThere(d: Data, e: JEvent) {
  if (e.kind === 'ideia') return false
  if (e.kind === 'meta') return e.id.slice(5) >= addDays(weekStart(dayOf(new Date(), d.settings.timezone)), -7)
  if (e.kind === 'aprendizado') return !!d.journey.learn[e.id.slice(12)]
  if (e.kind === 'experimento') return d.experiments.some((x) => x.id === e.ref)
  return d.posts.some((p) => p.id === e.ref)
}

/**
 * Acerta o registro com o estado atual: dá o que é novo, religa o que voltou, desliga o que foi
 * desmarcado. Chamado depois de toda mudança. Mexe em `d` só quando algo muda de fato.
 */
export function reconcile(d: Data, now = new Date().toISOString()) {
  const j = d.journey
  const first = !j.startedAt
  if (first) j.startedAt = now
  const want = wanted(d, now)
  const ids = new Set(want.map((w) => w.id))
  // Ideias do dia que já renderam XP (para o limite diário).
  const perDay = new Map<string, number>()
  for (const e of Object.values(j.events)) if (e.kind === 'ideia' && e.xp > 0 && !e.hist && e.day) perDay.set(e.day, (perDay.get(e.day) ?? 0) + 1)
  for (const w of want) {
    const e = j.events[w.id] ?? (w.kind === 'publicado' && w.ref ? j.events[`publicado:${w.ref}`] : undefined)
    if (e) {
      if (e.off) { delete e.off; e.t = now }
      continue
    }
    const hist = first || w.old
    let xp = hist ? 0 : w.xp
    if (w.kind === 'ideia' && !hist) {
      const n = perDay.get(w.day!) ?? 0
      if (n >= XP.ideiasPorDia) xp = 0
      else perDay.set(w.day!, n + 1)
    }
    const ev: JEvent = { id: w.id, kind: w.kind, at: now, xp, t: hist ? '' : now, v: RULES }
    if (w.ref) ev.ref = w.ref
    if (w.step) ev.step = w.step
    if (w.day) ev.day = w.day
    if (hist) ev.hist = true
    j.events[w.id] = ev
  }
  for (const e of Object.values(j.events)) {
    if (e.off || ids.has(e.id)) continue
    if (e.kind === 'publicado' && e.ref && ids.has(`publicado:${e.ref}`)) continue
    if (e.kind === 'publicado' && e.ref) { const p = d.posts.find((x) => x.id === e.ref); if (p && ids.has(pubKey(p))) continue }
    if (stillThere(d, e)) { e.off = now; e.t = now }
  }
  if (first) j.level = levelOf(xpOf(j)).level
  // Conquistas e chefões: na primeira avaliação, o que já valia fica reconhecido (sem festa).
  const firstBadges = !j.badgesAt
  evaluateBadges(d, now, firstBadges)
  evaluateBosses(d, now, firstBadges)
  if (firstBadges) j.badgesAt = now
}

/** Junta as jornadas dos dois aparelhos. Por evento, vale a mudança mais recente; XP de verdade vence o registro de histórico. */
export function mergeJourney(a: Journey | undefined, b: Journey | undefined): Journey {
  const x = a ?? emptyJourney(), y = b ?? emptyJourney()
  const events: Record<string, JEvent> = { ...x.events }
  for (const [id, e] of Object.entries(y.events)) {
    const o = events[id]
    if (!o || e.t > o.t || (e.t === o.t && JSON.stringify(e) > JSON.stringify(o))) events[id] = e
  }
  const learn = { ...x.learn }
  for (const [w, l] of Object.entries(y.learn)) if (!learn[w] || l.at > learn[w].at) learn[w] = l
  const unl = (p: Record<string, { at: string; hist?: boolean }> = {}, q: Record<string, { at: string; hist?: boolean }> = {}) => {
    const r = { ...p }
    for (const [k, u] of Object.entries(q)) {
      const o = r[k]
      // Uma festa de verdade vence o reconhecimento do outro aparelho; entre iguais, a data mais antiga.
      if (!o || (o.hist && !u.hist) || (!!o.hist === !!u.hist && u.at < o.at)) r[k] = u
    }
    return r
  }
  const custom = { ...x.custom }
  for (const [k, b2] of Object.entries(y.custom ?? {})) if (!custom[k] || b2.at > custom[k].at) custom[k] = b2
  const dismissed = { ...x.dismissed }
  for (const [k, v] of Object.entries(y.dismissed ?? {})) if (!dismissed[k] || v > dismissed[k]) dismissed[k] = v
  const out: Journey = { events, learn, badges: unl(x.badges, y.badges), defeated: unl(x.defeated, y.defeated), custom }
  if (Object.keys(dismissed).length) out.dismissed = dismissed
  const boss = [x.boss, y.boss].filter(Boolean).sort((a, b) => b!.at.localeCompare(a!.at))[0]
  if (boss) out.boss = boss
  const first = (a?: string, b?: string) => [a, b].filter(Boolean).sort()[0]
  const last = (a?: string, b?: string) => [a, b].filter(Boolean).sort().reverse()[0]
  if (first(x.badgesAt, y.badgesAt)) out.badgesAt = first(x.badgesAt, y.badgesAt)
  if (first(x.badgesSeen, y.badgesSeen)) out.badgesSeen = first(x.badgesSeen, y.badgesSeen)
  if (last(x.dayDone, y.dayDone)) out.dayDone = last(x.dayDone, y.dayDone)
  const starts = [x.startedAt, y.startedAt].filter(Boolean) as string[]
  if (starts.length) out.startedAt = starts.sort()[0]
  const lv = Math.max(x.level ?? 0, y.level ?? 0)
  if (lv) out.level = lv
  const intro = [x.introAt, y.introAt].filter(Boolean) as string[]
  if (intro.length) out.introAt = intro.sort()[0]
  return out
}

/** Últimos ganhos, para o painel da jornada. */
export const recent = (j: Journey, n = 12) => Object.values(j.events).filter((e) => on(e) && e.xp > 0).sort((a, b) => b.at.localeCompare(a.at)).slice(0, n)

/** O que o canal já tinha antes da jornada (reconhecido, sem XP). */
export function historyOf(d: Data) {
  const pub = d.posts.filter((p) => p.stage === 'publicado')
  const dates = pub.map((p) => p.date).filter((x): x is string => !!x).sort()
  return {
    longos: pub.filter((p) => p.format === 'longo').length,
    shorts: pub.filter((p) => isShort(p)).length,
    desde: dates[0],
    inscritos: d.youtube.channel?.subs,
    views: d.youtube.channel?.views,
  }
}
