/**
 * Gera a versão para iPhone (app instalável pelo Safari) em dist-web/ e prepara para o GitHub Pages.
 * Uso: node scripts/pagina-web.mjs        (o ID do cliente web do Google vem de web-config.json)
 */
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const OUT = 'dist-web'
const BASE = '/dakrooystudio'
const cfg = fs.existsSync('web-config.json') ? JSON.parse(fs.readFileSync('web-config.json', 'utf8')) : {}
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'))
fs.rmSync(OUT, { recursive: true, force: true })
execSync(`npx expo export --platform web --output-dir ${OUT}`, {
  stdio: 'inherit',
  env: { ...process.env, EXPO_PUBLIC_BASE: BASE, EXPO_PUBLIC_GOOGLE_CLIENT: process.env.ESTUDIO_WEB_CLIENT || cfg.googleWebClient || '', EXPO_PUBLIC_GOOGLE_MOCK: process.env.ESTUDIO_GOOGLE_MOCK || '' },
})

// Tela de abertura (orquídea desenhando) no index.html.
execSync(`node scripts/abertura.mjs ${OUT}`, { stdio: 'inherit' })

// Ícones da Tela de Início, a partir de assets/icon.png (feitos uma vez em assets/web/).
for (const n of [180, 192, 512]) fs.copyFileSync(path.join('assets', 'web', `icon-${n}.png`), path.join(OUT, `icon-${n}.png`))

const manifest = {
  name: 'OrchidStudio', short_name: 'OrchidStudio', lang: 'pt-BR', start_url: BASE + '/', scope: BASE + '/', display: 'standalone',
  background_color: '#FB3C79', theme_color: '#FB3C79',
  icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }],
}
fs.writeFileSync(path.join(OUT, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2))

const build = pkg.version + '-' + Date.now().toString(36)
fs.writeFileSync(path.join(OUT, 'sw.js'), `// Guarda o app para abrir sem internet. Página: rede primeiro; arquivos com hash: cópia guardada primeiro.
const C = 'estudio-${build}'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', (e) => {
  const r = e.request
  const u = new URL(r.url)
  if (r.method !== 'GET' || u.origin !== location.origin) return
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then((res) => { const c = res.clone(); caches.open(C).then((x) => x.put('${BASE}/', c)); return res }).catch(() => caches.match('${BASE}/')))
    return
  }
  e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(C).then((x) => x.put(r, c)) } return res })))
})
`)

let html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8')
html = html
  .replace('<meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />', '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />')
  .replace('</head>', [
    `<link rel="manifest" href="${BASE}/manifest.webmanifest"/>`,
    `<link rel="apple-touch-icon" href="${BASE}/icon-180.png"/>`,
    '<meta name="apple-mobile-web-app-capable" content="yes"/>',
    '<meta name="mobile-web-app-capable" content="yes"/>',
    '<meta name="apple-mobile-web-app-title" content="OrchidStudio"/>',
    '<meta name="apple-mobile-web-app-status-bar-style" content="default"/>',
    '<meta name="theme-color" content="#FFFFFF"/>',
    `<script>if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('${BASE}/sw.js',{scope:'${BASE}/'}).catch(()=>{}))</script>`,
    '</head>',
  ].join(''))
fs.writeFileSync(path.join(OUT, 'index.html'), html)
fs.writeFileSync(path.join(OUT, '404.html'), html)
// Sem isso o GitHub Pages ignora a pasta _expo (começa com _).
fs.writeFileSync(path.join(OUT, '.nojekyll'), '')
console.log(`Pronto: ${OUT}/ (versão ${pkg.version}${(process.env.ESTUDIO_WEB_CLIENT || cfg.googleWebClient) ? ', com o ID do cliente web' : ', sem o ID do cliente web'})`)
