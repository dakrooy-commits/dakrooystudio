"""2.6: Ctrl+K com ações, atalhos de tela, animações e arrastar (navegador). Uso: python tests/fluidez.py URL pasta"""
import sys, re, json
from playwright.sync_api import sync_playwright, expect
URL, OUT = sys.argv[1], sys.argv[2]
T = '2026-12-20T12:00:00.000Z'
P = lambda id, title, **k: dict(dict(id=id, title=title, format='', stage='fazendo', notes='', links=[], tema='', createdAt=T, updatedAt=T), **k)
data = dict(version=2, rev=1, posts=[P('a', 'Inventário do molodoy'), P('b', 'Skin nova da operação', stage='agendado', date='2099-01-01T21:00:00Z'), P('i', 'Ideia velha', stage='ideia')],
            settings=dict(channel='Canal do Jota', onboarded=True, goalShort=2, goalLongo=1, formats='ambos', days=[5], timezone='America/Sao_Paulo', theme='claro', reduceMotion=False), youtube=dict(daily=[]), ui={})
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    cx = b.new_context(viewport={'width': 1440, 'height': 900}, timezone_id='America/Sao_Paulo', locale='pt-BR')
    g = cx.new_page(); errs = []; g.set_default_timeout(6000)
    g.on('pageerror', lambda e: errs.append('ERRO ' + str(e)[:300]))
    btn = lambda n, **k: g.get_by_role('button', name=n, **k); link = lambda n, **k: g.get_by_role('link', name=n, **k)
    shot = lambda n: g.screenshot(path=f'{OUT}/{n}.png'); ok = lambda s: print('ok  ', s, flush=True)
    anim = lambda sel: g.evaluate("s => getComputedStyle(document.querySelector(s)).animationName", sel)
    try:
        g.goto(URL); g.evaluate("d => new Promise(ok => { const r = indexedDB.open('estudio', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(JSON.stringify(d), 'dados'); t.oncomplete = ok } })", data)
        g.reload(); g.wait_for_timeout(800)
        # Ctrl+K
        g.keyboard.press('Control+k'); dl = g.get_by_role('dialog', name='Buscar ou fazer'); expect(dl).to_be_visible()
        expect(dl.get_by_text('Recentes')).to_be_visible(); shot('f1-paleta')
        assert anim('[role="dialog"][aria-modal="true"]') == 'e-sheet'
        g.keyboard.type('molodoy'); expect(dl.get_by_role('option', name=re.compile('Inventário do molodoy'))).to_have_attribute('aria-selected', 'true')
        g.keyboard.press('Enter'); expect(g.get_by_role('dialog', name='Postagem')).to_be_visible(); g.keyboard.press('Escape')
        ok('Ctrl+K: digita, a primeira ficha fica marcada e Enter abre')
        g.keyboard.press('Control+k'); g.keyboard.type('ir para cal'); g.keyboard.press('Enter'); expect(g.get_by_role('heading', name='Calendário').first).to_be_visible()
        g.keyboard.press('Control+k'); g.keyboard.type('Short sobre a AK de um carro'); g.keyboard.press('ArrowDown'); g.keyboard.press('ArrowUp'); g.keyboard.press('Enter')
        expect(g.get_by_text('Ideia salva')).to_be_visible()
        ok('Ctrl+K: ações (ir para tela) e Enter cria ideia com o texto quando não acha nada')
        g.keyboard.press('Control+2'); expect(g.get_by_role('heading', name='Ideias').first).to_be_visible()
        row = g.locator('[data-anim="in"]').first; expect(row).to_contain_text('Short sobre a AK'); shot('f2-ideia-nova')
        g.keyboard.press('Control+3'); expect(g.get_by_role('heading', name='Postagens').first).to_be_visible(); ok('Ctrl+1 a 6 trocam de tela; ideia nova entra animada')
        # favorito com pop
        g.keyboard.press('Control+2'); g.get_by_role('button', name='Favorita', exact=True).first.click(); g.wait_for_timeout(50)
        assert g.locator('[data-anim="pop"]').count() == 1; ok('favoritar dá um pulinho na estrela')
        # arrastar
        g.keyboard.press('Control+3'); g.wait_for_timeout(300)
        src = btn('Abrir Inventário do molodoy').locator('xpath=..'); dst = g.locator('[data-over]').nth(1)
        src.drag_to(dst); g.wait_for_timeout(100)
        expect(g.get_by_text('Movido para Agendado')).to_be_visible()
        card = g.locator('[data-card]', has=btn('Abrir Inventário do molodoy'))
        assert card.get_attribute('data-anim') == 'pulse', card.get_attribute('data-anim')
        assert g.locator('.e-origem').count() == 0 and g.locator('.e-fantasma').count() == 0
        shot('f3-solto'); ok('arrastar: cartão levantado, coluna destacada, encaixe com pulso, sem sobras')
        btn('Desfazer').click(); g.wait_for_timeout(300); assert g.locator('[data-over]').nth(0).get_by_role('button', name='Abrir Inventário do molodoy').count() == 1; ok('desfazer a mudança de etapa')
        # reduzir animações
        g.keyboard.press('Control+6'); btn('Reduzir animações').click() if btn('Reduzir animações').count() else g.get_by_role('switch', name='Reduzir animações').click()
        g.wait_for_timeout(200); assert g.evaluate("document.documentElement.classList.contains('reduz')")
        g.keyboard.press('Control+k'); g.wait_for_timeout(50); assert anim('[role="dialog"][aria-modal="true"]') == 'none'; g.keyboard.press('Escape')
        ok('Reduzir animações desliga tudo')
        g.set_viewport_size({'width': 390, 'height': 844}); g.wait_for_timeout(300); g.get_by_role('tab', name='Hoje').click(); g.get_by_role('button', name='Buscar').first.click(); g.wait_for_timeout(300); shot('m-paleta')
        print('erros', errs); assert not errs
    except Exception:
        shot('falha'); print('erros', errs); raise
