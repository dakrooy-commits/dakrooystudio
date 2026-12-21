"""Fluxo básico pela interface (navegador). Uso: python tests/fluxo.py URL pasta"""
import sys, re, json
from playwright.sync_api import sync_playwright, expect
URL, OUT = sys.argv[1], sys.argv[2]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    cx = b.new_context(viewport={'width': 1440, 'height': 900}, timezone_id='America/Sao_Paulo', locale='pt-BR')
    g = cx.new_page(); errs = []; g.set_default_timeout(6000)
    g.on('pageerror', lambda e: errs.append('ERRO ' + str(e)[:300]))
    g.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' else None)
    btn = lambda n, **k: g.get_by_role('button', name=n, **k); link = lambda n, **k: g.get_by_role('link', name=n, **k)
    shot = lambda n: g.screenshot(path=f'{OUT}/{n}.png'); ok = lambda s: print('ok  ', s, flush=True)
    try:
        # dados da versão 1 viram postagens
        old = {"version": 1, "ideas": [{"id": "i1", "title": "Ideia antiga", "format": "short", "refIds": [], "videoIds": [], "note": "nota"}], "videos": [{"id": "v1", "title": "Vídeo em edição", "format": "longo", "stage": "edicao", "plannedAt": "2099-01-01T21:00:00Z", "promise": "promessa", "blocks": [{"text": "fala do roteiro"}], "refIds": [], "pairs": []}], "tasks": [], "refs": [], "settings": {"channel": "Canal do Jota", "onboarded": True, "goalShort": 2, "goalLongo": 1, "formats": "ambos", "days": [5]}}
        g.goto(URL); g.evaluate("d => new Promise(ok => { const r = indexedDB.open('estudio', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(JSON.stringify(d), 'dados'); t.oncomplete = ok } })", old)
        g.reload(); g.wait_for_timeout(700); shot('01-hoje')
        link('Ideias', exact=True).click(); expect(g.get_by_text('Ideia antiga')).to_be_visible()
        link('Postagens', exact=True).click(); btn('Abrir Vídeo em edição').click()
        expect(g.get_by_label('Roteiro', exact=True)).to_have_value('fala do roteiro'); g.get_by_role('tab', name='Postagem').click(); expect(g.get_by_label('Anotações')).to_have_value('promessa'); g.keyboard.press('Escape'); ok('dados antigos migrados, roteiro antigo na aba Roteiro')
        # ideia rápida → fazer
        link('Ideias', exact=True).click(); f = g.get_by_label('Adicionar ideia', exact=True)
        f.fill('Quanto custa o inventário do molodoy? https://youtu.be/abcdefghijk'); f.press('Enter'); shot('02-ideias')
        expect(g.get_by_text('Quanto custa o inventário do molodoy?')).to_be_visible()
        g.get_by_role('button', name='Fazer').first.click(); g.wait_for_timeout(200)
        link('Postagens', exact=True).click(); btn('Abrir Quanto custa').click(); shot('03-ficha')
        expect(g.get_by_text('youtu.be/abcdefghijk')).to_be_visible()
        btn('Short', exact=True).click(); btn('Marcar data').click()
        dl = g.get_by_role('dialog', name='Marcar data'); dl.get_by_role('button', name='Próximo mês').click(); dl.get_by_role('button', name=re.compile(', 10 de ')).first.click()
        dl.get_by_label('Horário (opcional)').fill('1900'); btn('Salvar data').click(); btn('Pronto', exact=True).click(); ok('ideia vira postagem com link, formato e data')
        # roteiro: colar, ler em tela cheia, Esc fecha só a leitura
        btn('Abrir Quanto custa').click(); g.get_by_role('tab', name='Roteiro (vazio)').click()
        g.get_by_label('Roteiro', exact=True).fill('Esse cara joga com um inventário que vale uma casa.\n\nSó essa skin já custa mais que o resto das pistolas. ' * 20)
        expect(g.get_by_text('palavras, cerca de', exact=False)).to_be_visible(); shot('03b-roteiro')
        btn('Ler para gravar').click(); expect(g.get_by_role('dialog', name='Roteiro de Quanto custa o inventário do molodoy?')).to_be_visible()
        btn('Aumentar letra').click(); shot('03c-leitura'); g.keyboard.press('Escape')
        expect(g.get_by_role('tab', name='Roteiro', exact=True)).to_be_visible(); btn('Pronto', exact=True).click()
        expect(g.get_by_text('Com roteiro').first).to_be_visible(); ok('roteiro colado, leitura em tela cheia e Esc fecha só a leitura')
        # arrastar para agendado
        src = btn('Abrir Quanto custa').locator('xpath=..'); src.drag_to(g.get_by_text('Arraste uma postagem para cá').first); g.wait_for_timeout(300)
        expect(g.get_by_text('Movido para Agendado')).to_be_visible(); shot('04-postagens'); ok('arrastar entre colunas')
        link('Calendário', exact=True).click(); btn('Mês').click(); btn('Próximo').click(); expect(g.get_by_text('Quanto custa o inventário do molodoy?').first).to_be_visible(); shot('05-calendario'); ok('calendário')
        link('Hoje', exact=True).click(); expect(g.get_by_text(re.compile('Sai '))).to_be_visible(); shot('06-hoje')
        # atrasado → publicado conta na meta
        link('Postagens', exact=True).click(); btn('Nova postagem').click(); g.get_by_label('Título', exact=True).fill('Short de ontem'); btn('Short', exact=True).click()
        btn('Marcar data').click(); g.get_by_role('dialog', name='Marcar data').get_by_role('button', name=re.compile('Mês anterior')).count()
        import datetime; y = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-3))) - datetime.timedelta(hours=1)
        dl = g.get_by_role('dialog', name='Marcar data'); dl.get_by_role('button', name=re.compile(f', {y.day} de ')).first.click(); dl.get_by_label('Horário (opcional)').fill(y.strftime('%H%M')); btn('Salvar data').click(); btn('Pronto', exact=True).click()
        link('Hoje', exact=True).click(); expect(g.get_by_text('Já saiu?')).to_be_visible(); shot('07-atrasado')
        btn('Marcar como publicado').click(); expect(g.get_by_text('1/2', exact=True)).to_be_visible(); ok('atrasado vira publicado e conta na meta')
        link('Números', exact=True).click(); shot('08-numeros-web')
        g.keyboard.press('Control+k'); g.get_by_label('Buscar').last.fill('molodoy'); expect(g.get_by_role('dialog').get_by_text('Quanto custa', exact=False)).to_be_visible(); g.keyboard.press('Escape')
        link('Ajustes', exact=True).click(); btn('Escuro').click(); link('Hoje', exact=True).click(); g.wait_for_timeout(300); shot('09-escuro')
        g.set_viewport_size({'width': 390, 'height': 844}); g.wait_for_timeout(400); shot('m1-hoje')
        g.get_by_role('tab', name='Postagens').click(); shot('m2-postagens'); btn('Agendado 1').click(); btn('Abrir Quanto custa').click(); g.get_by_role('tab', name='Roteiro', exact=True).click(); shot('m3-ficha'); btn('Ler para gravar').click(); shot('m3b-leitura'); btn('Fechar leitura').click(); g.keyboard.press('Escape')
        g.get_by_role('tab', name='Ideias').click(); shot('m4-ideias'); btn('Nova ideia').click(); shot('m5-captura')
        w = g.evaluate('document.documentElement.scrollWidth'); assert w == 390, w
        print('erros', errs); assert not [e for e in errs if e.startswith('ERRO')]
    except Exception:
        shot('falha'); print('erros', errs); raise
