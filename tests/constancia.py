"""2.8: estoque, preencher dias vazios, distribuir Shorts, ritmo com comemoração, resumo e oportunidade (navegador). Uso: python tests/constancia.py URL pasta"""
import sys, re, json, datetime
from playwright.sync_api import sync_playwright, expect
URL, OUT = sys.argv[1], sys.argv[2]
SP = datetime.timezone(datetime.timedelta(hours=-3))
hoje = datetime.datetime.now(SP).date()
iso = lambda dt, h=18: datetime.datetime(dt.year, dt.month, dt.day, h, 0, tzinfo=SP).astimezone(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')
T = '2026-12-01T12:00:00.000Z'
P = lambda id, title, **k: dict(dict(id=id, title=title, format='', stage='fazendo', notes='', links=[], tema='', createdAt=T, updatedAt=T), **k)
yt = lambda id, v: dict(id=id, title=id, thumb='', privacy='public', publishedAt=T, seconds=600, views=v, likes=1, comments=0)
data = dict(version=2, rev=1, posts=[
    P('V', 'Vídeo antigo sem Shorts', format='longo', stage='publicado', date=T, yt=yt('yv', 50000)),
    P('M', 'As skins mais caras', format='longo', stage='publicado', date=T, yt=yt('ym', 9000)),
    P('s1', 'A luva mais cara', format='short', parentId='M', ready=True),
    P('s2', 'A faca de 100 mil', format='short', parentId='M', ready=True),
    P('s3', 'O inventário absurdo', format='short', parentId='M', steps={'producao': True}),
    P('s4', 'Uma AK que custa um carro', format='short', parentId='M', stage='publicado', date=iso(hoje, 9)),
], settings=dict(channel='Canal do Jota', onboarded=True, goalShort=1, goalLongo=0, formats='ambos', days=[0, 1, 2, 3, 4, 5, 6], timezone='America/Sao_Paulo', theme='claro', reduceMotion=False), youtube=dict(daily=[]), ui={})
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    cx = b.new_context(viewport={'width': 1440, 'height': 900}, timezone_id='America/Sao_Paulo', locale='pt-BR')
    g = cx.new_page(); errs = []; g.set_default_timeout(6000)
    g.on('pageerror', lambda e: errs.append('ERRO ' + str(e)[:300]))
    btn = lambda n, **k: g.get_by_role('button', name=n, **k)
    shot = lambda n: g.screenshot(path=f'{OUT}/{n}.png'); ok = lambda s: print('ok  ', s, flush=True)
    kv = lambda k: g.evaluate("k => new Promise(ok => { const r = indexedDB.open('estudio', 1); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result ?? null) } })", k)
    post = lambda id: [q for q in json.loads(kv('dados'))['posts'] if q['id'] == id][0]
    try:
        g.goto(URL); g.evaluate("d => new Promise(ok => { const r = indexedDB.open('estudio', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(JSON.stringify(d), 'dados'); t.oncomplete = ok } })", data)
        g.reload(); g.wait_for_timeout(300)
        expect(g.get_by_text('Meta da semana batida!')).to_be_visible(); assert g.locator('[data-confetti]').count() == 1; shot('c1-meta')
        expect(g.get_by_text('Meta batida')).to_be_visible()
        g.wait_for_timeout(2000); assert g.locator('[data-confetti]').count() == 0
        g.reload(); g.wait_for_timeout(900); assert g.locator('[data-confetti]').count() == 0 and g.get_by_text('Meta da semana batida!').count() == 0
        ok('meta batida: confete e aviso uma vez só por semana')
        btn('Estoque de Shorts, ver detalhes').click(); es = g.get_by_role('dialog', name='Estoque de Shorts')
        expect(es.get_by_text('0 agendados · 2 prontos sem data · 1 em produção')).to_be_visible(); expect(es.get_by_text(re.compile('2 Shorts prontos sem data e'))).to_be_visible(); g.keyboard.press('Escape')
        ok('estoque: uma linha em Hoje; os detalhes (agendados, prontos, em produção e mensagem) abrem ao tocar')
        expect(btn(re.compile('^Oportunidade: Vídeo antigo sem Shorts ainda pode render Shorts \\(nenhum Short ligado'))).to_be_visible(); ok('oportunidade: longo sem Shorts')
        shot('c2-hoje'); btn('Resumo da semana passada', exact=False).click(); expect(g.get_by_text('Para esta semana')).to_be_visible(); g.keyboard.press('Escape'); ok('resumo da semana passada abre')
        btn('Preencher dias vazios').click(); dl = g.get_by_role('dialog', name='Preencher dias vazios'); expect(dl).to_be_visible(); shot('c3-preencher')
        dl.get_by_role('button', name='A luva mais cara').first.click(); g.wait_for_timeout(800)
        assert post('s1').get('date'), post('s1'); btn('Pronto', exact=True).click()
        btn('Estoque de Shorts, ver detalhes').click(); expect(g.get_by_role('dialog', name='Estoque de Shorts').get_by_text('1 agendado · 1 pronto sem data · 1 em produção')).to_be_visible(); g.keyboard.press('Escape'); ok('preencher dia vazio com um toque, e o estoque atualiza')
        g.keyboard.press('Control+3'); btn('Abrir As skins mais caras').click(); btn('Distribuir Shorts').click()
        dl = g.get_by_role('dialog', name='Distribuir Shorts'); expect(dl.get_by_text('Prévia')).to_be_visible(); shot('c4-distribuir')
        dl.get_by_role('button', name='Pelo menos 2 dias').click(); btn('Aplicar datas').click(); g.wait_for_timeout(800)
        d2, d3 = post('s2')['date'], post('s3')['date']; assert d2 and d3 and d2 != d3 and d2 != post('s1')['date'] and d3 != post('s1')['date'], (d2, d3)
        gapd = (datetime.datetime.fromisoformat(d3[:19]) - datetime.datetime.fromisoformat(d2[:19])).days; assert abs(gapd) >= 2, gapd
        ok('distribuir: datas sem repetir dia, com o espaço escolhido')
        btn('Desfazer').click(); g.wait_for_timeout(800); assert not post('s2').get('date') and not post('s3').get('date'); ok('desfazer a distribuição')
        g.keyboard.press('Escape'); g.keyboard.press('Control+4'); g.wait_for_timeout(300)
        btn('Próximo').click(); g.wait_for_timeout(200)
        cell = g.get_by_role('button', name=re.compile(r'0 postagens$')).first; cell.click(); expect(g.get_by_text('Dá para colocar aqui')).to_be_visible(); shot('c5-calendario')
        g.get_by_role('button', name='Marcar neste dia').first.click(); expect(g.get_by_text(re.compile('^Marcado para'))).to_be_visible(); ok('calendário: sugestões para o dia vazio')
        g.set_viewport_size({'width': 390, 'height': 844}); g.keyboard.press('Control+1'); g.wait_for_timeout(400); g.mouse.wheel(0, 900); g.wait_for_timeout(300); shot('m-hoje')
        w = g.evaluate('document.documentElement.scrollWidth'); assert w == 390, w
        print('erros', errs); assert not errs
    except Exception:
        shot('falha'); print('erros', errs); raise
