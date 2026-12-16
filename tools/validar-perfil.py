"""Valida os atalhos do perfil por UUID, sem persistência real, em Chromium offline."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
results=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'),args=['--no-sandbox'])
    for width in (320,360,768,1440):
        ctx=browser.new_context(offline=True,viewport={'width':width,'height':900})
        page=ctx.new_page();page.set_default_timeout(5000);errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content(next((root / 'dist').glob('EvoluForce-*-TESTE.html')).read_text())
        def check(name,condition):
            results.append({'width':width,'case':name,'status':'PASS' if condition else 'FAIL'})
            assert condition,(width,name)
        def route(name):
            link=page.locator(f'#menu a[href="#{name}"]');link.click();expect(link).to_have_attribute('aria-current','page')
        def perfil():return page.locator('#av-perfil-dados')
        def indicador(i):return perfil().locator('.perfil-indicadores strong').nth(i).inner_text()
        route('avaliados');check('acesso direto sem senha',page.locator('#av-novo').is_visible() and page.locator('#av-senha').is_hidden())
        ids=[]
        for i in range(2):
            page.locator('#av-novo').click();page.locator('#av-nome').fill('Homônimo de ensaio');page.locator('#av-form button[type=submit]').click();expect(page.locator('#av-perfil')).to_be_visible()
            ids.append(perfil().locator('.av-id').inner_text().split(' · ')[0][4:])
            check('abre perfil após salvar '+str(i+1),page.evaluate('document.activeElement.id')=='av-perfil-titulo')
        check('IDs diferentes',ids[0]!=ids[1]);check('ficha vazia',indicador(0)=='0' and indicador(3)=='Sem avaliação')
        perfil().get_by_role('button',name='Nova avaliação física').click();expect(page.locator('#menu a[href="#fisica"]')).to_have_attribute('aria-current','page')
        expect(page.locator('#ses-painel')).to_be_visible()
        check('nova avaliação abre fluxo unificado',page.locator('#ses-nome').inner_text()=='Homônimo de ensaio' and page.locator('#ses-campo-peso').is_visible())
        page.locator('#ses-campo-peso').fill('80')
        page.get_by_role('button',name='Bioimpedância',exact=True).click()
        page.locator('#ses-campo-equipamentoBia').fill('Balança de ensaio');page.locator('#ses-campo-gordura').fill('25')
        page.get_by_role('button',name='Revisão',exact=True).click()
        page.get_by_role('button',name='Concluir avaliação',exact=True).click()
        expect(page.locator('#menu a[href="#avaliados"]')).to_have_attribute('aria-current','page')
        check('volta à ficha e atualiza indicadores',ids[1] in perfil().locator('.av-id').inner_text() and indicador(0)=='1' and indicador(1)=='1')
        perfil().get_by_role('button',name='Histórico de avaliações').click();expect(page.locator('#menu a[href="#fisica"]')).to_have_attribute('aria-current','page')
        check('histórico abre sem editor',page.locator('#fis-form').is_hidden() and page.locator('#fis-historico article').count()==1)
        page.locator('#fis-nova').click();check('abre editor do mesmo UUID',page.locator('#fis-form').is_visible() and page.locator('#fis-aluno').input_value()==ids[1])
        page.locator('#fis-voltar-perfil').click();expect(page.locator('#menu a[href="#avaliados"]')).to_have_attribute('aria-current','page')
        outro=page.locator('#av-lista .av-item').filter(has_text=ids[0]);outro.get_by_role('button',name='Ver perfil').click()
        check('homônimo sem contaminação',ids[0] in perfil().locator('.av-id').inner_text() and indicador(0)=='0')
        perfil().get_by_role('button',name='Histórico de avaliações').click();expect(page.locator('#menu a[href="#fisica"]')).to_have_attribute('aria-current','page');check('histórico vazio do homônimo',page.locator('#fis-aluno').input_value()==ids[0] and page.locator('#fis-historico article').count()==0)
        page.locator('#fis-voltar-perfil').click();expect(page.locator('#menu a[href="#avaliados"]')).to_have_attribute('aria-current','page')
        outro.get_by_role('button',name='Arquivar').click();page.locator('#av-filtro').select_option('arquivados');outro.get_by_role('button',name='Ver perfil').click();check('arquivado somente consulta',perfil().get_by_role('button',name='Nova avaliação física').count()==0)
        perfil().get_by_role('button',name='Histórico de avaliações').click();expect(page.locator('#menu a[href="#fisica"]')).to_have_attribute('aria-current','page');check('arquivado sem editor',page.locator('#fis-form').is_hidden() and page.locator('#fis-nova').is_hidden())
        check('sem overflow',page.evaluate('document.documentElement.scrollWidth <= innerWidth'));check('sem erros JS',not errors)
        ctx.close()
    browser.close()
(root/'evidencias/interface-perfil-f08.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
print(len(results),'PASS')
