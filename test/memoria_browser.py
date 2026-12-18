"""Amostra heap JS via CDP durante o lote nativo de 50.000; não mede RAM física."""
import os, pathlib, http.server, threading, json, time
from functools import partial
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
class Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Servidor,directory=str(root/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_address[1]}/'
bundle=(root/'dist/app.js').read_text()
fim='req("interface/app.cjs");})();'
assert fim in bundle
bundle=bundle.replace(fim,'return req("diagnostico/cenarios.cjs");})();')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox','--enable-precise-memory-info'])
    page=browser.new_page();page.goto(url);page.evaluate('globalThis.efTeste='+bundle)
    cdp=page.context.new_cdp_session(page)
    def heap():return cdp.send('Runtime.getHeapUsage')
    inicial=heap();amostras=[inicial];start=time.monotonic()
    page.evaluate("""()=>{globalThis.memTeste={concluido:false};efTeste.lote(50000,()=>false).then(r=>{memTeste={concluido:true,r}},()=>{memTeste={concluido:true,r:{estado:'FAIL'}}})}""")
    while not page.evaluate('memTeste.concluido'):
        amostras.append(heap());time.sleep(.10)
        assert time.monotonic()-start<240
    resultado=page.evaluate('memTeste.r');final=heap();amostras.append(final)
    assert resultado['estado']=='PASS' and resultado['metricas']['registros']==50000
    assert not page.evaluate("async()=> (await indexedDB.databases()).some(x=>x.name.startsWith('evoluforce-diag-'))")
    r={'estado':'PASS','nome':'Amostragem CDP heap JS durante lote nativo de 50000','amostras':len(amostras),'inicialBytes':inicial['usedSize'],'maximoAmostradoBytes':max(x['usedSize'] for x in amostras),'finalBytes':final['usedSize'],'duracaoMs':round((time.monotonic()-start)*1000),'limite':'Não mede RAM física, memória total do processo, pico exato nem vazamento; sem GC forçado.','lote':resultado}
    print(json.dumps(r,ensure_ascii=False))
    browser.close()
server.shutdown()
