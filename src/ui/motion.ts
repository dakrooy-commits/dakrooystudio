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
@media (prefers-reduced-motion: no-preference) {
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
}
@media (prefers-reduced-motion: no-preference) {
  html:not(.reduz) [data-confetti] [data-bit] { animation: e-cai 1.3s cubic-bezier(.2,.6,.4,1) forwards }
  html:not(.reduz) [data-confetti] [data-bit="1"] { animation-duration: 1.1s; animation-delay: 60ms }
  html:not(.reduz) [data-confetti] [data-bit="2"] { animation-duration: 1.45s; animation-delay: 120ms }
  html:not(.reduz) [data-confetti] [data-bit="3"] { animation-duration: 1.2s; animation-delay: 30ms }
  html:not(.reduz) [data-bar] { transition: width 400ms cubic-bezier(.2,.8,.2,1) }
}
html.reduz [data-confetti] { display: none }
@media (prefers-reduced-motion: reduce) { [data-confetti] { display: none } }
@keyframes e-cai { 0% { opacity: 1; transform: translateY(0) rotate(0) } 100% { opacity: 0; transform: translateY(160px) rotate(260deg) } }
@keyframes e-in { from { opacity: 0; transform: translateY(8px) } }
@keyframes e-up { from { opacity: 0; transform: translateY(12px) scale(.985) } }
@keyframes e-fade { from { opacity: 0 } }
@keyframes e-pulse { 0% { transform: scale(1) } 40% { transform: scale(1.025); box-shadow: 0 0 0 3px #FB3C79 } 100% { transform: scale(1) } }
@keyframes e-pop { 0% { transform: scale(.6) } 60% { transform: scale(1.25) } 100% { transform: scale(1) } }
@keyframes e-spin { to { transform: rotate(-360deg) } }
[data-over="true"] { outline: 2px dashed #FB3C79; outline-offset: -2px }
.e-origem { opacity: .35 }
.e-fantasma { position: fixed; top: -2000px; left: 0; transform: rotate(2deg); box-shadow: 0 14px 30px rgba(28,24,31,.22); border-radius: 16px; pointer-events: none }
`
