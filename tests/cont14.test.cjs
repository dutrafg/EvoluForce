'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {definirPerfilVisivel,definirOpcoesAbertas}=require('../src/interface/layout.cjs');
const {catalogo,diagnostico}=require('../src/diagnostico.cjs');
const {html}=require('../tools/build.cjs');
const raiz=path.resolve(__dirname,'..');
const css=()=>html().split('<style>')[1].split('</style>')[0];
test('CONT14: tema escuro tem uma fonte única e os estados são distribuídos uma vez por modo',()=>{
  const tokens=fs.readFileSync(path.join(raiz,'tools/tema-escuro.css'),'utf8');
  const chaves=[...tokens.matchAll(/(--[\w-]+):/g)].map(m=>m[1]);
  assert.equal(new Set(chaves).size,chaves.length);
  assert.ok(chaves.includes('--aviso')&&chaves.includes('--sombra-elevada'));
  const distribuido=css();
  assert.equal(distribuido.split(tokens).length-1,2);
  assert.doesNotMatch(distribuido,/EF_TEMA_ESCURO/);
});
test('CONT14: CSS não exige seletores relacionais e mantém proteção de ocultação',()=>{
  const distribuido=css();assert.doesNotMatch(distribuido,/:has\s*\(/);
  assert.match(distribuido,/\[hidden\]\s*\{\s*display:\s*none\s*!important/);
  assert.equal((distribuido.match(/!important/g)||[]).length,14);
  for(const classe of ['aviso-inspecao','equip-tipo','grupo-menu','secao-cabecalho'])assert.ok(!distribuido.includes('.'+classe));
});
test('CONT14: estados do perfil e das ações são reversíveis e isolados',()=>{
  const painel={hidden:true},raiz={dataset:{}},acoes={dataset:{}};
  definirPerfilVisivel(painel,raiz,true);definirOpcoesAbertas(acoes,true);
  assert.deepEqual([painel.hidden,raiz.dataset.perfilAberto,acoes.dataset.opcoesAbertas],[false,'true','true']);
  definirPerfilVisivel(painel,raiz,false);assert.equal(acoes.dataset.opcoesAbertas,'true');
  definirOpcoesAbertas(acoes,false);assert.deepEqual([painel.hidden,raiz.dataset.perfilAberto,acoes.dataset.opcoesAbertas],[true,'false','false']);
});
test('CONT14: os 485 contratos anteriores preservam identidade e ordem',()=>{
  const anteriores=catalogo().slice(0,485).map(([id,nome])=>[id,nome]);
  assert.equal(createHash('sha256').update(JSON.stringify(anteriores)).digest('hex'),'217af9d244e576908d1413fe60b47b62304eaa854e799766980d5ccb16d62573');
  const d=diagnostico();assert.equal(d.fail,0);assert.ok(d.pass>=487);
});
