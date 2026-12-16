"""Ensaio do HTML em contexto temporário; não comprova persistência nativa ou instalação."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
html=next((root/'dist').glob('*-TESTE.html')).read_text()
results=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width in (320,360,768,1440):
        ctx=browser.new_context(offline=True,viewport={'width':width,'height':900})
        page=ctx.new_page();page.set_default_timeout(5000);errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        try:
            page.set_content(html)
            def check(name,condition):
                results.append({'width':width,'case':name,'status':'PASS' if condition else 'FAIL'})
                assert condition,name
            def route(name):
                link=page.locator(f'#menu a[href="#{name}"]');link.click();expect(link).to_have_attribute('aria-current','page')
            check('sete módulos visíveis',page.locator('#menu a').count()==7)
            route('avaliados');expect(page.locator('#av-novo')).to_be_visible()
            check('cadastro direto sem senha',page.locator('#av-senha').is_hidden())
            page.locator('#av-novo').click();page.locator('#av-nome').fill('Pessoa fictícia');page.locator('#av-form button[type=submit]').click();expect(page.locator('#av-perfil')).to_be_visible()
            check('perfil aberto',page.locator('#av-perfil').is_visible())
            page.get_by_role('button',name='Nova avaliação',exact=True).click();expect(page.locator('#ses-painel')).to_be_visible()
            check('menu Avaliações ativo no assistente',page.locator('#menu a[href="#avaliacoes"]').get_attribute('aria-current')=='page')
            page.locator('#ses-campo-peso').fill('80');page.get_by_role('button',name='Bioimpedância',exact=True).click();page.locator('#ses-campo-equipamentoBia').fill('Balança sintética');page.locator('#ses-campo-gordura').fill('25');page.get_by_role('button',name='Revisão',exact=True).click();page.get_by_role('button',name='Concluir avaliação',exact=True).click();expect(page.locator('#av-perfil')).to_be_visible();expect(page.get_by_text('Sessões concluídas · 1',exact=True)).to_be_visible()
            check('sessão concluída',True)
            page.locator('#av-perfil-dados').get_by_role('button',name='Estatística',exact=True).click();expect(page.get_by_text('1 registros vigentes no período.',exact=False)).to_be_visible()
            check('consulta de sessão',True)
            route('configuracoes');page.locator('#diagnostico-modo').select_option('auditoria');page.locator('#run').click();expect(page.locator('#save')).to_be_enabled(timeout=15000)
            page.locator('#detalhes summary').click();page.locator('#filtro-resultados').select_option('BLOCKED');check('resultado externo BLOCKED filtrável',page.locator('#resultados li').count()==2 and 'NATIVO' in page.locator('#resultados').inner_text())
            check('progresso integral',page.locator('#diagnostico-progresso').evaluate('(p)=>p.value===p.max'))
            check('sem erros JS',not errors)
            check('sem overflow global',page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        except Exception as e:
            results.append({'width':width,'status':'BLOCKED' if not results else 'FAIL','erro':str(e)[:1000],'errosJS':errors})
        finally:ctx.close()
    browser.close()
(root/'evidencias/interface-regressao-r10.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
print(json.dumps(results,ensure_ascii=False))
