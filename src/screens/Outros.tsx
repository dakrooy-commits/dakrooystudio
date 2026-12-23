import { createElement, useEffect, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import { exportText, pickText } from '../lib/files'
import { desktop } from '../lib/kv'
import { dayOf, deviceTz, shortDay, WDL } from '../lib/date'
import { pickImage } from '../lib/media'
import { plain, plural } from '../lib/text'
import { firstLine, looksLikeScript, youtubeTitle } from '../lib/colar'
import { play } from '../lib/som'
import { burst } from '../ui/juice'
import { useYt, ytAvailable } from '../lib/youtube'
import { canUpdate, checkUpdate, chooseUpdateFolder, installUpdate, loadUpdatePrefs, setUpdatePrefs, useUpdates } from '../lib/updates'
import { openPost, root, useNav, type RootName } from '../nav'
import { search } from '../select'
import { connect, disconnect, sync } from '../sync'
import { addPost, capture, get, makeBackup, readBackup, restoreBackup, setSettings, setUi, today, useData, type Backup } from '../store'
import { ACCENTS, isHex, motionReduced, onColor, PINK, usable, useColors, useWide, web } from '../theme'
import Svg, { Path } from 'react-native-svg'
import type { Format, Post, Settings } from '../types'
import { Avatar, Btn, Field, IconBtn, Line, Link, Page, Pick, Row, Section, Switch, Tag, Txt } from '../ui/base'
import { Icon, type IconName } from '../ui/Icon'
import { Mascot } from '../ui/Mascot'
import { confirm, Sheet, toast } from '../ui/overlay'
import { openUrl } from '../ui/post'
import { CloudTag, SyncSection, WelcomeSync } from '../ui/nuvem'
import { useDup } from '../ui/duplicadas'
import { cloudSync } from '../cloud'
import { STAGE } from '../lib/labels'
import { useGoogle, webLogin } from '../lib/google'

/* ---------- captura e busca ---------- */
export function Captura() {
  const d = useData()
  const dr = d.ui.draft
  const [yt, setYt] = useState<string | null>(null)
  const [asScript, setAsScript] = useState(true)
  const long = looksLikeScript(dr.text)
  // Link do YouTube sozinho: busca o título do vídeo para a ideia.
  useEffect(() => { let on = true; setYt(null); youtubeTitle(dr.text).then((t) => on && setYt(t)); return () => { on = false } }, [dr.text])
  const close = () => useNav.setState({ capture: false })
  const save = (open: boolean) => {
    if (!dr.text.trim()) return
    const id = long && asScript ? capture(dr.text, dr.format, { title: firstLine(dr.text), script: dr.text.trim() }) : capture(dr.text, dr.format, { title: yt ?? undefined })
    setUi('draft', { text: '', format: '' })
    close()
    open ? openPost(id) : toast('Ideia salva', 'Abrir', () => openPost(id))
  }
  return (
    <Sheet title="Nova ideia" onClose={close} footer={<><Btn kind="pink" label="Salvar ideia" disabled={!dr.text.trim()} onPress={() => save(false)} /><Btn label="Salvar e abrir" disabled={!dr.text.trim()} onPress={() => save(true)} /></>}>
      <Field label="Ideia ou link" hideLabel value={dr.text} onChangeText={(text) => setUi('draft', { text })} multiline autoFocus placeholder="Escreva uma frase ou cole um link" />
      {yt ? <Txt v="meta" sub>Vídeo do YouTube: “{yt}”. Vira o título da ideia, com o link junto.</Txt> : null}
      {long ? <Switch label="Parece um roteiro: guardar na aba Roteiro (a primeira linha vira o título)" on={asScript} onChange={setAsScript} /> : null}
      <Pick label="Formato" value={dr.format} options={[['', 'Decidir depois'], ['short', 'Short'], ['longo', 'Longo']] as [Format, string][]} onChange={(format) => setUi('draft', { format })} />
      {web && <Txt v="meta" sub>Ctrl + Enter salva.</Txt>}
    </Sheet>
  )
}
/** Ctrl+K: buscar fichas e fazer as ações mais comuns, tudo pelo teclado (setas e Enter). */
interface Item { key: string; label: string; sub?: string; icon: IconName; run: () => void }
export function Busca() {
  const d = useData()
  const c = useColors()
  const g = useGoogle()
  const yt = useYt((s) => s.connected)
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0)
  // Dicas de teclado só onde há teclado (PC), não no celular.
  const wide = useWide()
  const keys = web && wide
  const close = () => useNav.setState({ searching: false })
  const go = (f: () => void) => () => { close(); f() }
  const t = plain(q.trim())
  const nav: Item[] = ([['hoje', 'Hoje', 'house'], ['ideias', 'Ideias', 'lightbulb'], ['postagens', 'Postagens', 'layout-grid'], ['calendario', 'Calendário', 'calendar'], ['numeros', 'Números', 'chart-line'], ['ajustes', 'Ajustes', 'settings']] as [RootName, string, IconName][])
    .map(([k, l, i], n) => ({ key: 'ir-' + k, label: `Ir para ${l}`, sub: keys ? `Ctrl + ${n + 1}` : undefined, icon: i, run: go(() => root(k)) }))
  const actions = ([
    ...(q.trim() ? [{ key: 'nova', label: `Nova ideia: “${q.trim()}”`, sub: 'Enter salva', icon: 'plus' as IconName, run: go(() => { const id = capture(q.trim(), ''); toast('Ideia salva', 'Abrir', () => openPost(id)) }) }] : []),
    { key: 'ideia', label: 'Nova ideia', icon: 'lightbulb', run: go(() => useNav.setState({ capture: true })) },
    { key: 'postagem', label: 'Nova postagem', icon: 'plus', run: go(() => openPost(addPost({ stage: 'fazendo' }))) },
    ...nav,
    ...(g.drive === 'on' ? [{ key: 'sync', label: 'Sincronizar agora', icon: 'cloud' as IconName, run: go(() => cloudSync()) }] : []),
    ...(yt ? [{ key: 'yt', label: 'Atualizar números do YouTube', icon: 'rotate-ccw' as IconName, run: go(() => sync(false)) }] : []),
    { key: 'tema', label: d.settings.theme === 'escuro' || (d.settings.theme === 'sistema' && c.dark) ? 'Tema claro' : 'Tema escuro', icon: 'settings', run: go(() => setSettings({ theme: c.dark ? 'claro' : 'escuro' })) },
    { key: 'dup', label: 'Procurar fichas duplicadas', icon: 'layers', run: go(() => useDup.setState({ list: true })) },
  ] as Item[]).filter((x) => x.key === 'nova' || !t || plain(x.label).includes(t))
  const opened = d.ui.recent.ids.map((id) => d.posts.find((p) => p.id === id)).filter((p): p is Post => !!p)
  const recent = [...opened, ...[...d.posts].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).filter((p) => !opened.includes(p))].slice(0, 6)
    .map((p) => ({ id: p.id, title: p.title, sub: p.stage === 'ideia' ? 'Ideia' : STAGE[p.stage] }))
  const hits = (t ? search(d, q) : recent).map((h): Item => ({ key: h.id, label: h.title || 'Sem título', sub: h.sub, icon: 'list', run: go(() => openPost(h.id)) }))
  // Com texto: fichas, depois ações que batem; "Nova ideia: texto" por último (é o Enter quando nada bate).
  if (t) actions.sort((a, b) => Number(a.key === 'nova') - Number(b.key === 'nova'))
  const items = t ? [...hits, ...actions] : [...actions.slice(0, 2), ...hits, ...actions.slice(2)]
  const cur = Math.min(at, Math.max(0, items.length - 1))
  const key = (e: any) => {
    const k = e.nativeEvent?.key ?? e.key
    if (k === 'ArrowDown') { e.preventDefault(); setAt((cur + 1) % Math.max(1, items.length)) }
    else if (k === 'ArrowUp') { e.preventDefault(); setAt((cur - 1 + items.length) % Math.max(1, items.length)) }
    else if (k === 'Enter') { e.preventDefault(); items[cur]?.run() }
  }
  const head = (s: string) => <Txt key={s} v="meta" bold sub style={{ marginTop: 8 }}>{s}</Txt>
  const row = (x: Item, i: number) => (
    <Pressable key={x.key} role="option" aria-selected={i === cur} nativeID={'cmd-' + i} onPress={x.run} onHoverIn={() => setAt(i)}
      style={{ padding: 8, marginHorizontal: -8, borderRadius: 12, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: i === cur ? c.sel : 'transparent' }}>
      <Icon name={x.icon} color={i === cur ? PINK : c.sub} size={18} />
      <View style={{ flex: 1 }}><Txt numberOfLines={1}>{x.label}</Txt>{x.sub ? <Txt v="meta" sub numberOfLines={1}>{x.sub}</Txt> : null}</View>
    </Pressable>
  )
  const n0 = t ? hits.length : 2
  return (
    <Sheet title="Buscar ou fazer" onClose={close} width={600}>
      <Field label="Buscar" hideLabel autoFocus value={q} onChangeText={(v) => { setQ(v); setAt(0) }} onKeyPress={key} placeholder="Buscar fichas ou digitar uma ação" aria-activedescendant={'cmd-' + cur} />
      <View role={'listbox' as any} aria-label="Resultados">
        {t ? <>{hits.length > 0 && head('Fichas')}{hits.map((x, i) => row(x, i))}{actions.length > 0 && head('Ações')}{actions.map((x, i) => row(x, n0 + i))}</>
          : <>{actions.slice(0, 2).map((x, i) => row(x, i))}{hits.length > 0 && head('Recentes')}{hits.map((x, i) => row(x, 2 + i))}{head('Ações')}{actions.slice(2).map((x, i) => row(x, 2 + hits.length + i))}</>}
      </View>
      {t && !hits.length ? <Txt v="meta" sub>Nenhuma ficha com “{q.trim()}”. Enter cria uma ideia com esse texto.</Txt> : null}
      {keys && <Txt v="meta" sub>Setas para escolher, Enter para abrir, Esc para fechar.</Txt>}
    </Sheet>
  )
}

/* ---------- mais (celular) ---------- */
export const EXTRA: [RootName, string, IconName][] = [['numeros', 'Números', 'chart-line'], ['ajustes', 'Ajustes', 'settings']]
export function Mais() {
  const d = useData()
  const c = useColors()
  return (
    <Page k="mais">
      <Row style={{ gap: 12 }}><IconBtn icon="chevron-left" label="Voltar" onPress={() => root('hoje')} /><Avatar id={d.settings.avatarId} name={d.settings.channel} size={44} /><Txt v="h2">{d.settings.channel || 'Seu canal'}</Txt></Row>
      <View>{EXTRA.map(([k, l, i]) => <Pressable key={k} role="link" onPress={() => root(k)} style={{ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 16, borderBottomWidth: 1, borderColor: c.line }}><Icon name={i} color={c.ink} size={22} /><Txt style={{ flex: 1 }}>{l}</Txt><Icon name="chevron-right" color={c.sub} /></Pressable>)}</View>
      <View style={{ marginHorizontal: -12 }}><CloudTag /></View>
    </Page>
  )
}

/* ---------- YouTube ---------- */
/** No PC abre o passo a passo; na versão web, o login do Google já cobre o YouTube. */
export const openYoutube = () => (useGoogle.getState().kind === 'web' ? webLogin('yt') : useNav.setState({ youtube: true }))
const STEPS: [string, string][] = [
  ['Crie um projeto', 'Abra o Google Cloud com a conta do canal e crie um projeto. O nome pode ser qualquer um.'],
  ['Ative as duas APIs', 'Em APIs e serviços, Biblioteca, procure e ative a YouTube Data API v3 e a YouTube Analytics API.'],
  ['Configure o login', 'Em Google Auth Platform, toque em Começar. Use o nome OrchidStudio, o seu e-mail e o público Externo.'],
  ['Publique o app', 'Em Público-alvo, toque em Publicar app. Em modo de teste, o Google desconecta a cada 7 dias.'],
  ['Crie o cliente', 'Em Clientes, crie um cliente do tipo App para computador. Copie o ID e a chave secreta e cole abaixo.'],
]
export function YoutubeSheet() {
  const open = useNav((s) => s.youtube)
  if (!open) return null
  return <YoutubeSetup />
}
function YoutubeSetup() {
  const { connected, clientId, busy } = useYt()
  const ch = useData().youtube.channel
  const [id, setId] = useState(clientId)
  const [secret, setSecret] = useState('')
  const [err, setErr] = useState('')
  const close = () => useNav.setState({ youtube: false })
  const go = async () => { setErr(''); const e = await connect(id, secret); if (e) setErr(e); else { setSecret(''); close() } }
  if (connected) return (
    <Sheet title="YouTube conectado" onClose={close} footer={<><Btn kind="pink" label="Fechar" onPress={close} /><Btn kind="danger" label="Desconectar" onPress={async () => { if (await confirm('Desconectar o YouTube?', 'Desconectar', 'Suas postagens ficam como estão. Os números param de atualizar.')) { await disconnect(); close(); toast('YouTube desconectado') } }} /></>}>
      <Txt>{ch ? `Canal: ${ch.title}` : 'Conectado.'}</Txt>
      <Txt sub>O app atualiza sozinho ao abrir e a cada 30 minutos. Só lê dados: não publica nem muda nada no canal.</Txt>
    </Sheet>
  )
  return (
    <Sheet title="Conectar o YouTube" onClose={() => { if (busy === 'conectando') window.estudio?.yt.cancel(); close() }} width={600}
      footer={<><Btn kind="pink" label={busy === 'conectando' ? 'Esperando o login no navegador' : 'Conectar'} disabled={!!busy || !id.trim() || !secret.trim()} onPress={go} />{busy === 'conectando' && <Btn label="Cancelar" onPress={() => window.estudio?.yt.cancel()} />}</>}>
      <Txt sub>Feito uma vez só, leva uns 10 minutos. As chaves ficam só neste computador.</Txt>
      <View style={{ gap: 12 }}>
        {STEPS.map(([t, b], i) => (
          <Row key={t} style={{ gap: 12, alignItems: 'flex-start' }}>
            <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: PINK, alignItems: 'center', justifyContent: 'center' }}><Txt v="meta" bold>{i + 1}</Txt></View>
            <View style={{ flex: 1 }}><Txt bold>{t}</Txt><Txt v="meta" sub>{b}</Txt></View>
          </Row>
        ))}
      </View>
      <Link label="Abrir o Google Cloud" onPress={() => openUrl('https://console.cloud.google.com/apis/library/youtube.googleapis.com')} />
      <Field label="ID do cliente" value={id} onChangeText={setId} placeholder="123...apps.googleusercontent.com" autoCapitalize="none" autoCorrect={false} />
      <Field label="Chave secreta do cliente" value={secret} onChangeText={setSecret} secureTextEntry autoCapitalize="none" autoCorrect={false} />
      <Txt v="meta" sub>Ao conectar, o Google pode avisar que o app não foi verificado. Como o app é seu, toque em Avançado e depois em Acessar. Marque as duas permissões.</Txt>
      {err ? <Txt v="meta" color="#B51950" role="alert">{err}</Txt> : null}
    </Sheet>
  )
}
declare global { interface Window { estudio?: import('../lib/kv').Desktop } }

/* ---------- atualização ---------- */
export function UpdateSheet() {
  const { open, info, installing, installError, installed } = useUpdates()
  if (!open || !info?.available) return null
  const busy = installing != null
  const close = () => { if (!busy) useUpdates.setState({ open: false, installError: undefined }) }
  const browser = () => info.download || info.page ? openUrl(info.download ?? info.page!) : undefined
  const pasta = info.source === 'pasta'
  const verb = pasta ? 'Preparando' : 'Baixando'
  return (
    <Sheet title={`Versão ${info.latest} disponível`} onClose={close} width={520}
      footer={info.canInstall
        ? <><Btn kind="pink" icon="download" label={installed ? 'Abrindo a versão nova' : busy ? `${verb} ${installing}%` : 'Atualizar agora'} disabled={busy || installed} onPress={installUpdate} />{!busy && !installed && <Btn label="Depois" onPress={close} />}</>
        : <>{!pasta && <Btn kind="pink" icon="download" label="Baixar a versão nova" onPress={browser} />}<Btn label="Depois" onPress={close} /></>}>
      <Txt sub>Você está na versão {info.current}.{pasta ? ' A nova chegou pela pasta release do seu PC.' : ''}</Txt>
      {info.notes ? <View style={{ gap: 4 }}><Txt v="meta" bold>O que mudou</Txt><Txt>{info.notes}</Txt></View> : null}
      {busy && <View role="progressbar" aria-valuenow={installing} aria-valuemax={100} aria-label={pasta ? 'Preparando a atualização' : 'Download da atualização'} style={{ height: 6, borderRadius: 3, backgroundColor: '#E3DDE6', overflow: 'hidden' }}><View style={{ width: `${installing}%`, height: 6, backgroundColor: PINK }} /></View>}
      {installed ? <Txt>A versão nova vai abrir em instantes e esta janela fecha sozinha.</Txt>
        : info.canInstall ? <Txt v="meta" sub>{info.auto === 'fechar' ? 'Não precisa fazer nada: quando você fechar o programa, a versão nova se instala sozinha e na próxima vez ele já abre atualizado. "Atualizar agora" faz isso na hora e reabre. ' : 'O programa instala a versão nova e abre de novo sozinho. '}Suas postagens, ajustes e conexões continuam.</Txt>
          : <View style={{ gap: 4 }}>
            <Txt v="meta" bold>Como atualizar</Txt>
            <Txt v="meta">1. {pasta ? 'Feche este programa.' : 'Baixe o arquivo novo.'}</Txt>
            <Txt v="meta">2. {pasta ? 'Abra o arquivo novo da pasta release.' : 'Feche este programa.'}</Txt>
            {!pasta && <Txt v="meta">3. Abra o arquivo novo. Pode apagar o antigo depois.</Txt>}
            <Txt v="meta" sub>Suas postagens, ajustes e a conexão com o YouTube continuam: eles ficam guardados fora do programa.</Txt>
          </View>}
      {installError ? <View style={{ gap: 4 }}><Txt v="meta" color="#B51950" role="alert">{installError}</Txt>{!pasta && <Link label="Baixar pelo navegador" onPress={browser} />}</View> : null}
    </Sheet>
  )
}
function VersionSection() {
  const { info, checking, prefs } = useUpdates()
  // Ao abrir Ajustes: olha a pasta de novo (rápido) para mostrar se a versão nova já está pronta.
  useEffect(() => { if (!info) checkUpdate(); else checkUpdate({ github: false }); if (!prefs) loadUpdatePrefs() }, [])
  const ask = async () => {
    const r = await checkUpdate()
    if (!r) return
    if (r.available) useUpdates.setState({ open: true })
    else if (r.waiting) toast('A versão nova ainda está chegando na pasta. Tente de novo em um minuto.')
    else if (r.error) toast(r.error)
    else if (!r.configured) toast('O endereço das versões ainda não foi configurado.')
    else toast(r.latest === null ? 'Ainda não há versões publicadas.' : 'Você está na versão mais recente.')
  }
  const modo = prefs?.modo ?? info?.auto ?? 'fechar'
  return (
    <Section title="Versão">
      <Txt sub>Você está na versão {info?.current ?? '…'}.{info?.available ? ` A ${info.latest} está disponível${info.ready && modo === 'fechar' ? ' e entra quando você fechar o programa' : ''}.` : ''}</Txt>
      <Row wrap style={{ gap: 8 }}>
        {info?.available ? <Btn kind="pink" icon="download" label={`Atualizar para ${info.latest}`} onPress={() => useUpdates.setState({ open: true })} /> : null}
        <Btn icon="rotate-ccw" label={checking ? 'Procurando' : 'Procurar atualização'} disabled={checking} onPress={ask} />
      </Row>
      {desktop?.updatePrefs && <>
        <Pick label="Instalar versões novas" value={modo} options={[['fechar', 'Sozinho, ao fechar o programa'], ['perguntar', 'Só quando eu pedir']]} onChange={(m) => setUpdatePrefs({ modo: m })} />
        <View style={{ gap: 4 }}>
          <Txt v="meta" bold>Pasta das versões</Txt>
          <Txt v="meta" sub selectable>{info?.folder ?? '…'}</Txt>
          <Txt v="meta" sub>{info?.waiting ? 'Tem versão nova chegando nessa pasta. Assim que o OneDrive terminar de copiar, ela aparece aqui.' : info?.folderFound ? 'O programa olha essa pasta a cada 2 minutos e também o GitHub. Quando aparece versão nova, ele avisa sozinho.' : 'Ainda não tem versão nessa pasta. O programa continua olhando ela e o GitHub sozinho.'}</Txt>
          <Row wrap style={{ gap: 8 }}>
            <Btn small icon="folder" label="Trocar pasta" onPress={chooseUpdateFolder} />
            {prefs?.pasta ? <Btn small label="Usar a pasta padrão" onPress={() => setUpdatePrefs({ pasta: '' })} /> : null}
          </Row>
        </View>
      </>}
    </Section>
  )
}

/* ---------- ajustes ---------- */
const ZONES = ['America/Sao_Paulo', 'America/Manaus', 'America/Rio_Branco', 'America/Noronha', 'Europe/Lisbon', 'America/New_York']
const zoneName = (z: string) => ({ 'America/Sao_Paulo': 'Brasília', 'America/Manaus': 'Manaus', 'America/Rio_Branco': 'Rio Branco', 'America/Noronha': 'Noronha', 'Europe/Lisbon': 'Lisboa', 'America/New_York': 'Nova York' } as Record<string, string>)[z] ?? z.split('/').pop()!.replace(/_/g, ' ')
const Stepper = ({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) => (
  <Row style={{ gap: 4 }}><Txt style={{ flex: 1 }}>{label}</Txt><IconBtn icon="chevron-left" label={`Menos: ${label}`} disabled={value <= 0} onPress={() => onChange(value - 1)} /><Txt v="h3" style={{ minWidth: 28, textAlign: 'center' }}>{value}</Txt><IconBtn icon="chevron-right" label={`Mais: ${label}`} disabled={value >= 21} onPress={() => onChange(value + 1)} /></Row>
)
const Formats = ({ s }: { s: Settings }) => <Pick label="O que você publica" value={s.formats} options={[['short', 'Shorts'], ['longo', 'Vídeos longos'], ['ambos', 'Ambos']]} onChange={(formats) => setSettings({ formats })} />
const Goals = ({ s }: { s: Settings }) => (
  <View><Txt v="meta" bold>Meta por semana</Txt>{s.formats !== 'longo' && <Stepper label="Shorts" value={s.goalShort} onChange={(goalShort) => setSettings({ goalShort })} />}{s.formats !== 'short' && <Stepper label="Vídeos longos" value={s.goalLongo} onChange={(goalLongo) => setSettings({ goalLongo })} />}</View>
)
const Days = ({ s }: { s: Settings }) => (
  <View style={{ gap: 4 }}><Txt v="meta" bold>Dias de postar</Txt><Row wrap style={{ gap: 6 }}>{[1, 2, 3, 4, 5, 6, 0].map((x) => <Btn key={x} small kind={s.days.includes(x) ? 'solid' : 'line'} label={WDL[x].split('-')[0]} onPress={() => setSettings({ days: s.days.includes(x) ? s.days.filter((y) => y !== x) : [...s.days, x] })} />)}</Row></View>
)
/** Cor de destaque: seis opções prontas no lugar do rosa, ou qualquer cor. */
const RAINBOW = ['#FB3C79', '#FF7A30', '#FFC21A', '#22B573', '#3D8BFF', '#B45CF0']
function Wheel({ size }: { size: number }) {
  const r = size / 2
  return (
    <Svg width={size} height={size}>
      {RAINBOW.map((col, i) => {
        const a0 = (i / 6) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / 6) * Math.PI * 2 - Math.PI / 2
        return <Path key={col} d={`M${r} ${r} L${r + r * Math.cos(a0)} ${r + r * Math.sin(a0)} A${r} ${r} 0 0 1 ${r + r * Math.cos(a1)} ${r + r * Math.sin(a1)} Z`} fill={col} />
      })}
    </Svg>
  )
}
function AccentPicker({ s }: { s: Settings }) {
  const c = useColors()
  const cur = s.accent ?? 'rosa'
  const free = isHex(cur)
  const [open, setOpen] = useState(free)
  const swatch = (key: string, name: string, color: string | null, on: boolean, press: () => void) => (
    <Pressable key={key} role="radio" aria-checked={on} aria-label={name} onPress={press} style={{ alignItems: 'center', gap: 4, minWidth: 64 }}>
      <View style={{ width: 44, height: 44, borderRadius: 22, padding: 3, borderWidth: 2, borderColor: on ? c.ink : 'transparent' }}>
        <View style={{ flex: 1, borderRadius: 18, overflow: 'hidden', backgroundColor: color ?? 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {!color && <View style={{ position: 'absolute' }}><Wheel size={34} /></View>}
          {on && <Icon name="check" size={18} color={color ? onColor(color) : '#1C181F'} />}
        </View>
      </View>
      <Txt v="meta" bold={on}>{name}</Txt>
    </Pressable>
  )
  return (
    <View style={{ gap: 8 }}>
      <Txt v="meta" bold>Cor de destaque</Txt>
      <Row wrap role="radiogroup" aria-label="Cor de destaque" style={{ gap: 14 }}>
        {ACCENTS.map(([id, name, hex]) => swatch(id, name, hex, cur === id, () => { setOpen(false); setSettings({ accent: id }) }))}
        {swatch('livre', 'Sua cor', free ? PINK : null, free, () => setOpen(true))}
      </Row>
      {open && <FreeColor value={free ? cur : PINK} />}
      <Txt v="meta" sub>O ícone do programa muda junto{desktop ? ' (na janela, na barra de tarefas e nos atalhos)' : ' (na aba do navegador)'}.</Txt>
    </View>
  )
}
/** Cor livre: o seletor do sistema ou o código (#RRGGBB). Muda quando você solta a cor, não a cada arrastada. */
function FreeColor({ value }: { value: string }) {
  const c = useColors()
  const [txt, setTxt] = useState(value.toUpperCase())
  const [err, setErr] = useState('')
  const ref = useRef<HTMLInputElement | null>(null)
  const commit = (v: string) => {
    const x = v.trim().replace(/^([0-9a-f]{6})$/i, '#$1').toUpperCase()
    if (!isHex(x)) { setErr('Use o formato #RRGGBB, por exemplo #3D8BFF.'); return }
    setErr(''); setTxt(x)
    if (x !== (isHex(get().settings.accent) ? get().settings.accent!.toUpperCase() : '')) setSettings({ accent: x })
  }
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const f = () => commit(el.value)
    el.addEventListener('change', f)
    return () => el.removeEventListener('change', f)
  }, [])
  const adjusted = isHex(txt) && usable(txt) !== txt
  return (
    <View style={{ gap: 8, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: c.line }}>
      <Row wrap style={{ gap: 12, alignItems: 'flex-end' }}>
        {web && createElement('input', {
          ref, type: 'color', defaultValue: isHex(txt) ? txt.toLowerCase() : '#fb3c79', 'aria-label': 'Escolher a cor',
          onInput: (e: any) => setTxt(String(e.target.value).toUpperCase()),
          style: { width: 64, height: 48, border: `1px solid ${c.field}`, borderRadius: 12, padding: 4, background: c.bg, cursor: 'pointer' },
        })}
        <Field label="Código da cor" value={txt} onChangeText={(t) => { setTxt(t); setErr('') }} onSubmitEditing={() => commit(txt)} autoCapitalize="characters" autoCorrect={false} style={{ width: 160 }} error={err || undefined} />
        <Btn label="Usar esta cor" onPress={() => commit(txt)} />
      </Row>
      <Txt v="meta" sub>{adjusted ? 'Essa cor é muito clara ou muito escura para aparecer bem nos dois temas, então o programa ajusta um pouquinho o tom.' : 'Os textos em cima da cor ficam escuros ou brancos sozinhos, o que for mais fácil de ler.'}</Txt>
    </View>
  )
}
const Theme = ({ s }: { s: Settings }) => <Pick label="Tema" value={s.theme} options={[['claro', 'Claro'], ['escuro', 'Escuro'], ['meianoite', 'Meia-noite'], ['sistema', 'Sistema']]} onChange={(theme) => setSettings({ theme })} />
const Backdrop = ({ s }: { s: Settings }) => (
  <View style={{ gap: 4 }}>
    <Pick label="Fundo" value={s.backdrop ?? 'liso'} options={[['liso', 'Liso'], ['gotas', 'Gotas de tinta'], ['bolhas', 'Bolhas que flutuam']]} onChange={(backdrop) => setSettings({ backdrop })} />
    {s.backdrop === 'bolhas' && motionReduced(s, false) && <Txt v="meta" sub>Com as animações reduzidas, as bolhas ficam paradas.</Txt>}
  </View>
)
const Density = ({ s }: { s: Settings }) => <Pick label="Espaçamento" value={s.density ?? 'confortavel'} options={[['confortavel', 'Confortável'], ['compacta', 'Compacto']]} onChange={(density) => setSettings({ density })} />
const Motion = ({ s }: { s: Settings }) => {
  const v = s.motion ?? (s.reduceMotion ? 'reduzidas' : 'sistema')
  return (
    <View style={{ gap: 4 }}>
      <Pick label="Animações" value={v} options={[['sistema', 'Seguir o sistema'], ['todas', 'Todas'], ['reduzidas', 'Reduzidas']]} onChange={(motion) => setSettings({ motion, reduceMotion: motion === 'reduzidas' })} />
      <Txt v="meta" sub>{v === 'reduzidas' ? 'Nada pula, voa ou balança: as coisas só aparecem suavemente.' : v === 'todas' ? 'Todas as animações, mesmo se o aparelho pedir menos movimento.' : 'Usa a preferência de movimento do seu aparelho.'}</Txt>
    </View>
  )
}

export function Ajustes() {
  const d = useData()
  const s = d.settings
  const { connected, busy } = useYt()
  const [bk, setBk] = useState<Backup | null>(null)
  const zones = [...new Set([s.timezone, deviceTz(), ...ZONES])]
  const save = async () => { try { if (await exportText(`estudio-do-canal-${today()}.json`, await makeBackup(), 'application/json')) toast('Backup exportado') } catch { toast('Não deu para exportar o backup') } }
  const open = async () => { try { const t = await pickText(); if (t) setBk(readBackup(t)) } catch { toast('Esse arquivo não é um backup do OrchidStudio') } }
  return (
    <Page k="ajustes" max={720}>
      <Txt v="h1" role="heading">Ajustes</Txt>
      <SyncSection />
      <Line />
      <Section title="YouTube">
        {!ytAvailable ? <Txt sub>A conexão com o YouTube fica no programa do PC e no app instalado pelo Safari.</Txt> : connected ? (
          <>
            <Tag icon="check" label={d.youtube.channel ? `Conectado a ${d.youtube.channel.title}` : 'Conectado'} />
            <Row wrap style={{ gap: 8 }}><Btn icon="rotate-ccw" label={busy ? 'Atualizando' : 'Atualizar agora'} disabled={!!busy} onPress={() => sync(false)} />{useGoogle.getState().kind === 'desktop' ? <Btn label="Gerenciar conexão" onPress={() => openYoutube()} /> : <Btn kind="danger" label="Desconectar" onPress={async () => { if (await confirm('Desconectar o YouTube neste aparelho?', 'Desconectar', 'Suas postagens ficam como estão. Os números continuam chegando pelo PC, se ele estiver sincronizando.')) { await disconnect(); toast('YouTube desconectado') } }} />}</Row>
          </>
        ) : (
          <>
            <Txt sub>Marca sozinho o que foi publicado ou agendado e traz os números de cada vídeo.{useGoogle.getState().kind === 'web' ? ' Na tela do Google, escolha o canal.' : ''}</Txt>
            <Btn kind="pink" label="Conectar o YouTube" onPress={() => openYoutube()} style={{ alignSelf: 'flex-start' }} />
            {d.youtube.error && <Txt v="meta" sub>{d.youtube.error}</Txt>}
          </>
        )}
      </Section>
      <Line />
      <Section title="Canal">
        <Row style={{ gap: 16 }}><Avatar id={s.avatarId} name={s.channel} size={64} /><Btn small icon="image" label="Trocar avatar" onPress={async () => { const x = await pickImage().catch(() => null); if (x) setSettings({ avatarId: x }) }} /></Row>
        <Field label="Nome do canal" value={s.channel} onChangeText={(channel) => setSettings({ channel })} />
        <Formats s={s} /><Goals s={s} /><Days s={s} />
        <Pick label="Fuso" value={s.timezone} options={zones.map((z) => [z, zoneName(z)] as [string, string])} onChange={(timezone) => setSettings({ timezone })} />
      </Section>
      <Line />
      <Section title="Aparência"><Theme s={s} /><AccentPicker s={s} /><Backdrop s={s} /><Density s={s} /></Section>
      <Line />
      <Section title="Jornada do criador">
        <Switch label="Modo jogo (perfil, XP e níveis à mostra)" on={s.game !== false} onChange={(game) => setSettings({ game })} />
        <Txt v="meta" sub>Desligado, o app fica no modo produtividade. O XP continua sendo registrado e aparece quando você ligar de novo.</Txt>
      </Section>
      <Line />
      <Section title="Sons e animações">
        <Switch label="Efeitos sonoros" on={s.sounds !== false} onChange={(sounds) => setSettings({ sounds })} />
        {s.sounds !== false && <>
          <Pick label="Volume" value={s.volume ?? 'medio'} options={[['baixo', 'Baixo'], ['medio', 'Médio'], ['alto', 'Alto']]} onChange={(volume) => { setSettings({ volume }); setTimeout(() => play('check', 1), 30) }} />
          <Switch label="Clique ao tocar nos botões" on={s.taps !== false} onChange={(taps) => setSettings({ taps })} />
          <Btn small icon="volume-2" label="Ouvir um exemplo" onPress={() => { play('publicado'); burst() }} style={{ alignSelf: 'flex-start' }} />
          <Txt v="meta" sub>Com o iPhone no modo silencioso, os sons não tocam.</Txt>
        </>}
        <Motion s={s} />
      </Section>
      {window.estudio?.setHotkey && <><Line /><Section title="Atalho para nova ideia">
        <Txt sub>Com o programa aberto (mesmo minimizado), esse atalho abre uma janelinha: digite e Enter.</Txt>
        <Pick label="Atalho" value={s.hotkey ?? 'Control+Alt+I'} options={[['Control+Alt+I', 'Ctrl + Alt + I'], ['Control+Shift+Space', 'Ctrl + Shift + Espaço'], ['', 'Desligado']]} onChange={(hotkey) => setSettings({ hotkey })} />
      </Section></>}
      <Line />
      {canUpdate && <><VersionSection /><Line /></>}
      <Section title="Dados">
        <Txt sub>Os dados ficam neste aparelho. Com a sincronização ligada, uma cópia vai para uma pasta escondida do seu Google Drive. O backup é um arquivo com tudo, para guardar onde quiser.</Txt>
        <Row wrap style={{ gap: 8 }}><Btn icon="download" label="Exportar backup" onPress={save} /><Btn icon="upload" label="Restaurar backup" onPress={open} /><Btn icon="layers" label="Procurar fichas duplicadas" onPress={() => useDup.setState({ list: true })} /></Row>
      </Section>
      {bk && (
        <Sheet title="Restaurar backup" onClose={() => setBk(null)} footer={<>
          {bk.clash > 0 && <Btn label="Manter as minhas versões" onPress={async () => { await restoreBackup(bk, 'atual'); setBk(null); toast('Backup restaurado') }} />}
          <Btn kind="pink" label={bk.clash ? 'Usar as do backup' : 'Restaurar'} onPress={async () => { await restoreBackup(bk, bk.clash ? 'backup' : 'atual'); setBk(null); toast('Backup restaurado') }} /></>}>
          <Txt>Backup de {shortDay(dayOf(bk.exportedAt, s.timezone))}{bk.data.settings.channel ? `, canal ${bk.data.settings.channel}` : ''}.</Txt>
          <Txt sub>{plural(bk.added, 'item novo', 'itens novos')}{bk.clash ? ` e ${plural(bk.clash, 'item diferente do que está aqui', 'itens diferentes do que está aqui')}` : ''}. Nada que existe só aqui será apagado.</Txt>
        </Sheet>
      )}
    </Page>
  )
}

/* ---------- primeiro acesso ---------- */
export function BoasVindas() {
  const s = useData().settings
  return (
    <Page k="inicio" max={560} style={{ alignSelf: 'center', paddingTop: 48 }}>
      <View style={{ alignItems: 'center' }}><Mascot mood="ideia" size={170} /></View>
      <WelcomeSync />
      <Field label="Como se chama seu canal?" value={s.channel} onChangeText={(channel) => setSettings({ channel })} autoFocus={web} inputStyle={{ fontSize: 20 }} />
      <Formats s={s} /><Goals s={s} /><Theme s={s} />
      <Txt v="meta" sub>Dá para mudar tudo depois em Ajustes.</Txt>
      <Btn kind="pink" label="Começar" onPress={() => setSettings({ onboarded: true })} />
    </Page>
  )
}
