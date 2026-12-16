"""Ensaios F08 em Chromium offline, UUID criptográfico real na origem opaca."""
import json
import os
from pathlib import Path
from datetime import date,timedelta
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
results=[]
versao=json.loads((root/'package.json').read_text())['version']
quantidade_protocolos={'0.9.0':9,'0.10.0':10,'0.11.0':10,'0.12.0':10,'0.13.0':14,'0.14.0':22,'0.15.0':25,'0.15.1':25}.get(versao,8)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'),args=['--no-sandbox'])
    for width in (320,360,768,1440):
        ctx=browser.new_context(offline=True,viewport={'width':width,'height':900})
        page=ctx.new_page();page.set_default_timeout(5000);errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content(next((root / 'dist').glob('EvoluForce-*-TESTE.html')).read_text())
        def check(name,condition):
            results.append({'width':width,'case':name,'status':'PASS' if condition else 'FAIL'});assert condition,(width,name)
        def route(name):
            link=page.locator(f'#menu a[href="#{name}"]');link.click();expect(link).to_have_attribute('aria-current','page')
        def fill(name,value):page.locator('#eq-'+name).fill(value)
        def salvar():page.locator('#eq-salvar').click();expect(page.locator('#eq-status')).to_have_text('Edição registrada. Histórico preservado.')
        def novo(tipo,nome,cap,res):
            page.locator('#eq-novo').click();page.locator('#eq-tipo').select_option(tipo)
            for k,v in {'nome':nome,'modelo':'Modelo fictício','serie':'S-001','capacidade':cap,'resolucao':res,'manual':'Manual fictício','evidencia':'Ensaio fictício','verificacao':(date.today()-timedelta(days=1)).isoformat(),'validade':(date.today()+timedelta(days=20)).isoformat()}.items():fill(k,v)
        route('laboratorio');check('catálogo disponível sem senha',page.locator('#eq-conteudo').is_visible());check('catálogo da fase e suspensão bloqueada',page.locator('#eq-protocolos article').count()==quantidade_protocolos and 'forca-suspensao-v1 · bloqueado' in page.locator('#eq-protocolos').inner_text())
        route('avaliados');page.locator('#av-novo').click();page.locator('#av-nome').fill('Aluno fictício');page.locator('#av-form button[type=submit]').click();route('laboratorio')
        novo('bioimpedancia','Balança fictícia','150','151');page.locator('#eq-salvar').click();check('resolução inválida rejeitada','Confira' in page.locator('#eq-status').inner_text());fill('resolucao','0,1');salvar();check('documentação sem homologação','não homologado' in page.locator('#eq-lista').inner_text())
        novo('suspensao','Suspensão fictícia','100','0,1');page.locator('#eq-unidade').select_option('kgf');page.locator('#eq-pico').select_option('sim');fill('ancoragem','Referência fictícia');salvar();check('suspensão bloqueada','Bloqueado para força' in page.locator('#eq-lista').inner_text())
        novo('fita','Fita fictícia','200','0,1');salvar();novo('adipometro','Adipômetro fictício','80','0,1');salvar();check('quatro equipamentos atuais',page.locator('#eq-lista article').count()==4)
        check('sem overflow catálogo',page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        page.locator('#eq-novo').click();check('formulário sem overflow',page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        ax=ctx.new_cdp_session(page);nomes={n.get('name',{}).get('value') for n in ax.send('Accessibility.getFullAXTree')['nodes'] if not n.get('ignored')};check('rótulos acessíveis',all(any(isinstance(n,str) and k in n for n in nomes) for k in ['Capacidade máxima','Resolução de leitura','Data da verificação']));ax.detach();page.locator('#eq-cancelar').click()
        route('fisica');page.locator('#fis-aluno').select_option(index=1);page.locator('#fis-eq-bia').select_option(index=1);page.locator('#fis-eq-usar').click();ref=page.locator('#fis-equipamento').input_value();check('vínculo por UUID',ref.startswith('eq:') and len(ref)==39)
        page.locator('#fis-med-peso').fill('151');page.locator('#fis-calcular').click();check('capacidade impede prévia','capacidade' in page.locator('#fis-status').inner_text());page.locator('#fis-med-peso').fill('80');page.locator('#fis-med-gordura').fill('25');page.once('dialog',lambda d:d.accept());page.locator('#fis-salvar').click();expect(page.locator('#fis-status')).to_have_text('Avaliação fictícia registrada.');check('modelo e edição no histórico','Modelo fictício' in page.locator('#fis-historico').inner_text() and ref[3:] in page.locator('#fis-historico').inner_text())
        page.locator('#fis-metodo').select_option('antropometria');page.locator('#fis-med-cintura').fill('90');page.locator('#fis-med-coxa').fill('20');page.locator('#fis-eq-adip').select_option(index=1);page.locator('#fis-eq-usar').click();page.locator('#fis-calcular').click();check('instrumento faltante bloqueia cálculo','vínculos' in page.locator('#fis-status').inner_text());page.locator('#fis-eq-fita').select_option(index=1);page.locator('#fis-eq-usar').click();page.locator('#fis-calcular').click();check('múltiplos instrumentos compatíveis','Prévia calculada' in page.locator('#fis-status').inner_text());page.once('dialog',lambda d:d.accept());page.locator('#fis-salvar').click();expect(page.locator('#fis-status')).to_have_text('Avaliação fictícia registrada.')
        route('laboratorio');bal=page.locator('#eq-lista article').filter(has_text='Balança fictícia');bal.get_by_role('button',name='Revisar equipamento').click();fill('nome','Balança revisada');salvar();page.locator('#eq-historico').click();check('edição original preservada',page.locator('#eq-lista article').count()==5 and 'Edição histórica' in page.locator('#eq-lista').inner_text());page.once('dialog',lambda d:d.accept());page.locator('#eq-lista article').filter(has_text='Balança revisada').get_by_role('button',name='Arquivar').click();expect(page.locator('#eq-status')).to_have_text('Edição registrada. Histórico preservado.');check('arquivamento registra nova edição','Arquivado' in page.locator('#eq-lista').inner_text());route('fisica');page.locator('#fis-aluno').select_option(index=1);check('arquivada não consta nas opções',page.locator('#fis-eq-bia option').count()==1);check('vínculo histórico original preservado',ref[3:] in page.locator('#fis-historico').inner_text());route('avaliados');page.locator('#av-bloquear').click();route('laboratorio');check('bloqueio limpa catálogo',page.locator('#eq-conteudo').is_hidden() and page.locator('#eq-lista article').count()==0);check('sem erros JS',not errors)
        ctx.close()
    browser.close()
(root/'evidencias/interface-equipamentos-f08.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));print(len(results),'PASS')
