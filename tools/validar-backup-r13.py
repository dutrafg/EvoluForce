"""Valida o seletor de versões com IndexedDB real, quando localhost é permitido."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import subprocess,time,json,urllib.request
root=Path(__file__).resolve().parents[1];resultado={'status':'BLOCKED','escopo':'PWA em origem local, cadastro sintético e versão de backup'}
servidor=subprocess.Popen(['node','tools/servidor.cjs'],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    for i in range(15):
        try:
            with urllib.request.urlopen('http://127.0.0.1:8080/pwa/index.html',timeout=1) as res:
                if res.status==200:break
        except Exception:time.sleep(.2)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=browser.new_page(accept_downloads=True);page.set_default_timeout(8000)
        try:
            page.goto('http://127.0.0.1:8080/pwa/index.html',wait_until='domcontentloaded',timeout=8000)
        except Exception as e:resultado['motivo']=str(e)[:500]
        else:
            try:
                page.locator('#menu a[href="#avaliados"]').click();expect(page.locator('#av-novo')).to_be_visible();assert page.locator('#av-atualizar').is_visible(),'persistência indisponível'
                for nome in ['Pessoa A fictícia','Pessoa B fictícia']:
                    page.locator('#av-novo').click();page.locator('#av-nome').fill(nome);page.locator('#av-form button[type=submit]').click();expect(page.locator('#av-status')).to_have_text('Cadastro criado.')
                page.locator('#menu a[href="#configuracoes"]').click();page.locator('.config-navegacao').get_by_role('button',name='Dados e backup',exact=True).click();page.locator('#av-backup details summary').click();page.locator('#av-listar-historico').click();expect(page.locator('#av-versao-anterior option').first).to_have_text('Revisão 1')
                page.locator('#av-senha-exportar').fill('senha-sintetica-123');
                with page.expect_download() as download:page.locator('#av-exportar-historico').click()
                assert download.value.path().stat().st_size>0
                resultado={'status':'PASS','escopo':resultado['escopo'],'historico':'Consulta e exportação de versão cifrada no navegador'}
            except Exception as e:resultado={'status':'FAIL','escopo':resultado['escopo'],'motivo':str(e)[:800]}
        browser.close()
finally:servidor.terminate();servidor.wait(timeout=5)
(root/'evidencias/backup-nativo-r13.json').write_text(json.dumps(resultado,ensure_ascii=False,indent=2));print(resultado)
