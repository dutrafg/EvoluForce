'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {validarProfissional,perfilPdf}=require('../src/preferencias/profissional.cjs');
const {gerarPdf}=require('../src/relatorios/pdf.cjs');
test('r23: perfil legado aceito, novos campos limitados, cabeçalho HOM35 personalizado',()=>{
 assert.deepEqual(validarProfissional({profissional:'Teste'}),{profissional:'Teste'});
 const d={profissional:'Profissional Ficticio',cref:'CREF-TESTE',estabelecimento:'ACADEMIA TESTE',contato:'contato@example.invalid'};
 const texto=new TextDecoder().decode(gerarPdf(['Sintetico'],undefined,perfilPdf(validarProfissional(d))));
 assert.ok(texto.includes('CREF-TESTE')&&texto.includes('ACADEMIA TESTE'));
 assert.throws(()=>validarProfissional({...d,cref:'x'.repeat(41)}));
 assert.throws(()=>validarProfissional({...d,extra:'x'}));
});
