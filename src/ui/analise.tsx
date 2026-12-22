/** Seções da tela Números: insights, fora da curva, famílias, temas e experimentos. */
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { evalExperiment, families, insights, METRIC, outliers, themes, type Insight, type Metric } from '../lib/analise'
import { openPost } from '../nav'
import { addExperiment, addPost, createContinuation, removeExperiment, setExperiment, today, useData } from '../store'
import { useColors } from '../theme'
import type { Experiment } from '../types'
import { Btn, Chip, Field, IconBtn, Pick, Row, Txt } from './base'
import { Dot } from './familia'
import { familyColor } from '../lib/familia'
import { ask, Sheet, toast } from './overlay'
import { compact } from './post'

type F = 'short' | 'longo' | ''
const box = (c: ReturnType<typeof useColors>) => ({ padding: 12, borderRadius: 16, borderWidth: 1, borderColor: c.line, gap: 4 })
const H = ({ t, sub }: { t: string; sub?: string }) => <View style={{ gap: 2 }}><Txt v="h3" role="heading">{t}</Txt>{sub ? <Txt v="meta" sub>{sub}</Txt> : null}</View>

export function runInsight(a: NonNullable<Insight['action']>) {
  if (a.kind === 'abrir' && a.postId) openPost(a.postId)
  else if (a.kind === 'continuar' && a.postId) { const id = createContinuation(a.postId); toast('Ideia de continuação criada'); openPost(id) }
  else if (a.kind === 'ideia') openPost(addPost({ stage: 'ideia', title: '', tema: a.tema ?? '' }))
}

export function InsightsSection() {
  const d = useData()
  const c = useColors()
  const xs = insights(d, today())
  return (
    <View style={{ gap: 8 }}>
      <H t="O que fazer com os números" sub="Poucas observações, cada uma com o dado que a justifica. Nada aqui é garantia." />
      {!xs.length && <Txt sub>Ainda sem observações seguras. Elas aparecem quando houver vídeos suficientes para comparar.</Txt>}
      {xs.map((x) => (
        <View key={x.id} style={box(c)}>
          <Txt bold>{x.title}</Txt>
          <Txt v="meta">{x.why}</Txt>
          {x.limit ? <Txt v="meta" sub>{x.limit}</Txt> : null}
          {x.action && <Btn small label={x.action.label} onPress={() => runInsight(x.action!)} style={{ alignSelf: 'flex-start', marginTop: 4 }} />}
        </View>
      ))}
    </View>
  )
}

export function OutliersSection({ fmt }: { fmt: F }) {
  const d = useData()
  const c = useColors()
  const o = outliers(d, fmt || undefined)
  return (
    <View style={{ gap: 8 }}>
      <H t="Fora da curva" sub="Comparados com vídeos do mesmo formato na mesma idade (48 horas, 7 dias) ou na retenção." />
      {o.missing && <Txt v="meta" sub>{o.missing}</Txt>}
      {!o.items.length && !o.missing && <Txt v="meta" sub>Nenhum vídeo muito acima do seu padrão agora.</Txt>}
      {o.items.map((x) => (
        <Row key={x.post.id} wrap style={{ gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderColor: c.line }}>
          <Pressable role="link" onPress={() => openPost(x.post.id)} style={{ flexGrow: 1, flexBasis: 240 }}><Txt numberOfLines={1}>{x.post.title}</Txt><Txt v="meta" sub>{x.text}</Txt></Pressable>
          <Btn small label="Criar continuação" onPress={() => runInsight({ label: '', kind: 'continuar', postId: x.post.id })} />
        </Row>
      ))}
    </View>
  )
}

export function FamiliesSection() {
  const d = useData()
  const c = useColors()
  const xs = families(d).slice(0, 6)
  if (!xs.length) return null
  return (
    <View style={{ gap: 8 }}>
      <H t="Por família" sub="Vídeo longo e os Shorts ligados a ele. Visualizações somadas não são pessoas diferentes." />
      {xs.map((f) => (
        <Pressable key={f.post.id} role="link" onPress={() => openPost(f.post.id)} style={({ hovered }: any) => ({ ...box(c), backgroundColor: hovered ? c.soft : 'transparent' })}>
          <Row style={{ gap: 6 }}><Dot color={familyColor(f.post.id)} /><Txt bold numberOfLines={1} style={{ flex: 1 }}>{f.post.title}</Txt><Txt bold>{compact(f.total)}</Txt></Row>
          <Txt v="meta">Longo {compact(f.longViews)} · {f.shorts} Short{f.shorts > 1 ? 's' : ''} {compact(f.shortViews)} ({Math.round(f.shortShare * 100)}% das visualizações) · {f.subs >= 0 ? '+' : ''}{f.subs.toLocaleString('pt-BR')} inscritos · {compact(f.likes)} curtidas</Txt>
          {f.best && <Txt v="meta" sub>Melhor Short: {f.best.title} ({compact(f.best.stats?.views ?? f.best.yt?.views ?? 0)})</Txt>}
        </Pressable>
      ))}
    </View>
  )
}

export function ThemesSection({ fmt }: { fmt: F }) {
  const d = useData()
  const c = useColors()
  const xs = themes(d, fmt || undefined)
  return (
    <View style={{ gap: 8 }}>
      <H t="Por tema" sub="Usa o campo Tema das fichas. Temas com pelo menos 2 vídeos publicados." />
      {!xs.length && <Txt v="meta" sub>Preencha o Tema nas fichas para comparar assuntos.</Txt>}
      {xs.map((t) => (
        <Row key={t.tema} wrap style={{ gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderColor: c.line }}>
          <Txt bold style={{ flexGrow: 1, flexBasis: 160 }}>{t.tema} <Txt v="meta" sub>({t.n} vídeos)</Txt></Txt>
          <Txt v="meta">{compact(t.views)} visualizações (mediana)</Txt>
          {t.d7 !== undefined && <Txt v="meta">{compact(t.d7)} nos 7 primeiros dias</Txt>}
          {t.retencao !== undefined && <Txt v="meta">{Math.round(t.retencao)}% de retenção</Txt>}
          {t.subs !== undefined && <Txt v="meta">{t.subs >= 0 ? '+' : ''}{Math.round(t.subs)} inscritos</Txt>}
        </Row>
      ))}
    </View>
  )
}

const METRICS = (Object.keys(METRIC) as Metric[]).map((k) => [k, METRIC[k]] as [Metric, string])
function ExperimentCard({ e }: { e: Experiment }) {
  const d = useData()
  const c = useColors()
  const r = evalExperiment(d, e)
  const pool = d.posts.filter((p) => p.stage === 'publicado' && p.yt && p.format === e.format)
  const add = async () => {
    const xs = pool.filter((p) => !e.ids.includes(p.id)).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')).slice(0, 15)
    if (!xs.length) { toast('Nenhum vídeo publicado desse formato para adicionar'); return }
    const v = await ask('Adicionar qual vídeo ao teste?', xs.map((p) => ({ label: p.title || 'Sem título', value: p.id })))
    if (v) setExperiment(e.id, { ids: [...e.ids, v] })
  }
  return (
    <View style={box(c)}>
      <Row style={{ gap: 8 }}><Txt bold style={{ flex: 1 }}>{e.title}</Txt><IconBtn icon="trash-2" label={`Excluir experimento ${e.title}`} onPress={() => { const u = removeExperiment(e.id); toast('Experimento excluído', 'Desfazer', u) }} /></Row>
      <Txt v="meta" sub>{METRIC[e.metric]} · {e.format === 'short' ? 'Shorts' : 'Longos'} · {e.ids.length} vídeo{e.ids.length === 1 ? '' : 's'} no teste</Txt>
      <Txt v="meta" bold={r.enough}>{r.text}</Txt>
      <Row wrap style={{ gap: 6 }}>
        {e.ids.map((id) => d.posts.find((p) => p.id === id)).filter(Boolean).map((p) => <Chip key={p!.id} label={`${p!.title}  ×`} on onPress={() => setExperiment(e.id, { ids: e.ids.filter((x) => x !== p!.id) })} />)}
        <Btn small icon="plus" label="Adicionar vídeo" onPress={add} />
      </Row>
      <Field label="Conclusão" value={e.conclusion} onChangeText={(conclusion) => setExperiment(e.id, { conclusion })} multiline placeholder="O que você aprendeu (opcional)" />
    </View>
  )
}
export function ExperimentsSection() {
  const d = useData()
  const [open, setOpen] = useState(false)
  const [t, setT] = useState('')
  const [m, setM] = useState<Metric>('d2')
  const [f, setF] = useState<'short' | 'longo'>('short')
  return (
    <View style={{ gap: 8 }}>
      <Row style={{ justifyContent: 'space-between', gap: 8 }}><H t="Experimentos" sub="Uma hipótese, os vídeos do teste e o seu padrão. Diferença não é prova de causa." /><Btn small icon="plus" label="Novo experimento" onPress={() => setOpen(true)} /></Row>
      {!d.experiments.length && <Txt v="meta" sub>Exemplo: “Shorts de até 25 segundos retêm melhor?”, comparando a retenção.</Txt>}
      {d.experiments.map((e) => <ExperimentCard key={e.id} e={e} />)}
      {open && (
        <Sheet title="Novo experimento" onClose={() => setOpen(false)} footer={<><Btn kind="pink" label="Criar" disabled={!t.trim()} onPress={() => { addExperiment({ title: t.trim(), metric: m, format: f }); setOpen(false); setT('') }} /><Btn label="Cancelar" onPress={() => setOpen(false)} /></>}>
          <Field label="Hipótese" value={t} onChangeText={setT} placeholder="Shorts mais curtos retêm melhor?" autoFocus />
          <Pick label="Formato" value={f} options={[['short', 'Shorts'], ['longo', 'Longos']]} onChange={setF} />
          <Pick label="Métrica principal" value={m} options={METRICS} onChange={setM} />
          <Txt v="meta" sub>Depois, adicione os vídeos que fazem parte do teste. O resto do mesmo formato vira o seu padrão de comparação.</Txt>
        </Sheet>
      )}
    </View>
  )
}
