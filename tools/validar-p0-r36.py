"""Ensaios nativos isolados com dados fictícios."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
server=ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=str(Path(__file__).resolve().parents[1]/"dist")))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']); page=b.new_page(); page.goto(f'http://127.0.0.1:{server.server_port}/harness.html')
 r=page.evaluate('''async()=>{
 const {abrirBancoSegmentado,criarRepositorioSegmentado}=efTeste('armazenamento/segmentos-transacao.cjs'),{criarCadastro}=efTeste('avaliados/cadastro.cjs'),{salvarArquivo,abrirArquivo}=efTeste('avaliados/arquivo-trabalho.cjs');
 const hoje=()=> '2026-12-15',senha='senha-ficticia-2026',id=crypto.randomUUID(),db=await abrirBancoSegmentado(indexedDB,id),repo=criarRepositorioSegmentado(db,crypto,hoje),c=criarCadastro(crypto,hoje),p={nome:'Ficha fictícia',nascimento:'1995-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''},r=[];
 const check=(nome,ok)=>{r.push({nome,ok:!!ok});if(!ok)throw Error(nome);};const falha=async(fn,codigo)=>{try{await fn();return false;}catch(e){return e.message===codigo;}};
 c.incluir(p);const origem=await abrirArquivo(crypto,hoje,await salvarArquivo(crypto,hoje,c.snapshot(),senha),senha),a=await repo.publicar(origem,senha,null);
 check('Migração v1/v2 preserva dados',JSON.stringify((await repo.abrir(senha)).estado)===JSON.stringify(origem));
 c.incluir({...p,nome:'Outra ficha fictícia'});const estado=c.snapshot();
 check('Senha errada não publica geração',await falha(()=>repo.publicar(estado,'senha-incorreta-2026',a),'SEGMENTADO_NAO_AUTENTICADO'));
 check('Senha errada preserva geração',(await repo.abrir(senha)).id===a);
 check('Interrupção aborta publicação',await falha(()=>repo.publicar(estado,senha,a,true),'INTERRUPCAO_SIMULADA'));
 check('Aborto preserva geração',(await repo.abrir(senha)).id===a);
 const db2=await abrirBancoSegmentado(indexedDB,id),repo2=criarRepositorioSegmentado(db2,crypto,hoje),conc=await Promise.allSettled([repo.publicar(estado,senha,a),repo2.publicar(estado,senha,a)]);
 check('CAS entre conexões',conc.filter(x=>x.status==='fulfilled').length===1&&conc.some(x=>x.status==='rejected'&&x.reason.message==='CONFLITO_REVISAO'));
 const atual=await repo.abrir(senha);check('Histórico autenticado',(await repo.abrir(senha,'anterior')).id===a);db.close();db2.close();
 const db3=await abrirBancoSegmentado(indexedDB,id),repo3=criarRepositorioSegmentado(db3,crypto,hoje);check('Reabertura',(await repo3.abrir(senha)).id===atual.id);check('Senha errada',await falha(()=>repo3.abrir('senha-incorreta-2026'),'SEGMENTADO_NAO_AUTENTICADO'));
 await new Promise((resolve,reject)=>{const t=db3.transaction('segmentos','readwrite');t.objectStore('segmentos').delete([atual.id,0]);t.oncomplete=resolve;t.onabort=reject;});check('Segmento ausente',await falha(()=>repo3.abrir(senha),'SEGMENTO_AUSENTE'));check('Recuperação anterior',(await repo3.abrir(senha,'anterior')).id===a);db3.close();return r;
 }''');print(json.dumps(r,ensure_ascii=False,indent=2));b.close()
