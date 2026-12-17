"""Valida os dois artefatos reais no navegador, em documentos isolados.
Não usa banco nativo, rede ou dados pessoais; não homologa instalação PWA.
"""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
rotas=[('inicio','Início'),('avaliados','Avaliados'),('avaliacoes','Avaliações'),('evolucao','Evolução'),('estatistica','Estatística'),('biblioteca','Biblioteca'),('configuracoes','Configurações')]
resultados=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for canal,arquivo in [('inspecao','dist/EvoluForce-F20-r50-cont26-TESTE.html'),('candidato','dist-candidato/EvoluForce-F20-r50-cont26-CANDIDATO.html')]:
        page=browser.new_page(viewport={'width':390,'height':844},accept_downloads=True,reduced_motion='reduce')
        erros=[];page.on('pageerror',lambda e:erros.append(str(e)))
        page.set_content((root/arquivo).read_text(),wait_until='domcontentloaded')
        for rota,titulo in rotas:
            page.locator('#menu-compacto').click();page.locator(f'#menu a[href="#{rota}"]').click();expect(page.locator('#titulo')).to_have_text(titulo)
        expect(page.locator('.aviso-global')).to_contain_text('somente dados fictícios')
        abas=page.locator('.config-navegacao [role=tab]');abas.nth(2).click()
        if canal=='candidato':
            expect(page.locator('#ensaios-manuais')).to_be_hidden();expect(page.locator('#ensaios-manuais')).to_have_attribute('inert','')
        else:
            expect(page.locator('#ensaios-manuais')).to_be_hidden();abas.nth(1).click();page.locator('[data-preferencia="modo-interface"]').get_by_role('button',name='Avançado',exact=True).click();abas.nth(2).click();expect(page.locator('#ensaios-manuais')).to_be_visible()
        abas.nth(4).click();page.locator('#diagnostico-modo').select_option('completo');page.locator('#run').click()
        expect(page.locator('#resumo')).to_have_text('493 PASS · 0 FAIL · 0 BLOCKED',timeout=30000)
        with page.expect_download() as dl:page.locator('#save').click()
        relatorio=json.loads(Path(dl.value.path()).read_text());assert relatorio['canal']==canal and relatorio['pass']==493 and relatorio['fail']==0
        assert not erros,erros
        resultados.append({'canal':canal,'rotas':7,'pass':493,'fail':0,'piloto_visivel':canal=='inspecao','status':'PASS'})
        (root/'evidencias'/f'diagnostico-{canal}-cont26.json').write_text(json.dumps(relatorio,ensure_ascii=False,indent=2))
        page.close();print('PASS',canal,flush=True)
    browser.close()
(root/'evidencias/canais-cont26.json').write_text(json.dumps(resultados,ensure_ascii=False,indent=2))
