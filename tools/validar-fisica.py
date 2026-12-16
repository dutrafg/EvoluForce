"""Ensaios F06–F07 em Chromium com origem opaca; UUID criptográfico real."""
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
            results.append({'width':width,'case':name,'status':'PASS' if condition else 'FAIL'});assert condition,name
        def route(name):
            link=page.locator(f'#menu a[href="#{name}"]');link.click();expect(link).to_have_attribute('aria-current','page')
        def fill(name,value):page.locator('#fis-med-'+name).fill(value)
        def salvar():
            page.once('dialog',lambda d:d.accept());page.locator('#fis-salvar').click();expect(page.locator('#fis-status')).to_have_text('Avaliação fictícia registrada.')
        route('fisica');check('avaliação disponível sem senha',page.locator('#fis-conteudo').is_visible() and page.locator('#fis-aluno option').count()==1)
        route('avaliados')
        for _ in range(2):
            page.locator('#av-novo').click();page.locator('#av-nome').fill('Homônimo fictício');page.locator('#av-nascimento').fill('2000-01-01');page.locator('#av-form button[type=submit]').click()
        route('fisica');opts=page.locator('#fis-aluno option').all_text_contents();check('opções distinguem homônimos por UUID',len(opts)==3 and opts[1]!=opts[2]);page.locator('#fis-aluno').select_option(index=1)
        page.locator('#fis-equipamento').fill('Balança ensaio');fill('peso','80');fill('estatura','180');fill('gordura','25');fill('muscularKg','32');page.locator('#fis-calcular').click()
        check('BIA massa livre e gordura', 'Massa livre de gordura (kg): 60' in page.locator('#fis-resultados').inner_text() and 'Massa gorda (kg): 20' in page.locator('#fis-resultados').inner_text());salvar();check('BIA no histórico',page.locator('#fis-historico article').count()==1)
        page.locator('#fis-metodo').select_option('antropometria');check('campos específicos isolados',page.locator('#fis-bia').is_hidden() and page.locator('#fis-ant').is_visible());page.locator('#fis-equipamento').fill('Adipômetro ensaio');fill('peso','80');fill('cintura','90');fill('quadril','100');fill('peitoral','15');fill('abdominal','20');fill('coxa','25');page.locator('#fis-protocolo').select_option('jp3-m-v1');page.locator('#fis-calcular').click();check('JP3 e RCQ presentes','RCQ: 0,9' in page.locator('#fis-resultados').inner_text() and 'Gordura corporal (%): Não informado' not in page.locator('#fis-resultados').inner_text());salvar();check('dois métodos no histórico',page.locator('#fis-historico article').count()==2)
        page.locator('#fis-aluno').select_option(index=2);check('segundo homônimo sem histórico',page.locator('#fis-historico article').count()==0);check('troca de aluno limpa medidas',page.locator('#fis-med-peso').input_value()=='')
        page.locator('#fis-equipamento').fill('Balança ensaio');fill('peso','80');fill('gordura','101');page.locator('#fis-calcular').click();check('valor inválido não calculado',page.locator('#fis-resultados').inner_text()=='' and 'Confira' in page.locator('#fis-status').inner_text())
        page.locator('#fis-aluno').select_option(index=1);check('histórico anterior intacto',page.locator('#fis-historico article').count()==2);check('sem overflow',page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        page.locator('#fis-metodo').select_option('antropometria');check('sem overflow antropometria',page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        # Árvore de acessibilidade com campos do módulo novo.
        ax=ctx.new_cdp_session(page);nomes={n.get('name',{}).get('value') for n in ax.send('Accessibility.getFullAXTree')['nodes'] if not n.get('ignored')};check('rótulos acessíveis',any(isinstance(n,str) and 'Cintura (cm)' in n for n in nomes) and any(isinstance(n,str) and 'Peitoral (mm)' in n for n in nomes));ax.detach()
        # Correção e anulação pelo formulário, sem reescrever o original.
        page.locator('#fis-historico article').filter(has_text='Bioimpedância').get_by_role('button',name='Revisar avaliação').click()
        check('modo de revisão preserva método',page.locator('#fis-metodo').is_disabled() and page.locator('#fis-med-peso').input_value()=='80')
        fill('peso','81');page.locator('#fis-salvar').click();check('motivo obrigatório','motivo' in page.locator('#fis-status').inner_text())
        page.locator('#fis-motivo').fill('Correção de peso');page.once('dialog',lambda d:d.accept());page.locator('#fis-salvar').click();expect(page.locator('#fis-status')).to_have_text('Correção registrada. Original preservado.')
        check('original preservado e corrigido vigente',page.locator('#fis-historico article').count()==3 and 'Registro original superado' in page.locator('#fis-historico').inner_text() and 'Peso (kg): 81' in page.locator('#fis-historico').inner_text() and 'Peso (kg): 80' in page.locator('#fis-historico').inner_text())
        page.locator('#fis-historico article').filter(has_text='Correção vigente').get_by_role('button',name='Revisar avaliação').click();page.locator('#fis-motivo').fill('Registro duplicado');page.once('dialog',lambda d:d.accept());page.locator('#fis-anular').click();expect(page.locator('#fis-status')).to_have_text('Avaliação anulada. Original preservado.')
        check('anulação não possui ação de revisão',page.locator('#fis-historico article').filter(has_text='Anulação — registro sem validade').get_by_role('button',name='Revisar avaliação').count()==0)
        check('histórico completo preserva quatro registros',page.locator('#fis-historico article').count()==4)
        page.locator('#fis-aluno').select_option(index=2);check('segundo aluno segue independente',page.locator('#fis-historico article').count()==0)
        page.locator('#fis-aluno').select_option(index=1);page.locator('#fis-metodo').select_option('antropometria');page.locator('#fis-protocolo').select_option('jp3-m-v1');page.locator('#fis-data').fill('2025-12-31');page.locator('#fis-data').dispatch_event('change');check('idade civil automática e somente leitura',page.locator('#fis-idade').input_value()=='25' and page.locator('#fis-idade').get_attribute('readonly') is not None)
        if width==360:
            # 47 novas avaliações pela interface: 51 eventos no histórico.
            page.locator('#fis-metodo').select_option('bia')
            for n in range(47):
                page.locator('#fis-equipamento').fill('Balança paginação');fill('peso','80');salvar()
            check('primeira página tem 50 registros',page.locator('#fis-historico article').count()==50 and 'Página 1 de 2' in page.locator('#fis-pagina').inner_text())
            page.locator('#fis-next').click();check('última página tem registro restante',page.locator('#fis-historico article').count()==1 and page.locator('#fis-next').is_disabled())
            page.locator('#fis-prev').click();check('retorno à primeira página',page.locator('#fis-historico article').count()==50 and page.locator('#fis-prev').is_disabled())
        route('avaliados');page.locator('#av-bloquear').click();route('fisica');check('bloqueio remove histórico e opções',page.locator('#fis-conteudo').is_hidden() and page.locator('#fis-historico article').count()==0 and page.locator('#fis-aluno option').count()==0);check('sem erros JS',not errors)
        ctx.close()
    browser.close()
(root/'evidencias/interface-fisica-r02.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));print(len(results),'PASS')
