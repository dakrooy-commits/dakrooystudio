"""3.1: sons e animações (navegador). Conta os sons criados no Web Audio e as faíscas na tela. Uso: python tests/suco.py URL pasta"""
import sys, re, json, datetime
from playwright.sync_api import sync_playwright, expect
URL, OUT = sys.argv[1], sys.argv[2]
T = '2026-12-01T12:00:00.000Z'
P = lambda id, title, **k: dict(dict(id=id, title=title, format='', stage='fazendo', notes='', links=[], tema='', createdAt=T, updatedAt=T), **k)
data = dict(version=2, rev=1, posts=[
    P('L', 'Vídeo do setup', format='longo', steps={'roteiro': True, 'gravacao': True, 'edicao': True, 'thumb': True}),
    P('S', 'Short da faca', format='short'),
], settings=dict(channel='Canal do Jota', onboarded=True, goalShort=3, goalLongo=1, formats='ambos', days=[0, 1, 2, 3, 4, 5, 6], timezone='America/Sao_Paulo', theme='claro', reduceMotion=False), youtube=dict(daily=[]), ui={})
SPY = """(() => { window.__osc = 0; window.__air = 0
  const AC = window.AudioContext; const o = AC.prototype.createOscillator, b = AC.prototype.createBufferSource
  AC.prototype.createOscillator = function () { window.__osc++; return o.call(this) }
  AC.prototype.createBufferSource = function () { window.__air++; return b.call(this) } })()"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
    cx = b.new_context(viewport={'width': 1440, 'height': 900}, timezone_id='America/Sao_Paulo', locale='pt-BR')
    cx.add_init_script(SPY)
    g = cx.new_page(); errs = []; g.set_default_timeout(6000)
    g.on('pageerror', lambda e: errs.append('ERRO ' + str(e)[:300]))
    btn = lambda n, **k: g.get_by_role('button', name=n, **k)
    shot = lambda n: g.screenshot(path=f'{OUT}/{n}.png'); ok = lambda s: print('ok  ', s, flush=True)
    osc = lambda: g.evaluate('window.__osc'); air = lambda: g.evaluate('window.__air')
    bits = lambda: g.evaluate("document.querySelectorAll('body > div[aria-hidden] span').length")
    def press(loc):
        """Aperta devagar para ver o botão afundado antes de soltar."""
        loc.hover(); bb = loc.bounding_box(); g.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); g.mouse.down(); g.wait_for_timeout(120)
        sq = loc.evaluate("e => { const el = e.closest('[role]'); return [el.hasAttribute('data-press'), getComputedStyle(el).transform] }"); g.mouse.up(); return sq
    try:
        g.goto(URL); g.evaluate("d => new Promise(ok => { const r = indexedDB.open('estudio', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(JSON.stringify(d), 'dados'); t.oncomplete = ok } })", data)
        g.reload(); g.wait_for_timeout(500)
        pr, tf = press(btn('Nova ideia').first); assert pr and tf != 'none', (pr, tf); g.wait_for_timeout(80)
        assert osc() >= 1, osc(); assert air() >= 1, air()
        ok('apertar afunda o botão, faz clique e o painel abre com um sopro')
        g.get_by_label('Ideia ou link').fill('Ideia suculenta'); n0 = osc(); btn('Salvar ideia').click(); g.wait_for_timeout(250)
        assert osc() > n0 + 2, (n0, osc()); shot('s1-voo'); g.wait_for_timeout(500)
        expect(g.locator('[data-nav="ideias"][data-bump]').first).to_be_attached(); ok('ideia salva: estalo e a bolinha voa até Ideias, que pula')
        g.keyboard.press('Control+3'); g.wait_for_timeout(400); btn('Abrir Vídeo do setup').first.click()
        envio = g.get_by_role('checkbox', name=re.compile('Envio'))
        n0 = osc(); envio.click(); g.wait_for_timeout(120); shot('s2-faiscas'); assert bits() >= 10, bits(); assert osc() > n0 + 2, osc()
        assert envio.get_attribute('data-just') == '1'; ok('último passo feito: acorde subindo, faíscas e o selo estala')
        g.wait_for_timeout(1200); assert bits() == 0, bits(); ok('faíscas somem sozinhas')
        n0 = osc(); btn('Publicado', exact=True).first.click(); g.wait_for_timeout(120); shot('s3-publicado'); assert osc() >= n0 + 4 and bits() >= 15, (osc(), bits()); ok('publicado: fanfarra e explosão de confete')
        g.keyboard.press('Escape'); g.wait_for_timeout(300)
        n0 = osc(); btn('Desfazer').click() if btn('Desfazer').count() else None
        g.keyboard.press('Control+6'); g.wait_for_timeout(300)
        sw = g.get_by_role('switch', name='Clique ao tocar nos botões'); th = sw.locator('[data-thumb]')
        x0 = th.bounding_box()['x']; sw.click(); g.wait_for_timeout(500); x1 = th.bounding_box()['x']; assert x1 < x0 - 10, (x0, x1); ok('interruptor desliza com mola')
        n0 = osc(); btn('Baixo', exact=True).click(); g.wait_for_timeout(200); assert osc() > n0; ok('trocar volume toca uma amostra')
        n0 = osc(); g.keyboard.press('Control+1'); btn('Nova ideia').first.click(); g.wait_for_timeout(200); g.keyboard.press('Escape'); g.wait_for_timeout(200)
        assert osc() == n0, ('clique desligado, mas tocou', n0, osc()); ok('sem o clique dos botões, apertar fica mudo')
        g.keyboard.press('Control+6'); g.get_by_text('Reduzir animações').click(); g.wait_for_timeout(500)
        btn('Ouvir um exemplo').click(); g.wait_for_timeout(100); assert bits() == 0; ok('Reduzir animações: sem faíscas (o som continua)')
        g.get_by_role('switch', name='Efeitos sonoros').click(); g.wait_for_timeout(500); n0 = osc(); a0 = air()
        g.keyboard.press('Control+3'); btn('Abrir Short da faca').first.click(); g.wait_for_timeout(200); g.get_by_role('checkbox').first.click(); g.wait_for_timeout(200); g.keyboard.press('Escape'); g.wait_for_timeout(200)
        assert osc() == n0 and air() == a0, (n0, osc(), a0, air()); ok('efeitos sonoros desligados: silêncio total')
        print('erros', errs); assert not errs
    except Exception:
        shot('falha'); print('erros', errs); raise
