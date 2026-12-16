// Reproduz o caso de 50 mil rascunhos em IndexedDB real, em contexto isolado.
'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {chromium}=require('playwright');
const {criarServidor}=require('../tools/servidor.cjs');
const {build}=require('../tools/build.cjs');

test('Cofre de 50 mil rascunhos grava, reabre e exporta em Chromium', {timeout:90000},async()=>{
  build();
  const {servidor}=criarServidor();
  await new Promise(resolve=>servidor.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+servidor.address().port+'/harness.html';
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
    const p=await browser.newPage();
    await p.goto(url);
    const gravado=await p.evaluate(async()=>{
      const {abrirBanco,criarPersistenciaCadastro}=window.efTeste('avaliados/persistencia.cjs');
      const {abrirSessao}=window.efTeste('avaliados/cofre.cjs');
      const {criarCadastro}=window.efTeste('avaliados/cadastro.cjs');
      const hoje=()=> '2026-12-15';
      const c=criarCadastro(crypto,hoje);
      const a=c.incluir({nome:'Pessoa fictícia',nascimento:'',objetivo:'',atividade:'',dor:'',
        restricoes:'',medicamentos:'',observacoes:''});
      const estado={...c.snapshot(),formato:4,sessoes:Array.from({length:50000},()=>({
        id:crypto.randomUUID(),avaliadoId:a.id,revisao:1,criadaEm:hoje(),alteradaEm:hoje(),data:hoje(),
        estado:'rascunho',campos:{peso:'80',gordura:'25',objetivo:'Ensaio fictício'},avaliacoes:[],
      }))};
      const db=await abrirBanco(indexedDB), chave=await abrirSessao(crypto,'senha-ficticia-123',hoje);
      try{
        const revisao=await criarPersistenciaCadastro(db).gravar(await chave.cifrar(estado,1),null);
        return {revisao,id:a.id};
      }finally{chave.bloquear();db.close();}
    });
    assert.equal(gravado.revisao,1);
    await p.reload();
    const reaberto=await p.evaluate(async id=>{
      const {abrirBanco,criarPersistenciaCadastro}=window.efTeste('avaliados/persistencia.cjs');
      const {abrirServico}=window.efTeste('avaliados/servico.cjs');
      const db=await abrirBanco(indexedDB);
      const servico=await abrirServico(criarPersistenciaCadastro(db),crypto,'senha-ficticia-123',()=> '2026-12-15',false);
      try{
        const backup=await servico.exportarPortatil('senha-ficticia-backup-123');
        return {quantidade:servico.listarSessoes(id).length,tamanho:backup.length,cifrado:!backup.includes('Ensaio fictício')};
      }finally{servico.bloquear();db.close();}
    },gravado.id);
    assert.equal(reaberto.quantidade,50000);
    assert.ok(reaberto.tamanho>18e6&&reaberto.cifrado);
  }finally{await browser?.close();await new Promise(resolve=>servidor.close(resolve));}
});
