"""Aviso de atualização no programa (Electron), contra um GitHub falso. Uso: python tests/atualizacao-electron.py pasta"""
import subprocess, time, os, sys, json, urllib.request, urllib.parse
from playwright.sync_api import sync_playwright, expect
OUT = sys.argv[1]; D = '/tmp/t/dados-upd'; PDIR = '/tmp/t/portatil'; subprocess.run(['rm', '-rf', D, PDIR]); os.makedirs(PDIR)
import hashlib; BLOB = os.urandom(3_000_000); SHA = hashlib.sha256(BLOB).hexdigest()
mock = subprocess.Popen(['node', 'tests/google-mock.cjs', '4401']); time.sleep(1)
ctl = lambda **k: urllib.request.urlopen('http://127.0.0.1:4401/control?set=' + urllib.parse.quote(json.dumps(k))).read()
TDIR = '/tmp/t/instalado'; subprocess.run(['rm', '-rf', TDIR]); os.makedirs(TDIR)
def start(instalado=False):
    e = dict(os.environ, ESTUDIO_DADOS=D, ESTUDIO_UPDATES_URL='http://127.0.0.1:4401/releases/latest', ESTUDIO_UPDATE_NO_LAUNCH='1')
    if instalado: e.update(ESTUDIO_INSTALADO='1', ESTUDIO_INSTALADO_TMP=TDIR)
    else: e['PORTABLE_EXECUTABLE_DIR'] = PDIR
    return subprocess.Popen(['xvfb-run', '-a', '-s', '-screen 0 1440x900x24', 'node_modules/.bin/electron', 'electron/main.cjs', '--no-sandbox', '--remote-debugging-port=9334'], env=e, stdout=open('/tmp/t/el.log', 'a'), stderr=subprocess.STDOUT)
ok = lambda s: print('ok  ', s, flush=True)
with sync_playwright() as p:
    def conn():
        for _ in range(60):
            try: return p.chromium.connect_over_cdp('http://127.0.0.1:9334')
            except Exception: time.sleep(.5)
    q = start(); b = conn(); g = b.contexts[0].pages[0]; g.set_default_timeout(15000); g.set_viewport_size({'width': 1440, 'height': 900})
    btn = lambda n, **k: g.get_by_role('button', name=n, **k); link = lambda n, **k: g.get_by_role('link', name=n, **k)
    shot = lambda n: g.screenshot(path=f'{OUT}/{n}.png'); errs = []; g.on('pageerror', lambda e: errs.append(str(e)))
    try:
        g.get_by_label('Como se chama').fill('Canal'); btn('Começar').click()
        link('Ajustes', exact=True).click(); expect(g.get_by_text('Você está na versão 2.4.2.')).to_be_visible()
        btn('Procurar atualização').click(); expect(g.get_by_text('Ainda não há versões publicadas.')).to_be_visible(); ok('sem versões publicadas')
        ctl(release={'tag_name': 'v2.4.2', 'html_url': 'https://github.com/x/y/releases/tag/v2.4.2', 'assets': []})
        btn('Procurar atualização').click(); expect(g.get_by_text('Você está na versão mais recente.')).to_be_visible()
        assert btn('Atualizar para a versão 2.4.2').count() == 0; ok('mesma versão não avisa')
        ctl(release={'tag_name': 'v2.5.0', 'body': 'Corrige as postagens duplicadas.', 'html_url': 'https://github.com/x/y/releases/tag/v2.5.0', 'published_at': '2026-12-22T12:00:00Z',
                     'assets': [{'name': 'Estudio-do-canal-Setup-2.5.0.exe', 'size': 1, 'browser_download_url': 'http://127.0.0.1:4401/velho.exe'}, {'name': 'Estudio-do-canal-2.5.0.exe', 'size': len(BLOB), 'digest': 'sha256:' + SHA, 'browser_download_url': 'http://127.0.0.1:4401/arquivo.exe'}]})
        open('/tmp/t/blob.bin', 'wb').write(BLOB)
        g.evaluate('setTimeout(()=>window.close(),200)'); q.wait(20)
        q = start(); b = conn(); g = b.contexts[0].pages[0]; g.set_default_timeout(15000); g.set_viewport_size({'width': 1440, 'height': 900})
        btn('Atualizar para a versão 2.5.0').click(); expect(g.get_by_text('Corrige as postagens duplicadas.')).to_be_visible(); shot('u1-painel')
        btn('Atualizar agora').click(); expect(g.get_by_text('A versão nova vai abrir em instantes', exact=False)).to_be_visible(); shot('u3-instalado')
        got = open(PDIR + '/Estudio-do-canal-2.5.0.exe', 'rb').read(); assert got == BLOB, 'arquivo diferente'
        assert not [f for f in os.listdir(PDIR) if f.endswith('.baixando')]
        ok('Atualizar agora baixa o .exe novo para a pasta do programa e confere o arquivo')
        g.keyboard.press('Escape'); link('Ajustes', exact=True).click(); expect(g.get_by_text('Você está na versão 2.4.2. A 2.5.0 está disponível.')).to_be_visible(); shot('u2-ajustes')
        ok('versão nova aparece sozinha na barra lateral e em Ajustes')
        g.evaluate('setTimeout(()=>window.close(),200)'); q.wait(20)
        q = start(instalado=True); b = conn(); g = b.contexts[0].pages[0]; g.set_default_timeout(15000); g.set_viewport_size({'width': 1440, 'height': 900})
        g.on('pageerror', lambda e: errs.append(str(e)))
        btn('Atualizar para a versão 2.5.0').click(); btn('Atualizar agora').click(); expect(g.get_by_text('A versão nova vai abrir em instantes', exact=False)).to_be_visible()
        assert open(TDIR + '/Estudio-do-canal-2.5.0.exe', 'rb').read() == BLOB
        ok('instalado: baixa o .exe novo, confere e ele se instala por cima')
        print('erros', errs); assert not errs
        g.evaluate('setTimeout(()=>window.close(),200)'); q.wait(20)
    except Exception:
        shot('falha'); print('erros', errs); raise
    finally:
        mock.kill()
        try: q.kill()
        except Exception: pass
