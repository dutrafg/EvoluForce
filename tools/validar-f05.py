"""Ensaios da interface temporária. Não homologam IndexedDB, Web Crypto ou PWA nativos."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
results=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'),args=['--no-sandbox'])
    for width in (320,360,768,1440):
        ctx=browser.new_context(offline=True,viewport={'width':width,'height':900},accept_downloads=True)
        page=ctx.new_page(); page.set_default_timeout(4000); errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content(next((root / 'dist').glob('EvoluForce-*-TESTE.html')).read_text())
        def check(name,condition):
            results.append({'width':width,'case':name,'status':'PASS' if condition else 'FAIL'})
            assert condition,name
        for route in ['inicio','avaliados','fisica','muscular','funcional','evolucao','estatistica','laboratorio','configuracoes']:
            page.locator(f'#menu a[href="#{route}"]').click(); expect(page.locator(f'#menu a[href="#{route}"]')).to_have_attribute('aria-current','page')
        check('nove rotas',True)
        page.locator('#menu a[href="#avaliados"]').click(); expect(page.locator('#av-novo')).to_be_visible(); check('acesso sem senha',page.locator('#av-novo').is_visible() and page.locator('#av-senha').is_hidden())
        check('modo temporário automático', 'Modo temporário' in page.locator('#av-status').inner_text() and 'servidor local' in page.locator('#av-status').inner_text())
        for i in range(2):
            page.locator('#av-novo').click(); page.locator('#av-nome').fill('Pessoa Teste'); page.locator('#av-nascimento').fill('2000-02-29'); page.locator('#av-cirurgias').fill('Relato fictício'); page.locator('#av-form button[type=submit]').click(); expect(page.locator('.av-item')).to_have_count(i+1)
        items=page.locator('.av-item'); check('homônimos',items.count()==2)
        ids=page.locator('.av-item .av-id').all_text_contents(); check('IDs distintos',ids[0]!=ids[1])
        items.first.get_by_role('button',name='Ver perfil').click(); check('perfil unificado',page.locator('#av-perfil').is_visible() and 'Relato fictício' in page.locator('#av-perfil-dados').inner_text()); check('foco perfil',page.evaluate('document.activeElement.id')=='av-perfil-titulo')
        page.locator('#av-perfil-fechar').click(); items.first.get_by_role('button',name='Editar').click(); page.locator('#av-nome').fill('Pessoa Editada'); page.locator('#av-form button[type=submit]').click(); expect(items.first.locator('h3')).to_have_text('Pessoa Editada')
        check('edição isolada',sorted(items.locator('h3').all_text_contents())==['Pessoa Editada','Pessoa Teste']); check('foco após salvar',page.evaluate('document.activeElement.id')=='av-perfil-titulo')
        items.first.get_by_role('button',name='Arquivar').click(); expect(items).to_have_count(1); check('arquivar',items.count()==1)
        page.locator('#av-filtro').select_option('arquivados'); check('filtro',items.count()==1)
        items.first.get_by_role('button',name='Reativar').click(); expect(items).to_have_count(0); page.locator('#av-filtro').select_option('ativos'); expect(items).to_have_count(2); check('reativar',items.count()==2)
        page.locator('#av-busca').fill('Editada'); check('pesquisa',items.count()==1)
        page.locator('#av-busca').fill(''); page.locator('#av-novo').click(); page.locator('#av-nome').fill('X'); page.locator('#av-form button[type=submit]').click(); check('validação e foco',page.locator('#av-nome').get_attribute('aria-invalid')=='true' and page.evaluate('document.activeElement.id')=='av-nome'); page.locator('#av-cancelar').click()
        items.first.get_by_role('button',name='Arquivar').click(); expect(items).to_have_count(1); page.locator('#av-filtro').select_option('arquivados'); page.once('dialog',lambda d:d.accept()); items.first.get_by_role('button',name='Excluir definitivamente').click(); expect(items).to_have_count(0); check('exclusão confirmada', 'ID reservado' in page.locator('#av-status').inner_text())
        page.locator('#av-bloquear').click(); check('bloqueio limpa interface',page.locator('#av-listagem').is_hidden() and items.count()==0 and page.locator('#av-form').is_hidden())
        check('sem overflow',page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        check('sem erros JS',not errors)
        ctx.close()
    browser.close()
(root/'evidencias/interface-f05-r07.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
print(len(results),'PASS')
