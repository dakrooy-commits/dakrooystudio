/** Some com a tela de abertura (scripts/abertura.mjs) quando o app está pronto. Fica no mínimo um instante, para a orquídea não piscar. */
let done = false
export function closeOpening() {
  if (done || typeof document === 'undefined') return
  done = true
  const el = document.getElementById('abertura')
  if (!el) return
  const wait = Math.max(0, 650 - performance.now())
  setTimeout(() => {
    el.classList.add('fora')
    setTimeout(() => el.remove(), 320)
  }, wait)
}
