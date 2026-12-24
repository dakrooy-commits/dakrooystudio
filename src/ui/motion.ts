/**
 * Microinterações em CSS (o app roda como página no PC e no iPhone): leves, de 120 a 260 ms,
 * e desligadas com "Reduzir animações" ou com a preferência do sistema.
 */
import type { Post } from '../types'

export const recently = (iso?: string, ms = 1500) => !!iso && Date.now() - +new Date(iso) < ms
/** Cartão que acabou de nascer entra deslizando; cartão que acabou de mudar de etapa dá um pulso. */
export function cardAnim(p: Post): string | undefined {
  if (recently(p.createdAt)) return 'in'
  if (recently(p.at?.stage)) return 'pulse'
  return undefined
}

export const MOTION_CSS = `
  html:not(.reduz) [data-anim="in"] { animation: e-in 180ms cubic-bezier(.2,.8,.2,1) both }
  html:not(.reduz) [data-anim="pulse"] { animation: e-pulse 260ms cubic-bezier(.2,.8,.2,1) }
  html:not(.reduz) [data-anim="pop"] { animation: e-pop 240ms cubic-bezier(.3,1.6,.5,1) }
  html:not(.reduz) [data-anim="spin"] { animation: e-spin 900ms linear infinite }
  html:not(.reduz) [role="dialog"][aria-modal="true"] { animation: e-up 180ms cubic-bezier(.2,.8,.2,1) }
  html:not(.reduz) [data-backdrop] { animation: e-fade 160ms ease-out }
  html:not(.reduz) [data-toast] { animation: e-in 160ms cubic-bezier(.2,.8,.2,1) }
  html:not(.reduz) [data-page] { animation: e-fade 140ms ease-out }
  html:not(.reduz) [data-card] { transition: transform 120ms ease-out, box-shadow 120ms ease-out }
  html:not(.reduz) [data-card]:hover { transform: translateY(-1px); box-shadow: 0 6px 16px rgba(28,24,31,.10) }
  html:not(.reduz) [data-over="true"] { transition: background-color 120ms ease-out }
  html:not(.reduz) [data-confetti] [data-bit] { animation: e-cai 1.3s cubic-bezier(.2,.6,.4,1) forwards }
  html:not(.reduz) [data-confetti] [data-bit="1"] { animation-duration: 1.1s; animation-delay: 60ms }
  html:not(.reduz) [data-confetti] [data-bit="2"] { animation-duration: 1.45s; animation-delay: 120ms }
  html:not(.reduz) [data-confetti] [data-bit="3"] { animation-duration: 1.2s; animation-delay: 30ms }
  html:not(.reduz) [data-bar] { transition: width 400ms cubic-bezier(.2,.8,.2,1) }
html.reduz [data-confetti] { display: none }
/* Reduzidas: nada se mexe, só aparece suave (opacidade não incomoda quem é sensível a movimento). */
html.reduz [data-page], html.reduz [role="dialog"][aria-modal="true"], html.reduz [data-toast], html.reduz [data-backdrop] { animation: e-fade 140ms ease-out }
@keyframes e-cai { 0% { opacity: 1; transform: translateY(0) rotate(0) } 100% { opacity: 0; transform: translateY(160px) rotate(260deg) } }
@keyframes e-in { from { opacity: 0; transform: translateY(8px) } }
@keyframes e-up { from { opacity: 0; transform: translateY(12px) scale(.985) } }
@keyframes e-fade { from { opacity: 0 } }
@keyframes e-pulse { 0% { transform: scale(1) } 40% { transform: scale(1.025); box-shadow: 0 0 0 3px var(--accent, #FB3C79) } 100% { transform: scale(1) } }
@keyframes e-pop { 0% { transform: scale(.6) } 60% { transform: scale(1.25) } 100% { transform: scale(1) } }
@keyframes e-spin { to { transform: rotate(-360deg) } }
[data-over="true"] { outline: 2px dashed var(--accent, #FB3C79); outline-offset: -2px }
.e-origem { opacity: .35 }
.e-fantasma { position: fixed; top: -2000px; left: 0; transform: rotate(2deg); box-shadow: 0 14px 30px rgba(28,24,31,.22); border-radius: 16px; pointer-events: none }

/* 3.1: apertar, soltar com mola, estalos e cascatas */
  html:not(.reduz) :where([role="button"],[role="link"],[role="switch"],[role="checkbox"],[role="tab"]) { transition: transform 460ms cubic-bezier(.34,1.9,.45,1), filter 160ms ease-out }
  html:not(.reduz) :where([role="button"],[role="link"],[role="switch"],[role="checkbox"],[role="tab"])[data-press] { transform: scale(var(--sq, .95)); transition: transform 70ms ease-out; filter: brightness(.97) }
  html:not(.reduz) [data-card] { transition: transform 260ms cubic-bezier(.34,1.6,.5,1), box-shadow 200ms ease-out }
  html:not(.reduz) [data-card]:hover { transform: translateY(-2px); box-shadow: 0 10px 24px rgba(28,24,31,.12) }
  html:not(.reduz) [data-just][aria-pressed="true"] > div { animation: e-boing 420ms cubic-bezier(.3,1.7,.5,1) }
  html:not(.reduz) [data-just][aria-checked="true"] [data-box] { animation: e-boing 440ms cubic-bezier(.3,1.8,.5,1) }
  html:not(.reduz) [data-just][aria-checked="true"] [data-box]::after { content: ""; position: absolute; inset: -3px; border-radius: 10px; border: 2px solid var(--accent, #FB3C79); animation: e-ring 480ms ease-out forwards; pointer-events: none }
  html:not(.reduz) [data-just][aria-checked="true"] [data-box] svg * { stroke-dasharray: 24; stroke-dashoffset: 24; animation: e-draw 300ms 60ms cubic-bezier(.6,0,.3,1) forwards }
  html:not(.reduz) [data-thumb] { transition: transform 360ms cubic-bezier(.34,1.7,.5,1), width 180ms ease-out }
  html:not(.reduz) [role="switch"][data-press] [data-thumb] { width: 28px !important }
  html:not(.reduz) [role="switch"][aria-checked="true"][data-press] [data-thumb] { transform: translateX(14px) !important }
  html:not(.reduz) [data-track] { transition: background-color 220ms ease-out }
  html:not(.reduz) [role="dialog"][aria-modal="true"] { animation: e-sheet 360ms cubic-bezier(.3,1.35,.5,1) }
  html:not(.reduz) [data-backdrop] { animation: e-fade 200ms ease-out; backdrop-filter: blur(3px); -webkit-backdrop-filter: blur(3px) }
  html:not(.reduz) [data-toast] { animation: e-toast 420ms cubic-bezier(.3,1.6,.5,1) }
  html:not(.reduz) [data-page] [data-card] { animation: e-in 300ms cubic-bezier(.2,.8,.2,1) both }
  html:not(.reduz) [data-page] :nth-child(2) > [data-card], html:not(.reduz) [data-page] [data-card]:nth-child(2) { animation-delay: 30ms }
  html:not(.reduz) [data-page] :nth-child(3) > [data-card], html:not(.reduz) [data-page] [data-card]:nth-child(3) { animation-delay: 60ms }
  html:not(.reduz) [data-page] :nth-child(4) > [data-card], html:not(.reduz) [data-page] [data-card]:nth-child(4) { animation-delay: 90ms }
  html:not(.reduz) [data-page] :nth-child(5) > [data-card], html:not(.reduz) [data-page] [data-card]:nth-child(5) { animation-delay: 120ms }
  html:not(.reduz) [data-page] :nth-child(n+6) > [data-card], html:not(.reduz) [data-page] [data-card]:nth-child(n+6) { animation-delay: 150ms }
  html:not(.reduz) [aria-current="page"] svg, html:not(.reduz) [role="tab"][aria-selected="true"] svg { animation: e-hop 480ms cubic-bezier(.3,1.7,.5,1) }
  html:not(.reduz) [data-bump] svg { animation: e-gulp 520ms cubic-bezier(.3,1.8,.5,1) }
  html:not(.reduz) [data-count] { animation: e-rise 500ms cubic-bezier(.3,1.4,.5,1) both }
  html:not(.reduz) [data-bar-full] { background-image: linear-gradient(100deg, transparent 20%, rgba(255,255,255,.75) 50%, transparent 80%); background-size: 200% 100%; background-repeat: no-repeat; animation: e-sheen 900ms 300ms ease-out both }
  html:not(.reduz) [data-liquid] { position: relative; overflow: hidden; transition: width 900ms cubic-bezier(.34,1.45,.5,1) }
  html:not(.reduz) [data-liquid]::after { content: ""; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 0 30%, rgba(255,255,255,.45) 45%, transparent 60% 100%); background-size: 220% 100%; animation: e-flow 2.6s linear infinite }
  html:not(.reduz) [data-liquid]::before { content: ""; position: absolute; left: 0; right: 0; top: 2px; height: 3px; border-radius: 3px; background: rgba(255,255,255,.35) }
  html:not(.reduz) [data-levelup] { animation: e-splat 720ms cubic-bezier(.25,1.6,.45,1) both, e-out 420ms 2.75s ease-in forwards }
  html:not(.reduz) [data-lvnum] { animation: e-boing 600ms 380ms cubic-bezier(.3,1.8,.5,1) both }
html.reduz [data-levelup] { animation: e-out 300ms 2.8s forwards }
html:not(.reduz) [data-drift="0"] { animation: e-drift-a 46s ease-in-out infinite alternate }
html:not(.reduz) [data-drift="1"] { animation: e-drift-b 58s ease-in-out infinite alternate }
html:not(.reduz) [data-drift="2"] { animation: e-drift-b 38s ease-in-out infinite alternate-reverse }
html:not(.reduz) [data-drift="3"] { animation: e-drift-a 52s ease-in-out infinite alternate-reverse }
html:not(.reduz) [data-drift="4"] { animation: e-drift-a 34s ease-in-out infinite alternate }
@keyframes e-drift-a { 0% { transform: translate(0,0) rotate(0) scale(1) } 50% { transform: translate(-40px,30px) rotate(12deg) scale(1.08) } 100% { transform: translate(20px,60px) rotate(-6deg) scale(.96) } }
@keyframes e-drift-b { 0% { transform: translate(0,0) rotate(0) scale(1) } 50% { transform: translate(50px,-30px) rotate(-10deg) scale(.94) } 100% { transform: translate(10px,-60px) rotate(8deg) scale(1.06) } }
/* 3.5: troca de aba com tinta, pílula do menu que escorre, gota que vira mancha */
html.revela:not(.reduz) [data-page] { animation: e-revela 520ms cubic-bezier(.3,.75,.2,1) both !important }
html.revela:not(.reduz) [data-page] [data-card] { animation: none }
html:not(.reduz) [data-navpill] { transition: transform 460ms cubic-bezier(.34,1.45,.5,1), height 300ms ease-out }
html:not(.reduz) [data-goo] { animation: e-goo 520ms cubic-bezier(.3,1.5,.5,1) }
html:not(.reduz) [data-tabblob] { animation: e-goo 520ms cubic-bezier(.3,1.6,.5,1) }
@keyframes e-revela { 0% { clip-path: circle(0px at var(--ox, 50%) var(--oy, 0px)); opacity: .6 } 30% { opacity: 1 } 100% { clip-path: circle(160vmax at var(--ox, 50%) var(--oy, 0px)) } }
@keyframes e-goo { 0% { transform: scale(.55, 1.25) } 40% { transform: scale(1.12, .86) } 70% { transform: scale(.97, 1.04) } 100% { transform: none } }
/* 3.6: missões no canto (painel com mola) */
[data-missoes-painel] * { scrollbar-width: thin; scrollbar-color: rgba(128,120,135,.35) transparent }
[data-missoes-painel] *::-webkit-scrollbar { width: 6px } [data-missoes-painel] *::-webkit-scrollbar-thumb { background: rgba(128,120,135,.35); border-radius: 3px }
html:not(.reduz) [data-missoes-painel="aberto"] { transform-origin: 100% 100%; animation: e-mola 560ms cubic-bezier(.34,1.56,.64,1) both }
html:not(.reduz) [data-missoes-painel="saindo"] { transform-origin: 100% 100%; animation: e-mola-sai 170ms cubic-bezier(.5,0,.75,0) both }
html:not(.reduz) [data-missoes-painel="aberto"] [data-mrow] { animation: e-mrow 460ms cubic-bezier(.3,1.45,.5,1) both }
html:not(.reduz) [data-missoes-painel="aberto"] [data-mrow="0"] { animation-delay: 110ms }
html:not(.reduz) [data-missoes-painel="aberto"] [data-mrow="1"] { animation-delay: 155ms }
html:not(.reduz) [data-missoes-painel="aberto"] [data-mrow="2"] { animation-delay: 200ms }
html:not(.reduz) [data-missoes-painel="aberto"] [data-mrow="3"] { animation-delay: 245ms }
html:not(.reduz) [data-missoes-painel="aberto"] [data-mrow="4"] { animation-delay: 290ms }
html:not(.reduz) [data-missoes-painel="aberto"] [data-mrow="5"] { animation-delay: 335ms }
html:not(.reduz) [data-missoes-painel="aberto"] [data-mrow="6"] { animation-delay: 380ms }
html:not(.reduz) [data-missoes-painel="aberto"] [data-mrow="7"] { animation-delay: 425ms }
html:not(.reduz) [data-missoes-painel="aberto"] [data-mrow="8"] { animation-delay: 470ms }
html:not(.reduz) [data-missoes-painel="aberto"] [data-mrow="9"] { animation-delay: 515ms }
html:not(.reduz) [data-missoes-botao] { animation: e-respira 3.6s ease-in-out infinite }
html:not(.reduz) [data-missoes-botao]:hover, html:not(.reduz) [data-missoes-botao][aria-expanded="true"] { animation: none }
html:not(.reduz) [data-missoes-blob] { transition: transform 380ms cubic-bezier(.34,1.8,.5,1) }
html:not(.reduz) [data-missoes-blob="on"] { transform: scale(1.12) rotate(-14deg) }
html:not(.reduz) [data-missoes-badge] { animation: e-pop 420ms cubic-bezier(.3,1.8,.5,1) both }
@keyframes e-mola { 0% { transform: translate(26px, 34px) scale(.2); opacity: 0; border-radius: 80px } 45% { opacity: 1 } 58% { transform: scale(1.045); border-radius: 26px } 78% { transform: scale(.985) } 100% { transform: none } }
@keyframes e-mola-sai { to { transform: translate(18px, 26px) scale(.55); opacity: 0 } }
@keyframes e-mrow { from { opacity: 0; transform: translateX(22px) scale(.96) } }
@keyframes e-respira { 0%, 100% { transform: translateY(0) } 50% { transform: translateY(-4px) } }
@keyframes e-flow { from { background-position: 120% 0 } to { background-position: -120% 0 } }
@keyframes e-splat { 0% { opacity: 0; transform: scale(.2) rotate(-25deg) } 55% { opacity: 1; transform: scale(1.12) rotate(4deg) } 100% { transform: scale(1) rotate(0) } }
@keyframes e-out { to { opacity: 0; transform: scale(.85) } }
@keyframes e-boing { 0% { transform: scale(1) } 30% { transform: scale(1.14, .9) } 55% { transform: scale(.94, 1.06) } 75% { transform: scale(1.03, .98) } 100% { transform: scale(1) } }
@keyframes e-ring { from { opacity: .9; transform: scale(.8) } to { opacity: 0; transform: scale(1.9) } }
@keyframes e-draw { to { stroke-dashoffset: 0 } }
@keyframes e-sheet { from { opacity: 0; transform: translateY(28px) scale(.94) } 60% { opacity: 1 } }
@keyframes e-toast { from { opacity: 0; transform: translateY(24px) scale(.85) } }
@keyframes e-hop { 0% { transform: translateY(0) } 35% { transform: translateY(-5px) scale(1.12) } 70% { transform: translateY(1px) scale(.96) } 100% { transform: none } }
@keyframes e-gulp { 0% { transform: scale(1) } 35% { transform: scale(1.45) rotate(-8deg) } 65% { transform: scale(.9) rotate(4deg) } 100% { transform: none } }
@keyframes e-rise { from { opacity: 0; transform: translateY(10px) scale(.96) } }
@keyframes e-sheen { from { background-position: 150% 0 } to { background-position: -50% 0 } }
`
