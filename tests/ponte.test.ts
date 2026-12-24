import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { createRequire } from 'node:module'
import { aplicarPublicacao, emEdicao, feitos, mostraProgresso, resumo, videoDoPost, type AeVideo } from '../src/lib/ponte'
import { newPost } from '../src/model'

const require = createRequire(import.meta.url)
const ponte = require('../electron/ponte.cjs')
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ponte-estudio-'))
const vid = (o: Partial<AeVideo>): AeVideo => ({ id: 'v', name: 'v', postId: null, progress: 0, durationFinal: null, updatedAt: '2026-12-20T00:00:00Z', publicacao: null,
  steps: { entender: 'pendente', decupar: 'pendente', montagem: 'pendente', blocos: 'pendente', legendas: 'pendente', publicacao: 'pendente' }, ...o })

test('pasta da ponte: DAKROOY_PONTE ou appData/dakrooy/ponte', () => {
  const was = process.env.DAKROOY_PONTE
  delete process.env.DAKROOY_PONTE
  assert.equal(ponte.ponteDir('/a'), path.join('/a', 'dakrooy', 'ponte'))
  process.env.DAKROOY_PONTE = '/tmp/x'
  assert.equal(ponte.ponteDir('/a'), '/tmp/x')
  if (was === undefined) delete process.env.DAKROOY_PONTE; else process.env.DAKROOY_PONTE = was
})

test('estudio.json: fazendo e agendado, mais 20 recentes, roteiro sem a seção Publicação', () => {
  const d = tmp()
  const posts = [
    { id: 'f', title: 'Fazendo', stage: 'fazendo', format: 'longo', notes: 'Roteiro aqui.\n\n## Publicação\n\nDescrição\n\n## Depois\nfim', tema: 'x', date: '2026-12-25T21:00:00Z', updatedAt: '2026-01-01' },
    { id: 'a', title: 'Agendado', stage: 'agendado', format: 'short', notes: '', tema: '', yt: { id: 'abc' }, updatedAt: '2026-01-01' },
    ...Array.from({ length: 25 }, (_, i) => ({ id: 'i' + i, title: 'Ideia ' + i, stage: 'ideia', format: '', notes: '', tema: '', updatedAt: `2026-02-${String(i + 1).padStart(2, '0')}` })),
  ]
  const j = ponte.escreverEstudio(d, posts, { version: '2.2.0', exe: '/x/estudio' })
  const disk = JSON.parse(fs.readFileSync(path.join(d, 'estudio.json'), 'utf8'))
  assert.deepEqual(disk, j)
  assert.equal(disk.app, 'estudio'); assert.equal(disk.exe, '/x/estudio'); assert.equal(disk.version, '2.2.0')
  assert.equal(disk.posts.length, 22)
  assert.deepEqual(disk.posts.slice(0, 3).map((p: any) => p.id), ['f', 'a', 'i24'])
  assert.equal(disk.posts[0].roteiro, 'Roteiro aqui.\n\n## Depois\nfim')
  assert.equal(disk.posts[1].ytId, 'abc')
  assert.ok(!fs.readdirSync(d).some((f) => f.endsWith('.tmp')))
})

test('autoedit.json: lê, confere os tipos e guarda a última cópia boa', () => {
  const d = tmp()
  const f = path.join(d, 'autoedit.json')
  const r = ponte.jsonReader(f)
  assert.equal(ponte.lerAutoedit(r).instalado, false)
  fs.writeFileSync(f, JSON.stringify({ app: 'autoedit', version: '3.1.0', updatedAt: new Date().toISOString(), exe: '/x/ae', videos: [
    { id: 'v1', name: 'V1', postId: 'f', steps: { entender: 'feito', decupar: 'xx', montagem: 'erro' }, progress: 7, durationFinal: 612 }, { nada: 1 }] }))
  const a = ponte.lerAutoedit(r)
  assert.ok(a.instalado && a.online)
  assert.equal(a.videos.length, 1)
  assert.deepEqual(a.videos[0].steps, { entender: 'feito', decupar: 'pendente', montagem: 'erro', blocos: 'pendente', legendas: 'pendente', publicacao: 'pendente' })
  assert.equal(a.videos[0].progress, 1)
  fs.writeFileSync(f, '{quebr'); fs.utimesSync(f, new Date(), new Date(Date.now() + 5000))
  assert.equal(ponte.lerAutoedit(r).videos.length, 1)
  fs.writeFileSync(f, JSON.stringify({ updatedAt: new Date(Date.now() - 60000).toISOString(), videos: [] })); fs.utimesSync(f, new Date(), new Date(Date.now() + 9000))
  assert.equal(ponte.lerAutoedit(r).online, false, 'heartbeat velho = fechado')
})

test('pedidos: atualizarPost conferido, só os do Estúdio, apagar com nome válido', () => {
  const d = tmp()
  const n = ponte.escreverPedido(d, 'estudio', 'atualizarPost', { postId: 'f', titulo: 'T1', titulos: ['T1', 'T2'], descricao: 'D', capitulos: '0:00 A' })
  ponte.escreverPedido(d, 'autoedit', 'abrirPost', { postId: 'f' })
  const xs = ponte.listarPedidos(d, 'estudio')
  assert.equal(xs.length, 1); assert.equal(xs[0].arquivo, n)
  assert.deepEqual(ponte.validarAtualizar(xs[0].dados), { postId: 'f', titulos: ['T1', 'T2'], descricao: 'D', capitulos: '0:00 A' })
  assert.equal(ponte.validarAtualizar({ postId: 'f' }), null)
  assert.equal(ponte.validarAtualizar({ titulo: 'x' }), null)
  assert.equal(ponte.apagarPedido(d, 'estudio', '../estudio.json'), false)
  assert.equal(ponte.apagarPedido(d, 'estudio', n), true)
  assert.equal(ponte.listarPedidos(d, 'estudio').length, 0)
  assert.equal(ponte.listarPedidos(d, 'autoedit').length, 1)
})

test('abrir no AutoEdit: pedido sempre, abre o programa só se estiver fechado', () => {
  const d = tmp()
  const exe = path.join(d, 'AutoEdit.exe'); fs.writeFileSync(exe, '')
  const calls: any[] = []
  const spawnFn = (...a: any[]) => { calls.push(a); return { unref() {} } }
  const post = { id: 'f', title: 'Férias', notes: 'Roteiro\n\n## Publicação\nx' }
  assert.equal(ponte.abrirNoAutoEdit(d, post, { instalado: false }, { spawnFn }).ok, false)
  assert.equal(ponte.listarPedidos(d, 'autoedit').length, 0, 'sem AutoEdit instalado não deixa pedido')
  assert.deepEqual(ponte.abrirNoAutoEdit(d, post, { instalado: true, online: true, exe }, { spawnFn }), { ok: true, abriu: false })
  assert.equal(calls.length, 0)
  assert.deepEqual(ponte.abrirNoAutoEdit(d, post, { instalado: true, online: false, exe, args: ['/app'] }, { spawnFn, plataforma: 'win32' }), { ok: true, abriu: true })
  assert.deepEqual(calls[0].slice(0, 2), [exe, ['/app']])
  assert.equal(ponte.abrirNoAutoEdit(d, post, { instalado: true, online: false, exe: '/nao/existe.exe' }, { spawnFn }).abriu, false)
  assert.equal(ponte.abrirNoAutoEdit(d, post, { instalado: true, online: false, exe: path.join(d, 'x.bat') }, { spawnFn, plataforma: 'win32' }).abriu, false, 'no Windows só .exe')
  const ps = ponte.listarPedidos(d, 'autoedit')
  assert.equal(ps.length, 4)
  assert.deepEqual(ps[0].dados, { postId: 'f', title: 'Férias', roteiro: 'Roteiro' })
})

test('aplicar publicação nas anotações', () => {
  assert.equal(aplicarPublicacao('', 'Desc', '0:00 A'), '## Publicação\n\nDesc\n\nCapítulos:\n0:00 A\n')
  assert.equal(aplicarPublicacao('Roteiro.', 'Desc', ''), 'Roteiro.\n\n## Publicação\n\nDesc\n')
  const velho = 'Roteiro.\n\n## Publicação\n\nVelha\n\n## Ideias\nmais'
  assert.equal(aplicarPublicacao(velho, 'Nova', '0:00 A'), 'Roteiro.\n\n## Publicação\n\nNova\n\nCapítulos:\n0:00 A\n\n## Ideias\nmais')
  assert.equal(aplicarPublicacao('Roteiro.\n## Publicação\nVelha', 'Nova', ''), 'Roteiro.\n## Publicação\n\nNova\n')
  // e o roteiro que vai para o AutoEdit não leva a seção
  assert.equal(ponte.semPublicacao(aplicarPublicacao('Roteiro.', 'D', '0:00 A')), 'Roteiro.')
})

test('progresso do vídeo', () => {
  const a = vid({ id: 'a', postId: 'p', updatedAt: '2026-12-01', steps: { entender: 'feito', decupar: 'feito', montagem: 'erro', blocos: 'pendente', legendas: 'pendente', publicacao: 'pendente' }, progress: 0.4 })
  const b = vid({ id: 'b', postId: 'p', updatedAt: '2026-12-02', steps: { entender: 'feito', decupar: 'pendente', montagem: 'pendente', blocos: 'pendente', legendas: 'pendente', publicacao: 'pendente' }, progress: 0.2 })
  assert.equal(videoDoPost([a, b], 'p')!.id, 'b')
  assert.equal(feitos(a), 2)
  assert.equal(resumo(a), 'Deu erro em Montagem')
  assert.equal(resumo(b), 'Próxima etapa: Decupar')
  const posts = [newPost({ id: 'p', stage: 'publicado' })]
  assert.equal(emEdicao([a, vid({ id: 'c', progress: 0.2 }), vid({ id: 'd', progress: 1 })], posts).length, 1)
  assert.ok(mostraProgresso(newPost({ stage: 'fazendo', format: 'longo' })))
  assert.ok(!mostraProgresso(newPost({ stage: 'fazendo', format: 'short' })))
  assert.ok(!mostraProgresso(newPost({ stage: 'agendado', format: 'longo' })))
})
