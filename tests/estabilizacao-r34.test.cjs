'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {baixarLocal,PRAZO_DOWNLOAD}=require('../src/interface/download-local.cjs');
const {dimensoesImagem}=require('../src/interface/imagem-local.cjs');
const {iniciarPwa}=require('../src/interface/pwa-ui.cjs');
for(const [id,nome,fn] of require('../src/verificacoes/estabilizacao-r34.cjs'))test(id+' '+nome,()=>assert.equal(fn(),true));
test('JPEG SOF0 válido, cabeçalho truncado e segmento excedente',()=>{
  const b=Uint8Array.from([255,216,255,192,0,11,8,0,80,0,160,1,1,17,0]);
  assert.deepEqual(dimensoesImagem(b),{largura:160,altura:80});assert.equal(dimensoesImagem(b.slice(0,10)),null);b[5]=200;assert.equal(dimensoesImagem(b),null);
});
test('Download não revoga cedo; exportações independentes e falha liberam a URL',()=>{
  let n=0,removidos=0;const revogadas=[],tarefas=[],cliques=[];
  const ambiente={urls:{createObjectURL:()=>`blob:${++n}`,revokeObjectURL:u=>revogadas.push(u)},agendar:(fn,ms)=>tarefas.push({fn,ms})};
  const doc={body:{append(){}},createElement(){return {click(){cliques.push(this.href);if(this.download==='falha')throw Error('falha');},remove(){removidos++;}};}};
  baixarLocal(doc,new Blob(['a']),'a',ambiente);baixarLocal(doc,new Blob(['b']),'b',ambiente);
  assert.deepEqual(revogadas,[]);assert.deepEqual(cliques,['blob:1','blob:2']);assert.ok(tarefas.every(t=>t.ms===PRAZO_DOWNLOAD));
  assert.throws(()=>baixarLocal(doc,new Blob(['c']),'falha',ambiente));assert.deepEqual(revogadas,['blob:3']);
  tarefas.forEach(t=>t.fn());assert.deepEqual(revogadas,['blob:3','blob:1','blob:2']);assert.equal(removidos,3);
});
test('PWA não ativa nem recarrega com atividade pendente; não recarrega automaticamente',async()=>{
  const antes=[global.HTMLElement,global.HTMLButtonElement];
  class E{constructor(){this.eventos={};this.hidden=false;}addEventListener(n,f){this.eventos[n]=f;}}
  global.HTMLElement=E;global.HTMLButtonElement=E;
  try{
    const elementos=new Map(['pwa-status','pwa-verificar','pwa-ativar','pwa-recarregar','pwa-instalar','pwa-instalacao-status'].map(id=>[id,new E()]));
    const doc={getElementById:id=>elementos.get(id),querySelector:()=>({getAttribute:()=> 'pwa'})};let ativacoes=0,recargas=0,pendente=true;
    const reg={waiting:{postMessage:()=>ativacoes++},installing:null,addEventListener(){}};
    const ambiente={navigator:{serviceWorker:{controller:{},register:async()=>reg,addEventListener(){}}},location:{protocol:'https:',reload:()=>recargas++},isSecureContext:true,addEventListener(){},matchMedia:()=>({matches:false})};
    iniciarPwa(doc,ambiente,()=>pendente);await Promise.resolve();
    elementos.get('pwa-ativar').eventos.click();elementos.get('pwa-recarregar').eventos.click();assert.equal(ativacoes,0);assert.equal(recargas,0);assert.match(elementos.get('pwa-status').textContent,/não confirmados/);
    pendente=false;elementos.get('pwa-ativar').eventos.click();assert.equal(ativacoes,1);assert.equal(recargas,0);elementos.get('pwa-recarregar').eventos.click();assert.equal(recargas,1);
  }finally{[global.HTMLElement,global.HTMLButtonElement]=antes;}
});
