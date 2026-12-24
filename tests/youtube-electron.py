"""Conexão com o YouTube no programa (Electron), contra o Google falso. Uso: python tests/youtube-electron.py pasta"""
import subprocess, time, os, sys, json, urllib.request, re
from playwright.sync_api import sync_playwright, expect
OUT = sys.argv[1]; D = '/tmp/t/dados-yt'; subprocess.run(['rm', '-rf', D])
mock = subprocess.Popen(['node', 'tests/google-mock.cjs', '4400']); time.sleep(1)
ctl = lambda **k: urllib.request.urlopen('http://127.0.0.1:4400/control?set=' + urllib.parse.quote(json.dumps(k))).read()
import urllib.parse
def start():
    e = dict(os.environ, ESTUDIO_DADOS=D, ESTUDIO_GOOGLE_MOCK='http://127.0.0.1:4400', ESTUDIO_TEST_QUICK='1', TZ='America/Sao_Paulo')
    return subprocess.Popen(['xvfb-run', '-a', '-s', '-screen 0 1440x900x24', 'node_modules/.bin/electron', 'electron/main.cjs', '--no-sandbox', '--remote-debugging-port=9333'], env=e, stdout=open('/tmp/t/el.log', 'a'), stderr=subprocess.STDOUT)
ok = lambda s: print('ok  ', s, flush=True)
with sync_playwright() as p:
    def conn():
        for _ in range(60):
            try: return p.chromium.connect_over_cdp('http://127.0.0.1:9333')
            except Exception: time.sleep(.5)
    q = start(); b = conn(); g = b.contexts[0].pages[0]; g.set_default_timeout(8000); g.wait_for_timeout(1500)
    errs = []; g.on('pageerror', lambda e: errs.append(str(e)[:300]))
    btn = lambda n, **k: g.get_by_role('button', name=n, **k); link = lambda n, **k: g.get_by_role('link', name=n, **k)
    shot = lambda n: g.screenshot(path=f'{OUT}/{n}.png')
    try:
        g.set_viewport_size({'width': 1440, 'height': 900})
        g.get_by_label('Como se chama').fill('Canal do Jota'); btn('Começar').click()
        link('Postagens', exact=True).click(); btn('Nova postagem').click(); g.get_by_label('Título', exact=True).fill('Quanto custa o inventário do molodoy'); g.get_by_label('Anotações').fill('minha legenda'); btn('Pronto', exact=True).click()
        link('Números', exact=True).click(); shot('y1-numeros-vazio'); btn('Conectar o YouTube').click(); shot('y2-conectar')
        g.get_by_label('ID do cliente').fill('123-abc.apps.googleusercontent.com'); g.get_by_label('Chave secreta do cliente').fill('errada'); btn('Conectar', exact=True).click()
        expect(g.get_by_text(re.compile('O Google recusou'))).to_be_visible(); ok('chave errada explica o problema')
        g.get_by_label('Chave secreta do cliente').fill('segredo'); btn('Conectar', exact=True).click()
        expect(g.get_by_text(re.compile('Canal do Jota')).first).to_be_visible(); g.wait_for_timeout(800); shot('y3-numeros')
        expect(g.get_by_text('12,9 mil')).to_be_visible(); ok('conecta, lê o canal e mostra os números')
        # 3.0: seções novas, dados das primeiras 48 h / 7 dias, experimento
        expect(g.get_by_role('tab', name='Resumo')).to_have_attribute('aria-selected', 'true'); expect(g.get_by_text('Destaques', exact=True)).to_be_visible()
        assert g.get_by_text('Fora da curva', exact=True).count() == 0
        g.get_by_role('tab', name='Vídeos').click(); expect(btn(re.compile('^Abrir Quanto custa'))).to_be_visible(); expect(g.get_by_role('button', name='Shorts', exact=True)).to_be_visible()
        g.get_by_role('tab', name='Análises').click()
        expect(g.get_by_text('Fora da curva', exact=True)).to_be_visible(); expect(g.get_by_text('Experimentos', exact=True)).to_be_visible()
        btn('Como funciona: Fora da curva').click(); expect(g.get_by_text(re.compile('^Comparados com vídeos do mesmo formato'))).to_be_visible()
        ok('Números em abas: Resumo, Vídeos e Análises; explicações só no "?"')
        expect(g.get_by_text(re.compile('Ainda faltam dados|mais visualizações que a mediana|Nenhum vídeo muito acima')).first).to_be_visible()
        st = json.loads(ctl()); assert st.get('earlyCalls', 0) >= 1, st.get('earlyCalls')
        btn('Novo experimento').click(); g.get_by_label('Hipótese').fill('Shorts curtos retêm melhor?'); btn('Criar', exact=True).click()
        expect(g.get_by_text('Shorts curtos retêm melhor?').first).to_be_visible()
        g.mouse.wheel(0, 1600); g.wait_for_timeout(300); shot('y3b-numeros-30'); ok('Números 3.0: fora da curva, experimentos e dados das primeiras 48 h')
        # 2.9: atalho global abre a janelinha; Enter salva a ideia no app
        g.evaluate('window.estudio.testQuick()'); g.wait_for_timeout(1500)
        qw = [x for x in b.contexts[0].pages if 'captura.html' in x.url][0]
        qw.get_by_label('Nova ideia').fill('Ideia pelo atalho'); qw.keyboard.press('Enter')
        expect(g.get_by_text('Ideia salva pelo atalho')).to_be_visible(); ok('atalho global: janelinha salva a ideia no app')
        link('Postagens', exact=True).click(); g.wait_for_timeout(300); shot('y4-postagens')
        assert g.get_by_role('button', name=re.compile('^Abrir Quanto custa')).count() == 1
        btn(re.compile('^Abrir Quanto custa')).click(); expect(g.get_by_text('No YouTube', exact=True)).to_be_visible(); expect(g.get_by_label('Anotações')).to_have_value('minha legenda'); expect(g.get_by_text('72%', exact=False)).to_be_visible(); shot('y5-ficha'); btn('Pronto', exact=True).click()
        expect(btn(re.compile('^Abrir Skin nova'))).to_be_visible(); assert btn(re.compile('^Abrir Rascunho')).count() == 0
        ok('liga pelo título sem duplicar, mantém a nota, importa agendado e ignora rascunho')
        link('Hoje', exact=True).click(); g.wait_for_timeout(300); shot('y6-hoje'); expect(g.get_by_text('YouTube, 28 dias')).to_be_visible()
        g.evaluate('setTimeout(()=>window.close(),300)'); q.wait(20)
        # reabrir: continua conectado; Analytics desligada vira aviso
        ctl(analyticsOn=False)
        q = start(); b = conn(); g = b.contexts[0].pages[0]; g.set_default_timeout(8000); g.wait_for_timeout(2000)
        g.set_viewport_size({'width': 1440, 'height': 900})
        link('Números', exact=True).click(); btn('Atualizar').click()
        expect(g.get_by_text('Ative a YouTube Analytics API no Google Cloud e atualize de novo.').first).to_be_visible(); shot('y7-aviso'); ok('continua conectado depois de fechar; API desligada vira aviso claro')
        ctl(analyticsOn=True, refreshOk=False)
        g.evaluate('setTimeout(()=>window.close(),300)'); q.wait(20)
        q = start(); b = conn(); g = b.contexts[0].pages[0]; g.set_default_timeout(8000); g.wait_for_timeout(2000)
        g.set_viewport_size({'width': 1440, 'height': 900})
        link('Números', exact=True).click(); btn('Atualizar').click(); link('Ajustes', exact=True).click(); expect(btn('Conectar o YouTube').first).to_be_visible(); expect(g.get_by_text(re.compile('expirou')).first).to_be_visible(); shot('y8-expirou'); ok('acesso revogado pede para conectar de novo')
        assert 'tok' not in g.evaluate('document.documentElement.outerHTML'), 'token vazou para a tela'
        print('erros', errs); assert not errs
        g.evaluate('setTimeout(()=>window.close(),300)'); q.wait(20)
    except Exception:
        shot('falha'); print('erros', errs); raise
    finally:
        mock.kill()
        try: q.kill()
        except Exception: pass
