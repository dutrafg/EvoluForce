'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {inflateSync}=require('node:zlib');
const {createHash}=require('node:crypto');
const vm=require('node:vm');
const {ascii85}=require('../tools/compactar-fonte.cjs');
const fonte=require('../src/relatorios/recurso-fonte.cjs');
const original=require('../src/relatorios/fonte-unicode.cjs');
const {gerar}=require('../src/relatorios/pdf.cjs');
const {padrao}=require('../src/relatorios/preferencias.cjs');
const {montar,html,validarCanal}=require('../tools/build.cjs');
const {iniciarBiblioteca}=require('../src/interface/biblioteca-ui.cjs');
/** Decodificador independente para conferir exatamente os bytes originais. */
function decodificar(texto){
  assert.ok(texto.endsWith('~>'));
  const bytes=[];let grupo=[];
  function emitir(n){while(grupo.length<5)grupo.push(84);let v=0;for(const d of grupo)v=v*85+d;for(let j=0;j<n;j++)bytes.push(Math.floor(v/256**(3-j))%256);grupo=[];}
  for(const c of texto.slice(0,-2)){
    if(c==='z'){assert.equal(grupo.length,0);bytes.push(0,0,0,0);continue;}
    const d=c.charCodeAt(0)-33;assert.ok(d>=0&&d<=84);grupo.push(d);if(grupo.length===5)emitir(4);
  }
  if(grupo.length)emitir(grupo.length-1);
  return Buffer.from(bytes);
}
test('CONT12: ASCII85 preserva zeros, grupos parciais e bytes extremos',()=>{
  for(let n=0;n<20;n++){const bytes=Buffer.from(Array.from({length:n},(_,i)=>i<4?0:(i*47)%256));assert.deepEqual(decodificar(ascii85(bytes)),bytes);}
  assert.deepEqual(decodificar(ascii85(Uint8Array.of(255,255,255,255))),Buffer.from([255,255,255,255]));
});
test('CONT12: fonte comprimida mantém integralmente os bytes, glifos, métricas e licença',()=>{
  const bytes=inflateSync(decodificar(fonte.dadosCompactados));
  assert.deepEqual(bytes,Buffer.from(original.dados,'base64'));
  assert.equal(bytes.length,fonte.tamanhoOriginal);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'12d362afea8a49e715d305e6f0fd51b1904178592a389fc84261c78d38345920');
  assert.deepEqual(fonte.glifos,original.glifos);assert.deepEqual(fonte.larguras,original.larguras);assert.equal(fonte.licenca,original.licenca);
});
test('CONT12: PDF incorpora FlateDecode, fonte íntegra e offsets válidos',()=>{
  const pdf=Buffer.from(gerar({titulo:'Força → Δ ≤ ≥',subtitulo:'Músculo α β',secoes:[{titulo:'Resultados',linhas:['Łukasz · Мария · kg/m² · VO₂']} ]},padrao())).toString('ascii');
  const m=pdf.match(/\/Length (\d+) \/Length1 (\d+) \/Filter \[\/ASCII85Decode \/FlateDecode\] >>\nstream\n([^\n]+)\nendstream/);assert.ok(m);assert.equal(Number(m[1]),m[3].length);assert.equal(Number(m[2]),fonte.tamanhoOriginal);assert.deepEqual(inflateSync(decodificar(m[3])),Buffer.from(original.dados,'base64'));
  assert.equal(pdf.slice(Number(pdf.match(/startxref\n(\d+)/)[1]),Number(pdf.match(/startxref\n(\d+)/)[1])+4),'xref');assert.ok(pdf.length<160000);
});
test('CONT12: bundle não carrega fonte bruta nem ferramenta Node; diagnóstico permanece completo',()=>{
  const bundle=montar(true);
  const documento=html(false,true),script=bundle.replace(/<\/script/gi,'<\\/script');
  assert.ok(documento.includes('<script>'+script+'</script>'),'bundle literal, sem interpolação de sequências $');
  assert.doesNotMatch(bundle,/EF_MODULO_INICIO:relatorios\/fonte-unicode\.cjs|node:zlib/);
  const contexto={window:{},TextEncoder,TextDecoder,atob,btoa,URL,console};vm.runInNewContext(bundle,contexto);
  const recurso=contexto.window.efTeste('relatorios/recurso-fonte.cjs');assert.equal(recurso.dadosCompactados,fonte.dadosCompactados);
  assert.equal(contexto.window.efTeste('diagnostico.cjs').catalogo().length,require('../src/diagnostico.cjs').catalogo().length);
  assert.equal(validarCanal('inspecao'),'inspecao');assert.throws(()=>validarCanal('producao'),/BUILD_PRODUCAO_NAO_HOMOLOGADA/);assert.throws(()=>validarCanal('outro'));
});
test('CONT12: biblioteca preserva acesso a seções presentes quando falta o menu',()=>{
  const anterior=global.HTMLElement;
  class Elemento{constructor(id){this.id=id;this.hidden=true;}querySelector(s){return this.areas?.[s]??null;}}
  try{global.HTMLElement=Elemento;const painel=new Elemento('painel-biblioteca'),a=new Elemento('a'),b=new Elemento('b');painel.areas={'[data-aba="equipamentos"]':a,'[data-aba="calculadoras"]':b};
    assert.equal(iniciarBiblioteca({getElementById:()=>painel}),null);assert.equal(a.hidden,false);assert.equal(b.hidden,false);
  }finally{global.HTMLElement=anterior;}
});
