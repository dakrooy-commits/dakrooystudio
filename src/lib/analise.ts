/**
 * Números que ajudam a decidir o próximo vídeo: fora da curva, famílias, temas, insights e experimentos.
 * Só estatística simples (medianas e comparações na mesma idade). Quando faltam dados, diz que faltam.
 */
import { viewsOf } from './visualizacoes'
import type { Data, Experiment, Post } from '../types'
import { addDays, dayOf } from './date'
import { childrenOf } from './familia'
import { reuse, stock } from './constancia'

export const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : undefined }
const views = viewsOf
type F = 'short' | 'longo'
const published = (d: Data, f?: F) => d.posts.filter((p) => p.stage === 'publicado' && p.yt && (!f || p.format === f))
const fmtName = (f: F, plural = true) => (f === 'short' ? (plural ? 'Shorts' : 'Short') : plural ? 'vídeos longos' : 'vídeo longo')
const n0 = (x: number) => Math.round(x).toLocaleString('pt-BR')
const n1 = (x: number) => (Math.round(x * 10) / 10).toLocaleString('pt-BR')

/* ---------- métricas ---------- */
export type Metric = 'd2' | 'd7' | 'views' | 'retencao' | 'inscritos'
export const METRIC: Record<Metric, string> = { d2: 'Visualizações nas primeiras 48 h', d7: 'Visualizações nos primeiros 7 dias', views: 'Visualizações (total)', retencao: 'Retenção média (%)', inscritos: 'Inscritos ganhos' }
export function value(d: Data, p: Post, m: Metric): number | undefined {
  if (!p.yt) return undefined
  const e = d.youtube.early?.[p.yt.id]
  if (m === 'd2') return e?.d2
  if (m === 'd7') return e?.d7
  if (m === 'views') return views(p)
  if (m === 'retencao') return p.stats?.avgPct
  return p.stats?.subs
}

/* ---------- fora da curva ---------- */
export interface Outlier { post: Post; text: string; ratio: number }
/** Bem acima da mediana do mesmo formato, comparando na mesma idade (48 h, 7 dias) ou em retenção. Pede ao menos 5 vídeos. */
export function outliers(d: Data, f?: F): { items: Outlier[]; missing?: string } {
  const out: Outlier[] = []
  const notes: string[] = []
  for (const g of (f ? [f] : ['short', 'longo']) as F[]) {
    const pool = published(d, g)
    for (const [m, label] of [['d2', 'nas primeiras 48 horas'], ['d7', 'nos primeiros 7 dias']] as [Metric, string][]) {
      const xs = pool.map((p) => ({ p, v: value(d, p, m) })).filter((x): x is { p: Post; v: number } => x.v !== undefined)
      if (xs.length < 5) { if (m === 'd2' && pool.length) notes.push(`${fmtName(g)}: ${xs.length} de pelo menos 5 com dados das primeiras 48 h`); continue }
      const med = median(xs.map((x) => x.v))!
      for (const x of xs) if (med > 0 && x.v >= 2 * med && !out.some((o) => o.post.id === x.p.id))
        out.push({ post: x.p, ratio: x.v / med, text: `${n1(x.v / med)}× mais visualizações que a mediana dos seus ${fmtName(g)} ${label} (${n0(x.v)} contra ${n0(med)})` })
    }
    const rs = pool.map((p) => ({ p, v: p.stats?.avgPct })).filter((x): x is { p: Post; v: number } => x.v !== undefined)
    if (rs.length >= 5) {
      const med = median(rs.map((x) => x.v))!
      for (const x of rs) if (x.v >= med + 12 && !out.some((o) => o.post.id === x.p.id))
        out.push({ post: x.p, ratio: x.v / Math.max(1, med), text: `retenção de ${n0(x.v)}%, contra ${n0(med)}% típica dos seus ${fmtName(g)}` })
    }
  }
  out.sort((a, b) => b.ratio - a.ratio)
  return { items: out.slice(0, 6), missing: !out.length && notes.length ? `Ainda faltam dados para comparar na mesma idade (${notes.join('; ')}). O app busca os primeiros dias de cada vídeo a cada atualização.` : undefined }
}

/* ---------- famílias ---------- */
export interface FamilyStats { post: Post; longViews: number; shortViews: number; total: number; subs: number; likes: number; shorts: number; best?: Post; shortShare: number }
/** Longo + Shorts publicados ligados a ele. Visualizações somadas não são espectadores únicos. */
export function families(d: Data): FamilyStats[] {
  return published(d, 'longo').map((p): FamilyStats | null => {
    const kids = childrenOf(d, p.id).filter((k) => k.stage === 'publicado' && k.yt)
    if (!kids.length) return null
    const shortViews = kids.reduce((s, k) => s + views(k), 0)
    const all = [p, ...kids]
    const best = [...kids].sort((a, b) => views(b) - views(a))[0]
    const total = views(p) + shortViews
    return { post: p, longViews: views(p), shortViews, total, subs: all.reduce((s, x) => s + (x.stats?.subs ?? 0), 0), likes: all.reduce((s, x) => s + (x.stats?.likes ?? x.yt?.likes ?? 0), 0), shorts: kids.length, best, shortShare: total ? shortViews / total : 0 }
  }).filter((x): x is FamilyStats => !!x).sort((a, b) => b!.total - a!.total)
}

/* ---------- temas ---------- */
export interface Theme { tema: string; n: number; views: number; d7?: number; retencao?: number; subs?: number }
const norm = (t: string) => t.trim().toLowerCase()
export function themes(d: Data, f?: F): Theme[] {
  const by = new Map<string, Post[]>()
  for (const p of published(d, f)) { const t = norm(p.tema); if (t) by.set(t, [...(by.get(t) ?? []), p]) }
  const med = (xs: (number | undefined)[]) => { const v = xs.filter((x): x is number => x !== undefined); return v.length >= 2 ? median(v) : undefined }
  return [...by].filter(([, xs]) => xs.length >= 2).map(([tema, xs]) => ({
    tema: xs[0].tema.trim(), n: xs.length, views: median(xs.map(views))!, d7: med(xs.map((p) => value(d, p, 'd7'))), retencao: med(xs.map((p) => p.stats?.avgPct)), subs: med(xs.map((p) => p.stats?.subs)),
  })).sort((a, b) => b.views - a.views)
}
/** Tema com bom histórico (≥3 vídeos e mediana ≥ 1,3× a do canal). Não é garantia. */
export function goodTheme(d: Data, tema: string) {
  const t = themes(d).find((x) => norm(x.tema) === norm(tema))
  const all = median(published(d).map(views))
  return !!t && !!all && t.n >= 3 && t.views >= 1.3 * all ? t : undefined
}

/* ---------- insights ---------- */
export interface Insight { id: string; title: string; why: string; action?: { label: string; kind: 'abrir' | 'continuar' | 'ideia'; postId?: string; tema?: string }; limit?: string }
export function insights(d: Data, today: string): Insight[] {
  const out: Insight[] = []
  const all = published(d)
  const medAll = median(all.map(views))
  // Tema que rende mais
  const ts = themes(d).filter((t) => t.n >= 3)
  if (ts.length && medAll && ts[0].views >= 1.5 * medAll)
    out.push({ id: 'tema', title: `O tema “${ts[0].tema}” rende mais`, why: `Mediana de ${n0(ts[0].views)} visualizações em ${ts[0].n} vídeos, contra ${n0(medAll)} no canal.`, action: { label: 'Nova ideia com esse tema', kind: 'ideia', tema: ts[0].tema }, limit: 'Vídeos mais antigos tiveram mais tempo para somar visualizações. Bom histórico não garante o próximo.' })
  // Duração dos Shorts e retenção
  const sh = published(d, 'short').filter((p) => p.stats && p.yt!.seconds > 0)
  const bucket = (lo: number, hi: number) => sh.filter((p) => p.yt!.seconds >= lo && p.yt!.seconds <= hi).map((p) => p.stats!.avgPct)
  const bs = [['até 25 s', bucket(0, 25)], ['de 26 a 45 s', bucket(26, 45)], ['acima de 45 s', bucket(46, 999)]] as [string, number[]][]
  const ok = bs.filter(([, xs]) => xs.length >= 3).map(([l, xs]) => ({ l, n: xs.length, m: median(xs)! })).sort((a, b) => b.m - a.m)
  if (ok.length >= 2 && ok[0].m >= ok[1].m + 8)
    out.push({ id: 'duracao', title: `Shorts ${ok[0].l} estão retendo melhor`, why: `${n0(ok[0].m)}% de retenção média em ${ok[0].n} Shorts, contra ${n0(ok[1].m)}% nos ${ok[1].l}.`, limit: 'É uma associação, não prova. Para testar de verdade, crie um experimento.' })
  // Vídeo que trouxe muitos inscritos
  for (const f of ['longo', 'short'] as F[]) {
    const xs = published(d, f).filter((p) => p.stats)
    const m = median(xs.map((p) => p.stats!.subs))
    const top = [...xs].sort((a, b) => b.stats!.subs - a.stats!.subs)[0]
    if (xs.length >= 5 && m !== undefined && top && top.stats!.subs >= Math.max(10, 3 * m)) {
      out.push({ id: 'inscritos-' + f, title: `“${top.title}” trouxe muitos inscritos`, why: `+${n0(top.stats!.subs)} inscritos, contra ${n0(m)} na mediana dos seus ${fmtName(f)}.`, action: { label: 'Criar continuação', kind: 'continuar', postId: top.id }, limit: 'Total desde a publicação: vídeos mais antigos somam mais.' })
      break
    }
  }
  // Retenção abaixo do normal no longo mais recente
  const longs = published(d, 'longo').filter((p) => p.stats).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  const mr = median(longs.map((p) => p.stats!.avgPct))
  if (longs.length >= 5 && mr !== undefined && longs[0].stats!.avgPct < mr - 10)
    out.push({ id: 'retencao', title: 'Retenção do último longo abaixo do seu normal', why: `“${longs[0].title}”: ${n0(longs[0].stats!.avgPct)}%, contra ${n0(mr)}% típico.`, action: { label: 'Abrir', kind: 'abrir', postId: longs[0].id }, limit: 'Vale rever a abertura e o ritmo. Nos primeiros dias o número ainda muda.' })
  // Família que rendeu bons Shorts
  const fs = families(d).filter((x) => x.shorts >= 1)
  const mf = median(fs.map((x) => x.shortViews))
  const star = fs.filter((x) => x.shorts >= 3).sort((a, b) => b.shortViews - a.shortViews)[0]
  if (fs.length >= 3 && mf && star && star.shortViews >= 2 * mf)
    out.push({ id: 'familia', title: `“${star.post.title}” rendeu Shorts muito bons`, why: `${star.shorts} Shorts somando ${n0(star.shortViews)} visualizações, contra ${n0(mf)} na mediana das suas famílias.`, action: { label: 'Criar continuação', kind: 'continuar', postId: star.post.id }, limit: 'Visualizações somadas não são pessoas diferentes.' })
  // Fora da curva recente
  const o = outliers(d).items.find((x) => x.post.date && dayOf(x.post.date, d.settings.timezone) >= addDays(today, -30))
  if (o) out.push({ id: 'curva', title: `“${o.post.title}” está fora da curva`, why: o.text[0].toUpperCase() + o.text.slice(1) + '.', action: { label: 'Criar continuação', kind: 'continuar', postId: o.post.id } })
  // Reaproveitar e estoque (da constância)
  const r = reuse(d, today)[0]
  if (r) out.push({ id: 'reuso', title: `“${r.post.title}” ainda pode render Shorts`, why: r.reason[0].toUpperCase() + r.reason.slice(1) + '.', action: { label: 'Abrir', kind: 'abrir', postId: r.post.id } })
  const s = stock(d, today)
  if (s.mensagem && (s.prontosSemData.length || /acabando/.test(s.mensagem))) out.push({ id: 'estoque', title: s.prontosSemData.length ? 'Shorts prontos sem data' : 'Estoque acabando', why: s.mensagem })
  return out.slice(0, 4)
}

/* ---------- experimentos ---------- */
export interface ExpResult { nTest: number; nRef: number; test?: number; ref?: number; enough: boolean; text: string }
/** Compara a mediana dos vídeos do teste com a dos outros do mesmo formato. Não afirma causa. */
export function evalExperiment(d: Data, e: Experiment): ExpResult {
  const pool = published(d, e.format)
  const val = (p: Post) => value(d, p, e.metric)
  const test = pool.filter((p) => e.ids.includes(p.id)).map(val).filter((x): x is number => x !== undefined)
  const ref = pool.filter((p) => !e.ids.includes(p.id)).map(val).filter((x): x is number => x !== undefined)
  const mt = median(test), mr = median(ref)
  const enough = test.length >= 3 && ref.length >= 5
  const fmt = (x: number) => (e.metric === 'retencao' ? `${n0(x)}%` : n0(x))
  let text: string
  if (!enough) text = `Amostra pequena: ${test.length} de pelo menos 3 vídeos no teste e ${ref.length} de pelo menos 5 no seu padrão.`
  else {
    const rel = mr ? (mt! - mr) / Math.abs(mr) : 0
    text = `No teste: ${fmt(mt!)} · no seu padrão: ${fmt(mr!)} (${rel >= 0 ? '+' : ''}${Math.round(rel * 100)}%). ${Math.abs(rel) < 0.1 ? 'Diferença pequena: pode ser acaso.' : 'A diferença aparece, mas com poucos vídeos pode ser acaso.'}`
  }
  return { nTest: test.length, nRef: ref.length, test: mt, ref: mr, enough, text }
}
