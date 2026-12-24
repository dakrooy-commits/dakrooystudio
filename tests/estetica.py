"""3.5: personalização e animações (navegador). Uso: python tests/estetica.py URL pasta"""
import sys, re, time
from playwright.sync_api import sync_playwright, expect
URL, OUT = sys.argv[1], sys.argv[2]
T = '2026-12-01T12:00:00.000Z'
P = lambda id, title, **k: dict(dict(id=id, title=title, format='', stage='fazendo', notes='', links=[], tema='', createdAt=T, updatedAt=T), **k)
data = dict(version=2, rev=1, posts=[P('L', 'Vídeo do setup', format='longo', steps={'roteiro': True})],
            settings=dict(channel='Canal do Jota', onboarded=True, goalShort=3, goalLongo=1, formats='ambos', days=[0, 1, 2, 3, 4, 5, 6], timezone='America/Sao_Paulo', theme='claro', reduceMotion=False, game=False),
            youtube=dict(daily=[]), ui={})
with sync_playwright() as p:
    b = p.chromium.launch()
    cx = b.new_context(viewport={'width': 1440, 'height': 900}, timezone_id='America/Sao_Paulo', locale='pt-BR')
    g = cx.new_page(); errs = []; g.set_default_timeout(6000)
    g.on('pageerror', lambda e: errs.append('ERRO ' + str(e)[:300]))
    btn = lambda n, **k: g.get_by_role('button', name=n, **k)
    shot = lambda n: g.screenshot(path=f'{OUT}/{n}.png'); ok = lambda s: print('ok  ', s, flush=True)
    css = lambda v: g.evaluate(f"getComputedStyle(document.documentElement).getPropertyValue('{v}').trim()")
    saved = lambda: (g.wait_for_timeout(700), g.evaluate("() => new Promise(ok => { const r = indexedDB.open('estudio', 1); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('dados'); q.onsuccess = () => ok(JSON.parse(q.result).settings) } })"))[1]
    try:
        g.goto(URL)
        assert g.locator('#abertura').count() == 1; ok('tela de abertura aparece antes do app')
        g.evaluate("d => new Promise(ok => { const r = indexedDB.open('estudio', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(JSON.stringify(d), 'dados'); t.oncomplete = ok } })", data)
        g.reload(); expect(g.locator('#abertura')).to_have_count(0, timeout=5000); ok('e some sozinha quando o app fica pronto')
        # cor livre
        g.keyboard.press('Control+6'); g.get_by_role('radio', name='Sua cor').click()
        g.get_by_label('Código da cor').fill('#E0B000'); btn('Usar esta cor').click(); g.wait_for_timeout(700)
        assert css('--accent') == '#E0B000', css('--accent'); assert saved()['accent'] == '#E0B000'
        expect(g.get_by_role('radio', name='Sua cor')).to_have_attribute('aria-checked', 'true')
        assert g.evaluate("document.querySelector('link[rel=icon]').href.startsWith('data:image/png')"); ok('cor livre: aplica, salva e o ícone da aba muda junto')
        g.get_by_label('Código da cor').fill('xyz'); btn('Usar esta cor').click(); expect(g.get_by_text('Use o formato #RRGGBB', exact=False)).to_be_visible(); ok('código inválido avisa')
        g.get_by_label('Código da cor').fill('#FAFAFA'); btn('Usar esta cor').click(); g.wait_for_timeout(700)
        assert css('--accent') not in ('#FAFAFA', ''), css('--accent'); expect(g.get_by_text('o programa ajusta um pouquinho o tom', exact=False)).to_be_visible()
        ok('cor quase branca é escurecida o bastante para aparecer')
        g.get_by_role('radio', name='Azul').click(); g.wait_for_timeout(500); assert css('--accent') == '#3D8BFF'
        assert g.evaluate("document.querySelector('link[rel=icon]').href.startsWith('data:image/png')")
        g.get_by_role('radio', name='Rosa').click(); g.wait_for_timeout(500)
        assert not g.evaluate("document.querySelector('link[rel=icon]').href.startsWith('data:')"); ok('rosa volta ao ícone original')
        # meia-noite
        btn('Meia-noite').click(); g.wait_for_timeout(300)
        bg = g.evaluate("getComputedStyle(document.body).backgroundColor"); assert bg == 'rgb(0, 0, 0)', bg; assert saved()['theme'] == 'meianoite', saved()['theme']
        ok('tema meia-noite: fundo preto')
        # fundo
        btn('Gotas de tinta').click(); g.wait_for_timeout(300)
        assert g.locator('[data-backdrop="gotas"]').count() == 1 and g.locator('[data-drift]').count() == 0
        btn('Bolhas que flutuam').click(); g.wait_for_timeout(300)
        assert g.locator('[data-drift]').count() == 5; assert g.evaluate("getComputedStyle(document.querySelector('[data-drift]')).animationName").startswith('e-drift')
        g.keyboard.press('Control+1'); g.wait_for_timeout(700); shot('e1-meianoite-bolhas')
        ok('fundo: gotas paradas e bolhas que flutuam')
        # compacto
        h0 = btn('Nova ideia').first.bounding_box()['height']
        g.keyboard.press('Control+6'); btn('Compacto').click(); g.wait_for_timeout(400); assert saved()['density'] == 'compacta'
        g.keyboard.press('Control+1'); g.wait_for_timeout(400)
        page_gap = g.evaluate("getComputedStyle(document.querySelector('[data-page] > div')).rowGap")
        assert page_gap == '14px', page_gap; shot('e2-compacto'); ok(f'compacto: menos espaço entre os blocos ({page_gap})')
        # troca de aba com tinta
        g.get_by_role('link', name='Ideias', exact=True).click()
        assert g.evaluate("document.documentElement.classList.contains('revela')")
        assert g.evaluate("getComputedStyle(document.querySelector('[data-page]')).animationName") == 'e-revela'
        g.wait_for_timeout(800); assert not g.evaluate("document.documentElement.classList.contains('revela')")
        ok('trocar de aba: a tela nova se revela num círculo de tinta a partir do toque')
        expect(g.locator('[data-navpill]')).to_have_count(1); ok('pílula do menu escorrega até o item atual')
        # passo concluído vira gota
        g.get_by_role('link', name='Postagens', exact=True).click(); g.wait_for_timeout(500); btn('Abrir Vídeo do setup').first.click()
        g.get_by_role('checkbox', name=re.compile('Grava')).click(); g.wait_for_timeout(40)
        n = g.evaluate("[...document.querySelectorAll('body > div[aria-hidden] span')].filter(s => s.style.opacity === '0.22' || s.style.borderRadius === '14px').length")
        assert n >= 1, n; g.wait_for_timeout(2800)
        left = g.evaluate("[...document.querySelectorAll('body > div[aria-hidden] span')].map(s => s.style.cssText.slice(0, 90))"); assert not left, left
        ok('passo concluído: a linha se dobra numa gota que cai e respinga')
        g.keyboard.press('Escape')
        # animações reduzidas
        g.keyboard.press('Control+6'); btn('Reduzidas').click(); g.wait_for_timeout(300)
        assert g.evaluate("document.documentElement.classList.contains('reduz')"); expect(g.get_by_text('Com as animações reduzidas, as bolhas ficam paradas.')).to_be_visible()
        assert g.evaluate("getComputedStyle(document.querySelector('[data-drift]')).animationName") == 'none'
        g.get_by_role('link', name='Hoje', exact=True).click(); assert not g.evaluate("document.documentElement.classList.contains('revela')")
        ok('reduzidas: bolhas param e a troca de aba não anima')
        # "Todas" vence a preferência do sistema
        g.emulate_media(reduced_motion='reduce'); g.keyboard.press('Control+6'); btn('Seguir o sistema').click(); g.wait_for_timeout(300)
        assert g.evaluate("document.documentElement.classList.contains('reduz')")
        btn('Todas').click(); g.wait_for_timeout(300); assert not g.evaluate("document.documentElement.classList.contains('reduz')")
        ok('seguir o sistema respeita "menos movimento"; "Todas" liga mesmo assim')
        g.keyboard.press('Control+6'); g.get_by_text('Aparência').scroll_into_view_if_needed(); shot('e3-aparencia')
        print('erros', errs); assert not errs
    except Exception:
        shot('e-falha'); print('erros', errs); raise
    finally:
        b.close()
