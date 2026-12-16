"""Valida teclado, árvore de acessibilidade e reflow. Não substitui TalkBack/NVDA."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
html = next((root / 'dist').glob('EvoluForce-*-TESTE.html')).read_text()
resultados = []

with sync_playwright() as p:
    navegador = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), args=['--no-sandbox'])
    for largura, escala, cores in [(320, 1, 'none'), (320, 2, 'none'), (768, 2, 'none'), (360, 1, 'active')]:
        contexto = navegador.new_context(offline=True, viewport={'width': largura, 'height': 850}, color_scheme='dark', forced_colors=cores, reduced_motion='reduce')
        pagina = contexto.new_page()
        pagina.set_default_timeout(4000)
        pagina.set_content(html)
        pagina.evaluate('(escala) => { document.documentElement.style.fontSize = `${escala*100}%` }', escala)
        def verificar(nome, condicao):
            resultados.append({'largura': largura, 'escala': escala, 'cores': cores, 'caso': nome, 'status': 'PASS' if condicao else 'FAIL'})
            assert condicao, f'{largura}/{escala}/{cores}: {nome}'
        def sem_overflow():
            return pagina.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth')
        for rota in ['inicio', 'avaliados', 'fisica', 'muscular', 'funcional', 'evolucao', 'estatistica', 'laboratorio', 'configuracoes']:
            link = pagina.locator(f'#menu a[href="#{rota}"]')
            link.focus(); pagina.keyboard.press('Enter')
            expect(link).to_have_attribute('aria-current', 'page')
            verificar('reflow e teclado: '+rota, sem_overflow())
        pagina.locator('#menu a[href="#avaliados"]').focus(); pagina.keyboard.press('Enter')
        expect(pagina.locator('#titulo')).to_be_focused()
        verificar('sem senha em Avaliados', pagina.locator('#av-senha').is_hidden() and pagina.locator('#av-novo').is_visible())
        pagina.locator('#av-novo').focus(); pagina.keyboard.press('Enter')
        verificar('editor aberto por teclado e foco inicial', pagina.locator('#av-form').is_visible() and pagina.evaluate('document.activeElement.id') == 'av-nome')
        verificar('reflow editor aberto', sem_overflow())
        ax = contexto.new_cdp_session(pagina)
        arvore = ax.send('Accessibility.getFullAXTree')['nodes']
        nomes = {n.get('name',{}).get('value') for n in arvore if not n.get('ignored')}
        verificar('nomes acessíveis do formulário', any(isinstance(n,str) and 'Nome' in n for n in nomes) and any(isinstance(n,str) and 'Data de nascimento' in n for n in nomes) and 'Salvar cadastro' in nomes)
        pagina.locator('#av-nome').fill('X')
        pagina.locator('#av-form button[type="submit"]').focus(); pagina.keyboard.press('Enter')
        verificar('erro vinculado ao campo', pagina.locator('#av-nome').get_attribute('aria-describedby')=='av-nome-erro' and pagina.locator('#av-nome').get_attribute('aria-invalid')=='true' and bool(pagina.locator('#av-nome-erro').inner_text()) and pagina.evaluate('document.activeElement.id')=='av-nome')
        pagina.locator('#av-nome').fill('Pessoa fictícia')
        verificar('erro removido após edição', not pagina.locator('#av-nome-erro').inner_text() and pagina.locator('#av-nome').get_attribute('aria-invalid') is None)
        pagina.locator('#av-form button[type="submit"]').focus(); pagina.keyboard.press('Enter')
        expect(pagina.locator('.av-item')).to_have_count(1)
        pagina.locator('.av-item').get_by_role('button', name='Ver perfil').focus(); pagina.keyboard.press('Enter')
        verificar('perfil e retorno de foco', pagina.evaluate('document.activeElement.id')=='av-perfil-titulo' and sem_overflow())
        pagina.locator('#av-perfil-fechar').focus(); pagina.keyboard.press('Enter')
        verificar('retorno para novo avaliado', pagina.evaluate('document.activeElement.id')=='av-novo')
        pagina.locator('#av-bloquear').focus(); pagina.keyboard.press('Enter')
        verificar('bloqueio elimina lista e perfil', pagina.locator('#av-listagem').is_hidden() and pagina.locator('#av-perfil').is_hidden() and pagina.locator('#av-form').is_hidden())
        ax.detach(); contexto.close()
    navegador.close()
(root / 'evidencias/acessibilidade-f05-r07.json').write_text(json.dumps(resultados, ensure_ascii=False, indent=2))
print(len(resultados), 'PASS; sem leitores de tela físicos')
