"""PC (Electron) e iPhone (versão web) sincronizando pelo Drive falso.
Uso: python tests/sincronizar.py pasta   (antes: dist/ do PC e dist-web/ gerado com o mock)"""
import subprocess, time, os, sys, json, re, shutil, urllib.request, urllib.parse
from playwright.sync_api import sync_playwright, expect
OUT = sys.argv[1]; D = '/tmp/t/dados-sync'; shutil.rmtree(D, ignore_errors=True)
shutil.rmtree('/tmp/pages', ignore_errors=True); os.makedirs('/tmp/pages'); shutil.copytree('dist-web', '/tmp/pages/dakrooystudio')
mock = subprocess.Popen(['node', 'tests/google-mock.cjs', '4400'])
web = subprocess.Popen([sys.executable, '-m', 'http.server', '4301', '-b', '127.0.0.1', '-d', '/tmp/pages'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ctl = lambda **k: json.loads(urllib.request.urlopen('http://127.0.0.1:4400/control?set=' + urllib.parse.quote(json.dumps(k))).read())
URL = 'http://127.0.0.1:4301/dakrooystudio/'
ok = lambda s: print('ok  ', s, flush=True)
def electron():
    e = dict(os.environ, ESTUDIO_DADOS=D, ESTUDIO_GOOGLE_MOCK='http://127.0.0.1:4400', TZ='America/Sao_Paulo')
    return subprocess.Popen(['xvfb-run', '-a', '-s', '-screen 0 1440x900x24', 'node_modules/.bin/electron', 'electron/main.cjs', '--no-sandbox', '--remote-debugging-port=9333'], env=e, stdout=open('/tmp/t/el.log', 'a'), stderr=subprocess.STDOUT)
q = None
with sync_playwright() as p:
    errs = []
    try:
        # ---------- PC: YouTube com a conta do canal, sincronização com a conta pessoal ----------
        ctl(brandDrive=True)
        q = electron()
        for _ in range(60):
            try: b = p.chromium.connect_over_cdp('http://127.0.0.1:9333'); break
            except Exception: time.sleep(.5)
        g = b.contexts[0].pages[0]; g.set_default_timeout(8000); g.wait_for_timeout(1500); g.set_viewport_size({'width': 1440, 'height': 900})
        g.on('pageerror', lambda e: errs.append('PC ' + str(e)[:300]))
        btn = lambda n, **k: g.get_by_role('button', name=n, **k); link = lambda n, **k: g.get_by_role('link', name=n, **k)
        g.get_by_label('Como se chama').fill('Canal do Jota'); btn('Começar').click()
        link('Postagens', exact=True).click(); btn('Nova postagem').click(); g.get_by_label('Título', exact=True).fill('Vídeo do PC')
        g.get_by_role('tab', name='Roteiro (vazio)').click(); g.get_by_label('Roteiro', exact=True).fill('roteiro escrito no PC'); btn('Pronto', exact=True).click()
        btn('Nova postagem').click(); g.get_by_label('Título', exact=True).fill('Vou apagar no iPhone'); btn('Pronto', exact=True).click()
        link('Ajustes', exact=True).click(); btn('Conectar o YouTube').first.click()
        g.get_by_label('ID do cliente').fill('123-abc.apps.googleusercontent.com'); g.get_by_label('Chave secreta do cliente').fill('segredo'); btn('Conectar', exact=True).click()
        expect(btn('Ligar a sincronização')).to_be_visible(); g.screenshot(path=f'{OUT}/s1-pc-ligar.png')
        assert 'drive' not in ctl()['lastAuthScope'], 'YouTube pediu o Drive junto'
        ctl(noDrive=True); btn('Ligar a sincronização').click(); expect(g.get_by_text('A permissão do Google Drive ficou desmarcada. Tente de novo e marque a caixa.')).to_be_visible()
        ctl(noDrive=False); btn('Ligar a sincronização').click()
        assert ctl()['lastAuthScope'] == 'https://www.googleapis.com/auth/drive.appdata'
        ok('YouTube e Drive são logins separados (Conta de Marca não tem Drive); Drive desmarcado é explicado')
        expect(g.get_by_text(re.compile('^Sincronizado')).first).to_be_visible(timeout=15000); g.screenshot(path=f'{OUT}/s2-pc-ajustes.png')
        files = ctl()['files']; dados = [f for f in files.values() if f['name'] == 'dados.json']
        assert len(dados) == 1 and 'roteiro escrito no PC' in dados[0]['content'] and 'Clutch impossível' in dados[0]['content'], 'nuvem sem os dados'
        assert 'segredo' not in json.dumps(files) and 'refresh' not in json.dumps(files)
        ok('PC envia postagens, roteiros e o que veio do YouTube; sem chave nem token na nuvem')

        # ---------- iPhone: app web ----------
        br = p.chromium.launch(executable_path='/usr/bin/google-chrome')
        cx = br.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, timezone_id='America/Sao_Paulo', locale='pt-BR')
        w = cx.new_page(); w.set_default_timeout(8000)
        w.on('pageerror', lambda e: errs.append('WEB ' + str(e)[:300]))
        wb = lambda n, **k: w.get_by_role('button', name=n, **k)
        w.goto(URL); expect(w.get_by_text('Já usa o Estúdio do canal no PC?')).to_be_visible(); w.screenshot(path=f'{OUT}/s3-iphone-boas-vindas.png')
        man = w.evaluate("fetch(document.querySelector('link[rel=manifest]').href).then(r => r.json())"); assert man['display'] == 'standalone' and man['start_url'] == '/dakrooystudio/'
        wb('Entrar com o Google').click()
        expect(w.get_by_text('Vídeo do PC').first).to_be_visible(timeout=15000); w.wait_for_timeout(800); w.screenshot(path=f'{OUT}/s4-iphone-hoje.png')
        assert 'access_token' not in w.url
        ok('iPhone entra com o Google (só Drive) e traz tudo do PC, já com os ajustes')
        w.get_by_role('button', name='Mais telas').click(); w.get_by_role('link', name='Ajustes', exact=True).click(); wb('Conectar o YouTube').click(); w.wait_for_timeout(1500)
        w.get_by_role('button', name='Mais telas').click(); w.get_by_role('link', name='Ajustes', exact=True).click()
        expect(w.get_by_text('Conectado a Canal do Jota')).to_be_visible(timeout=10000)
        st = w.evaluate("JSON.parse(localStorage.getItem('estudio-google'))"); assert st['yt']['connected'] and st['drive']['connected']
        ok('no iPhone, o YouTube conecta à parte, com a conta do canal')
        w.get_by_role('tab', name='Hoje').click()
        w.get_by_role('tab', name='Postagens').click(); w.wait_for_timeout(300)
        wb('Fazendo', exact=False).first.click() if wb(re.compile('^Fazendo')).count() else None
        wb('Abrir Vídeo do PC').click(); expect(w.get_by_label('Roteiro', exact=True)).to_have_value('roteiro escrito no PC')
        w.get_by_label('Roteiro', exact=True).fill('roteiro editado no iPhone'); w.screenshot(path=f'{OUT}/s5-iphone-roteiro.png'); wb('Pronto', exact=True).click()
        wb('Abrir Vou apagar no iPhone').click(); wb('Excluir').click(); w.wait_for_timeout(300)
        wb('Nova ideia').click(); w.get_by_label('Ideia ou link').fill('Ideia que tive na rua'); wb('Salvar ideia').click()
        w.wait_for_timeout(5000)
        c = [f for f in ctl()['files'].values() if f['name'] == 'dados.json'][0]['content']
        assert 'roteiro editado no iPhone' in c and 'Ideia que tive na rua' in c and 'Vou apagar no iPhone' not in c
        ok('edição, exclusão e ideia nova do iPhone vão para a nuvem sozinhas')

        # ---------- de volta ao PC ----------
        g.bring_to_front(); btn('Sincronizar agora').click(); g.wait_for_timeout(1500)
        link('Ideias', exact=True).click(); expect(g.get_by_text('Ideia que tive na rua')).to_be_visible()
        link('Postagens', exact=True).click(); assert g.get_by_role('button', name='Abrir Vou apagar no iPhone').count() == 0
        btn('Abrir Vídeo do PC').click(); expect(g.get_by_label('Roteiro', exact=True)).to_have_value('roteiro editado no iPhone'); g.screenshot(path=f'{OUT}/s6-pc-recebeu.png')
        g.get_by_label('Roteiro', exact=True).fill('versão final do PC'); btn('Pronto', exact=True).click()
        ok('PC recebe as mudanças do iPhone')
        g.wait_for_timeout(5000)

        # ---------- iPhone: acesso vencido renova sozinho ----------
        venceu = "(() => { const s = JSON.parse(localStorage.getItem('estudio-google')); for (const k of ['drive', 'yt']) { s[k].until = 1; s[k].tried = 0 } localStorage.setItem('estudio-google', JSON.stringify(s)) })()"
        w.evaluate(venceu)
        w.reload(); w.wait_for_timeout(3500)
        st = w.evaluate("JSON.parse(localStorage.getItem('estudio-google'))"); assert st['drive']['until'] > 1e12 and st['yt']['until'] > 1e12, st
        w.get_by_role('tab', name='Postagens').click(); wb('Abrir Vídeo do PC').click()
        expect(w.get_by_label('Roteiro', exact=True)).to_have_value('versão final do PC', timeout=10000); wb('Pronto', exact=True).click()
        ok('os dois acessos de 1 hora vencidos renovam sozinhos ao abrir e recebem a edição do PC')
        ctl(silentOk=False)
        w.evaluate(venceu)
        w.reload(); expect(w.get_by_text('Entre de novo no Google para sincronizar com o PC.')).to_be_visible(); w.screenshot(path=f'{OUT}/s7-iphone-entrar-de-novo.png')
        ctl(silentOk=True); wb('Entrar', exact=True).click(); expect(w.get_by_text('Entre de novo no Google')).to_have_count(0); w.wait_for_timeout(500)
        if wb('Entrar', exact=True).count(): wb('Entrar', exact=True).click(); w.wait_for_timeout(500)
        ok('se não renovar sozinho, mostra um aviso com Entrar')
        w.get_by_role('button', name='Mais telas').click(); w.get_by_role('link', name='Ajustes', exact=True).click(); w.wait_for_timeout(600); w.screenshot(path=f'{OUT}/s8-iphone-ajustes.png', full_page=True)
        expect(w.get_by_text(re.compile('^Sincronizado')).first).to_be_visible()

        # ---------- Drive desligado ----------
        ctl(driveOn=False); g.bring_to_front(); link('Ajustes', exact=True).click(); btn('Sincronizar agora').click()
        expect(g.get_by_text('Ative a Google Drive API no Google Cloud para sincronizar.')).to_be_visible(); expect(g.get_by_text('Sem sincronizar').first).to_be_visible(); g.screenshot(path=f'{OUT}/s9-pc-drive-desligado.png')
        ok('Drive desligado vira aviso claro')
        # campo a campo: sem nuvem, PC muda a anotação e o iPhone muda o roteiro da mesma ficha
        link('Postagens', exact=True).click(); btn('Abrir Vídeo do PC').click(); g.get_by_role('tab', name='Postagem').click(); g.get_by_label('Anotações').fill('anotação do PC'); btn('Pronto', exact=True).click()
        w.bring_to_front(); w.get_by_role('tab', name='Postagens').click(); wb('Abrir Vídeo do PC').click(); w.get_by_role('tab', name='Roteiro', exact=True).click()
        w.get_by_label('Roteiro', exact=True).fill('roteiro do iPhone'); wb('Pronto', exact=True).click(); w.wait_for_timeout(4500)
        ctl(driveOn=True); g.bring_to_front(); link('Ajustes', exact=True).click(); btn('Sincronizar agora').click(); g.wait_for_timeout(2000)
        w.bring_to_front(); w.reload(); w.wait_for_timeout(3000)
        g.bring_to_front(); btn('Sincronizar agora').click(); g.wait_for_timeout(2000)
        link('Postagens', exact=True).click(); btn('Abrir Vídeo do PC').click(); g.get_by_role('tab', name='Postagem').click(); expect(g.get_by_label('Anotações')).to_have_value('anotação do PC')
        g.get_by_role('tab', name='Roteiro', exact=True).click(); expect(g.get_by_label('Roteiro', exact=True)).to_have_value('roteiro do iPhone'); btn('Pronto', exact=True).click()
        c = [f for f in ctl()['files'].values() if f['name'] == 'dados.json'][0]['content']; assert 'anotação do PC' in c and 'roteiro do iPhone' in c
        ok('campo a campo: anotação do PC e roteiro do iPhone, editados ao mesmo tempo, ficam os dois')
        print('erros', errs); assert not errs
        g.evaluate('setTimeout(()=>window.close(),300)'); q.wait(20)
    except Exception:
        try: g.screenshot(path=f'{OUT}/falha-pc.png'); w.screenshot(path=f'{OUT}/falha-web.png')
        except Exception: pass
        print('erros', errs); raise
    finally:
        mock.kill(); web.kill()
        try: q.kill()
        except Exception: pass
