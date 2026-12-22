/**
 * Missões: as mesmas coisas que o app já sabe (próxima ação, datas, estoque, metas), com cara de missão.
 * Nada é cadastrado em paralelo: uma missão some quando a ficha muda, e o XP vem das regras da jornada.
 * Poucas de cada vez; as secundárias podem ser dispensadas; um dia sem pendências é um dia tranquilo.
 */
import type { Data, JEvent, Post } from '../types'
import { campaign, isCampaign } from './campanha'
import { reuse, stock } from './constancia'
import { dayOf, weekStart } from './date'
import { isShort, progress, stepsOf } from './familia'
import { XP } from './jornada'
import { focus, weekPublished } from '../select'

export type MKind = 'principal' | 'diaria' | 'secundaria' | 'semanal'
export type MAct = 'abrir' | 'ideia' | 'estoque' | 'aprendizado' | 'nada'
export interface Mission { id: string; kind: MKind; title: string; sub?: string; xp?: number; postId?: string; progress?: [number, number]; act: MAct; dismissable?: boolean }

const q = (p: Post) => `“${p.title || 'Sem título'}”`
const VERB: Record<string, string> = { roteiro: 'Escrever o roteiro de', gravacao: 'Gravar', edicao: 'Editar', thumb: 'Fazer a thumbnail de', envio: 'Enviar ao YouTube', producao: 'Produzir o Short', preparo: 'Preparar a publicação de' }
const pubXp = (p: Post) => (isShort(p) ? XP.publicarShort : p.format === 'longo' ? XP.publicarLongo : XP.publicarShort)

/** O próximo passo de uma ficha em produção, como missão (ou publicar, quando está pronta ou na data). */
function stepMission(d: Data, p: Post, kind: MKind, today: string): Mission | undefined {
  const g = progress(p)
  const day = p.date ? dayOf(p.date, d.settings.timezone) : undefined
  const id = `${kind}:${p.id}`
  if (day && day <= today && (!g || g.ready || p.stage === 'agendado')) return { id, kind, title: `Publicar ${q(p)}`, sub: day < today ? 'Está atrasado' : 'Marcado para hoje', xp: pubXp(p), postId: p.id, act: 'abrir' }
  if (!g) return p.stage === 'ideia' ? { id, kind, title: `Começar ${q(p)}`, xp: XP.producao, postId: p.id, act: 'abrir' } : undefined
  if (g.ready) return { id, kind, title: `Publicar ${q(p)}`, sub: 'Pronto para publicar', xp: pubXp(p), postId: p.id, act: 'abrir' }
  const next = stepsOf(p).find(([k]) => !p.steps?.[k])!
  const table = isShort(p) ? XP.passoShort : XP.passoLongo
  const t = VERB[next[0]]
  return { id, kind, title: next[0] === 'envio' ? `Enviar ${q(p)} ao YouTube` : `${t} ${q(p)}`, sub: `${g.done}/${g.total} passos`, xp: table[next[0]], postId: p.id, progress: [g.done, g.total], act: 'abrir' }
}

export interface Missions { main?: Mission; daily: Mission[]; side: Mission[]; weekly: Mission[]; doneToday: JEvent[]; xpToday: number }

export function missions(d: Data, today: string): Missions {
  const z = d.settings.timezone
  const f = focus(d)
  const main = 'post' in f ? stepMission(d, f.post, 'principal', today) : undefined
  const used = new Set(main?.postId ? [main.postId] : [])
  const open = d.posts.filter((p) => p.stage === 'fazendo' || p.stage === 'agendado')

  // Diárias: o que está marcado para hoje, o dia de postar vazio e o Short mais perto de ficar pronto.
  const daily: Mission[] = []
  for (const p of open.filter((p) => p.date && dayOf(p.date, z) <= today && !used.has(p.id)).sort((a, b) => a.date!.localeCompare(b.date!))) {
    const m = stepMission(d, p, 'diaria', today); if (m) { daily.push(m); used.add(p.id) }
  }
  const s = stock(d, today)
  if (s.vazios.includes(today)) daily.push({ id: 'diaria:vazio', kind: 'diaria', title: 'Planejar um Short para hoje', sub: s.prontosSemData.length ? `${s.prontosSemData.length} pronto${s.prontosSemData.length === 1 ? '' : 's'} sem data` : 'Dia de postar sem Short', act: 'estoque' })
  const nearest = open.filter((p) => isShort(p) && !used.has(p.id) && progress(p) && !progress(p)!.ready).sort((a, b) => (progress(b)!.done - progress(a)!.done) || (a.date ?? '9').localeCompare(b.date ?? '9'))[0]
  if (nearest) { const m = stepMission(d, nearest, 'diaria', today); if (m) daily.push(m) }

  // Secundárias: oportunidades, nunca obrigação.
  const side: Mission[] = []
  if (s.prontosSemData.length && !s.vazios.includes(today)) side.push({ id: 'secundaria:distribuir', kind: 'secundaria', title: `Distribuir ${s.prontosSemData.length} Short${s.prontosSemData.length === 1 ? '' : 's'} pronto${s.prontosSemData.length === 1 ? '' : 's'}`, sub: 'Estão sem data', act: 'estoque', dismissable: true })
  const r = reuse(d, today)[0]
  if (r) side.push({ id: `secundaria:reuse:${r.post.id}`, kind: 'secundaria', title: `Criar Shorts de ${q(r.post)}`, sub: r.reason, postId: r.post.id, act: 'abrir', dismissable: true })
  const fav = d.posts.filter((p) => p.stage === 'ideia' && p.fav).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
  if (fav) side.push({ id: `secundaria:fav:${fav.id}`, kind: 'secundaria', title: `Começar ${q(fav)}`, sub: 'Ideia favorita', xp: XP.producao, postId: fav.id, act: 'abrir', dismissable: true })
  const ideaToday = d.posts.some((p) => !p.id.startsWith('yt-') && dayOf(new Date(p.createdAt), z) === today)
  if (!ideaToday) side.push({ id: 'secundaria:ideia', kind: 'secundaria', title: 'Registrar uma ideia', xp: XP.ideia, act: 'ideia', dismissable: true })
  const dis = d.journey.dismissed ?? {}

  // Semanais: as metas e o aprendizado.
  const weekly: Mission[] = []
  const g = d.settings
  if (g.formats !== 'longo' && g.goalShort > 0) weekly.push({ id: 'semanal:short', kind: 'semanal', title: `Publicar ${g.goalShort} Short${g.goalShort === 1 ? '' : 's'}`, progress: [weekPublished(d, 'short', today).length, g.goalShort], act: 'nada' })
  if (g.formats !== 'short' && g.goalLongo > 0) weekly.push({ id: 'semanal:longo', kind: 'semanal', title: `Publicar ${g.goalLongo} vídeo${g.goalLongo === 1 ? '' : 's'} longo${g.goalLongo === 1 ? '' : 's'}`, progress: [weekPublished(d, 'longo', today).length, g.goalLongo], act: 'nada' })
  if (weekly.length) weekly[weekly.length - 1].xp = XP.meta
  const w = weekStart(today)
  const learned = (d.journey.learn[w]?.text.trim().length ?? 0) >= 20
  weekly.push({ id: 'semanal:aprendizado', kind: 'semanal', title: 'Escrever o aprendizado da semana', progress: [learned ? 1 : 0, 1], xp: XP.aprendizado, act: 'aprendizado' })

  const doneToday = Object.values(d.journey.events).filter((e) => !e.off && !e.hist && e.xp > 0 && dayOf(new Date(e.at), z) === today).sort((a, b) => b.at.localeCompare(a.at))
  return {
    main,
    daily: daily.slice(0, 3),
    side: side.filter((m) => !(dis[m.id] && dis[m.id] >= today)).slice(0, 2),
    weekly,
    doneToday,
    xpToday: doneToday.reduce((s2, e) => s2 + e.xp, 0),
  }
}

/** Campanha em destaque para Hoje: a que está andando (mais avançada, sem estar concluída). */
export function currentCampaign(d: Data, now = Date.now()) {
  // Em produção, ou publicada há pouco (45 dias) / com Shorts ainda andando: os antigos importados não entram.
  const live = (c: ReturnType<typeof campaign>) => c.phase === 'producao' || (c.post.date && now - +new Date(c.post.date) < 45 * 864e5) || c.kids.some((k) => k.stage === 'fazendo' || k.stage === 'agendado')
  return d.posts.filter((p) => isCampaign(p) && p.stage !== 'ideia').map((p) => campaign(d, p)).filter((c) => !c.done && live(c))
    .sort((a, b) => Number(b.phase === 'distribuicao') - Number(a.phase === 'distribuicao') || b.pct - a.pct)[0]
}
