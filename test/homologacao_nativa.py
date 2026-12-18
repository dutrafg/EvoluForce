"""Homologação nativa no Chromium: escrita em OPFS e rollback sob quota imposta.
OPFS não equivale à janela seletora do Windows/Android. CDP não equivale a disco físico cheio."""
import os, pathlib, json, http.server, threading
from functools import partial
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
class Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),partial(Servidor,directory=str(root/"dist")))
threading.Thread(target=srv.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{srv.server_address[1]}/"
bundle=(root/"dist/app.js").read_text()
fim='req("interface/app.cjs");})();'
assert fim in bundle
bundle=bundle.replace(fim,'return {criarDestinoExterno:req("armazenamento/arquivos-externos.cjs").criarDestinoExterno};})();')
resultados=[]
def registrar(r):
    resultados.append(r);print(json.dumps(r,ensure_ascii=False),flush=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None,args=["--no-sandbox"])
    page=browser.new_page();page.goto(url);page.evaluate("globalThis.efTeste="+bundle)
    registrar(page.evaluate("""async ()=>{
      const raiz=await navigator.storage.getDirectory(), pasta=await raiz.getDirectoryHandle('r11-'+crypto.randomUUID(),{create:true});
      // Injeta apenas a escolha de pasta; gravação, fechamento, leitura e integridade usam FileSystemHandle do Chromium.
      Object.defineProperty(window,'showDirectoryPicker',{configurable:true,value:async()=>pasta});
      const d=efTeste.criarDestinoExterno();await d.escolher('backup');
      const blob=new Blob(['dados fictícios — teste de integridade'],{type:'application/json'});
      const a=await d.salvar('backup',blob,'backup.json'),b=await d.salvar('backup',blob,'backup.json');
      if(a.arquivo===b.arquivo)throw Error('Sobrescrita');
      for(const r of [a,b]){const file=await (await pasta.getFileHandle(r.arquivo)).getFile();if(await file.text()!==await blob.text())throw Error('Conteúdo divergente');}
      d.limpar();if(await d.salvar('backup',blob,'backup.json')!==null)throw Error('Destino persistiu');
      await raiz.removeEntry(pasta.name,{recursive:true});
      return {estado:'PASS',nome:'OPFS nativo: bytes, dois nomes exclusivos, reabertura e remoção de autorização na sessão'};
    }"""))
    cdp=page.context.new_cdp_session(page)
    try:
        # Chromium pode ignorar a imposição em headless; só aprovação com erro nativo e dados anteriores intactos.
        page.evaluate("""async ()=>{const db=await new Promise((ok,err)=>{const r=indexedDB.open('r11-quota',1);r.onupgradeneeded=()=>r.result.createObjectStore('dados');r.onsuccess=()=>ok(r.result);r.onerror=()=>err(r.error)});globalThis.dbQuota=db;await new Promise((ok,err)=>{const t=db.transaction('dados','readwrite');t.objectStore('dados').put('preservar','original');t.oncomplete=ok;t.onabort=()=>err(t.error)})}""")
        cdp.send("Storage.overrideQuotaForOrigin",{"origin":url.rstrip('/'),"quotaSize":65536})
        r=page.evaluate("""async ()=>{let erro=null;try{await new Promise((ok,err)=>{const t=dbQuota.transaction('dados','readwrite'),s=t.objectStore('dados');s.put('alterado','original');s.put(new Uint8Array(4*1024*1024),'grande');t.oncomplete=ok;t.onabort=()=>err(t.error);})}catch(e){erro=e?.name??''}
        const valores=await new Promise((ok,err)=>{const r=dbQuota.transaction('dados').objectStore('dados').getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>err(r.error)});
        if(erro==='QuotaExceededError'&&(valores.length!==1||valores[0]!=='preservar'))throw Error('Rollback falhou');
        return {estado:erro==='QuotaExceededError'?'PASS':'BLOQUEADO',nome:'Quota imposta via CDP e rollback IndexedDB',erro,quota:(await navigator.storage.estimate()).quota,registros:valores.length};}""")
        registrar(r)
    finally:
        cdp.send("Storage.overrideQuotaForOrigin",{"origin":url.rstrip('/')})
    browser.close()
srv.shutdown()
print(json.dumps({"pass":sum(r['estado']=='PASS' for r in resultados),"bloqueado":sum(r['estado']=='BLOQUEADO' for r in resultados),"resultados":resultados},ensure_ascii=False))
