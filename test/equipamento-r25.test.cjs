'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {equipamento,estadoCalibracao}=require('../src/equipamentos/contrato.cjs');
const {Repositorio,historicoEquipamento}=require('../src/armazenamento/repositorio.cjs');
const idb=require('../src/armazenamento/indexeddb.cjs');
require('fake-indexeddb/auto');
test('r25: calibração declarada preserva edição anterior e diferencia vencimento',async()=>{
 const db=await idb.abrirBanco('r25-'+crypto.randomUUID()),r=new Repositorio(db),id=crypto.randomUUID();
 try{await r.desbloquear('senha-ficticia-r25-123');
 const d=equipamento({tipo:'cronometro',nome:'Cronometro',edicao:'A'});
 assert.equal(Object.hasOwn(d,'calibracao'),false);
 await r.salvar([{id,tipo:'equipamento',rev:0,dados:d}]);
 const novo=equipamento({...d,calibracao:'2025-01-01',validadeCalibracao:'2025-12-31',certificado:'FICTICIO'});
 await r.salvar([{id,tipo:'equipamento',rev:1,dados:novo}]);
 const h=historicoEquipamento(r.obter(id));assert.equal(h[0].dados.calibracao,undefined);assert.equal(h[1].dados.certificado,'FICTICIO');
 assert.equal(estadoCalibracao(novo,'2026-01-01'),'Validade informada vencida');
 assert.throws(()=>equipamento({...novo,validadeCalibracao:'2024-01-01'}));
 r.bloquear();await r.desbloquear('senha-ficticia-r25-123');assert.equal(historicoEquipamento(r.obter(id)).length,2);
 }finally{db.close();}
});
