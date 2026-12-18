'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {anterioresFuncionais}=require('../src/longitudinal/anterior.cjs');
/** Contratos de isolamento de referência anterior sem alterar dados. */
test('r20: referência anterior preserva zero, UUID, data e revisão',()=>{
 const s=(id,p,data,valor,estado='concluida',revisaoDe)=>({id,excluido:false,dados:{avaliadoId:p,data,estado,resultados:{t:valor},revisaoDe}});
 const itens=[s('1','a','2025-01-01',10),s('2','a','2025-01-01',0,'concluida','1'),s('3','b','2025-02-01',99),s('4','a','2025-02-01',8,'rascunho'),s('5','a','2025-03-01',7)];
 assert.deepEqual(anterioresFuncionais(itens,'a','2025-03-01').get('t'),{data:'2025-01-01',valor:0});
 assert.equal(anterioresFuncionais([...itens,s('6','a','2025-01-01',4)],'a','2025-03-01').get('t').valor,null);
 assert.equal(anterioresFuncionais(itens,'a','2025-01-01').size,0);
});
