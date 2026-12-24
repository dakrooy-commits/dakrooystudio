"""3.2: Jornada do criador (navegador). XP do trabalho real, sem duplicar; subir de nível uma vez; modo jogo e produtividade. Uso: python tests/jornada.py URL pasta"""
import sys, re, json
from playwright.sync_api import sync_playwright, expect
URL, OUT = sys.argv[1], sys.argv[2]
T = '2026-12-01T12:00:00.000Z'
P = lambda id, title, **k: dict(dict(id=id, title=title, format='', stage='fazendo', notes='', links=[], tema='', createdAt=T, updatedAt=T), **k)
data = dict(version=2, rev=1, posts=[
    P('L', 'As skins mais caras', format='longo', steps={'roteiro': True}),
    P('V', 'Vídeo antigo', format='longo', stage='publicado', date=T),
], settings=dict(channel='dakrooy', onboarded=True, goalShort=3, goalLongo=2, formats='ambos', days=[0, 1, 2, 3, 4, 5, 6], timezone='America/Sao_Paulo', theme='claro', reduceMotion=False), youtube=dict(daily=[]), ui={})
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    cx = b.new_context(viewport={'width': 1440, 'height': 900}, timezone_id='America/Sao_Paulo', locale='pt-BR')
    g = cx.new_page(); errs = []; g.set_default_timeout(6000)
    g.on('pageerror', lambda e: errs.append('ERRO ' + str(e)[:300]))
    btn = lambda n, **k: g.get_by_role('button', name=n, **k)
    shot = lambda n: g.screenshot(path=f'{OUT}/{n}.png'); ok = lambda s: print('ok  ', s, flush=True)
    kv = lambda k: g.evaluate("k => new Promise(ok => { const r = indexedDB.open('estudio', 1); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result ?? null) } })", k)
    dados = lambda: json.loads(kv('dados'))
    xp = lambda: sum(e['xp'] for e in dados()['journey']['events'].values() if not e.get('off') and not e.get('hist'))
    floats = lambda: g.evaluate("[...document.querySelectorAll('body > div[aria-hidden] span')].map(s => s.textContent).filter(Boolean)")
    try:
        g.goto(URL); g.evaluate("d => new Promise(ok => { const r = indexedDB.open('estudio', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(JSON.stringify(d), 'dados'); t.oncomplete = ok } })", data)
        g.reload(); g.wait_for_timeout(600)
        expect(g.get_by_text('Sua jornada começa agora.')).to_be_visible(); expect(g.get_by_text(re.compile('O canal já tem 1 vídeo longo e 0 Shorts'))).to_be_visible(); shot('j1-intro')
        g.wait_for_timeout(500); d0 = dados(); assert d0['journey']['events']['passo:L:roteiro']['hist'] and xp() == 0, d0['journey']
        ok('primeira vez: apresenta a jornada e reconhece o que já existia, sem XP')
        btn('Começar a jornada').click(); g.wait_for_timeout(500)
        expect(g.get_by_text('Sua jornada começa agora.')).to_have_count(0); expect(g.locator('[data-missoes-botao]')).to_be_visible(); ok('começar a jornada: o cartão sai e as missões ficam no canto')
        g.keyboard.press('Control+3'); btn('Abrir As skins mais caras').first.click()
        g.get_by_role('checkbox', name=re.compile('Edição')).click(); g.wait_for_timeout(300)
        assert '+150 XP' in floats(), floats(); shot('j2-xp'); g.wait_for_timeout(700); assert xp() == 150, xp()
        ok('passo feito: +XP sobe do clique')
        g.get_by_role('checkbox', name=re.compile('Edição')).click(); g.wait_for_timeout(700); assert xp() == 0, xp()
        for _ in range(3):
            g.get_by_role('checkbox', name=re.compile('Edição')).click(); g.wait_for_timeout(150); g.get_by_role('checkbox', name=re.compile('Edição')).click(); g.wait_for_timeout(150)
        g.get_by_role('checkbox', name=re.compile('Edição')).click(); g.wait_for_timeout(800); assert xp() == 150, xp()
        ok('desmarcar corrige; marcar e desmarcar várias vezes não gera XP a mais')
        btn('Publicado', exact=True).first.click(); g.wait_for_timeout(1200)
        lv = g.locator('[data-levelup]'); expect(lv).to_be_visible(); expect(lv.get_by_text('NÍVEL')).to_be_visible(); shot('j3-nivel')
        g.wait_for_timeout(800); assert dados()['journey']['level'] >= 3, dados()['journey'].get('level'); assert xp() == 450, xp()
        btn('Fechar').first.click(); ok('publicar: +300 XP e a festa de subir de nível (sem travar a tela)')
        g.wait_for_timeout(3000); expect(lv).to_have_count(0); g.reload(); g.wait_for_timeout(1500); expect(g.locator('[data-levelup]')).to_have_count(0); ok('a festa não se repete ao abrir de novo')
        btn('Abrir a jornada do criador').first.click(); dl = g.get_by_role('dialog', name='Jornada do criador'); expect(dl).to_be_visible()
        expect(dl.get_by_text('+300', exact=True)).to_be_visible(); expect(dl.get_by_text('Edição', exact=True)).to_be_visible(); shot('j4-painel')
        dl.get_by_label('O que aprendi esta semana').fill('Títulos com número seguraram mais no começo'); dl.get_by_text('Últimos ganhos').click(); g.wait_for_timeout(800); assert xp() == 500, xp()
        ok('painel: últimos ganhos, aprendizado da semana rende XP')
        g.keyboard.press('Escape'); g.keyboard.press('Control+6'); g.get_by_role('switch', name=re.compile('Modo jogo')).click(); g.wait_for_timeout(500)
        g.keyboard.press('Control+1'); g.wait_for_timeout(400); expect(btn('Abrir a jornada do criador')).to_have_count(0)
        g.keyboard.press('Control+2'); btn('Nova ideia').first.click(); g.get_by_label('Ideia ou link').fill('Ideia sem jogo'); btn('Salvar ideia').click(); g.wait_for_timeout(800)
        assert xp() == 510, xp(); assert not any('XP' in f for f in floats()), floats(); ok('modo produtividade: sem perfil nem +XP na tela, mas o registro continua')
        g.keyboard.press('Control+6'); g.get_by_role('switch', name=re.compile('Modo jogo')).click(); g.wait_for_timeout(400)
        g.set_viewport_size({'width': 390, 'height': 844}); g.keyboard.press('Control+1'); g.wait_for_timeout(500); shot('m-jornada')
        w = g.evaluate('document.documentElement.scrollWidth'); assert w == 390, w
        print('erros', errs); assert not errs
    except Exception:
        shot('falha'); print('erros', errs); raise
