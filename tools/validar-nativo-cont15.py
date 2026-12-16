"""Homologação nativa em origem HTTP de loopback, usando apenas base sintética descartável."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright, expect
import json
import sys
root=Path(__file__).resolve().parents[1]
servidor=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root/'dist')))
thread=Thread(target=servidor.serve_forever,daemon=True);thread.start()
url=f'http://127.0.0.1:{servidor.server_port}'
res=[]
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  ctx=browser.new_context()
  page=ctx.new_page();page.goto(url+'/harness.html',wait_until='load',timeout=15000)
  assert page.evaluate('isSecureContext && !!indexedDB && !!crypto.subtle && !!window.efTeste')
  r=page.evaluate('''async()=>{
   const {abrirBancoIncremental,adaptarBanco,criarRepositorioIncremental,removerBancoIncremental}=efTeste('armazenamento/incremental-transacao.cjs');
   const {criarCadastro}=efTeste('avaliados/cadastro.cjs');const {salvarArquivo}=efTeste('avaliados/arquivo-trabalho.cjs');
   const id=crypto.randomUUID(),senha='Senha sintética 123456',hoje=()=> '2026-12-16';const c=criarCadastro(crypto,hoje);
   const p={nome:'Pessoa sintética',nascimento:'2000-02-29',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};const x=c.incluir(p);
   for(let i=0;i<5;i++)c.incluir({...p,nome:'Sintética '+i});const a=c.snapshot();
   const db=await abrirBancoIncremental(indexedDB,id);let r=criarRepositorioIncremental(adaptarBanco(db),crypto,hoje);
   await r.migrarArquivo(await salvarArquivo(crypto,hoje,a,senha),senha,senha);
   if(JSON.stringify((await r.abrir(senha)).estado)!==JSON.stringify(a))throw Error('MIGRACAO');
   c.editar(x.id,x.revisao,{...p,nome:'Alterada'});const b=c.snapshot();
   let abortou=false;try{await r.publicar(b,senha,1,true);}catch(e){abortou=e.message==='INTERRUPCAO_SIMULADA';}
   if(!abortou||JSON.stringify((await r.abrir(senha)).estado)!==JSON.stringify(a))throw Error('ROLLBACK');
   const db2=await abrirBancoIncremental(indexedDB,id),r2=criarRepositorioIncremental(adaptarBanco(db2),crypto,hoje);
   const dupla=await Promise.allSettled([r.publicar(b,senha,1),r2.publicar(b,senha,1)]);
   if(dupla.filter(v=>v.status==='fulfilled').length!==1)throw Error('CAS');db.close();db2.close();
   const aberto=await abrirBancoIncremental(indexedDB,id);r=criarRepositorioIncremental(adaptarBanco(aberto),crypto,hoje);const final=await r.abrir(senha);
   if(final.revisao!==2||JSON.stringify(final.estado)!==JSON.stringify(b))throw Error('REABERTURA');aberto.close();await removerBancoIncremental(indexedDB,id);
   return {status:'PASS',rollback:abortou,cas:1,revisao:final.revisao};
  }''');res.append({'teste':'IndexedDB incremental nativo',**r})
  # PWA em contexto separado; aguarda controle efetivo antes de desconectar.
  ctx.close();ctx=browser.new_context();page=ctx.new_page();page.goto(url+'/pwa/index.html',wait_until='load',timeout=15000)
  page.evaluate('navigator.serviceWorker.ready');page.wait_for_function('!!navigator.serviceWorker.controller',timeout=20000)
  ctx.set_offline(True);page.reload(wait_until='domcontentloaded');expect(page.locator('#titulo')).to_have_text('Início');res.append({'teste':'Service Worker e recarga offline','status':'PASS'});ctx.close();browser.close()
except Exception as e:
 res.append({'teste':'Homologação nativa / PWA','status':'BLOCKED' if 'ERR_BLOCKED_BY_ADMINISTRATOR' in str(e) else 'FAIL','erro':str(e)[:1200]})
finally:
 servidor.shutdown();servidor.server_close();(root/'evidencias/nativo-cont15.json').write_text(json.dumps(res,ensure_ascii=False,indent=2));print(json.dumps(res,ensure_ascii=False,indent=2))

if any(x["status"]=="FAIL" for x in res):sys.exit(1)
if any(x["status"]=="BLOCKED" for x in res):sys.exit(2)
