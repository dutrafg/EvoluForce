"""Migração nativa de cofre cifrado sintético do esquema 1 ao 2."""
import pathlib, os, json, http.server, threading
from functools import partial
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
class Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Servidor,directory=str(root/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
bundle=(root/'dist/app.js').read_text()
fim='req("interface/app.cjs");})();'
assert fim in bundle
bundle=bundle.replace(fim,'return {idb:req("armazenamento/indexeddb.cjs"),Repositorio:req("armazenamento/repositorio.cjs").Repositorio,sinteticos:req("diagnostico/dados.cjs").sinteticos};})();')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox'])
    page=browser.new_page();page.goto(f'http://127.0.0.1:{server.server_address[1]}/');page.evaluate('globalThis.efTeste='+bundle)
    r=page.evaluate("""async()=>{
        const n='ef-migracao-'+crypto.randomUUID(),senha='senha-sintetica-123',conexoes=[];
        try{
          const antigo=await new Promise((ok,err)=>{const r=indexedDB.open(n,1);r.onupgradeneeded=()=>{r.result.createObjectStore('meta');r.result.createObjectStore('registros',{keyPath:'id'});};r.onsuccess=()=>ok(r.result);r.onerror=()=>err(r.error)});
          conexoes.push(antigo);
          const a=new efTeste.Repositorio(antigo),p=efTeste.sinteticos(100);await a.desbloquear(senha);await a.restaurar(p);a.bloquear();antigo.close();
          const novo=await efTeste.idb.abrirBanco(n);conexoes.push(novo);
          const b=new efTeste.Repositorio(novo);await b.desbloquear(senha);
          const ok=novo.version===2&&novo.objectStoreNames.contains('snapshots')&&b.exportar().length===100&&p.every(x=>b.obter(x.id)?.dados.nome===x.dados.nome)&&(await b.verificarIntegridade()).estado==='PASS';
          await b.snapshotAutomatico();const dias=await b.diasSnapshot();if(!dias.length||(await b.abrirSnapshot(dias[0])).length!==100)throw Error('Snapshot inválido');
          b.bloquear();return {estado:ok?'PASS':'FAIL',nome:'Migração nativa 1→2 com cofre cifrado e snapshot',registros:100};
        }finally{conexoes.forEach(d=>d.close());await new Promise((ok,err)=>{const r=indexedDB.deleteDatabase(n);r.onsuccess=ok;r.onerror=err;r.onblocked=err;});}
    }""")
    assert r['estado']=='PASS';print(json.dumps(r,ensure_ascii=False));browser.close()
server.shutdown()
