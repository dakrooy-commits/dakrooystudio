import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { cloudSync, useCloud } from '../cloud'
import { copy } from '../lib/copy'
import { setWebClient, useGoogle, WEB_URL, webLogin } from '../lib/google'
import { useYt } from '../lib/youtube'
import { root, useNav } from '../nav'
import { connectDrive, disconnectDrive } from '../sync'
import { Btn, Field, Row, Section, Tag, Txt } from './base'
import { Icon } from './Icon'
import { useColors } from '../theme'
import { confirm, toast } from './overlay'

const ago = (iso: string) => { const m = Math.round((Date.now() - +new Date(iso)) / 6e4); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} dias` }
/** Faz o "há x min" andar sozinho. */
function useTick(ms = 30e3) { const [, t] = useState(0); useEffect(() => { const i = setInterval(() => t((n) => n + 1), ms); return () => clearInterval(i) }, []) }

export function cloudLabel(c: { state: string; at?: string }) {
  return c.state === 'syncing' ? 'Sincronizando' : c.state === 'error' ? 'Sem sincronizar' : c.at ? `Sincronizado ${ago(c.at)}` : 'Sincronizado'
}

/** Linha de status na barra lateral. */
export function CloudTag() {
  const c = useCloud()
  const col = useColors()
  useTick()
  if (c.state === 'off') return null
  return (
    <Pressable role="link" aria-label={`${cloudLabel(c)}. Abrir ajustes de sincronização`} onPress={() => root('ajustes')} style={{ paddingHorizontal: 12, minHeight: 28, justifyContent: 'center' }}>
      <Row style={{ gap: 4 }}>
        <View key={c.state} dataSet={{ anim: c.state === 'syncing' ? 'spin' : undefined }}><Icon name={c.state === 'error' ? 'cloud-off' : c.state === 'syncing' ? 'rotate-ccw' : 'cloud'} size={16} color={c.state === 'error' ? col.link : col.sub} /></View>
        <Txt v="meta" bold={c.state === 'error'} color={c.state === 'error' ? col.link : col.sub}>{cloudLabel(c)}</Txt>
      </Row>
    </Pressable>
  )
}

/** Na versão web: um acesso venceu e a renovação silenciosa não passou. */
export function CloudBanner() {
  const g = useGoogle()
  if (g.kind !== 'web') return null
  const w = g.drive === 'expired' ? 'drive' : g.yt === 'expired' ? 'yt' : null
  if (!w) return null
  return (
    <Row wrap role="alert" style={{ gap: 8, padding: 12, justifyContent: 'center' }}>
      <Txt v="meta" bold>{w === 'drive' ? 'Entre de novo no Google para sincronizar com o PC.' : 'Entre de novo no YouTube para atualizar os números.'}</Txt>
      <Btn small kind="pink" label="Entrar" onPress={() => webLogin(w)} />
    </Row>
  )
}

const Status = () => {
  const c = useCloud()
  useTick()
  return (
    <View style={{ gap: 4 }} role="status">
      <Tag icon={c.state === 'error' ? 'cloud-off' : 'cloud'} label={cloudLabel(c)} strong={c.state === 'error'} />
      {c.state === 'error' && c.error ? <Txt v="meta" sub>{c.error}</Txt> : null}
    </View>
  )
}
const PERSONAL = 'Na tela do Google, escolha a sua conta pessoal (a do Gmail), não a do canal: contas de canal (Conta de Marca) não têm Google Drive.'
const Err = ({ t }: { t?: string }) => (t ? <Txt v="meta" color="#B51950" role="alert">{t}</Txt> : null)

/** Seção de Ajustes. */
export function SyncSection() {
  const g = useGoogle()
  const c = useCloud()
  const busy = useYt((s) => s.busy)
  const [err, setErr] = useState('')
  const [id, setId] = useState('')
  if (g.kind === 'none') return (
    <Section title="Sincronização">
      <Txt sub>A sincronização funciona no programa do PC e no app instalado pelo Safari. Abra {WEB_URL} no iPhone.</Txt>
    </Section>
  )
  const intro = <Txt sub>Deixa as mesmas postagens, ideias e roteiros no PC e no iPhone. Uma cópia fica numa pasta escondida do seu Google Drive, que só este app enxerga.</Txt>
  const now = <Btn icon="rotate-ccw" label={c.state === 'syncing' ? 'Sincronizando' : 'Sincronizar agora'} disabled={c.state === 'syncing'} onPress={() => cloudSync()} />
  const off = <Btn kind="danger" label="Desligar a sincronização" onPress={async () => { if (await confirm('Desligar a sincronização neste aparelho?', 'Desligar', 'As postagens continuam aqui e na nuvem. Este aparelho só para de receber e enviar mudanças.')) { await disconnectDrive(); useCloud.setState({ state: 'off', error: undefined }); toast('Sincronização desligada') } }} />

  if (g.kind === 'desktop') {
    if (g.drive === 'off') return (
      <Section title="Sincronizar com o iPhone">{intro}
        {!g.clientId ? <>
          <Txt sub>Primeiro conecte o YouTube: a sincronização usa as mesmas chaves do Google Cloud.</Txt>
          <Btn kind="pink" label="Conectar o YouTube" onPress={() => useNav.setState({ youtube: true })} style={{ alignSelf: 'flex-start' }} />
        </> : <>
          <Txt sub>{PERSONAL}</Txt>
          <Btn kind="pink" label={busy === 'conectando' ? 'Esperando o login no navegador' : 'Ligar a sincronização'} disabled={!!busy} style={{ alignSelf: 'flex-start' }}
            onPress={async () => { setErr(''); const e = await connectDrive(); if (e === 'sem-chave') useNav.setState({ youtube: true }); else if (e) setErr(e); else toast('Sincronização ligada') }} />
        </>}
        <Err t={err || c.error} />
      </Section>
    )
    return (
      <Section title="Sincronizar com o iPhone">
        <Status />
        <Row wrap style={{ gap: 8 }}>{now}<Btn icon="copy" label="Copiar endereço do iPhone" onPress={() => copy(WEB_URL, 'Endereço copiado')} /></Row>
        <View style={{ gap: 4 }}>
          <Txt v="meta" bold>Para usar no iPhone</Txt>
          <Txt v="meta">1. Abra {WEB_URL} no Safari.</Txt>
          <Txt v="meta">2. Toque em Compartilhar e depois em Adicionar à Tela de Início.</Txt>
          <Txt v="meta">3. Abra o app pela Tela de Início e toque em Entrar com o Google, com a mesma conta pessoal.</Txt>
        </View>
        <Row>{off}</Row>
      </Section>
    )
  }

  // versão web
  if (!g.clientId) return (
    <Section title="Sincronizar com o PC">{intro}
      <Txt sub>Cole o ID do cliente web do Google Cloud. Ele não é segredo, mas não cole a chave secreta.</Txt>
      <Field label="ID do cliente web" value={id} onChangeText={setId} placeholder="123...apps.googleusercontent.com" autoCapitalize="none" autoCorrect={false} />
      <Btn kind="pink" label="Salvar" disabled={!/\.apps\.googleusercontent\.com$/.test(id.trim())} onPress={() => setWebClient(id)} style={{ alignSelf: 'flex-start' }} />
    </Section>
  )
  if (g.drive === 'off') return (
    <Section title="Sincronizar com o PC">{intro}
      <Txt sub>Entre com a mesma conta que você usou para ligar a sincronização no PC. {PERSONAL}</Txt>
      <Btn kind="pink" label="Entrar com o Google" onPress={() => webLogin('drive')} style={{ alignSelf: 'flex-start' }} />
      <Err t={g.error} />
    </Section>
  )
  return (
    <Section title="Sincronizar com o PC">
      {g.drive === 'expired' ? <><Txt sub>O acesso do Google dura 1 hora e renova sozinho ao abrir o app. Desta vez não renovou.</Txt><Btn kind="pink" label="Entrar de novo" onPress={() => webLogin('drive')} style={{ alignSelf: 'flex-start' }} /></> : <Status />}
      <Row wrap style={{ gap: 8 }}>{g.drive === 'on' && now}{off}</Row>
    </Section>
  )
}

/** Nas boas-vindas da versão web: trazer tudo do PC em vez de começar do zero. */
export function WelcomeSync() {
  const g = useGoogle()
  const c = useCloud()
  if (g.kind !== 'web' || !g.clientId) return null
  if (g.drive === 'on') return (
    <View style={{ gap: 8 }} role="status">
      <Txt bold>{c.state === 'syncing' || c.state === 'off' ? 'Trazendo suas postagens do PC…' : c.state === 'error' ? 'Não deu para trazer as postagens.' : 'Nenhuma postagem encontrada nessa conta.'}</Txt>
      {c.state === 'error' ? <><Txt v="meta" sub>{c.error}</Txt><Btn label="Tentar de novo" onPress={() => cloudSync()} style={{ alignSelf: 'flex-start' }} /></> : null}
      {c.state === 'idle' ? <Txt v="meta" sub>Confira se ligou a sincronização no programa do PC com esta mesma conta, ou comece por aqui.</Txt> : null}
    </View>
  )
  return (
    <View style={{ gap: 8 }}>
      <Txt bold>Já usa o Estúdio do canal no PC?</Txt>
      <Txt v="meta" sub>Entre com a mesma conta pessoal do Google que ligou a sincronização no PC para trazer suas postagens, ideias e roteiros.</Txt>
      <Btn kind="pink" label="Entrar com o Google" onPress={() => webLogin('drive')} style={{ alignSelf: 'flex-start' }} />
      <Err t={g.error} />
    </View>
  )
}
