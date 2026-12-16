'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{criarServidor}=require('../tools/servidor.cjs');
const {build}=require('../tools/build.cjs');
test('Histórico local mantém três cópias cifradas e permite exportação portátil',{timeout:120000},async()=>{
  build();const {servidor}=criarServidor();await new Promise(r=>servidor.listen(0,'127.0.0.1',r));let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
    const p=await browser.newPage();await p.goto('http://127.0.0.1:'+servidor.address().port+'/harness.html');
    const r=await p.evaluate(async()=>{
      const {abrirBanco,criarPersistenciaCadastro}=window.efTeste('avaliados/persistencia.cjs');
      const {abrirLocal}=window.efTeste('avaliados/acesso-local.cjs');
      const db=await abrirBanco(indexedDB),d=criarPersistenciaCadastro(db),s=await abrirLocal(d,crypto,()=> '2026-12-15');
      const perfil={nome:'Pessoa fictícia',nascimento:'',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
      for(let i=0;i<4;i++)await s.alterar(c=>c.incluir({...perfil,nome:'Pessoa fictícia '+i}));
      const h=await s.historicoLocal(),texto=await s.exportarPortatil('senha-ficticia-portatil-123',true,1);
      await s.descartarAnterior();const depois=await d.historico();s.bloquear();db.close();
      return {h,limpo:depois.length,portatil:!texto.includes('Pessoa fictícia')};
    });
    assert.equal(r.h.length,3);assert.equal(r.h[0],r.h[1]+1);assert.equal(r.limpo,0);assert.equal(r.portatil,true);
  }finally{await browser?.close();await new Promise(r=>servidor.close(r));}
});
