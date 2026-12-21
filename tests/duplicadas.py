"""Mesclar fichas, procurar duplicadas e confirmar vídeo do YouTube em dúvida (navegador). Uso: python tests/duplicadas.py URL pasta"""
import sys, re, json
from playwright.sync_api import sync_playwright, expect
URL, OUT = sys.argv[1], sys.argv[2]
T = '2026-12-20T12:00:00.000Z'
P = lambda id, title, **k: dict(dict(id=id, title=title, format='', stage='fazendo', notes='', links=[], tema='', createdAt=T, updatedAt=T), **k)
vid = dict(id='vx', title='As skins mais caras do CS2 (versão final)', thumb='', privacy='public', publishedAt='2026-12-19T21:00:00Z', seconds=600, views=100, likes=1, comments=0)
data = dict(version=2, posts=[
    P('a', 'Inventário do molodoy', notes='nota do PC', links=['https://a.com']),
    P('b', 'Inventário do Molodoy', notes='nota do iPhone', script='roteiro do iPhone', links=['https://b.com'], fav=True),
    P('c', 'As skins mais caras', format='longo'), P('d', 'Skins caras parte 2', format='longo'),
], settings=dict(channel='Canal do Jota', onboarded=True, goalShort=2, goalLongo=1, formats='ambos', days=[5], timezone='America/Sao_Paulo', theme='claro', reduceMotion=False),
    youtube=dict(daily=[], pending=[dict(video=vid, candidates=['c', 'd'])]), ui={})
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    cx = b.new_context(viewport={'width': 1440, 'height': 900}, timezone_id='America/Sao_Paulo', locale='pt-BR')
    g = cx.new_page(); errs = []; g.set_default_timeout(6000)
    g.on('pageerror', lambda e: errs.append('ERRO ' + str(e)[:300]))
    btn = lambda n, **k: g.get_by_role('button', name=n, **k); link = lambda n, **k: g.get_by_role('link', name=n, **k)
    shot = lambda n: g.screenshot(path=f'{OUT}/{n}.png'); ok = lambda s: print('ok  ', s, flush=True)
    kv = lambda k: g.evaluate("k => new Promise(ok => { const r = indexedDB.open('estudio', 1); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result ?? null) } })", k)
    dados = lambda: json.loads(kv('dados'))
    try:
        g.goto(URL); g.evaluate("d => new Promise(ok => { const r = indexedDB.open('estudio', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(JSON.stringify(d), 'dados'); t.oncomplete = ok } })", data)
        g.reload(); g.wait_for_timeout(800)
        for _ in range(30):
            if kv('dados-antes-2-5'): break
            g.wait_for_timeout(100)
        assert kv('dados-antes-2-5'), 'sem cópia antes da migração'; ok('cópia dos dados antes da mudança de formato')
        expect(g.get_by_text('1 vídeo do YouTube precisa de você')).to_be_visible(); shot('d1-hoje-pendente')
        g.get_by_text('1 vídeo do YouTube precisa de você').click(); expect(g.get_by_text('É uma destas fichas?')).to_be_visible(); shot('d2-confirmar')
        g.get_by_role('dialog').get_by_role('button', name='É esta').first.click(); g.wait_for_timeout(700)
        x = dados(); c = [q for q in x['posts'] if q['id'] == 'c'][0]
        assert c['yt']['id'] == 'vx' and c['stage'] == 'publicado' and not x['youtube'].get('pending'), x['youtube']
        assert len(x['posts']) == 4; btn('Fechar').last.click(); expect(g.get_by_text('precisa de você')).to_have_count(0)
        ok('vídeo em dúvida: escolho a ficha, ela é ligada e não nasce duplicata')
        link('Ajustes', exact=True).click(); btn('Procurar fichas duplicadas').click(); expect(g.get_by_role('dialog').get_by_text('Inventário do molodoy').first).to_be_visible(); shot('d3-duplicadas')
        g.get_by_role('dialog').get_by_role('button', name='Mesclar').first.click()
        expect(g.get_by_text('Anotações', exact=True)).to_be_visible()
        g.get_by_role('button', name='Manter os dois').click(); shot('d4-mesclar')
        btn('Mesclar fichas').click(); g.wait_for_timeout(700)
        x = dados(); ids = [q['id'] for q in x['posts']]
        assert len(x['posts']) == 3, ids
        m = [q for q in x['posts'] if q['id'] in ('a', 'b')][0]
        assert 'nota do PC' in m['notes'] and 'nota do iPhone' in m['notes'] and m['script'] == 'roteiro do iPhone' and set(m['links']) == {'https://a.com', 'https://b.com'} and m.get('fav')
        gone = 'b' if m['id'] == 'a' else 'a'; assert x['deleted'].get(gone)
        ok('mesclar junta textos, links, roteiro e favorito; a outra some e não volta pela sincronização')
        btn('Desfazer').click(); g.wait_for_timeout(700); x = dados(); assert len(x['posts']) == 4 and gone not in x['deleted']; ok('desfazer a mescla traz as duas de volta')
        link('Postagens', exact=True).click(); btn('Abrir As skins mais caras').click(); btn('Mesclar').click()
        expect(g.get_by_text('Mesclar com qual ficha?')).to_be_visible(); g.get_by_label('Buscar ficha').fill('parte 2'); shot('d5-escolher')
        g.get_by_role('dialog').get_by_role('button', name='Escolher').first.click(); shot('d6-comparar')
        btn('Mesclar fichas').click(); g.wait_for_timeout(700); x = dados()
        assert len(x['posts']) == 3 and [q for q in x['posts'] if q['id'] == 'c'][0]['yt']['id'] == 'vx'; ok('mesclar pela ficha, mantendo o vínculo com o YouTube')
        g.set_viewport_size({'width': 390, 'height': 844}); g.get_by_role('tab', name='Postagens').click(); g.wait_for_timeout(300)
        btn(re.compile('^Abrir Inventário')).first.click(); g.wait_for_timeout(300); shot('m-ficha-botoes')
        w = g.evaluate('document.documentElement.scrollWidth'); assert w == 390, w
        print('erros', errs); assert not errs
    except Exception:
        shot('falha'); print('erros', errs); raise
