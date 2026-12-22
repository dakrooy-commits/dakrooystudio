"""Ponte com o AutoEdit no programa (Electron), contra um AutoEdit simulado por arquivos.
Uso: npm run build:web && python tests/ponte-electron.py pasta-das-imagens"""
import subprocess, time, os, sys, json, glob, datetime
from playwright.sync_api import sync_playwright, expect
OUT = sys.argv[1]; D = '/tmp/t/dados-ponte'; P = '/tmp/t/ponte'
subprocess.run(['rm', '-rf', D, P]); os.makedirs(D + '/dados'); os.makedirs(P + '/pedidos'); os.makedirs('/tmp/t', exist_ok=True)
now = lambda: datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z')
T = '2026-12-01T12:00:00.000Z'
post = lambda i, title, stage, fmt, notes='', **k: dict(id=i, title=title, stage=stage, format=fmt, notes=notes, links=[], tema='', createdAt=T, updatedAt=T, **k)
dados = {'version': 2, 'settings': {'channel': 'dakrooy', 'onboarded': True, 'theme': 'escuro', 'timezone': 'America/Sao_Paulo'}, 'posts': [
    post('p1', 'Minhas férias mudaram', 'fazendo', 'longo', 'Na época da escola eu contava os dias.', date='2026-12-27T21:00:00.000Z'),
    post('p2', 'Meu setup novo', 'fazendo', 'longo', 'Roteiro do setup.'),
    post('p3', 'Short do natal', 'fazendo', 'short'),
    post('p4', 'Ideia solta', 'ideia', ''),
]}
open(D + '/dados/dados.txt', 'w').write(json.dumps(dados))
steps = lambda n, err=None: {k: ('feito' if i < n else 'erro' if k == err else 'pendente') for i, k in enumerate(['entender', 'decupar', 'montagem', 'legendas', 'publicacao'])}
def autoedit():
    j = {'app': 'autoedit', 'version': '3.1.0', 'updatedAt': now(), 'exe': '/nao/existe/AutoEdit.exe', 'videos': [
        {'id': 'Minhas férias 2026-12-21', 'name': 'Minhas férias mudaram', 'postId': 'p1', 'steps': steps(3), 'progress': 0.6, 'durationFinal': 612.4, 'updatedAt': now(), 'publicacao': None}]}
    open(P + '/autoedit.json.tmp', 'w').write(json.dumps(j)); os.replace(P + '/autoedit.json.tmp', P + '/autoedit.json')
autoedit()
e = dict(os.environ, ESTUDIO_DADOS=D, DAKROOY_PONTE=P, ESTUDIO_UPDATES_URL='http://127.0.0.1:1/nada')
q = subprocess.Popen(['xvfb-run', '-a', '-s', '-screen 0 1440x900x24', 'node_modules/.bin/electron', 'electron/main.cjs', '--no-sandbox', '--remote-debugging-port=9335'], env=e, stdout=open('/tmp/t/el-ponte.log', 'w'), stderr=subprocess.STDOUT)
ok = lambda s: print('ok  ', s, flush=True)
with sync_playwright() as p:
    b = None
    for _ in range(60):
        try: b = p.chromium.connect_over_cdp('http://127.0.0.1:9335'); break
        except Exception: time.sleep(.5)
    g = b.contexts[0].pages[0]; g.set_default_timeout(15000); g.set_viewport_size({'width': 1440, 'height': 900})
    btn = lambda n, **k: g.get_by_role('button', name=n, **k); link = lambda n, **k: g.get_by_role('link', name=n, **k)
    shot = lambda n: g.screenshot(path=f'{OUT}/{n}.png'); errs = []; g.on('pageerror', lambda x: errs.append(str(x)))
    try:
        expect(g.get_by_text('AutoEdit: 1 vídeo em edição')).to_be_visible(); ok('Hoje mostra "AutoEdit: 1 vídeo em edição"')
        for _ in range(40):
            if os.path.exists(P + '/estudio.json'): break
            time.sleep(.25)
        est = json.load(open(P + '/estudio.json'))
        assert est['app'] == 'estudio' and est['version'] == json.load(open('package.json'))['version'] and est['exe'], est
        ids = [x['id'] for x in est['posts']]; assert ids[:3] == ['p1', 'p2', 'p3'] and 'p4' in ids, ids
        assert est['posts'][0]['roteiro'] == 'Na época da escola eu contava os dias.'
        ok('estudio.json com as postagens, o roteiro e o exe')
        shot('ponte-estudio-hoje')
        link('Postagens', exact=True).click()
        expect(g.get_by_label('AutoEdit: 3 de 5 etapas. Próxima etapa: Legendas')).to_be_visible(); ok('cartão do longo em Fazendo mostra 3/5')
        assert g.get_by_label('AutoEdit:', exact=False).count() == 1, 'só o vídeo ligado mostra progresso'
        # a Publicação do AutoEdit chega como pedido
        autoedit()
        open(P + '/pedidos/1-teste-estudio.json', 'w').write(json.dumps({'para': 'estudio', 'acao': 'atualizarPost', 'dados': {'postId': 'p1', 'titulo': 'Eu mudei minhas férias', 'titulos': ['Eu mudei minhas férias', 'O desafio das 2 horas'], 'descricao': 'Neste vídeo eu conto como mudei minhas férias.', 'capitulos': '0:00 As férias\n2:10 Two Hours Project\n5:00 As 3 regras'}}))
        expect(g.get_by_text('O AutoEdit sugeriu título, descrição e capítulos')).to_be_visible()
        for _ in range(20):
            if not os.path.exists(P + '/pedidos/1-teste-estudio.json'): break
            time.sleep(.25)
        assert not os.path.exists(P + '/pedidos/1-teste-estudio.json'), 'pedido não foi apagado'
        expect(g.get_by_text('Sugestão do AutoEdit')).to_be_visible(); ok('atualizarPost vira sugestão no cartão e é apagado')
        shot('ponte-estudio-postagens')
        btn('Abrir Minhas férias mudaram').click()
        expect(g.get_by_role('region', name='Sugestão do AutoEdit')).to_be_visible()
        expect(g.get_by_text('Próxima etapa: Legendas', exact=False)).to_be_visible()
        g.wait_for_timeout(300); shot('ponte-estudio-ficha')
        btn('O desafio das 2 horas').click(); btn('Aplicar', exact=True).click()
        expect(g.get_by_label('Título', exact=True)).to_have_value('O desafio das 2 horas')
        notes = g.get_by_label('Anotações').input_value()
        assert notes.startswith('Na época da escola eu contava os dias.\n\n## Publicação\n\nNeste vídeo') and '2:10 Two Hours Project' in notes, notes
        expect(g.get_by_role('region', name='Sugestão do AutoEdit')).to_have_count(0); ok('Aplicar: título escolhido e "## Publicação" nas anotações')
        btn('Editar no AutoEdit').click()
        expect(g.get_by_text('Abrindo no AutoEdit')).to_be_visible()
        ped = [json.load(open(f)) for f in glob.glob(P + '/pedidos/*-autoedit.json')]
        assert len(ped) == 1 and ped[0]['acao'] == 'abrirPost' and ped[0]['dados']['postId'] == 'p1' and ped[0]['dados']['roteiro'] == 'Na época da escola eu contava os dias.', ped
        ok('Editar no AutoEdit deixa o pedido abrirPost (roteiro sem a seção Publicação)')
        for _ in range(40):
            est = json.load(open(P + '/estudio.json'))
            if est['posts'][0]['title'] == 'O desafio das 2 horas': break
            time.sleep(.25)
        assert est['posts'][0]['title'] == 'O desafio das 2 horas' and est['posts'][0]['roteiro'] == 'Na época da escola eu contava os dias.'; ok('estudio.json acompanha a mudança')
        print('erros', errs); assert not errs
    finally:
        q.terminate(); subprocess.run(['pkill', '-f', 'remote-debugging-port=9335'])
