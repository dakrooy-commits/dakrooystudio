"""3.4.1: cor de destaque e nome OrchidStudio (navegador). Uso: python tests/cores.py URL pasta"""
import sys, json
from playwright.sync_api import sync_playwright, expect
URL, OUT = sys.argv[1], sys.argv[2]
T = '2026-12-01T12:00:00.000Z'
data = dict(version=2, rev=1, posts=[dict(id='L', title='As skins mais caras', format='longo', stage='fazendo', notes='', links=[], tema='', createdAt=T, updatedAt=T, steps={'roteiro': True})],
            settings=dict(channel='dakrooy', onboarded=True, goalShort=3, goalLongo=1, formats='ambos', days=[0, 1, 2, 3, 4, 5, 6], timezone='America/Sao_Paulo', theme='claro', reduceMotion=False), youtube=dict(daily=[]), ui={})
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    g = b.new_page(viewport={'width': 1440, 'height': 900}); errs = []; g.set_default_timeout(6000)
    g.on('pageerror', lambda e: errs.append('ERRO ' + str(e)[:300]))
    shot = lambda n: g.screenshot(path=f'{OUT}/{n}.png'); ok = lambda s: print('ok  ', s, flush=True)
    kv = lambda k: g.evaluate("k => new Promise(ok => { const r = indexedDB.open('estudio', 1); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result ?? null) } })", k)
    accent = lambda: g.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()")
    try:
        g.goto(URL); g.evaluate("d => new Promise(ok => { const r = indexedDB.open('estudio', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(JSON.stringify(d), 'dados'); t.oncomplete = ok } })", data)
        g.reload(); g.wait_for_timeout(600)
        assert g.title() == 'OrchidStudio', g.title(); assert accent() == '#FB3C79', accent(); ok('nome OrchidStudio e rosa como padrão')
        g.keyboard.press('Control+6'); g.wait_for_timeout(300)
        rosa = g.get_by_role('radio', name='Rosa'); expect(rosa).to_have_attribute('aria-checked', 'true')
        g.get_by_role('radio', name='Azul').click(); g.wait_for_timeout(800)
        assert accent() == '#3D8BFF', accent(); expect(g.get_by_role('radio', name='Azul')).to_have_attribute('aria-checked', 'true')
        assert json.loads(kv('dados'))['settings']['accent'] == 'azul'; shot('k1-ajustes-azul'); ok('escolher Azul muda o destaque e fica salvo')
        g.keyboard.press('Control+1'); g.wait_for_timeout(600); shot('k2-hoje-azul')
        bg = g.evaluate("[...document.querySelectorAll('div')].map(e => getComputedStyle(e).backgroundColor).filter(c => c === 'rgb(61, 139, 255)').length")
        assert bg > 0, 'nenhum elemento azul em Hoje'; ok('Hoje redesenha na cor escolhida')
        g.reload(); g.wait_for_timeout(800); assert accent() == '#3D8BFF', accent(); ok('a cor continua depois de abrir de novo')
        for name, file in [('Orquídea', 'k3-orquidea'), ('Laranja', 'k4-laranja')]:
            g.keyboard.press('Control+6'); g.get_by_role('radio', name=name).click(); g.wait_for_timeout(500); g.keyboard.press('Control+1'); g.wait_for_timeout(500); shot(file)
        g.keyboard.press('Control+6'); g.get_by_role('combobox', name='Tema').select_option('escuro') if g.get_by_role('combobox', name='Tema').count() else g.get_by_role('button', name='Escuro').click()
        g.get_by_role('radio', name='Verde').click(); g.wait_for_timeout(400); g.keyboard.press('Control+1'); g.wait_for_timeout(500); shot('k5-verde-escuro')
        print('erros', errs); assert not errs
    except Exception:
        shot('falha'); print('erros', errs); raise
