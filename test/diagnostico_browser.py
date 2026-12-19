"""Executa os três modos pela interface real, exporta evidências e verifica isolamento."""
import os, pathlib, http.server, threading, json
from functools import partial
from playwright.sync_api import sync_playwright, expect
root=pathlib.Path(__file__).resolve().parents[1]
out=root/'evidencias/r30'
class Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Servidor,directory=str(root/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_address[1]}/'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox'])
    page=browser.new_page(accept_downloads=True,viewport={'width':1200,'height':850})
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url);page.get_by_label('Senha (mínimo 12 caracteres)').fill('senha-ficticia-123')
    page.get_by_role('button',name='Criar cofre').click()
    page.get_by_role('button',name='Ajustes',exact=True).click()
    page.get_by_role('button',name='Todos os ajustes',exact=True).click()
    def bancos():return page.evaluate('async()=> (await indexedDB.databases()).map(x=>x.name).sort()')
    def real():return page.evaluate("""async()=>{const nome=(await indexedDB.databases()).find(x=>x.name.startsWith('evoluforce-2')).name;const d=await new Promise((ok,err)=>{const r=indexedDB.open(nome);r.onsuccess=()=>ok(r.result);r.onerror=()=>err(r.error)});const t=d.transaction(['meta','registros']);const read=r=>new Promise((ok,err)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>err(r.error)});const a=await Promise.all([read(t.objectStore('meta').getAll()),read(t.objectStore('registros').getAll())]);d.close();return JSON.stringify(a)}""")
    inicial=bancos();original=real()
    for nome in ['Rápido','Completo','Auditoria','Cancelado','Cancelado-nativo']:
        page.get_by_role('button',name='Auditoria' if nome.startswith('Cancelado') else nome,exact=True).click()
        if nome.startswith('Cancelado'):
            if nome=='Cancelado-nativo':
                page.wait_for_function("() => {const p=document.querySelector('.diag-progresso');return p && p.value>=57}",timeout=120000)
            expect(page.get_by_role('button',name='Cancelar',exact=True)).to_be_enabled()
            page.get_by_role('button',name='Cancelar',exact=True).click()
        botao=page.get_by_role('button',name='Exportar diagnóstico JSON')
        expect(botao).to_be_visible(timeout=240000)
        assert page.locator('.diag-item').count()==0
        assert page.locator('.diag-resumo').count()==1
        with page.expect_download() as dl:botao.click()
        dados=json.loads(pathlib.Path(dl.value.path()).read_text())
        (out/f'diagnostico-{nome.lower()}.json').write_text(json.dumps(dados,ensure_ascii=False,indent=2))
        print(nome,dados['contagem'],flush=True)
        for x in dados['resultados']:
            if x['estado']=='FAIL': print('FAIL',x,flush=True)
        assert dados['revisao']=='beta.2-r20' and dados['contagem']['FAIL']==0
        assert len({x['id'] for x in dados['resultados']})==len(dados['resultados'])
        assert sum(dados['contagem'].values())==len(dados['resultados'])
        assert dados['cancelado']==nome.startswith('Cancelado')
        if nome.startswith('Cancelado'):assert dados['contagem']['NAO_EXECUTADO']>0
        if nome=='Auditoria':
            for n in [100,1000,10000,50000]:
                assert any(x['estado']=='PASS' and x.get('metricas',{}).get('registros')==n for x in dados['resultados'])
        assert bancos()==inicial and real()==original
        assert page.evaluate("""async()=>{const d=await navigator.storage.getDirectory();for await(const k of d.keys())if(k.startsWith('ef-diag-'))return false;return true}""")
    assert not errors,errors
    print('PASS: três modos, cancelamento, JSON, sandbox removido, cofre inalterado e ausência de exceções JS',flush=True)
    browser.close()
server.shutdown()
