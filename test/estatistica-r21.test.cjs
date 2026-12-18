'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {analisar}=require('../src/longitudinal/motor.cjs');
/** Estatística descritiva e ausência de ordem temporal inequívoca. */
test('r21: mediana, extremos ambíguos e ausência de agregação incompatível',()=>{
 const p=[{data:'2025-01-01',valor:2,origem:'a'},{data:'2025-01-01',valor:4,origem:'a'},{data:'2025-02-01',valor:8,origem:'a'}];
 assert.equal(analisar(p).mediana,4);assert.equal(analisar(p).diferenca,null);
 assert.equal(analisar([p[0],p[2]]).mediana,5);assert.equal(analisar([p[0],p[2]]).diferenca,6);
 assert.equal(analisar([p[0],{...p[2],origem:'b'}]).mediana,null);
 assert.equal(analisar([]).mediana,null);
});
