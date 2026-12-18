'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {criarDestinoExterno}=require('../src/armazenamento/arquivos-externos.cjs');
test('r29: seletor tardio não recria autorização depois de bloquear ou substituir',async()=>{
 const pendentes=[];
 const d=criarDestinoExterno(()=>()=>new Promise(ok=>pendentes.push(ok)));
 const a=d.escolher('pdf');d.limpar();pendentes[0]({name:'Pasta antiga'});
 await assert.rejects(a);assert.equal(d.nome('pdf'),'');
 const b=d.escolher('pdf'),c=d.escolher('pdf');pendentes[2]({name:'Pasta nova'});await c;pendentes[1]({name:'Pasta obsoleta'});await assert.rejects(b);assert.equal(d.nome('pdf'),'Pasta nova');
});
