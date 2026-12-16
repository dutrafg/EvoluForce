'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {criarSelecaoAnalise}=require('../src/interface/selecao-analise.cjs');
const {baixarLocal,PRAZO_DOWNLOAD}=require('../src/interface/download-local.cjs');

test('CONT10: ficha sugere seleção inicial, sem sobrescrever a escolha global',()=>{
  const s=criarSelecaoAnalise();s.sugerir('a');assert.equal(s.consultar(),'a');
  s.selecionar('b');s.sugerir('c');assert.equal(s.consultar(),'b');
  s.limpar();assert.equal(s.consultar(),'');s.sugerir('d');assert.equal(s.consultar(),'d');
});
test('CONT10: duas instâncias de seleção permanecem independentes',()=>{
  const a=criarSelecaoAnalise(),b=criarSelecaoAnalise();a.sugerir('a');b.selecionar('b');a.limpar();
  assert.equal(a.consultar(),'');assert.equal(b.consultar(),'b');
});
test('CONT10: download padrão agenda com receptor global compatível com navegador',()=>{
  const timer=globalThis.setTimeout,create=URL.createObjectURL,revoke=URL.revokeObjectURL;
  let tarefa,revogadas=0,cliques=0;
  try{
    globalThis.setTimeout=function(fn,ms){assert.ok(this===undefined||this===globalThis);assert.equal(ms,PRAZO_DOWNLOAD);tarefa=fn;return 1;};
    URL.createObjectURL=()=> 'blob:teste';URL.revokeObjectURL=()=>{revogadas++;};
    const doc={createElement:()=>({click(){cliques++;},remove(){}}),body:{append(){}}};
    baixarLocal(doc,new Blob(['teste']),'teste.pdf');assert.equal(cliques,1);assert.equal(revogadas,0);tarefa();assert.equal(revogadas,1);
  }finally{globalThis.setTimeout=timer;URL.createObjectURL=create;URL.revokeObjectURL=revoke;}
});
