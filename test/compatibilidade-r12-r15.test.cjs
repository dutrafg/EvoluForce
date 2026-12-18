'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const cofre=require('../src/seguranca/cofre.cjs');
const {sinteticos}=require('../src/diagnostico/dados.cjs');
const backup=require('../src/backup/arquivo.cjs');
/** Confere o formato v1 original, sem depender de uma segunda instalação. */
test('r15: envelope v1 e contrato de backup preservados',async()=>{
 const senha='senha-sintetica-compatibilidade',sal=cofre.novoSal(),key=await cofre.derivar(senha,sal);
 const registros=sinteticos(2),dados=new TextEncoder().encode(JSON.stringify({registros}));
 const iv=crypto.getRandomValues(new Uint8Array(12)),aad=new TextEncoder().encode(JSON.stringify(['evoluforce-2',1,'evoluforce-2-backup:1']));
 const cifra=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad,tagLength:128},key,dados);
 const legado={formato:'evoluforce-2-backup',versao:1,sal,envelope:{v:1,iv:Buffer.from(iv).toString('base64'),cifra:Buffer.from(cifra).toString('base64')}};
 assert.deepEqual(await backup.importar(JSON.stringify(legado),senha),registros);
});
