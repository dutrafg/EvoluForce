"""Estresse do repositório real em Chromium e IndexedDB, em bancos descartáveis."""
import os, pathlib, json, http.server, threading
from functools import partial
from playwright.sync_api import sync_playwright

root=pathlib.Path(__file__).resolve().parents[1]
class Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
servidor=http.server.ThreadingHTTPServer(("127.0.0.1",0),partial(Servidor,directory=str(root/"dist")))
threading.Thread(target=servidor.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{servidor.server_address[1]}/"
# Instrumentação do bundle apenas na sessão de teste; não modifica o artefato de distribuição.
bundle=(root/"dist/app.js").read_text()
fim='req("interface/app.cjs");})();'
assert fim in bundle
bundle=bundle.replace(fim,'return {Repositorio:req("armazenamento/repositorio.cjs").Repositorio,idb:req("armazenamento/indexeddb.cjs"),abrirBanco:req("armazenamento/indexeddb.cjs").abrirBanco,sinteticos:req("diagnostico/central.cjs").sinteticos};})();')
resultados=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None,args=["--no-sandbox"])
    page=browser.new_page()
    page.goto(url)
    page.evaluate("globalThis.efTeste="+bundle)
    for n in (100,1000,10000,50000):
        r=page.evaluate("""async n=>{
          const {Repositorio,abrirBanco,sinteticos}=efTeste;
          const nome='ef-estresse-'+crypto.randomUUID(),senha='senha-ficticia-123';
          const db=await abrirBanco(nome);let repo=new Repositorio(db);
          await repo.desbloquear(senha);
          const dados=sinteticos(n),inicio=performance.now();
          const plano=await repo.restaurar(dados),gravacao=performance.now()-inicio;
          if(plano.novos!==n||repo.exportar().length!==n)throw Error('contagem incorreta');
          repo.bloquear();db.close();
          const db2=await abrirBanco(nome);repo=new Repositorio(db2);
          const abertura=performance.now();await repo.desbloquear(senha);
          const recuperados=repo.exportar(),tempo=performance.now()-abertura;
          if(recuperados.length!==n||!dados.every(d=>repo.obter(d.id)?.dados.nome===d.dados.nome))throw Error('falha de identidade ou conteúdo');
          repo.bloquear();db2.close();
          await new Promise((resolve,reject)=>{const r=indexedDB.deleteDatabase(nome);r.onsuccess=resolve;r.onerror=reject;});
          return {n,estado:'PASS',restauracao_ms:Math.round(gravacao),reabertura_ms:Math.round(tempo)};
        }""",n)
        resultados.append(r);print(json.dumps(r),flush=True)
    r=page.evaluate("""async ()=>{
      const {Repositorio,abrirBanco,sinteticos}=efTeste,nome='ef-teste-merge-'+crypto.randomUUID();
      const db=await abrirBanco(nome),r=new Repositorio(db);await r.desbloquear('senha-ficticia-123');
      const [a,b]=sinteticos(2);await r.restaurar([a]);await r.restaurar([a,b]);
      const chave=(await r.diasSnapshot()).find(x=>x.includes('-pre-restauro-'));
      const anterior=await r.abrirSnapshot(chave);
      if(anterior.length!==1||anterior[0].id!==a.id||r.exportar().length!==2)throw Error('cópia prévia ausente');
      let rejeitado=false;try{await r.restaurar([{...a,dados:{...a.dados,nome:'Divergente'}}])}catch(e){rejeitado=e.codigo==='CONFLITO'}
      if(!rejeitado||r.exportar().length!==2)throw Error('conflito não protegido');
      r.bloquear();db.close();return {estado:'PASS',nome:'restauração aditiva, snapshot anterior e conflito'};
    }""")
    resultados.append(r);print(json.dumps(r),flush=True)
    # O CDP pode ignorar override de cota em determinadas versões headless.
    cdp=page.context.new_cdp_session(page)
    origin=url.rstrip('/')
    try:
        cdp.send("Storage.overrideQuotaForOrigin",{"origin":origin,"quotaSize":1024})
        estimativa=page.evaluate("navigator.storage.estimate()")
        r={"nome":"cota real imposta via CDP","estado":"BLOQUEADO" if estimativa.get("quota",0)>1024 else "PASS","quota_informada":estimativa.get("quota")}
        resultados.append(r);print(json.dumps(r),flush=True)
    finally:
        cdp.send("Storage.overrideQuotaForOrigin",{"origin":origin})
    r=page.evaluate("""async ()=>{
      const db=await efTeste.abrirBanco('ef-quota-'+crypto.randomUUID()),repo=new efTeste.Repositorio(db);
      await repo.desbloquear('senha-ficticia-123');
      const original=navigator.storage.estimate;
      Object.defineProperty(navigator.storage,'estimate',{configurable:true,value:async()=>({quota:1024,usage:1000})});
      let erro=null;
      try{await repo.restaurar(efTeste.sinteticos(100));}catch(e){erro=e.codigo||e.name;}
      finally{Object.defineProperty(navigator.storage,'estimate',{configurable:true,value:original});}
      const leitura=await efTeste.idb.ler(db);
      if(erro!=='QUOTA'||repo.exportar().length!==0||leitura.registros.length!==0)throw Error('Proteção de quota falhou');
      // Força DataError após uma escrita válida para comprovar rollback transacional nativo.
      let falhou=false;
      try{await efTeste.idb.gravar(db,leitura.meta.revisao,{...leitura.meta,revisao:9},[{id:'primeiro'},{valor:'sem chave'}])}catch{falhou=true;}
      const depois=await efTeste.idb.ler(db);
      if(!falhou||depois.registros.length!==0||depois.meta.revisao!==leitura.meta.revisao)throw Error('Rollback nativo falhou');
      db.close();return {estado:'PASS',nome:'estimativa de quota simulada e rollback real por DataError'};
    }""")
    resultados.append(r);print(json.dumps(r),flush=True)
    browser.close()
servidor.shutdown()
print(json.dumps({"pass":sum(r["estado"]=="PASS" for r in resultados),"bloqueado":sum(r["estado"]=="BLOQUEADO" for r in resultados),"resultados":resultados},ensure_ascii=False))
