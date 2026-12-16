'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const {codificar,decodificar,tamanhoBase64}=require('../src/seguranca/envelope.cjs');
for(const [id,nome,fn] of require('../src/verificacoes/estabilizacao-r41.cjs'))test(id+' '+nome,()=>assert.equal(fn(),true));
test('R41: compatibilidade base64 com Node para comprimentos variados',()=>{
 for(const n of [0,1,2,3,4,8190,8191,24575,24576,24577,1024*1024+2]){const b=randomBytes(n),s=b.toString('base64');assert.equal(codificar(b),s);assert.equal(tamanhoBase64(s,n,n),n);assert.deepEqual(Buffer.from(decodificar(s,n,n)),b);}
});
