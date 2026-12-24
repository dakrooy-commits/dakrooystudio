"""3.3 e 3.4: missões, campanhas, conquistas e chefões (navegador). Uso: python tests/missoes.py URL pasta"""
import sys, re, json, datetime
from playwright.sync_api import sync_playwright, expect
URL, OUT = sys.argv[1], sys.argv[2]
SP = datetime.timezone(datetime.timedelta(hours=-3))
hoje = datetime.datetime.now(SP).date()
iso = lambda dt, h=20: datetime.datetime(dt.year, dt.month, dt.day, h, 0, tzinfo=SP).astimezone(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')
T = '2026-01-01T12:00:00.000Z'
P = lambda id, title, **k: dict(dict(id=id, title=title, format='', stage='fazendo', notes='', links=[], tema='', createdAt=T, updatedAt=T), **k)
velhos = [P(f'v{i}', f'Vídeo antigo {i}', format='longo', stage='publicado', date=f'2026-0{1 + i % 8}-1{i}T20:00:00.000Z') for i in range(9)]
data = dict(version=2, rev=1, posts=velhos + [
    P('L', 'As skins mais caras', format='longo', steps={'roteiro': True, 'gravacao': True, 'edicao': True, 'thumb': True, 'envio': True}, date=iso(hoje, 21)),
    P('s', 'A luva mais cara', format='short', parentId='L', steps={'producao': True}),
    P('i', 'Ideia top', stage='ideia', fav=True),
], settings=dict(channel='dakrooy', onboarded=True, goalShort=3, goalLongo=1, formats='ambos', days=[0, 1, 2, 3, 4, 5, 6], timezone='America/Sao_Paulo', theme='claro', reduceMotion=False), youtube=dict(daily=[]), ui={})
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    cx = b.new_context(viewport={'width': 1440, 'height': 900}, timezone_id='America/Sao_Paulo', locale='pt-BR')
    g = cx.new_page(); errs = []; g.set_default_timeout(6000)
    g.on('pageerror', lambda e: errs.append('ERRO ' + str(e)[:300]))
    btn = lambda n, **k: g.get_by_role('button', name=n, **k)
    shot = lambda n: g.screenshot(path=f'{OUT}/{n}.png'); ok = lambda s: print('ok  ', s, flush=True)
    kv = lambda k: g.evaluate("k => new Promise(ok => { const r = indexedDB.open('estudio', 1); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result ?? null) } })", k)
    dados = lambda: json.loads(kv('dados'))
    try:
        g.goto(URL); g.evaluate("d => new Promise(ok => { const r = indexedDB.open('estudio', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(JSON.stringify(d), 'dados'); t.oncomplete = ok } })", data)
        g.reload(); g.wait_for_timeout(600)
        expect(btn('Começar a jornada')).to_be_visible(); expect(g.get_by_text('Missões de hoje')).to_have_count(0)
        btn('Começar a jornada').click(); g.wait_for_timeout(500)
        j = dados()['journey']; assert j['badges']['primeiro-passo']['hist'] and not j['defeated'], j['badges']
        expect(g.get_by_text(re.compile(r'Reconhecemos 2 conquistas do seu histórico'))).to_be_visible(); btn('Ok', exact=True).click()
        ok('conquistas do histórico reconhecidas num resumo só, sem festa')
        shot('n0-hoje-calma'); assert g.get_by_role('dialog', name='Missões').count() == 0
        dock = g.locator('[data-missoes-botao]'); expect(dock).to_be_visible(); dock.hover(force=True)
        pn = g.get_by_role('dialog', name='Missões'); expect(pn).to_be_visible(); g.wait_for_timeout(700)
        expect(pn.get_by_text('Missão principal')).to_be_visible()
        expect(pn.get_by_role('button', name='Preparar a publicação de “A luva mais cara”')).to_be_visible(); expect(pn.get_by_role('button', name='Começar “Ideia top”', exact=True)).to_be_visible(); shot('n1-missoes')
        g.mouse.move(400, 300); g.wait_for_timeout(900); expect(pn).to_have_count(0); ok('missões no canto: passar o mouse abre o painel, sair fecha')
        dock.click(force=True); expect(pn).to_be_visible(); g.mouse.move(400, 300); g.wait_for_timeout(900); expect(pn).to_be_visible(); ok('clicar fixa o painel aberto')
        pn.get_by_role('tab', name='Objetivos').click(); expect(pn.get_by_text('O Arquivista')).to_be_visible(); expect(pn.get_by_text('Faltam 1 vídeo longo')).to_be_visible(); shot('n1b-objetivos')
        ok('aba Objetivos: campanha e chefão')
        pn.get_by_role('tab', name='Diárias').click()
        btn('Dispensar: Registrar uma ideia').click(); g.wait_for_timeout(500); expect(btn('Registrar uma ideia', exact=True)).to_have_count(0); ok('dispensar missão secundária')
        pn.get_by_role('button', name='Preparar a publicação de “A luva mais cara”').click(); expect(g.get_by_role('dialog', name='Postagem')).to_be_visible(); g.keyboard.press('Escape')
        g.wait_for_timeout(400); expect(pn).to_have_count(0); ok('missão abre a ficha e o painel fecha')
        g.keyboard.press('Control+3'); btn('Abrir As skins mais caras').first.click()
        expect(g.get_by_text('Campanha', exact=True)).to_be_visible(); btn('Mais Shorts planejados').click(); g.wait_for_timeout(600)
        assert next(x for x in dados()['posts'] if x['id'] == 'L')['plannedShorts'] == 1; shot('n2-campanha')
        btn('Publicado', exact=True).first.click(); g.wait_for_timeout(1500)
        expect(g.get_by_role('alert').filter(has_text='CONQUISTA DESBLOQUEADA')).to_be_visible(); expect(g.get_by_text('Máquina de Conteúdo')).to_be_visible(); shot('n3-conquista')
        boss = g.locator('[data-levelup]').filter(has_text='CHEFÃO DERROTADO'); boss.wait_for(timeout=9000); shot('n4-chefao')
        j = dados()['journey']; assert j['defeated']['longos:10'] and not j['defeated']['longos:10'].get('hist'), j['defeated']
        ok('publicar o 10º longo: conquista no canto e chefão derrotado')
        g.keyboard.press('Escape'); g.wait_for_timeout(3800)
        btn('Abrir A luva mais cara').first.click(); btn('Publicado', exact=True).first.click()
        res = g.get_by_role('dialog', name='Resultados da campanha'); res.wait_for(timeout=12000)
        expect(res.get_by_text('CAMPANHA CONCLUÍDA')).to_be_visible(); expect(res.get_by_text('Shorts publicados')).to_be_visible(); g.wait_for_timeout(500); shot('n5-resultados')
        assert dados()['journey']['events']['campanha:L']['xp'] == 500; assert dados()['journey']['badges']['campanha-perfeita']
        ok('último Short planejado: tela de resultados, +500 XP e Campanha Perfeita')
        res.get_by_role('button', name='Fechar').last.click(); g.keyboard.press('Escape'); g.wait_for_timeout(300)
        g.keyboard.press('Control+1'); g.wait_for_timeout(400); btn('Abrir a jornada do criador').first.click()
        dl = g.get_by_role('dialog', name='Jornada do criador'); expect(dl.get_by_text('Conquistas', exact=True)).to_be_visible(); expect(dl.get_by_text('???').first).to_be_visible()
        dl.get_by_text('Conquistas', exact=True).scroll_into_view_if_needed(); shot('n6-colecao')
        btn('Abrir os chefões').click(); bs = g.get_by_role('dialog', name='Chefões'); expect(bs).to_be_visible(); expect(bs.get_by_text('O Arquivista')).to_be_visible()
        bs.get_by_label('Nome do chefão').fill('Os 15 longos'); bs.get_by_role('button', name='Vídeos longos').click(); bs.get_by_label('Meta').fill('15'); bs.get_by_role('button', name='Criar objetivo').click(); g.wait_for_timeout(500)
        expect(bs.get_by_text('Os 15 longos')).to_be_visible(); shot('n7-chefoes')
        ok('coleção de conquistas (secretas como ???) e chefões: troféu e objetivo personalizado')
        g.keyboard.press('Escape'); g.keyboard.press('Control+6'); g.get_by_role('switch', name=re.compile('Modo jogo')).click(); g.keyboard.press('Control+1'); g.wait_for_timeout(400)
        expect(g.get_by_text('Missões de hoje')).to_have_count(0); expect(g.get_by_text(re.compile('^Missão principal'))).to_have_count(0); ok('modo produtividade esconde missões, campanha e chefão')
        g.keyboard.press('Control+6'); g.get_by_role('switch', name=re.compile('Modo jogo')).click()
        g.set_viewport_size({'width': 390, 'height': 844}); g.keyboard.press('Control+1'); g.wait_for_timeout(500); shot('m-missoes')
        w = g.evaluate('document.documentElement.scrollWidth'); assert w == 390, w
        print('erros', errs); assert not errs
    except Exception:
        shot('falha'); print('erros', errs); raise
