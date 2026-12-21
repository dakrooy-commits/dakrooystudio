"""2.7: famílias (longo + Shorts), passos e próxima ação, agrupar e calendário (navegador). Uso: python tests/familias.py URL pasta"""
import sys, re, json, datetime
from playwright.sync_api import sync_playwright, expect
URL, OUT = sys.argv[1], sys.argv[2]
T = '2026-12-20T12:00:00.000Z'
amanha = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=1)).replace(hour=21, minute=0, second=0, microsecond=0).strftime('%Y-%m-%dT%H:%M:%S.000Z')
P = lambda id, title, **k: dict(dict(id=id, title=title, format='', stage='fazendo', notes='', links=[], tema='', createdAt=T, updatedAt=T), **k)
data = dict(version=2, rev=1, posts=[
    P('L', 'As skins mais caras do CS2', format='longo', stage='publicado', date='2026-12-15T21:00:00.000Z', tema='skins', links=['https://ref.com'], script='roteiro do longo'),
    P('s1', 'A luva mais cara', format='short', stage='publicado', date='2026-12-16T21:00:00.000Z', parentId='L'),
    P('s2', 'Uma AK que custa um carro', format='short', stage='agendado', date=amanha, parentId='L'),
    P('x', 'Short solto', format='short', stage='fazendo'),
    P('V', 'Vídeo novo em produção', format='longo', stage='fazendo', steps={'roteiro': True}),
], settings=dict(channel='Canal do Jota', onboarded=True, goalShort=2, goalLongo=1, formats='ambos', days=[5], timezone='America/Sao_Paulo', theme='claro', reduceMotion=True), youtube=dict(daily=[]), ui={})
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    cx = b.new_context(viewport={'width': 1440, 'height': 900}, timezone_id='America/Sao_Paulo', locale='pt-BR')
    g = cx.new_page(); errs = []; g.set_default_timeout(6000)
    g.on('pageerror', lambda e: errs.append('ERRO ' + str(e)[:300]))
    btn = lambda n, **k: g.get_by_role('button', name=n, **k); dlg = lambda: g.get_by_role('dialog').last
    shot = lambda n: g.screenshot(path=f'{OUT}/{n}.png'); ok = lambda s: print('ok  ', s, flush=True)
    kv = lambda k: g.evaluate("k => new Promise(ok => { const r = indexedDB.open('estudio', 1); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result ?? null) } })", k)
    post = lambda id: [q for q in json.loads(kv('dados'))['posts'] if q['id'] == id]
    try:
        g.goto(URL); g.evaluate("d => new Promise(ok => { const r = indexedDB.open('estudio', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(JSON.stringify(d), 'dados'); t.oncomplete = ok } })", data)
        g.reload(); g.wait_for_timeout(800)
        g.keyboard.press('Control+3'); g.wait_for_timeout(300)
        expect(g.get_by_text('2 Shorts · 1 publicado · 1 agendado')).to_be_visible(); expect(g.get_by_text('de As skins mais caras do CS2').first).to_be_visible()
        expect(g.get_by_text('Próximo: gravar · 1/5')).to_be_visible(); shot('a1-postagens')
        ok('cartões: Shorts do longo, origem do Short e próxima ação com progresso')
        btn('Abrir As skins mais caras do CS2').click(); expect(dlg().get_by_text('Shorts deste vídeo')).to_be_visible(); expect(dlg().get_by_text('1 de 2 publicados')).to_be_visible()
        dlg().get_by_label('Novo Short deste vídeo').fill('A faca de 100 mil'); g.keyboard.press('Enter'); g.wait_for_timeout(500)
        expect(dlg().get_by_text('1 de 3 publicados')).to_be_visible()
        d = json.loads(kv('dados')); n = [q for q in d['posts'] if q['title'] == 'A faca de 100 mil'][0]
        assert n['parentId'] == 'L' and n['tema'] == 'skins' and n['links'] == ['https://ref.com'] and not n.get('script') and n['format'] == 'short', n
        ok('criar Short pela ficha do longo: herda tema e referências, não o roteiro')
        dlg().get_by_role('button', name='Ligar Short que já existe').click(); g.get_by_role('dialog').last.get_by_role('button', name='Short solto').click(); g.wait_for_timeout(400)
        expect(g.get_by_role('dialog').first.get_by_text('1 de 4 publicados')).to_be_visible(); assert post('x')[0]['parentId'] == 'L'; shot('a2-ficha-longo')
        ok('ligar Short que já existia')
        g.get_by_role('dialog').first.get_by_role('button', name='Abrir A faca de 100 mil').click(); g.wait_for_timeout(300)
        expect(g.get_by_text('Short de', exact=True)).to_be_visible(); expect(g.get_by_text('Próximo: produzir o Short').first).to_be_visible()
        g.get_by_role('checkbox', name='Produção do Short').click(); expect(g.get_by_text('Próximo: preparar a publicação · 1/3').first).to_be_visible()
        g.get_by_role('switch', name='Pronto para publicar').click() if g.get_by_role('switch', name='Pronto para publicar').count() else btn('Pronto para publicar').click()
        expect(g.get_by_text('Pronto para publicar').first).to_be_visible(); shot('a3-ficha-short')
        btn('Pronto', exact=True).click(); expect(g.get_by_role('button', name='Abrir A faca de 100 mil')).to_contain_text('Pronto para publicar')
        ok('passos do Short (sem roteiro nem gravação), próxima ação e pronto para publicar')
        g.get_by_role('button', name='Agrupar por vídeo').click(); g.wait_for_timeout(300); shot('a4-agrupado')
        col = g.locator('[data-over]').nth(0); assert col.get_by_text('As skins mais caras do CS2', exact=True).count() >= 1
        ok('Postagens agrupadas por vídeo de origem (opcional)')
        g.keyboard.press('Control+4'); g.wait_for_timeout(300)
        g.get_by_text('S · Uma AK que custa um carro').first.click(); g.wait_for_timeout(200)
        g.get_by_role('button', name=re.compile('^Destacar família')).click(); expect(g.get_by_role('button', name='Mostrar tudo')).to_be_visible(); shot('a5-calendario')
        ok('calendário: formato e cor da família; destacar a família apaga o resto')
        g.keyboard.press('Control+3'); btn('Abrir As skins mais caras do CS2').click(); btn('Excluir').click()
        g.get_by_role('dialog').last.get_by_role('button', name='Excluir só o vídeo longo').click(); g.wait_for_timeout(400)
        assert not post('L') and post('s1')[0].get('parentId') is None and post('x')[0].get('parentId') is None
        btn('Desfazer').click(); g.wait_for_timeout(500); assert post('L') and post('s1')[0]['parentId'] == 'L'
        ok('excluir o longo pergunta: só ele (Shorts ficam soltos) ou com os Shorts; e desfaz')
        g.set_viewport_size({'width': 390, 'height': 844}); g.wait_for_timeout(300); g.get_by_role('tab', name='Postagens').click(); g.wait_for_timeout(300); shot('m-postagens')
        w = g.evaluate('document.documentElement.scrollWidth'); assert w == 390, w
        print('erros', errs); assert not errs
    except Exception:
        shot('falha'); print('erros', errs); raise
