"""Fluxos novos da r10 em HTML temporário, sem utilizar registros reais."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import json
root=Path(__file__).resolve().parents[1]
html=(root/'dist/EvoluForce-F20-r10-TESTE.html').read_text()
results=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width in (320,360,768,1440):
        context=browser.new_context(offline=True,viewport={'width':width,'height':900},accept_downloads=True)
        page=context.new_page();page.set_default_timeout(4000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        try:
            page.set_content(html)
            def check(name,cond):
                results.append({'width':width,'case':name,'status':'PASS' if cond else 'FAIL'});assert cond,name
            def button(name):return page.get_by_role('button',name=name,exact=True)
            page.locator('#menu a[href="#avaliados"]').click();page.locator('#av-novo').click();page.locator('#av-nome').fill('Pessoa fictícia');page.locator('#av-form button[type=submit]').click();expect(page.locator('#av-perfil')).to_be_visible()
            button('Nova avaliação').click();expect(page.locator('#ses-painel')).to_be_visible()
            check('12 etapas selecionáveis',page.locator('#ses-campos input[type=checkbox]').count()==12)
            button('Avaliação fisica').click();check('presets restringem navegação',page.locator('#ses-etapas button').count()==6)
            page.locator('#ses-campo-peso').fill('80');button('Bioimpedância').click();page.locator('#ses-campo-gordura').fill('25');page.locator('#ses-campo-equipamentoBia').fill('Balança fictícia')
            button('Dados').click();check('etapa preenchida protegida',page.locator('#ses-campos input[type=checkbox]').nth(2).is_disabled())
            button('Avaliação muscular').click();check('preset não oculta medição',page.locator('#ses-status').inner_text().startswith('A seleção ocultaria'))
            button('Objetivos').click();page.locator('#ses-campo-proximaReavaliacao').fill('2027-01-15');button('Salvar rascunho').click();expect(page.locator('#ses-status')).to_have_text('Rascunho salvo.')
            button('Voltar ao perfil').click();expect(page.get_by_text('Rascunhos · 1',exact=True)).to_be_visible();page.get_by_text('Rascunhos · 1',exact=True).click();button('Retomar rascunho').click();expect(page.locator('#ses-campo-peso')).to_have_value('80')
            check('retomada exata do rascunho',page.locator('#ses-campo-peso').input_value()=='80' and page.locator('#ses-etapas button').count()==6)
            button('Revisão').click();button('Concluir avaliação').click();expect(page.get_by_text('Sessões concluídas · 1',exact=True)).to_be_visible()
            check('rascunho convertido em sessão',page.get_by_text('Rascunhos · 1',exact=True).count()==0)
            page.locator('#av-perfil-dados').get_by_role('button',name='Estatística',exact=True).click();expect(page.get_by_text('1 registros vigentes no período.',exact=False)).to_be_visible();button('Composição corporal').click();check('grupo estatístico selecionado',button('Composição corporal').get_attribute('aria-pressed')=='true')
            page.locator('#menu a[href="#inicio"]').click();expect(page.get_by_role('heading',name='Reavaliações programadas')).to_be_visible();check('agenda recupera data real', '2027-01-15' in page.locator('#dashboard-resumo').inner_text())
            check('avaliação recente', 'Pessoa fictícia' in page.locator('#dashboard-resumo').inner_text());check('sem erros JS',not errors);check('sem overflow',page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        except Exception as e:results.append({'width':width,'status':'FAIL','erro':str(e)[:1000],'errosJS':errors})
        finally:context.close()
    browser.close()
(root/'evidencias/interface-novas-r10.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
print(json.dumps(results,ensure_ascii=False))
