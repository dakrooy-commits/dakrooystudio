/**
 * "Suco": o que faz o app responder ao toque. Afundar o botão ao apertar, faíscas ao concluir,
 * a ideia voando até o menu, e um som para cada coisa. Tudo some com "Reduzir animações".
 * Só reage ao que você fez agora (até 1,2 s depois de um toque ou tecla): a sincronização com o
 * YouTube e o Drive fica em silêncio.
 */
import { play, unlock } from '../lib/som'
import { progress } from '../lib/familia'
import { celebrated, get, useStore } from '../store'
import { gameOn, levelOf, xpOf } from '../lib/jornada'
import { showBossDefeat, showLevelUp } from './jornada'
import { revealBadge } from './conquistas'
import { useCampaignUi } from './missoes'
import { LADDERS } from '../lib/chefes'
import { nameOf } from '../lib/chefes'
import type { BossMetric } from '../types'
import type { Data, Post } from '../types'
import { PINK, web } from '../theme'
import { useNav } from '../nav'

const COLORS = () => [PINK, '#FFB800', '#7C5CFF', '#21C08B', '#FF8A3D', '#4FB3FF']
let lastInput = 0
let lastPoint = { x: 0, y: 0 }
let undoing = 0
/** O Shell liga a classe "reduz" conforme Ajustes → Animações (que pode seguir o sistema). */
export const reduced = () => typeof document !== 'undefined' && document.documentElement.classList.contains('reduz')
const fresh = () => performance.now() - lastInput < 1200
/** Chame antes de desfazer: o que voltar não toca como coisa nova. */
export const markUndo = () => { undoing = performance.now(); play('undo') }

let layer: HTMLDivElement | undefined
function fx() {
  if (layer?.isConnected) return layer
  layer = document.createElement('div')
  layer.setAttribute('aria-hidden', 'true')
  layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden'
  document.body.appendChild(layer)
  return layer
}

/** Faíscas saindo de um ponto. */
export function burst(x = lastPoint.x, y = lastPoint.y, n = 14, power = 1, colors = COLORS()) {
  if (!web || reduced()) return
  const l = fx()
  for (let i = 0; i < n; i++) {
    const s = document.createElement('span')
    const size = 4 + Math.random() * 6 * power
    const round = Math.random() > 0.4
    s.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${round ? size : size * 0.45}px;border-radius:${round ? '50%' : '2px'};background:${colors[i % colors.length]};will-change:transform,opacity`
    l.appendChild(s)
    const ang = (Math.PI * 2 * i) / n + Math.random() * 0.6
    const dist = (36 + Math.random() * 46) * power
    const dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist
    const a = s.animate([
      { transform: 'translate(-50%,-50%) scale(.4) rotate(0)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1) rotate(${Math.random() * 300}deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(calc(-50% + ${dx * 1.15}px), calc(-50% + ${dy * 1.15 + 34 * power}px)) scale(.6) rotate(${Math.random() * 500}deg)`, opacity: 0 },
    ], { duration: 650 + Math.random() * 350, easing: 'cubic-bezier(.15,.7,.3,1)' })
    a.onfinish = () => s.remove()
  }
}
/** Chuva de confete na tela toda (meta da semana). */
export function rain(n = 70) {
  if (!web || reduced()) return
  const l = fx()
  for (let i = 0; i < n; i++) {
    const s = document.createElement('span')
    const w = 6 + Math.random() * 6
    s.style.cssText = `position:absolute;left:${Math.random() * 100}%;top:-20px;width:${w}px;height:${w * 0.5}px;border-radius:2px;background:${COLORS()[i % 6]}`
    l.appendChild(s)
    const sway = (Math.random() * 2 - 1) * 120
    s.animate([
      { transform: 'translate(0,0) rotate(0)', opacity: 1 },
      { transform: `translate(${sway}px, ${innerHeight + 40}px) rotate(${720 + Math.random() * 720}deg)`, opacity: 0.9 },
    ], { duration: 1600 + Math.random() * 1400, delay: Math.random() * 500, easing: 'cubic-bezier(.25,.4,.5,1)', fill: 'backwards' }).onfinish = () => s.remove()
  }
}
/** Anel que se expande (confirmação discreta). */
export function ring(x = lastPoint.x, y = lastPoint.y, color = PINK) {
  if (!web || reduced()) return
  const s = document.createElement('span')
  s.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:20px;height:20px;border-radius:50%;border:3px solid ${color}`
  fx().appendChild(s)
  s.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0.9 }, { transform: 'translate(-50%,-50%) scale(3)', opacity: 0 }], { duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => s.remove()
}
/**
 * Gota de tinta que voa do toque até um item do menu (ou até o avatar da jornada).
 * A ponta da gota fica para trás, virada contra o movimento; ao chegar, respinga e o item pula.
 */
export function flyTo(nav: string, from?: { x: number; y: number }) {
  if (!web || reduced()) return
  const target = [...document.querySelectorAll<HTMLElement>(`[data-nav="${nav}"]`)].find((x) => x.offsetParent)
  if (!target) return
  const r = target.getBoundingClientRect()
  const p0 = from ?? (lastPoint.x || lastPoint.y ? lastPoint : { x: innerWidth / 2, y: innerHeight / 2 })
  const tx = nav === 'jornada' ? r.left + r.width / 2 : r.left + 28, ty = r.top + r.height / 2
  const mx = (p0.x + tx) / 2, my = Math.min(p0.y, ty) - 90
  // A ponta do quadrado com cantos 50% 0 50% 50% aponta para cima e para a direita (-45°).
  const tail = (ax: number, ay: number, bx: number, by: number) => (Math.atan2(by - ay, bx - ax) * 180) / Math.PI + 225
  const s = document.createElement('span')
  s.style.cssText = `position:absolute;left:0;top:0;width:16px;height:16px;border-radius:50% 0 50% 50%;background:${PINK};box-shadow:0 2px 0 rgba(0,0,0,.12) inset`
  fx().appendChild(s)
  const at = (x: number, y: number, a: number, k: number) => `translate(${x - 8}px,${y - 8}px) rotate(${a}deg) scale(${k})`
  const a1 = tail(p0.x, p0.y, mx, my), a2 = tail(mx, my, tx, ty)
  const a = s.animate([
    { transform: at(p0.x, p0.y, a1, 0.5) },
    { transform: at((p0.x + mx) / 2, (p0.y + my) / 2 - 20, a1, 1.15), offset: 0.28 },
    { transform: at(mx, my, (a1 + a2) / 2, 1.05), offset: 0.5 },
    { transform: at(tx, ty, a2, 0.55) },
  ], { duration: 600, easing: 'cubic-bezier(.45,0,.25,1)' })
  a.onfinish = () => {
    s.remove()
    target.removeAttribute('data-bump'); void target.offsetWidth; target.setAttribute('data-bump', '1')
    setTimeout(() => target.removeAttribute('data-bump'), 600)
    splash(tx, ty)
  }
}
/** Respingo: gotinhas que saem para os lados e caem. */
function splash(x: number, y: number) {
  burst(x, y, 7, 0.55, [PINK])
  ring(x, y)
}
/**
 * Passo concluído: a linha (ou o cartão) "se dobra" numa gota no ponto do toque.
 * Com o modo jogo, a gota segue para a barra de XP; sem ele, cai e respinga ali mesmo.
 * É uma cópia por cima: o cartão de verdade não se mexe.
 */
export function foldDrop(toJourney: boolean) {
  if (!web || reduced()) return
  const p = { ...lastPoint }
  const hit = document.elementFromPoint(p.x, p.y) as HTMLElement | null
  const el = hit?.closest<HTMLElement>('[role="checkbox"]')?.parentElement ?? hit?.closest<HTMLElement>('[data-card]')
  if (!el) return
  const r = el.getBoundingClientRect()
  if (r.width < 20 || r.height < 10) return
  const g = document.createElement('span')
  g.style.cssText = `position:absolute;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:14px;background:${PINK};opacity:.22;transform-origin:${p.x - r.left}px ${p.y - r.top}px`
  fx().appendChild(g)
  const sx = 18 / r.width, sy = 18 / r.height
  g.animate([
    { transform: 'scale(1,1)', borderRadius: '14px', opacity: 0.22 },
    { transform: `scale(${Math.min(1, sx * 4)},${Math.max(sy, 0.5)})`, opacity: 0.4, offset: 0.45 },
    { transform: `scale(${sx},${sy})`, borderRadius: `${Math.max(r.width, r.height)}px`, opacity: 1 },
  ], { duration: 280, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' }).onfinish = () => {
    g.remove()
    if (toJourney) return // a gota que voa para a jornada sai do floatXp, do mesmo ponto
    const d = document.createElement('span')
    d.style.cssText = `position:absolute;left:${p.x - 8}px;top:${p.y - 8}px;width:16px;height:16px;border-radius:50% 0 50% 50%;background:${PINK};transform:rotate(-45deg)`
    fx().appendChild(d)
    d.animate([{ transform: 'translateY(0) rotate(-45deg) scale(1)' }, { transform: 'translateY(26px) rotate(-45deg) scale(.7)', opacity: 0.9 }], { duration: 260, easing: 'cubic-bezier(.5,0,.9,.6)' }).onfinish = () => { d.remove(); splash(p.x, p.y + 30) }
  }
}

/** "+150 XP" subindo do toque, e uma bolinha que voa até o avatar da jornada. */
export function floatXp(n: number) {
  if (!web) return
  setTimeout(() => play('xp'), 140)
  if (reduced()) return
  const s = document.createElement('span')
  s.textContent = `+${n} XP`
  s.style.cssText = `position:absolute;left:${lastPoint.x}px;top:${lastPoint.y}px;padding:4px 10px;border-radius:999px;background:#2B282F;color:${PINK};font:800 18px 'BarlowCondensed_800ExtraBold',sans-serif;letter-spacing:.5px;white-space:nowrap;box-shadow:0 0 0 2px ${PINK}`
  fx().appendChild(s)
  s.animate([
    { transform: 'translate(-50%,-30%) scale(.5)', opacity: 0 },
    { transform: 'translate(-50%,-120%) scale(1.15)', opacity: 1, offset: 0.25 },
    { transform: 'translate(-50%,-150%) scale(1)', opacity: 1, offset: 0.7 },
    { transform: 'translate(-50%,-210%) scale(.9)', opacity: 0 },
  ], { duration: 1100, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => s.remove()
  const from = { ...lastPoint }
  setTimeout(() => flyTo('jornada', from), 250)
}
let levelTimer: ReturnType<typeof setTimeout> | undefined
/** Ganhou XP? Mostra; passou de nível? Comemora uma vez (e registra, para o outro aparelho não repetir). */
function journey(prev: Data, next: Data) {
  if (prev.journey === next.journey || !gameOn(next)) return
  const a = xpOf(prev.journey), b = xpOf(next.journey)
  if (b > a && fresh() && next.journey.introAt) floatXp(b - a)
  const pj = prev.journey, nj = next.journey
  const lvUp = levelOf(b).level > (nj.level ?? 1)
  if (nj.introAt) {
    // Conquistas novas (não as reconhecidas do histórico): cartão no canto, uma de cada vez.
    for (const [id, u] of Object.entries(nj.badges)) if (!u.hist && !pj.badges?.[id]) revealBadge(id)
    // Chefão derrotado: festa grande (depois de um eventual subir de nível).
    const beaten = Object.entries(nj.defeated).filter(([k, u]) => !u.hist && !pj.defeated?.[k])
    beaten.forEach(([k], i) => setTimeout(() => {
      const m = k.split(':')[0]
      showBossDefeat(nameOf(next, k), m === 'custom' ? PINK : LADDERS[m as BossMetric]?.color ?? PINK)
    }, 900 + i * 3800 + (lvUp ? 3400 : 0)))
    // Campanha concluída agora: abre a tela de resultados.
    for (const e of Object.values(nj.events)) {
      const o = pj.events[e.id]
      if (e.kind === 'campanha' && !e.off && !e.hist && e.xp > 0 && (!o || o.off)) setTimeout(() => useCampaignUi.setState({ id: e.ref }), 1400 + (lvUp ? 3000 : 0) + beaten.length * 3800)
    }
  }
  const lv = levelOf(b).level
  if (lv > (next.journey.level ?? 1) && next.journey.introAt) {
    clearTimeout(levelTimer)
    levelTimer = setTimeout(() => { celebrated(lv); showLevelUp(lv) }, 650)
  }
}

/** Reage ao que mudou nos dados por causa de um toque seu. */
function watch(prev: Data, next: Data) {
  journey(prev, next)
  if (!fresh() || prev.posts === next.posts) return
  if (performance.now() - undoing < 600) return
  const before = new Map(prev.posts.map((p) => [p.id, p]))
  const now = new Map(next.posts.map((p) => [p.id, p]))
  const added = next.posts.filter((p) => !before.has(p.id))
  const removed = prev.posts.filter((p) => !now.has(p.id))
  if (added.length && added.length <= 3) {
    const p = added[0]
    play('pop'); ring()
    flyTo(p.stage === 'ideia' ? 'ideias' : 'postagens')
    return
  }
  if (removed.length && !added.length) { play('delete'); return }
  for (const p of next.posts) {
    const o = before.get(p.id)
    if (!o || o === p) continue
    if (o.stage !== p.stage) {
      if (p.stage === 'publicado') { play('publicado'); burst(undefined, undefined, 22, 1.3) }
      else play('move')
      return
    }
    const done = (x: Post) => Object.values(x.steps ?? {}).filter(Boolean).length
    if (done(p) !== done(o) || !!p.ready !== !!o.ready) {
      const up = done(p) > done(o) || (!!p.ready && !o.ready)
      const pr = progress(p)
      const ratio = p.ready ? 1 : pr?.total ? pr.done / pr.total : 0
      if (up) {
        play('check', ratio)
        if (ratio >= 1 || p.ready) burst(undefined, undefined, 18, 1)
        else foldDrop(gameOn(next) && !!next.journey.introAt && xpOf(next.journey) > xpOf(prev.journey))
      }
      else play('uncheck')
      return
    }
    if (!!o.pinned !== !!p.pinned) { play('pin'); if (p.pinned) ring(); return }
  }
}

let revealTimer: ReturnType<typeof setTimeout> | undefined
/**
 * Troca de aba: a tela nova aparece de dentro de uma mancha de tinta que cresce a partir do toque.
 * Mede a tela atual (a nova ocupa o mesmo lugar) antes de o React trocar.
 */
function reveal() {
  if (!web) return
  if (reduced()) { document.documentElement.classList.remove('revela'); return }
  const page = [...document.querySelectorAll<HTMLElement>('[data-page]')].find((x) => x.offsetParent)
  const h = document.documentElement
  if (!page || !fresh()) { h.classList.remove('revela'); return }
  const r = page.getBoundingClientRect()
  h.style.setProperty('--ox', `${Math.round(lastPoint.x - r.left)}px`)
  h.style.setProperty('--oy', `${Math.round(lastPoint.y - r.top)}px`)
  h.classList.remove('revela'); void h.offsetWidth; h.classList.add('revela')
  clearTimeout(revealTimer)
  revealTimer = setTimeout(() => h.classList.remove('revela'), 700)
}

let installed = false
export function installJuice() {
  if (!web || installed || typeof document === 'undefined') return
  installed = true
  const PRESSABLE = '[role="button"],[role="link"],[role="switch"],[role="checkbox"],[role="tab"],[role="menuitem"]'
  let pressed: HTMLElement | null = null
  const release = () => { pressed?.removeAttribute('data-press'); pressed = null }
  document.addEventListener('pointerdown', (e) => {
    lastInput = performance.now(); lastPoint = { x: e.clientX, y: e.clientY }
    unlock()
    const el = (e.target as HTMLElement).closest<HTMLElement>(PRESSABLE)
    if (!el || el.getAttribute('aria-disabled') === 'true') return
    pressed = el
    // Afunda uns 5 px no total, seja botão pequeno ou cartão largo.
    const w = el.offsetWidth || 40
    el.style.setProperty('--sq', String(Math.min(0.985, Math.max(0.9, 1 - 6 / w))))
    el.setAttribute('data-press', '1')
    if (get().settings.taps !== false) play('tap')
    if (e.pointerType === 'touch') navigator.vibrate?.(6)
  }, true)
  document.addEventListener('pointerup', release, true)
  document.addEventListener('pointercancel', release, true)
  document.addEventListener('dragstart', () => { release(); play('lift') }, true)
  document.addEventListener('drop', () => play('drop'), true)
  document.addEventListener('keydown', (e) => {
    lastInput = performance.now()
    // Teclado: faíscas e voo saem do elemento em foco.
    const a = document.activeElement as HTMLElement | null
    if (a && a !== document.body) { const r = a.getBoundingClientRect(); lastPoint = { x: r.left + Math.min(r.width / 2, 40), y: r.top + r.height / 2 } }
  }, true)
  // Alternar e marcar: som próprio na hora do clique.
  document.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[role="switch"]')
    if (el) play(el.getAttribute('aria-checked') === 'true' ? 'toggleOff' : 'toggleOn')
    // Marca o que acabou de ser tocado: o CSS só faz o estalo nele, não em tudo que já estava marcado.
    const j = (e.target as HTMLElement).closest<HTMLElement>('[aria-pressed],[aria-checked]')
    if (j) { j.setAttribute('data-just', '1'); setTimeout(() => j.removeAttribute('data-just'), 700) }
  }, true)
  useStore.subscribe((s, p) => { if (s.d !== p.d) watch(p.d, s.d) })
  useNav.subscribe((s, p) => { if (s.at !== p.at) reveal() })
}
