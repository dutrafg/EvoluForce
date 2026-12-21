// @ts-check
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {sessoesAtivas}=require('../src/longitudinal/motor.cjs');
const {resumirPerfil}=require('../src/avaliados/resumo-perfil.cjs');
test('R45: dados legados futuros permanecem no histórico, sem contaminar vigência',()=>{
  const a={id:'a',excluido:false,dados:{avaliadoId:'p',data:'2025-01-01',estado:'concluida'}};
  const b={id:'b',excluido:false,dados:{avaliadoId:'p',data:'2099-01-01',estado:'concluida'}};
  assert.deepEqual(sessoesAtivas([a,b]),[a]);
  assert.equal(resumirPerfil([a,b],'p').historico.length,2);
  assert.equal(resumirPerfil([a,b],'p').ultima?.id,'a');
  assert.equal(sessoesAtivas([a,{...b,dados:{...b.dados,revisaoDe:'a'}}]).length,0);
});
