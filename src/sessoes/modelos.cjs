// @ts-check
'use strict';
const {TESTES}=require('../funcional/protocolos.cjs');
/** Mesmo catálogo para seleção, validação e relatório; manter os modelos legados. */
const MODELOS=Object.freeze([
 ['adulto-18-59','18–59 anos — Cooper + Força'],
 ['senior-60-mais','60+ anos — Senior Fitness Test + Força'],
 ['funcional','Funcional'],['combinada','Combinada (Preensão + Funcional)'],['muscular','Muscular'],['observacional','Observacional'],['completa','Completa']
]);
/** @param {string} modelo */ function testesDoModelo(modelo){
 if(modelo==='adulto-18-59')return TESTES.filter(t=>t.id==='cooper-12min-v1');
 if(modelo==='senior-60-mais')return TESTES.filter(t=>t.id.startsWith('sft-'));
 return ['funcional','combinada','completa'].includes(modelo)?TESTES:[];
}
/** @param {string} modelo */ function modeloEtario(modelo){return modelo==='adulto-18-59'||modelo==='senior-60-mais';}
/** @param {string} modelo */ function temMuscular(modelo){return modeloEtario(modelo)||['muscular','combinada','completa'].includes(modelo);}
/** @param {string} modelo */ function rotuloModelo(modelo){return MODELOS.find(x=>x[0]===modelo)?.[1]||'Avaliação';}
/** @param {number|null} idade */ function modeloSugerido(idade){return idade===null||idade<18?'funcional':idade>=60?'senior-60-mais':'adulto-18-59';}
/** @param {string} modelo @param {number|null} idade */ function idadeCompativel(modelo,idade){return idade===null||!modeloEtario(modelo)||(modelo==='adulto-18-59'?idade>=18&&idade<=59:idade>=60);}
module.exports={MODELOS,testesDoModelo,modeloEtario,temMuscular,rotuloModelo,modeloSugerido,idadeCompativel};
