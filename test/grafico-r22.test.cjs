'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {indicesGrafico}=require('../src/longitudinal/amostragem.cjs');
test('r22: amostra visual de 50 mil preserva extremos, ordenação e limite',()=>{
 const p=Array.from({length:50000},(_,i)=>({valor:i===1234?-100:i===42123?999:3}));
 const idx=indicesGrafico(p);
 assert.ok(idx.length<=1200);assert.ok(idx.includes(1234)&&idx.includes(42123));assert.equal(idx[0],0);assert.equal(idx.at(-1),49999);assert.equal(new Set(idx).size,idx.length);assert.deepEqual(indicesGrafico(p.slice(0,3)),[0,1,2]);
});
