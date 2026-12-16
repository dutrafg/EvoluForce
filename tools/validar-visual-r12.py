"""Valida a apresentação em Chromium, sem dados reais nem homologação física."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright, expect
root = Path(__file__).resolve().parents[1]
html = (root/'dist/EvoluForce-F20-r12-TESTE.html').read_text()
results=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width,height in [(320,740),(360,800),(412,915),(832,384),(768,1024),(1440,900)]:
        for theme in ['light','dark']:
            compacto=width<=760 or (width<=950 and height<=500)
            ctx=browser.new_context(offline=True,viewport={'width':width,'height':height},color_scheme=theme)
            page=ctx.new_page();page.set_default_timeout(4000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            def check(name,condition):
                results.append({'largura':width,'altura':height,'tema':theme,'caso':name,'status':'PASS' if condition else 'FAIL'});assert condition,name
            def route(name):
                if compacto and page.locator('#menu-compacto').get_attribute('aria-expanded')!='true':page.locator('#menu-compacto').click()
                page.locator(f'#menu a[href="#{name}"]').click();expect(page.locator(f'#menu a[href="#{name}"]')).to_have_attribute('aria-current','page')
            def capture(name):
                if width in [360,1440]:
                    page.evaluate('window.scrollTo(0,0)')
                    page.screenshot(path=str(root/'evidencias'/f'{name}-{width}-{theme}.png'),full_page=False,animations='disabled')
            def fit():return page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            try:
                page.set_content(html);expect(page.locator('.dashboard-kpi')).to_have_count(3)
                check('tema do sistema respeitado',page.locator('html').evaluate('(e)=>getComputedStyle(e).colorScheme')==theme)
                check('dashboard sem rolagem horizontal',fit())
                capture('dashboard')
                if compacto:
                    check('menu fechado e compacto',page.locator('#menu').is_hidden() and page.locator('.lateral').evaluate('(e)=>e.getBoundingClientRect().height')<100)
                    page.locator('#menu-compacto').click();check('sete módulos acessíveis',page.locator('#menu a:visible').count()==7)
                    capture('menu');page.locator('#menu a').first.focus();page.keyboard.press('Escape');check('Escape restaura foco',page.locator('#menu').is_hidden() and page.locator('#menu-compacto').evaluate('(e)=>e===document.activeElement'))
                else:check('menu lateral completo',page.locator('#menu a:visible').count()==7 and page.locator('#menu-compacto').is_hidden())
                route('avaliados');expect(page.locator('#av-novo')).to_be_visible()
                check('menu recolhe ao navegar',not compacto or page.locator('#menu').is_hidden())
                page.locator('#av-novo').click();page.locator('#av-nome').fill('Pessoa fictícia');page.locator('#av-form button[type=submit]').click();expect(page.locator('#av-perfil')).to_be_visible()
                check('perfil e anamnese organizados',page.locator('.perfil-anamnese').count()==1 and not page.locator('.perfil-anamnese').evaluate('(e)=>e.open'))
                capture('perfil');check('perfil sem rolagem horizontal',fit())
                page.get_by_role('button',name='Nova avaliação',exact=True).click();expect(page.locator('#ses-painel')).to_be_visible()
                check('aviso de dados fictícios visível',page.locator('.ambiente-inspecao').is_visible())
                check('checkboxes compactos e alcançáveis',page.locator('#ses-campos input[type=checkbox]').first.evaluate('(e)=>e.getBoundingClientRect().width<=24 && e.closest("label").getBoundingClientRect().height>=44'))
                check('dados sem rolagem horizontal',fit());capture('dados')
                if compacto:page.locator('#ses-salto').select_option(label='Senior Fitness Test')
                else:page.locator('#ses-etapas').get_by_role('button',name='Senior Fitness Test',exact=True).click()
                check('bateria SFT visível',page.locator('.teste-disponivel').count()==7 and fit());capture('senior')
                if compacto:page.locator('#ses-salto').select_option(label='Teste de Cooper')
                else:page.locator('#ses-etapas').get_by_role('button',name='Teste de Cooper',exact=True).click()
                page.get_by_role('button',name='Registrar Corrida/caminhada de 12 minutos',exact=True).click();page.get_by_label('Distância (m)',exact=True).fill('2400');page.get_by_label('Duração efetiva (s) · esperado 720',exact=True).fill('720')
                check('Cooper preserva cálculo e layout','42,37' in page.locator('.resultado-cooper').inner_text() and fit());capture('cooper')
                route('configuracoes');check('configurações sem rolagem horizontal',fit());capture('configuracoes')
                page.locator('#tema').select_option('escuro' if theme=='light' else 'claro');check('alternância manual do tema',page.locator('html').evaluate('(e)=>getComputedStyle(e).colorScheme')==('dark' if theme=='light' else 'light'))
                check('sem erros de JavaScript',not errors)
            except Exception as exc:
                results.append({'largura':width,'altura':height,'tema':theme,'status':'FAIL','erro':str(exc)[:1200],'js':errors})
            finally:ctx.close()
    browser.close()
(root/'evidencias/interface-r12-visual.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
print('PASS',sum(x['status']=='PASS' for x in results),'FAIL',sum(x['status']=='FAIL' for x in results));print([x for x in results if x['status']=='FAIL'])
