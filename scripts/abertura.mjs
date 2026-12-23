/**
 * Tela de abertura: uma orquídea que se desenha em tinta enquanto o app carrega.
 * Vai direto no index.html (aparece antes do JavaScript do app). Usa a cor e o fundo da última vez.
 * Uso: node scripts/abertura.mjs dist   (ou dist-web)
 */
import fs from 'node:fs'
import path from 'node:path'

const dir = process.argv[2] || 'dist'
const file = path.join(dir, 'index.html')
let html = fs.readFileSync(file, 'utf8')
if (html.includes('id="abertura"')) { console.log('abertura: já estava'); process.exit(0) }

// Orquídea de frente: sépala de cima, duas pétalas largas, duas sépalas de baixo, labelo e coluna.
const P = {
  sepTop: 'M60 57 C45 45 44 22 60 11 C76 22 75 45 60 57 Z',
  sepL: 'M58 62 C45 67 32 80 31 95 C46 98 58 83 60 64 Z',
  sepR: 'M62 62 C75 67 88 80 89 95 C74 98 62 83 60 64 Z',
  petL: 'M58 58 C45 33 13 27 9 50 C6 71 35 77 58 62 Z',
  petR: 'M62 58 C75 33 107 27 111 50 C114 71 85 77 62 62 Z',
  lip: 'M60 60 C50 62 47 75 60 86 C73 75 70 62 60 60 Z',
  tendL: 'M55 84 C51 90 46 91 43 88',
  tendR: 'M65 84 C69 90 74 91 77 88',
}
const css = `
#abertura{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:var(--ab-fundo,#fff);transition:opacity .28s ease-out}
#abertura.fora{opacity:0;pointer-events:none}
#abertura .ab{display:grid;justify-items:center;gap:14px}
#abertura svg{width:150px;height:150px;overflow:visible}
#abertura .t{stroke:var(--ab-cor,#FB3C79);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;fill:var(--ab-cor,#FB3C79);fill-opacity:0;stroke-dasharray:1;stroke-dashoffset:1;animation:ab-traco .55s cubic-bezier(.6,0,.3,1) forwards,ab-tinta .35s ease-out forwards}
#abertura .s{fill-opacity:0}
#abertura .p1{animation-delay:0s,.42s}#abertura .p2{animation-delay:.08s,.5s}#abertura .p3{animation-delay:.16s,.58s}#abertura .p4{animation-delay:.22s,.62s}
#abertura .lb{stroke:var(--ab-escuro,#2B282F);fill:var(--ab-escuro,#2B282F)}
#abertura .tr{fill:none;animation:ab-traco .4s .5s cubic-bezier(.6,0,.3,1) forwards}
#abertura .co{fill:#fff;opacity:0;animation:ab-aparece .2s .75s forwards}
#abertura .gota{fill:var(--ab-cor,#FB3C79);opacity:0;animation:ab-gota .7s .7s cubic-bezier(.5,0,.8,.6) forwards}
#abertura .nome{font:800 26px 'BarlowCondensed_800ExtraBold','Barlow Condensed',system-ui,sans-serif;letter-spacing:.5px;color:var(--ab-texto,#2B282F);opacity:0;transform:translateY(6px);animation:ab-nome .4s .55s cubic-bezier(.2,.8,.2,1) forwards}
@keyframes ab-traco{to{stroke-dashoffset:0}}
@keyframes ab-tinta{to{fill-opacity:var(--ab-o,1)}}
@keyframes ab-aparece{to{opacity:1}}
@keyframes ab-gota{0%{opacity:0;transform:translateY(0)}20%{opacity:1}100%{opacity:0;transform:translateY(18px)}}
@keyframes ab-nome{to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){#abertura *{animation-duration:1ms!important;animation-delay:0s!important}}
html.reduz #abertura *{animation-duration:1ms!important;animation-delay:0s!important}
`
const t = (d, cls, o = 1) => `<path pathLength="1" class="t ${cls}" style="--ab-o:${o}" d="${d}"/>`
const svg = `<svg viewBox="0 0 120 120" aria-hidden="true">
${t(P.sepL, 'p1', 0.7)}${t(P.sepR, 'p1', 0.7)}${t(P.sepTop, 'p2', 0.85)}${t(P.petL, 'p3')}${t(P.petR, 'p3')}${t(P.lip, 'p4 lb')}
<path pathLength="1" class="t tr lb" d="${P.tendL}"/><path pathLength="1" class="t tr lb" d="${P.tendR}"/>
<circle class="co" cx="60" cy="60" r="3.6"/><circle class="gota" cx="60" cy="95" r="2.6"/>
</svg>`
// Antes de desenhar: cor e fundo salvos pelo app (se não tiver, segue o tema do sistema), e as animações.
const boot = `(function(){var d=document.documentElement,c={};try{c=JSON.parse(localStorage.getItem('orchid-abertura')||'{}')}catch(e){}
var dark=c.fundo?((function(h){var n=parseInt(h.slice(1),16);return((n>>16)*299+((n>>8)&255)*587+(n&255)*114)/1000<128})(c.fundo)):matchMedia('(prefers-color-scheme: dark)').matches;
var f=c.fundo||(dark?'#2B282F':'#FFFFFF');d.style.setProperty('--ab-fundo',f);d.style.setProperty('--ab-cor',c.cor||'#FB3C79');
d.style.setProperty('--ab-texto',dark?'#FFFFFF':'#2B282F');d.style.setProperty('--ab-escuro',dark?'#FFFFFF':'#2B282F');
if(c.reduz)d.classList.add('reduz');document.body&&(document.body.style.background=f)})()`
html = html
  .replace('</head>', `<style>${css}</style></head>`)
  .replace(/<body([^>]*)>/, `<body$1><div id="abertura" role="img" aria-label="Abrindo o OrchidStudio"><div class="ab">${svg}<div class="nome">OrchidStudio</div></div></div><script>${boot}</script>`)
fs.writeFileSync(file, html)
console.log(`abertura: ${file}`)
