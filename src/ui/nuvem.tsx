import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { cloudSync, useCloud } from '../cloud'
import { copy } from '../lib/copy'
import { DRIVE, setWebClient, useGoogle, WEB_URL, webLogin } from '../lib/google'
import { useYt } from '../lib/youtube'
import { root, useNav } from '../nav'
import { disconnect, reconnect } from '../sync'
import { Btn, Field, Row, Section, Tag, Txt } from './base'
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
  useTick()
  if (c.state === 'off') return null
  return (
    <Pressable role="link" aria-label={`${cloudLabel(c)}. Abrir ajustes de sincronização`} onPress={() => root('ajustes')} style={{ paddingHorizontal: 12, minHeight: 28, justifyContent: 'center' }}>
      <Tag icon={c.state === 'error' ? 'cloud-off' : 'cloud'} label={cloudLabel(c)} strong={c.state === 'error'} />
    </Pressable>
  )
}

/** Na versão web: o acesso do Google acabou e o login silencioso não passou. */
export function CloudBanner() {
  const g = useGoogle()
  if (g.kind !== 'web' || !g.connected || !g.expired) return null
  return (
    <Row wrap role="alert" style={{ gap: 8, padding: 12, justifyContent: 'center' }}>
      <Txt v="meta" bold>Entre de novo no Google para sincronizar com o PC.</Txt>
      <Btn small kind="pink" label="Entrar" onPress={() => webLogin(false)} />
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

/** Seção de Ajustes. */
export function SyncSection() {
  const g = useGoogle()
  const c = useCloud()
  const busy = useYt((s) => s.busy)
  const [err, setErr] = useState('')
  const [id, setId] = useState('')
  const drive = g.scopes.includes(DRIVE)
  if (g.kind === 'none') return (
    <Section title="Sincronização">
      <Txt sub>A sincronização funciona no programa do PC e no app instalado pelo Safari. Abra {WEB_URL} no iPhone.</Txt>
    </Section>
  )
  const intro = <Txt sub>Deixa as mesmas postagens, ideias e roteiros no PC e no iPhone. Uma cópia fica numa pasta escondida do seu Google Drive, que só este app enxerga.</Txt>
  const now = <Btn icon="rotate-ccw" label={c.state === 'syncing' ? 'Sincronizando' : 'Sincronizar agora'} disabled={c.state === 'syncing'} onPress={() => cloudSync()} />

  if (g.kind === 'desktop') {
    if (!g.connected) return (
      <Section title="Sincronizar com o iPhone">{intro}
        <Txt sub>Primeiro conecte o YouTube: a sincronização usa o mesmo login do Google.</Txt>
        <Btn kind="pink" label="Conectar o YouTube" onPress={() => useNav.setState({ youtube: true })} style={{ alignSelf: 'flex-start' }} />
      </Section>
    )
    if (!drive) return (
      <Section title="Sincronizar com o iPhone">{intro}
        <Txt sub>Falta uma permissão. O Google vai abrir de novo no navegador: marque todas as caixas, inclusive a do Google Drive.</Txt>
        <Btn kind="pink" label={busy === 'conectando' ? 'Esperando o login no navegador' : 'Ligar a sincronização'} disabled={!!busy} style={{ alignSelf: 'flex-start' }}
          onPress={async () => { setErr(''); const e = await reconnect(); if (e === 'sem-chave') useNav.setState({ youtube: true }); else if (e) setErr(e); else if (useGoogle.getState().scopes.includes(DRIVE)) toast('Sincronização ligada') }} />
        {err ? <Txt v="meta" color="#B51950" role="alert">{err}</Txt> : null}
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
          <Txt v="meta">3. Abra o app pela Tela de Início e entre com a mesma conta do Google.</Txt>
        </View>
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
  if (!g.connected || !drive) return (
    <Section title="Sincronizar com o PC">{intro}
      <Txt sub>Entre com a mesma conta do Google que você usa no programa do PC. Marque todas as caixas na tela do Google.</Txt>
      <Btn kind="pink" label="Entrar com o Google" onPress={() => webLogin(false)} style={{ alignSelf: 'flex-start' }} />
      {g.error ? <Txt v="meta" color="#B51950" role="alert">{g.error}</Txt> : null}
    </Section>
  )
  return (
    <Section title="Sincronizar com o PC">
      {g.expired ? <><Txt sub>O acesso do Google dura 1 hora e renova sozinho ao abrir o app. Desta vez não renovou.</Txt><Btn kind="pink" label="Entrar de novo" onPress={() => webLogin(false)} style={{ alignSelf: 'flex-start' }} /></> : <Status />}
      <Row wrap style={{ gap: 8 }}>{!g.expired && now}<Btn kind="danger" label="Sair do Google" onPress={async () => { if (await confirm('Sair do Google neste aparelho?', 'Sair', 'As postagens continuam aqui e no PC. Este aparelho para de sincronizar e de atualizar os números.')) { await disconnect(); toast('Você saiu do Google') } }} /></Row>
    </Section>
  )
}

/** Nas boas-vindas da versão web: trazer tudo do PC em vez de começar do zero. */
export function WelcomeSync() {
  const g = useGoogle()
  const c = useCloud()
  if (g.kind !== 'web' || !g.clientId) return null
  if (g.connected && !g.expired) return (
    <View style={{ gap: 8 }} role="status">
      <Txt bold>{c.state === 'syncing' || c.state === 'off' ? 'Trazendo suas postagens do PC…' : c.state === 'error' ? 'Não deu para trazer as postagens.' : 'Nenhuma postagem encontrada nessa conta.'}</Txt>
      {c.state === 'error' ? <><Txt v="meta" sub>{c.error}</Txt><Btn label="Tentar de novo" onPress={() => cloudSync()} style={{ alignSelf: 'flex-start' }} /></> : null}
      {c.state === 'idle' ? <Txt v="meta" sub>Confira se ligou a sincronização em Ajustes, no programa do PC, ou comece por aqui.</Txt> : null}
    </View>
  )
  return (
    <View style={{ gap: 8 }}>
      <Txt bold>Já usa o Estúdio do canal no PC?</Txt>
      <Txt v="meta" sub>Entre com a mesma conta do Google para trazer suas postagens, ideias e roteiros.</Txt>
      <Btn kind="pink" label="Entrar com o Google" onPress={() => webLogin(false)} style={{ alignSelf: 'flex-start' }} />
      {g.error ? <Txt v="meta" color="#B51950" role="alert">{g.error}</Txt> : null}
    </View>
  )
}
