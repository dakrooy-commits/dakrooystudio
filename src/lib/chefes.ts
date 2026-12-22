/**
 * Chefões: grandes objetivos do canal. A "vida" do chefão é o quanto falta.
 * Derrotado é para sempre (se os inscritos caírem, a barra mostra o real, mas o troféu fica).
 */
import type { BossMetric, Data } from '../types'
import { facts, type Facts } from './fatos'

interface Ladder { label: string; unit: [string, string]; tiers: number[]; names: string[]; color: string }
export const LADDERS: Record<BossMetric, Ladder> = {
  inscritos: { label: 'Inscritos', unit: ['inscrito', 'inscritos'], tiers: [100, 1000, 10000, 100000, 1000000], names: ['O Guardião dos 100', 'A Muralha dos Mil', 'O Titã dos 10 Mil', 'O Colosso dos 100 Mil', 'O Rei do Milhão'], color: '#7C6CF2' },
  views: { label: 'Visualizações', unit: ['visualização', 'visualizações'], tiers: [100000, 1000000, 10000000], names: ['A Névoa das 100 Mil', 'O Dragão do Milhão', 'A Tempestade dos 10 Milhões'], color: '#2FA4A9' },
  longos: { label: 'Vídeos longos', unit: ['vídeo longo', 'vídeos longos'], tiers: [10, 25, 50, 100], names: ['O Arquivista', 'O Editor Implacável', 'O Senhor das 50 Produções', 'A Lenda dos 100'], color: '#E5A03A' },
  shorts: { label: 'Shorts', unit: ['Short', 'Shorts'], tiers: [25, 50, 100, 500], names: ['O Enxame', 'A Revoada', 'A Centena Veloz', 'O Oceano de Cortes'], color: '#5B8DEF' },
  campanhas: { label: 'Campanhas', unit: ['campanha', 'campanhas'], tiers: [5, 10, 20, 50], names: ['O Estrategista', 'O General', 'O Conquistador', 'O Imperador'], color: '#C46BD6' },
  semanas: { label: 'Semanas de meta', unit: ['semana', 'semanas'], tiers: [4, 12, 26, 52], names: ['O Primeiro Mês', 'Três Meses de Ritmo', 'Meio Ano Firme', 'O Ano Inteiro'], color: '#4CAF7A' },
}
export const METRICS = Object.keys(LADDERS) as BossMetric[]

function metric(f: Facts, m: BossMetric): number | undefined {
  return { inscritos: f.inscritos, views: f.views, longos: f.longos, shorts: f.shorts, campanhas: f.campanhas, semanas: f.weeksMet }[m]
}

export interface Boss { key: string; name: string; metric: BossMetric; target: number; start: number; value?: number; color: string; custom?: boolean }
/** Próximo chefão de cada escada (o primeiro degrau ainda não derrotado). */
export function nextOf(d: Data, m: BossMetric, f: Facts): Boss | undefined {
  const L = LADDERS[m]
  const i = L.tiers.findIndex((t) => !d.journey.defeated[`${m}:${t}`])
  if (i < 0) return undefined
  return { key: `${m}:${L.tiers[i]}`, name: L.names[i], metric: m, target: L.tiers[i], start: i ? L.tiers[i - 1] : 0, value: metric(f, m), color: L.color }
}
export function customBosses(d: Data, f: Facts): Boss[] {
  return Object.values(d.journey.custom).filter((c) => !c.off && !d.journey.defeated[`custom:${c.id}`])
    .map((c) => ({ key: `custom:${c.id}`, name: c.name, metric: c.metric, target: c.target, start: 0, value: metric(f, c.metric), color: '#FB3C79', custom: true }))
}

export interface Bosses { main?: Boss; others: Boss[]; defeated: { key: string; name: string; at: string; hist?: boolean }[] }
export function bosses(d: Data, now = new Date().toISOString()): Bosses {
  const f = facts(d, now)
  const all = [...customBosses(d, f), ...METRICS.map((m) => nextOf(d, m, f)).filter((x): x is Boss => !!x)]
  const want = d.journey.boss?.id
  const def = d.youtube.channel ? 'inscritos' : 'longos'
  // A escolha guarda a escada (ex.: 'inscritos') ou o personalizado ('custom:id').
  const pickOf = (id?: string) => (id?.startsWith('custom:') ? all.find((x) => x.key === id) : all.find((x) => !x.custom && x.metric === id))
  const main = pickOf(want) ?? pickOf(def) ?? all[0]
  return {
    main,
    others: all.filter((x) => x !== main).slice(0, 4),
    defeated: Object.entries(d.journey.defeated).map(([key, u]) => ({ key, name: nameOf(d, key), ...u })).sort((a, b) => b.at.localeCompare(a.at)),
  }
}
export function nameOf(d: Data, key: string) {
  const [m, t] = key.split(':')
  if (m === 'custom') return d.journey.custom[t]?.name ?? 'Objetivo personalizado'
  const L = LADDERS[m as BossMetric]
  return L?.names[L.tiers.indexOf(Number(t))] ?? key
}
export const unitOf = (m: BossMetric, n: number) => LADDERS[m].unit[n === 1 ? 0 : 1]

/** Derrota os chefões alcançados (escadas e personalizados). Na primeira avaliação, como histórico. */
export function evaluateBosses(d: Data, now: string, first: boolean) {
  const f = facts(d, now)
  for (const m of METRICS) {
    const v = metric(f, m)
    if (v === undefined) continue
    for (const t of LADDERS[m].tiers) if (v >= t && !d.journey.defeated[`${m}:${t}`]) d.journey.defeated[`${m}:${t}`] = first ? { at: now, hist: true } : { at: now }
  }
  for (const c of Object.values(d.journey.custom)) {
    const v = metric(f, c.metric)
    if (!c.off && v !== undefined && v >= c.target && !d.journey.defeated[`custom:${c.id}`]) d.journey.defeated[`custom:${c.id}`] = { at: now }
  }
}
