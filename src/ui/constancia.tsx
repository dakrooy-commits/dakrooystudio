/** Telas da constância: estoque, preencher dias vazios, ritmo com comemoração, resumo da semana, oportunidades e distribuir Shorts. */
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { distribute, goalMet, goalShare, goalsOf, history, recap, reuse, stock, suggestFor, type Spread } from '../lib/constancia'
import { childrenOf } from '../lib/familia'
import { dayOf, longDay, shortDay, toIso } from '../lib/date'
import { openPost } from '../nav'
import { get, setPost, setUi, today, useData } from '../store'
import { mix, PINK, useColors } from '../theme'
import type { Post } from '../types'
import { Btn, InfoHead, Link, Pick, Row, Txt } from './base'
import { DateButton } from './dates'
import { Bar } from './familia'
import { play } from '../lib/som'
import { rain } from './juice'
import { LearnField } from './jornada'
import { Icon, type IconName } from './Icon'
import { Sheet, toast } from './overlay'
import { compact } from './post'

const box = (c: ReturnType<typeof useColors>) => ({ padding: 12, borderRadius: 16, borderWidth: 1, borderColor: c.line, gap: 6 })
/** Aviso de uma linha (tela Hoje): ícone, assunto, valor e, se tiver, uma ação. */
export function NoteRow({ icon, label, value, onPress, action, aria }: { icon: IconName; label: string; value?: string; onPress?: () => void; action?: [string, () => void]; aria?: string }) {
  const c = useColors()
  return (
    <Row style={{ gap: 8 }}>
      <Pressable role="button" aria-label={aria ?? [label, value].filter(Boolean).join(': ')} onPress={onPress} disabled={!onPress}
        style={({ hovered }: any) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 10, marginHorizontal: -10, borderRadius: 12, backgroundColor: hovered && onPress ? c.soft : 'transparent' })}>
        <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: c.sel, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={15} color={c.link} /></View>
        <Txt numberOfLines={1} style={{ flex: 1 }}>{label}</Txt>
        {value ? <Txt v="meta" sub numberOfLines={1} style={{ flexShrink: 0, maxWidth: '45%' }}>{value}</Txt> : null}
        {onPress && !action ? <Icon name="chevron-right" size={16} color={c.sub} /> : null}
      </Pressable>
      {action && <Btn small kind="pink" label={action[0]} onPress={action[1]} />}
    </Row>
  )
}
const t18 = (day: string) => toIso(day, '18:00', get().settings.timezone)
/** Põe a ficha no dia (18h). Ideia vira Fazendo. Devolve desfazer. */
function place(p: Post, day: string) {
  const before = { date: p.date, stage: p.stage }
  setPost(p.id, { date: t18(day), ...(p.stage === 'ideia' ? { stage: 'fazendo' as const } : {}) })
  return () => setPost(p.id, before)
}

/* ---------- estoque ---------- */
export function EstoqueCard() {
  const d = useData()
  const c = useColors()
  const [open, setOpen] = useState<'det' | 'fill' | null>(null)
  if (d.settings.formats === 'longo') return null
  const s = stock(d, today())
  const total = s.agendados.length + s.prontosSemData.length + s.producao.length + s.planejados.length
  if (!total && !s.vazios.length) return null
  const weeks = s.semanas === null ? undefined : s.semanas >= 1 ? `≈ ${Math.floor(s.semanas * 10) / 10} semana${s.semanas >= 2 ? 's' : ''}` : 'menos de 1 semana'
  return (
    <>
      <NoteRow icon="package" label="Estoque de Shorts" value={weeks} aria="Estoque de Shorts, ver detalhes" onPress={() => setOpen('det')}
        action={s.prontosSemData.length > 0 && s.vazios.length > 0 ? ['Preencher dias vazios', () => setOpen('fill')] : undefined} />
      {open === 'det' && (
        <Sheet title="Estoque de Shorts" onClose={() => setOpen(null)} width={600}>
          <Txt bold>{s.agendados.length} agendado{s.agendados.length === 1 ? '' : 's'} · {s.prontosSemData.length} pronto{s.prontosSemData.length === 1 ? '' : 's'} sem data · {s.producao.length} em produção</Txt>
          {s.mensagem ? <Txt sub>{s.mensagem}</Txt> : null}
          <Txt v="meta" sub>Conta cada Short uma vez. Pronto = marcado como pronto, com todos os passos feitos, ou agendado.</Txt>
          {([['Agendados', s.agendados], ['Prontos sem data', s.prontosSemData], ['Em produção', s.producao], ['Planejados (ideias)', s.planejados]] as [string, Post[]][]).map(([l, xs]) => (
            <View key={l} style={{ gap: 2 }}>
              <Txt v="meta" bold>{l} ({xs.length})</Txt>
              {xs.slice(0, 8).map((p) => <Link key={p.id} label={`${p.title || 'Sem título'}${p.date ? ', ' + shortDay(dayOf(p.date, d.settings.timezone)) : ''}`} onPress={() => { setOpen(null); openPost(p.id) }} />)}
            </View>
          ))}
          {s.vazios.length > 0 && <Txt v="meta" sub>Dias de postar sem Short nos próximos 14 dias: {s.vazios.map((x) => shortDay(x)).join(', ')}.</Txt>}
          {!d.settings.days.length && <Txt v="meta" sub>Marque seus dias de postar em Ajustes para o app achar os dias vazios.</Txt>}
        </Sheet>
      )}
      {open === 'fill' && <FillSheet onClose={() => setOpen(null)} />}
    </>
  )
}

/** Dias de postar vazios, cada um com as melhores opções para colocar ali. */
export function FillSheet({ onClose }: { onClose: () => void }) {
  const d = useData()
  const s = stock(d, today())
  const used = new Set<string>()
  return (
    <Sheet title="Preencher dias vazios" onClose={onClose} width={600} footer={<Btn kind="pink" label="Pronto" onPress={onClose} />}>
      <Txt sub>Sugestões, do mais pronto ao menos. Nada muda até você tocar. Isso só organiza aqui; o agendamento no YouTube continua com você.</Txt>
      {!s.vazios.length && <Txt>Todos os dias de postar das próximas duas semanas têm Short.</Txt>}
      {s.vazios.slice(0, 6).map((day) => {
        const opts = suggestFor(d, 8).filter((p) => !used.has(p.id)).slice(0, 3)
        opts.forEach((p) => used.add(p.id))
        return (
          <View key={day} style={{ gap: 6 }}>
            <Txt v="meta" bold>{longDay(day).replace(/^./, (x) => x.toUpperCase())}</Txt>
            {opts.length ? <Row wrap style={{ gap: 6 }}>{opts.map((p) => <Btn key={p.id} small label={p.title || 'Sem título'} onPress={() => { const u = place(p, day); toast(`Marcado para ${shortDay(day)}`, 'Desfazer', u) }} />)}</Row> : <Txt v="meta" sub>Nada pronto para este dia.</Txt>}
          </View>
        )
      })}
    </Sheet>
  )
}

/* ---------- ritmo e comemoração ---------- */
export function RitmoCard() {
  const d = useData()
  const c = useColors()
  const t = today()
  const hist = history(d, t, 6)
  const cur = hist[hist.length - 1]
  const goals = goalsOf(d)
  const share = goalShare(d, cur)
  const met = goalMet(d, cur)
  const [party, setParty] = useState(false)
  useEffect(() => {
    if (met && d.ui.meta.celebrated !== cur.start) {
      setUi('meta', { celebrated: cur.start })
      setParty(true)
      toast('Meta da semana batida!')
      play('meta'); rain()
      const x = setTimeout(() => setParty(false), 1600)
      return () => clearTimeout(x)
    }
  }, [met, cur.start])
  if (!goals.length) return null
  const max = Math.max(1, ...hist.map((w) => w.short + w.longo), ...goals.map(([, g]) => g))
  return (
    <View style={box(c)}>
      {party && <Confetti />}
      <Row style={{ justifyContent: 'space-between' }}><Txt v="meta" sub>Ritmo da semana</Txt>{share !== null && <Txt v="meta" bold color={met ? c.link : undefined}>{met ? 'Meta batida' : `${Math.round(share * 100)}% da meta`}</Txt>}</Row>
      {goals.map(([f, g]) => (
        <View key={f} style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}><Txt bold>{f === 'short' ? 'Shorts' : 'Vídeos longos'}</Txt><Txt bold>{cur[f]}/{g}</Txt></Row>
          <View dataSet={{ anim: cur[f] >= g ? 'pulse' : undefined }}><Bar value={Math.min(cur[f], g)} total={g} label={`${f === 'short' ? 'Shorts' : 'Longos'} publicados na semana`} /></View>
        </View>
      ))}
      <Row style={{ gap: 6, alignItems: 'flex-end', height: 44, marginTop: 4 }} aria-label="Publicados nas últimas 6 semanas">
        {hist.map((w, i) => {
          const ok = goalMet(d, w)
          return (
            <View key={w.start} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
              <View style={{ width: '70%', height: Math.max(3, ((w.short + w.longo) / max) * 30), borderRadius: 3, backgroundColor: ok ? PINK : c.line }} />
              <Txt v="meta" sub style={{ fontSize: 10 }}>{i === hist.length - 1 ? 'agora' : shortDay(w.start).replace(/\.$/, '')}</Txt>
            </View>
          )
        })}
      </Row>
    </View>
  )
}
/** Confete rosa curto. Some com "Reduzir animações". */
function Confetti() {
  const bits = Array.from({ length: 22 }, (_, i) => i)
  return (
    <View pointerEvents="none" dataSet={{ confetti: '1' }} style={{ position: 'absolute', inset: 0, overflow: 'hidden', zIndex: 5 }}>
      {bits.map((i) => (
        <View key={i} dataSet={{ bit: String(i % 4) }} style={{ position: 'absolute', left: `${(i * 37) % 100}%`, top: -8, width: 6, height: 10, borderRadius: 2, backgroundColor: i % 3 ? PINK : mix(PINK, '#FFFFFF', 0.55), transform: [{ rotate: `${(i * 47) % 180}deg` }] }} />
      ))}
    </View>
  )
}

/* ---------- resumo da semana ---------- */
export function RecapCard() {
  const d = useData()
  const c = useColors()
  const [open, setOpen] = useState(false)
  const t = today()
  const r = recap(d, t)
  const s = stock(d, t)
  const op = reuse(d, t)[0]
  return (
    <>
      <NoteRow icon="calendar-check" label="Resumo da semana passada" value={`${r.longo} longo${r.longo === 1 ? '' : 's'} e ${r.short} Short${r.short === 1 ? '' : 's'}`} onPress={() => setOpen(true)} />
      {open && (
        <Sheet title={`Semana de ${shortDay(r.start)} a ${shortDay(r.end)}`} onClose={() => setOpen(false)} width={560}>
          <Txt bold>{r.longo} longo{r.longo === 1 ? '' : 's'} e {r.short} Short{r.short === 1 ? '' : 's'} publicados{r.metaBatida === null ? '' : r.metaBatida ? ' · meta batida' : ' · meta não batida'}</Txt>
          {r.melhor && <Link label={`Melhor: ${r.melhor.title} (${compact(r.melhor.stats?.views ?? r.melhor.yt?.views ?? 0)} visualizações)`} onPress={() => { setOpen(false); openPost(r.melhor!.id) }} />}
          {r.inscritos !== null && <Txt v="meta">{r.inscritos >= 0 ? '+' : ''}{r.inscritos.toLocaleString('pt-BR')} inscritos na semana</Txt>}
          <Txt v="meta">Estoque: {s.agendados.length} Shorts agendados e {s.prontosSemData.length} prontos sem data</Txt>
          {r.proximos.length > 0 && <Txt v="meta">Próximos: {r.proximos.map((p) => `${p.title || 'Sem título'} (${shortDay(dayOf(p.date!, d.settings.timezone))})`).join(', ')}</Txt>}
          {(op || s.mensagem) && <Txt v="meta" bold>Para esta semana</Txt>}
          {s.mensagem && <Txt v="meta">{s.mensagem}</Txt>}
          {op && <Link label={`${op.post.title}: ${op.reason}`} onPress={() => { setOpen(false); openPost(op.post.id) }} />}
          <LearnField />
        </Sheet>
      )}
    </>
  )
}

/** Uma oportunidade de verdade, no máximo: vídeo longo que ainda pode render Shorts. */
export function OportunidadeCard() {
  const d = useData()
  const c = useColors()
  const op = reuse(d, today())[0]
  if (!op) return null
  return <NoteRow icon="repeat" label={op.post.title || 'Sem título'} value="pode render Shorts" aria={`Oportunidade: ${op.post.title} ainda pode render Shorts (${op.reason})`} onPress={() => openPost(op.post.id)} />
}

/** Números: vídeos longos para reaproveitar. */
export function ReuseSection() {
  const d = useData()
  const c = useColors()
  const xs = reuse(d, today())
  if (!xs.length) return null
  return (
    <View style={{ gap: 8 }}>
      <InfoHead t="Para reaproveitar" info="Vídeos longos que voltaram a crescer ou ainda têm poucos Shorts. O app não escolhe os trechos: isso fica no seu programa de cortes." />
      {xs.map((x) => (
        <Row key={x.post.id} wrap style={{ gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderColor: c.line }}>
          <View style={{ flexGrow: 1, flexBasis: 240 }}>
            <Txt numberOfLines={1}>{x.post.title}</Txt>
            <Txt v="meta" sub>{compact(x.post.stats?.views ?? x.post.yt?.views ?? 0)} visualizações · {x.reason}</Txt>
          </View>
          <Btn small icon="plus" label="Criar Short" onPress={() => openPost(x.post.id)} />
        </Row>
      ))}
    </View>
  )
}

/* ---------- distribuir Shorts ---------- */
export function DistribuirSheet({ parent, onClose }: { parent: Post; onClose: () => void }) {
  const d = useData()
  const z = d.settings.timezone
  const xs = childrenOf(d, parent.id).filter((p) => !p.date && p.stage !== 'publicado' && !p.yt)
  const [spread, setSpread] = useState<Spread>('proximos')
  const [gap, setGap] = useState('1')
  const [edit, setEdit] = useState<Record<string, string | undefined>>({})
  const plan = distribute(d, xs.map((p) => p.id), today(), spread, +gap).map((x) => ({ ...x, day: edit[x.id] ?? x.day }))
  const apply = () => {
    const undo = plan.filter((x) => x.day).map((x) => place(xs.find((p) => p.id === x.id)!, x.day!))
    onClose()
    toast(`${undo.length} Short${undo.length === 1 ? '' : 's'} com data`, 'Desfazer', () => undo.forEach((f) => f()))
  }
  return (
    <Sheet title="Distribuir Shorts" onClose={onClose} width={600}
      footer={<><Btn kind="pink" label="Aplicar datas" disabled={!plan.some((x) => x.day)} onPress={apply} /><Btn label="Cancelar" onPress={onClose} /></>}>
      {!xs.length ? <Txt>Todos os Shorts deste vídeo já têm data.</Txt> : <>
        <Txt sub>Sugere datas para os {xs.length} Shorts sem data, nos seus dias de postar, sem repetir dia e sem cair no dia de um vídeo longo. Organiza só aqui: nada muda no YouTube.</Txt>
        <Pick label="Como espalhar" value={spread} options={[['proximos', 'Próximos dias livres'], ['semana', 'Em 1 semana'], ['duas', 'Em 2 semanas']]} onChange={(v) => { setSpread(v); setEdit({}) }} />
        {spread === 'proximos' && <Pick label="Espaço entre um e outro" value={gap} options={[['1', 'Qualquer dia livre'], ['2', 'Pelo menos 2 dias'], ['3', 'Pelo menos 3 dias']]} onChange={(v) => { setGap(v); setEdit({}) }} />}
        <View style={{ gap: 4 }}>
          <Txt v="meta" bold>Prévia</Txt>
          {plan.map((x) => {
            const p = xs.find((y) => y.id === x.id)!
            return (
              <Row key={x.id} wrap style={{ gap: 8, paddingVertical: 4 }}>
                <Txt style={{ flexGrow: 1, flexBasis: 200 }} numberOfLines={1}>{p.title || 'Sem título'}</Txt>
                <DateButton label={x.day ? shortDay(x.day) : 'Sem dia livre'} day={x.day} time="18:00" onSave={(day) => setEdit({ ...edit, [x.id]: day })} onClear={() => setEdit({ ...edit, [x.id]: undefined })} />
              </Row>
            )
          })}
          {plan.some((x) => !x.day) && <Txt v="meta" sub>Faltaram dias livres para alguns. Escolha uma janela maior ou marque à mão.</Txt>}
        </View>
      </>}
    </Sheet>
  )
}

/** Calendário: o que dá para colocar num dia vazio. */
export function DaySuggestions({ day }: { day: string }) {
  const d = useData()
  const xs = suggestFor(d, 4)
  if (!xs.length) return null
  return (
    <View style={{ gap: 6 }}>
      <Txt v="meta" bold>Dá para colocar aqui</Txt>
      {xs.map((p) => (
        <Row key={p.id} style={{ gap: 8 }}>
          <Txt numberOfLines={1} style={{ flex: 1 }}>{p.title || 'Sem título'}<Txt v="meta" sub>{p.format === 'short' ? ' · Short' : p.format === 'longo' ? ' · Longo' : ''}{p.stage === 'ideia' ? ' · ideia' : ''}</Txt></Txt>
          <Btn small label="Marcar neste dia" onPress={() => { const u = place(p, day); toast(`Marcado para ${shortDay(day)}`, 'Desfazer', u) }} />
        </Row>
      ))}
    </View>
  )
}
