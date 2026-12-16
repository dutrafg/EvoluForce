"""Inspeção da avaliação atual em Chromium, origem temporária e dados sintéticos."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import json
root=Path(__file__).resolve().parents[1]; html=(root/'dist/EvoluForce-F20-r13-TESTE.html').read_text(); results=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width in (320,360,768,1440):
        context=browser.new_context(offline=True,viewport={'width':width,'height':900},accept_downloads=True)
        page=context.new_page();page.set_default_timeout(3500);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        def check(name,cond):
            results.append({'width':width,'case':name,'status':'PASS' if cond else 'FAIL'});assert cond,name
        def button(name):return page.get_by_role('button',name=name,exact=True)
        def stage(name):
            if width<=760:page.locator('#ses-salto').select_option(label=name)
            else:button(name).click()
        try:
            page.set_content(html)
            
            if width<=760:page.locator('#menu-compacto').click()
            page.locator('#menu a[href="#avaliados"]').click();page.locator('#av-novo').click();page.locator('#av-nome').fill('Pessoa fictícia');page.locator('#av-form button[type=submit]').click();expect(page.locator('#av-perfil')).to_be_visible()
            check('perfil sem UUID completo e cards antigos', 'ID:' not in page.locator('#av-perfil-dados').inner_text() and 'Bioimpedância' not in page.locator('#av-perfil-dados').inner_text())
            button('Nova avaliação').click();expect(page.locator('#ses-painel')).to_be_visible()
            check('10 etapas atuais e nenhuma retirada',page.locator('#ses-etapas button').all_text_contents()==['Dados','Força Membros inferiores','Força Membros superiores','Senior Fitness Test','Teste de Cooper','Resistência muscular','Mapa corporal','Postura observacional','Observações do profissional','Revisão'])
            check('7 etapas opcionais',page.locator('#ses-campos input[type=checkbox]').count()==7)
            check('sem overflow inicial',page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
            stage('Senior Fitness Test');check('seis testes e alternativa',page.locator('.teste-disponivel').count()==7)
            page.get_by_role('button',name='Registrar Sentar e levantar (30 s)',exact=True).click()
            page.get_by_label('Repetições',exact=True).fill('12');page.get_by_label('Duração efetiva (s) · esperado 30',exact=True).fill('30')
            check('sem overflow na bateria',page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
            stage('Teste de Cooper');page.get_by_role('button',name='Registrar Corrida/caminhada de 12 minutos',exact=True).click()
            page.get_by_label('Distância (m)',exact=True).fill('2400');page.get_by_label('Duração efetiva (s) · esperado 720',exact=True).fill('719')
            check('Cooper incompleto não estima','indisponível' in page.locator('.resultado-cooper').inner_text())
            page.get_by_label('Duração efetiva (s) · esperado 720',exact=True).fill('720');check('Cooper calcula VO2','42,37' in page.locator('.resultado-cooper').inner_text())
            stage('Observações do profissional');page.locator('#ses-campo-relatoProfissional').fill('Relato fictício da avaliação.\nSegunda linha.')
            button('Salvar rascunho').click();expect(page.locator('#ses-status')).to_have_text('Rascunho salvo.')
            page.locator('.sessao-opcoes summary').click();button('Voltar ao perfil').click();page.get_by_text('Rascunhos · 1',exact=True).click();button('Retomar rascunho').click();stage('Observações do profissional')
            check('rascunho preserva relato',page.locator('#ses-campo-relatoProfissional').input_value()=='Relato fictício da avaliação.\nSegunda linha.')
            stage('Revisão');check('revisão mostra relato e não mostra etapas vazias removidas','Relato fictício' in page.locator('#ses-campos').inner_text() and 'Bioimpedância' not in page.locator('#ses-campos').inner_text())
            button('Concluir avaliação').click();expect(page.get_by_text('Sessões concluídas · 1',exact=True)).to_be_visible()
            check('sessão concluída e rascunho removido',page.get_by_text('Rascunhos · 1',exact=True).count()==0)
            page.get_by_text('Sessões concluídas · 1',exact=True).click();check('histórico preserva relato','Relato fictício' in page.locator('#av-perfil-dados').inner_text())
            page.locator('#av-perfil-dados').get_by_role('button',name='Estatística',exact=True).click();expect(page.get_by_text('1 registros vigentes no período.',exact=False)).to_be_visible()
            check('estatística tem novos grupos',button('Senior Fitness Test').is_visible() and button('Teste de Cooper').is_visible() and button('Composição corporal').count()==0)
            check('sem erros JS',not errors);check('sem overflow final',page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        except Exception as e:results.append({'width':width,'status':'FAIL','erro':str(e)[:1200],'errosJS':errors})
        finally:context.close()
    browser.close()
(root/'evidencias/interface-r13-fluxo.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
print('PASS',sum(r['status']=='PASS' for r in results),'FAIL',sum(r['status']=='FAIL' for r in results));print([r for r in results if r['status']=='FAIL'])
