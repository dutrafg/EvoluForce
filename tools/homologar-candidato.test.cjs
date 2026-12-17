// Homologação do candidato real, sem dados pessoais e sem alterar o canal de produção.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const {build}=require('./build.cjs');
const {versao}=require('../src/nucleo/versao.cjs');

test('Candidato: cadastro cifrado, isolamento, backup, restauração, offline e atualização', {timeout:180000}, async()=>{
  build('candidato');
  const raiz=path.resolve(__dirname,'../dist-candidato');
  const senha='Senha sintética 123456';
  let novaRevisao=false;
  const servidor=http.createServer((req,res)=>{
    const nome=new URL(req.url,'http://localhost').pathname;
    const arquivo=path.resolve(raiz,'.'+nome);
    if(!arquivo.startsWith(raiz+path.sep)||!fs.existsSync(arquivo)||!fs.statSync(arquivo).isFile()){res.writeHead(404).end();return;}
    const tipos={'.html':'text/html; charset=utf-8','.js':'text/javascript','.webmanifest':'application/manifest+json','.png':'image/png'};
    res.setHeader('Content-Type',tipos[path.extname(arquivo)]||'application/octet-stream');
    res.setHeader('Cache-Control','no-store');
    let dados=fs.readFileSync(arquivo);
    // Altera apenas a chave de cache para exercitar o ciclo real do worker.
    if(novaRevisao&&nome==='/pwa/sw.js')dados=Buffer.from(dados.toString().replace("PREFIXO + '"+versao+"-candidato'","PREFIXO + '"+versao+"-candidato-qa2'"));
    res.end(dados);
  });
  await new Promise(resolve=>servidor.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+servidor.address().port+'/pwa/index.html';
  let browser;
  const evidencias=[];
  const registrar=nome=>evidencias.push({nome,status:'PASS'});
  try{
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
    const ctx=await browser.newContext({acceptDownloads:true,viewport:{width:1366,height:768}});
    const a=await ctx.newPage();
    const erros=[];a.on('pageerror',e=>erros.push(String(e)));
    const ir=async(p,rota)=>{await p.locator('#menu a[href="#'+rota+'"]').click();};
    const esperarLista=async(p,total)=>{await p.waitForFunction(n=>document.querySelectorAll('#av-lista article').length===n,total);};
    const entrar=async p=>{
      await p.goto(url);
      assert.ok(await p.evaluate(()=>isSecureContext&&!!indexedDB&&!!crypto.subtle));
      await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
      await ir(p,'avaliados');
      await p.waitForFunction(()=>!document.querySelector('#av-novo').disabled);
    };
    const incluir=async(p,nome,turma)=>{
      await p.locator('#av-novo').click();
      await p.locator('#av-nome').fill(nome);
      await p.locator('#av-turma').fill(turma);
      await p.locator('#av-form button[type=submit]').click();
      await p.locator('#av-perfil').waitFor({state:'visible'});
      await p.locator('#av-perfil-fechar').click();
    };
    const dados=async p=>{
      await ir(p,'configuracoes');
      await p.locator('.config-navegacao').getByRole('tab',{name:'Dados e segurança',exact:true}).click();
    };
    const fichas=p=>p.locator('#av-lista article .av-id').allTextContents();
    await entrar(a);
    await incluir(a,'Homônimo sintético','Turma A');
    await incluir(a,'Homônimo sintético','Turma B');
    await esperarLista(a,2);
    const ids=(await fichas(a)).sort();assert.equal(new Set(ids).size,2);
    await a.reload();await ir(a,'avaliados');await esperarLista(a,2);
    assert.deepEqual((await fichas(a)).sort(),ids);
    const bancos=await a.evaluate(async()=>indexedDB.databases());
    assert.ok(bancos.some(b=>b.name==='evoluforce-candidato-cadastro-v1'));
    registrar('IndexedDB nativo e isolamento de homônimos após recarga');
    await dados(a);
    await a.locator('#av-senha-exportar').fill(senha);
    await a.locator('#av-exportar').click();
    const link=a.locator('#av-backup-download a');await link.waitFor({state:'visible'});
    const downloadP=a.waitForEvent('download');await link.click();const download=await downloadP;
    const copia=fs.readFileSync(await download.path());
    assert.ok(!copia.toString('utf8').includes('Homônimo sintético'));
    registrar('Backup cifrado efetivamente baixado');
    const destino=await browser.newContext({viewport:{width:1366,height:768}});
    const b=await destino.newPage();await entrar(b);await esperarLista(b,0);await dados(b);
    await b.locator('#av-arquivo').setInputFiles({name:'backup-sintetico.json',mimeType:'application/json',buffer:copia});
    await b.locator('#av-senha-backup').fill(senha);
    await b.locator('#av-importar').click();await b.locator('#confirmacao-sim').click();
    await b.locator('#av-backup-status').getByText('Backup autenticado e importado.',{exact:true}).waitFor();
    await ir(b,'avaliados');await esperarLista(b,2);assert.deepEqual((await fichas(b)).sort(),ids);
    registrar('Restauração em contexto isolado preserva fichas');
    await destino.close();
    await ir(a,'avaliados');await ctx.setOffline(true);await a.reload();await esperarLista(a,2);
    assert.deepEqual((await fichas(a)).sort(),ids);
    await ctx.setOffline(false);registrar('PWA offline com os cadastros reais do candidato');
    novaRevisao=true;
    await a.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update();});
    await a.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.waiting);
    await a.evaluate(async()=>{(await navigator.serviceWorker.getRegistration()).waiting.postMessage({tipo:'EVOLUFORCE_ATIVAR'});});
    await a.waitForFunction(async()=>{const chaves=await caches.keys();return chaves.some(k=>k.endsWith('-candidato-qa2'))&&!chaves.some(k=>k.endsWith('-candidato'));});
    await a.reload();await esperarLista(a,2);assert.deepEqual((await fichas(a)).sort(),ids);
    registrar('Atualização real do Service Worker preserva a base');
    assert.deepEqual(erros,[]);
    // O CDP é uma tentativa real de instalar, não uma simulação de eventos.
    const cdp=await browser.newBrowserCDPSession();let instalado=false;
    try{
      const manifestId=new URL('./candidato',url).href;
      await cdp.send('PWA.install',{manifestId,installUrlOrBundleUrl:url});instalado=true;
      const lancamento=await cdp.send('PWA.launch',{manifestId});
      const alvo=await cdp.send('Target.getTargetInfo',{targetId:lancamento.targetId});
      assert.ok(alvo.targetInfo.url.startsWith(new URL('./',url).href));
      registrar('Instalação e lançamento pelo Chromium');
    }finally{
      if(instalado)await cdp.send('PWA.uninstall',{manifestId:new URL('./candidato',url).href}).catch(()=>{});
      await cdp.detach();
    }
    await ctx.close();
  }catch(e){evidencias.push({status:'FAIL_OU_BLOCKED',erro:String(e)});throw e;}
  finally{
    await browser?.close();await new Promise(resolve=>servidor.close(resolve));
    fs.mkdirSync(path.resolve(__dirname,'../evidencias'),{recursive:true});
    fs.writeFileSync(path.resolve(__dirname,'../evidencias/candidato-nativo-ci.json'),JSON.stringify(evidencias,null,2));
  }
});
