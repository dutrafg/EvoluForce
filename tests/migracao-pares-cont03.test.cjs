'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {gravarEmPares}=require('../src/armazenamento/gravacao-pares.cjs');
const {iguais}=require('../src/armazenamento/incremental-transacao.cjs');
function simular(itens){const pedidos=[],enviados=[];let concluidas=0,abortadas=0;gravarEmPares(itens,item=>{enviados.push(item);const p={};pedidos.push(p);return p;},()=>concluidas++,()=>abortadas++);return {pedidos,enviados,estado:()=>({concluidas,abortadas})};}
test('CONT03: lotes de dois; manifesto só depois do último registro ímpar',()=>{
 const s=simular([1,2,3,4,5]);assert.deepEqual(s.enviados,[1,2]);s.pedidos[1].onsuccess();assert.deepEqual(s.enviados,[1,2]);s.pedidos[0].onsuccess();assert.deepEqual(s.enviados,[1,2,3,4]);s.pedidos[2].onsuccess();s.pedidos[3].onsuccess();assert.deepEqual(s.enviados,[1,2,3,4,5]);assert.deepEqual(s.estado(),{concluidas:0,abortadas:0});s.pedidos[4].onsuccess();assert.deepEqual(s.estado(),{concluidas:1,abortadas:0});
});
test('CONT03: erro de escrita aborta o lote inteiro e impede manifesto',()=>{
 const s=simular([1,2,3]);s.pedidos[0].onerror();s.pedidos[1].onsuccess();assert.deepEqual(s.enviados,[1,2]);assert.deepEqual(s.estado(),{concluidas:0,abortadas:1});
});
test('CONT03: nenhum delta publica só o manifesto; exceções síncronas abortam',()=>{
 assert.deepEqual(simular([]).estado(),{concluidas:1,abortadas:0});let abortadas=0;gravarEmPares([1],()=>{throw Error('quota');},()=>assert.fail(),()=>abortadas++);assert.equal(abortadas,1);gravarEmPares([],()=>assert.fail(),()=>{throw Error('manifesto');},()=>abortadas++);assert.equal(abortadas,2);
});
test('CONT03: CAS rejeita adulteração, duplicação e campos extras; ordem dos registros é irrelevante',()=>{
 const a={cabecalho:{revisao:1},linhas:[{id:'a',iv:'i',cifra:'c'},{id:'b',iv:'j',cifra:'d'}]};const b=structuredClone(a);b.linhas.reverse();assert.equal(iguais(a,b),true);b.linhas[0].cifra='alterado';assert.equal(iguais(a,b),false);b.linhas=[a.linhas[0],a.linhas[0]];assert.equal(iguais(a,b),false);b.linhas=[a.linhas[0],{...a.linhas[1],extra:true}];assert.equal(iguais(a,b),false);
});
