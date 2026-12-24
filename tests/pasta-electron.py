"""Atualização automática pela pasta release do PC (versao.json + .exe), sem o .bat. Uso: python tests/pasta-electron.py pasta"""
import subprocess, time, os, sys, json, hashlib
from playwright.sync_api import sync_playwright, expect
OUT = sys.argv[1]; D = '/tmp/t/dados-pasta'; REL = '/tmp/t/release'; TDIR = '/tmp/t/inst-pasta'; MARK = '/tmp/t/ao-fechar.json'
for x in (D, REL, TDIR): subprocess.run(['rm', '-rf', x]); os.makedirs(x)
subprocess.run(['rm', '-f', MARK])
BLOB = os.urandom(2_500_000); SHA = hashlib.sha256(BLOB).hexdigest()
def versao(v='3.7.0', sha=SHA, tamanho=len(BLOB), escrever_exe=True, exe=BLOB):
    if escrever_exe: open(f'{REL}/OrchidStudio-{v}.exe', 'wb').write(exe)
    json.dump({'versao': v, 'arquivo': f'OrchidStudio-{v}.exe', 'sha256': sha, 'tamanho': tamanho, 'novidades': 'Cores, fundo de tinta e atualização sozinha.', 'data': '2026-12-23'}, open(f'{REL}/versao.json', 'w'))
def start():
    e = dict(os.environ, ESTUDIO_DADOS=D, ESTUDIO_UPDATES_DIR=REL, ESTUDIO_UPDATES_URL='http://127.0.0.1:4409/nada', ESTUDIO_UPDATE_NO_LAUNCH='1',
             ESTUDIO_INSTALADO='1', ESTUDIO_INSTALADO_TMP=TDIR, ESTUDIO_TESTE_AO_FECHAR=MARK)
    return subprocess.Popen(['xvfb-run', '-a', '-s', '-screen 0 1440x900x24', 'node_modules/.bin/electron', 'electron/main.cjs', '--no-sandbox', '--remote-debugging-port=9335'], env=e, stdout=open('/tmp/t/el-pasta.log', 'a'), stderr=subprocess.STDOUT)
ok = lambda s: print('ok  ', s, flush=True)
with sync_playwright() as p:
    def conn():
        for _ in range(60):
            try: return p.chromium.connect_over_cdp('http://127.0.0.1:9335')
            except Exception: time.sleep(.5)
    def abrir():
        q = start(); b = conn(); g = b.contexts[0].pages[0]; g.set_default_timeout(15000); g.set_viewport_size({'width': 1440, 'height': 900}); return q, g
    def fechar(q, g):
        g.evaluate('setTimeout(()=>window.close(),200)'); q.wait(20)
    errs = []
    q, g = abrir(); g.on('pageerror', lambda e: errs.append(str(e)))
    btn = lambda n, **k: g.get_by_role('button', name=n, **k); link = lambda n, **k: g.get_by_role('link', name=n, **k)
    try:
        g.get_by_label('Como se chama').fill('Canal'); btn('Começar').click()
        link('Ajustes', exact=True).click(); expect(g.get_by_text('Você está na versão 3.6.0.')).to_be_visible()
        expect(g.get_by_text(REL)).to_be_visible(); expect(g.get_by_text('Ainda não tem versão nessa pasta', exact=False)).to_be_visible()
        btn('Procurar atualização').click(); expect(g.get_by_text('Sem conexão com o GitHub agora.', exact=False)).to_be_visible()
        ok('pasta vazia: mostra a pasta e não avisa nada')
        # OneDrive ainda copiando: o .exe chegou pela metade
        versao(exe=BLOB[:1000])
        btn('Procurar atualização').click(); expect(g.get_by_text('A versão nova ainda está chegando na pasta', exact=False)).to_be_visible()
        assert btn('Atualizar para 3.7.0').count() == 0
        ok('arquivo pela metade não conta como versão nova')
        fechar(q, g)
        # Versão completa na pasta: o programa acha sozinho (sem clicar em nada) e avisa
        versao()
        q, g = abrir(); g.on('pageerror', lambda e: errs.append(str(e)))
        expect(g.get_by_text('Versão 3.7.0 chegou. Ela entra sozinha quando você fechar o programa.')).to_be_visible(timeout=20000)
        g.screenshot(path=f'{OUT}/p1-aviso.png'); ok('acha sozinho na abertura e avisa')
        # Prepara em segundo plano: copia e confere
        for _ in range(40):
            if os.path.exists(f'{TDIR}/orchidstudio-atualizacao/OrchidStudio-3.7.0.exe'): break
            time.sleep(.25)
        assert open(f'{TDIR}/orchidstudio-atualizacao/OrchidStudio-3.7.0.exe', 'rb').read() == BLOB
        ok('copia e confere a versão nova em segundo plano')
        link('Ajustes', exact=True).click()
        expect(g.get_by_text('Você está na versão 3.6.0. A 3.7.0 está disponível e entra quando você fechar o programa.')).to_be_visible(timeout=10000)
        g.get_by_text('Pasta das versões').scroll_into_view_if_needed(); g.screenshot(path=f'{OUT}/p2-ajustes.png')
        btn('Atualizar para 3.7.0').click(); expect(g.get_by_text('A nova chegou pela pasta release do seu PC.', exact=False)).to_be_visible()
        expect(g.get_by_text('Cores, fundo de tinta e atualização sozinha.')).to_be_visible(); g.screenshot(path=f'{OUT}/p3-painel.png')
        btn('Depois').click()
        fechar(q, g)
        m = json.load(open(MARK)); assert m['args'] == ['--atualizar', '--sem-abrir'] and m['file'].endswith('OrchidStudio-3.7.0.exe'), m
        ok('ao fechar, a versão nova se instala sozinha (sem reabrir)')
        # "Só quando eu pedir": fechar não instala nada
        os.remove(MARK)
        q, g = abrir(); g.on('pageerror', lambda e: errs.append(str(e)))
        link('Ajustes', exact=True).click(); btn('Só quando eu pedir').click(); time.sleep(.5)
        assert json.load(open(f'{D}/atualizacao.json'))['modo'] == 'perguntar'
        fechar(q, g); assert not os.path.exists(MARK)
        ok('com "Só quando eu pedir", fechar não instala')
        # Atualizar agora, com hash errado na pasta: recusa
        versao(sha='0' * 64)
        q, g = abrir(); g.on('pageerror', lambda e: errs.append(str(e)))
        subprocess.run(['rm', '-rf', f'{TDIR}/orchidstudio-atualizacao'])
        link('Ajustes', exact=True).click(); btn('Atualizar para 3.7.0').click(); btn('Atualizar agora').click()
        expect(g.get_by_text('O arquivo da pasta ainda não terminou de chegar', exact=False)).to_be_visible()
        assert not os.path.exists(f'{TDIR}/orchidstudio-atualizacao/OrchidStudio-3.7.0.exe')
        ok('arquivo diferente do anotado no versao.json é recusado')
        g.keyboard.press('Escape'); fechar(q, g)
        # Hash certo: Atualizar agora prepara e "abre" a versão nova
        versao()
        q, g = abrir(); g.on('pageerror', lambda e: errs.append(str(e)))
        link('Ajustes', exact=True).click(); btn('Atualizar para 3.7.0').click(); btn('Atualizar agora').click()
        expect(g.get_by_text('A versão nova vai abrir em instantes', exact=False)).to_be_visible()
        ok('Atualizar agora instala da pasta')
        g.keyboard.press('Escape')
        # Ícone na cor escolhida: vira um .ico com vários tamanhos junto dos dados; rosa volta ao original
        g.get_by_role('radio', name='Azul').click()
        ico = None
        for _ in range(40):
            fs_ = [f for f in os.listdir(f'{D}/icone')] if os.path.isdir(f'{D}/icone') else []
            if fs_: ico = f'{D}/icone/' + fs_[0]; break
            time.sleep(.25)
        assert ico and ico.endswith('.ico'), 'sem .ico'
        h = open(ico, 'rb').read(6); assert h[:4] == bytes([0, 0, 1, 0]) and h[4] == 7, h
        g.get_by_role('radio', name='Rosa').click()
        for _ in range(40):
            if not os.listdir(f'{D}/icone'): break
            time.sleep(.25)
        assert not os.listdir(f'{D}/icone')
        ok('ícone na cor: .ico com 7 tamanhos; rosa volta ao original')
        print('erros', errs); assert not errs
        fechar(q, g)
    except Exception:
        g.screenshot(path=f'{OUT}/p-falha.png'); print('erros', errs); raise
    finally:
        try: q.kill()
        except Exception: pass
