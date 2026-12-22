"""2.9: preparar publicação, adiar, fixar, menu de contexto, recentes, link ?nova=, texto longo como roteiro e sons (navegador). Uso: python tests/rotina.py URL pasta"""
import sys, re, json, datetime
from playwright.sync_api import sync_playwright, expect
URL, OUT = sys.argv[1], sys.argv[2]
SP = datetime.timezone(datetime.timedelta(hours=-3))
hoje = datetime.datetime.now(SP).date()
iso = lambda dt, h=18: datetime.datetime(dt.year, dt.month, dt.day, h, 30, tzinfo=SP).astimezone(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')
T = '2026-12-01T12:00:00.000Z'
P = lambda id, title, **k: dict(dict(id=id, title=title, format='', stage='fazendo', notes='', links=[], tema='', createdAt=T, updatedAt=T), **k)
data = dict(version=2, rev=1, posts=[
    P('A', 'Skin mais rara do jogo', format='short', stage='agendado', date=iso(hoje), notes='Olha essa skin!\nvale muito #cs2 #skins #cs2'),
    P('B', 'Setup barato', format='longo'),
    P('C', 'Clutch no Mirage', format='short', stage='publicado', date=iso(hoje - datetime.timedelta(days=3)), tema='clutch'),
], settings=dict(channel='Canal do Jota', onboarded=True, goalShort=1, goalLongo=0, formats='ambos', days=[0, 1, 2, 3, 4, 5, 6], timezone='America/Sao_Paulo', theme='claro', reduceMotion=False), youtube=dict(daily=[]), ui={})
LONGO = 'Abertura forte sobre skins\n' + ('Aqui vem o roteiro completo do vídeo com bastante texto. ' * 8)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    cx = b.new_context(viewport={'width': 1440, 'height': 900}, timezone_id='America/Sao_Paulo', locale='pt-BR', permissions=['clipboard-read', 'clipboard-write'])
    g = cx.new_page(); errs = []; g.set_default_timeout(6000)
    g.on('pageerror', lambda e: errs.append('ERRO ' + str(e)[:300]))
    btn = lambda n, **k: g.get_by_role('button', name=n, **k)
    shot = lambda n: g.screenshot(path=f'{OUT}/{n}.png'); ok = lambda s: print('ok  ', s, flush=True)
    kv = lambda k: g.evaluate("k => new Promise(ok => { const r = indexedDB.open('estudio', 1); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result ?? null) } })", k)
    dados = lambda: json.loads(kv('dados'))
    post = lambda id: [q for q in dados()['posts'] if q['id'] == id][0]
    try:
        g.goto(URL); g.evaluate("d => new Promise(ok => { const r = indexedDB.open('estudio', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(JSON.stringify(d), 'dados'); t.oncomplete = ok } })", data)
        g.reload(); g.wait_for_timeout(400)
        g.keyboard.press('Control+3'); btn('Abrir Skin mais rara do jogo').first.click()
        btn('Preparar publicação').click(); dl = g.get_by_role('dialog', name='Preparar publicação'); expect(dl).to_be_visible()
        expect(dl.get_by_text('#cs2 #skins', exact=True)).to_be_visible(); expect(dl.get_by_text(re.compile(r'às 18:30'))).to_be_visible(); shot('r1-preparar')
        dl.get_by_role('button', name='Copiar descrição completa').click(); clip = g.evaluate('navigator.clipboard.readText()')
        assert clip.startswith('Olha essa skin!') and clip.rstrip().endswith('#cs2 #skins'), clip
        ok('preparar publicação: título, descrição, hashtags sem repetir e horário para copiar')
        dl.get_by_role('button', name='Fechar').first.click() if dl.get_by_role('button', name='Fechar').count() else g.keyboard.press('Escape')
        g.wait_for_timeout(200)
        antes = post('A')['date']; btn('Amanhã', exact=True).click(); g.wait_for_timeout(800); depois = post('A')['date']
        da = datetime.datetime.fromisoformat(antes.replace('Z', '+00:00')); dd = datetime.datetime.fromisoformat(depois.replace('Z', '+00:00'))
        assert dd - da == datetime.timedelta(days=1), (antes, depois); btn('Desfazer').click(); g.wait_for_timeout(800); assert post('A')['date'] == antes
        ok('adiar para amanhã mantém o horário, e desfaz')
        btn('Fixar', exact=True).click(); g.wait_for_timeout(800); assert post('A').get('pinned'); g.keyboard.press('Escape')
        g.keyboard.press('Control+1'); g.wait_for_timeout(300); expect(g.get_by_text('Fixadas', exact=True)).to_be_visible(); shot('r2-fixadas'); ok('fixar põe a ficha no topo de Hoje')
        g.keyboard.press('Control+3'); g.wait_for_timeout(300)
        btn('Abrir Setup barato').first.click(button='right'); expect(g.get_by_role('button', name='Mover para Agendado')).to_be_visible(); shot('r3-menu')
        g.get_by_role('button', name='Mover para Agendado').click(); g.wait_for_timeout(800); assert post('B')['stage'] == 'agendado', post('B'); ok('botão direito abre o menu rápido do cartão')
        btn('Abrir Clutch no Mirage').first.click(); btn('Criar continuação').click(); g.wait_for_timeout(800)
        assert any(q['title'] == 'Continuação: Clutch no Mirage' and q['tema'] == 'clutch' for q in dados()['posts']); g.keyboard.press('Escape'); ok('criar continuação a partir de um publicado')
        assert dados()['ui']['recent']['ids'][:1], dados()['ui']
        g.keyboard.press('Control+k'); expect(g.get_by_role('dialog')).to_be_visible(); shot('r4-recentes'); g.keyboard.press('Escape'); ok('recentes guardados para o Ctrl+K')
        g.goto(URL + '/?nova=Ideia%20vinda%20do%20iPhone'); g.wait_for_timeout(800)
        expect(g.get_by_text('Ideia salva', exact=True)).to_be_visible(); assert 'nova=' not in g.url, g.url
        assert any(q['title'] == 'Ideia vinda do iPhone' for q in dados()['posts']); ok('link ?nova= salva a ideia e limpa o endereço')
        btn('Nova ideia').first.click(); g.get_by_label('Ideia ou link').fill(LONGO)
        expect(g.get_by_text(re.compile('Parece um roteiro'))).to_be_visible(); shot('r5-roteiro'); btn('Salvar ideia').click(); g.wait_for_timeout(800)
        q = [q for q in dados()['posts'] if q['title'] == 'Abertura forte sobre skins'][0]; assert q['script'].startswith('Abertura') and len(q['script']) > 280, q
        ok('texto longo colado vira roteiro, com a primeira linha de título')
        g.keyboard.press('Control+6'); g.wait_for_timeout(300)
        assert g.get_by_role('switch', name='Efeitos sonoros').get_attribute('aria-checked') == 'true'
        btn('Alto', exact=True).click(); g.wait_for_timeout(800); assert dados()['settings'].get('volume') == 'alto'
        btn('Ouvir um exemplo').click(); g.wait_for_timeout(100); shot('r6-sons')
        g.get_by_role('switch', name='Efeitos sonoros').click(); g.wait_for_timeout(800); assert dados()['settings'].get('sounds') is False
        expect(btn('Ouvir um exemplo')).to_have_count(0); ok('sons: ligados por padrão, volume, exemplo e desligar')
        g.set_viewport_size({'width': 390, 'height': 844}); g.keyboard.press('Control+1'); g.wait_for_timeout(400); shot('m-rotina')
        w = g.evaluate('document.documentElement.scrollWidth'); assert w == 390, w
        print('erros', errs); assert not errs
    except Exception:
        shot('falha'); print('erros', errs); raise
