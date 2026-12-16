'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const {planejarDelta}=require('../src/armazenamento/delta-ensaio.cjs');
const {gerar,quebrarOriginal,textoRealHex}=require('../src/relatorios/pdf.cjs');
const {padrao}=require('../src/relatorios/preferencias.cjs');
const hoje=()=> '2026-12-15';
test('R43: delta identifica inclusão, edição, remoção e reservas; sem gravação',()=>{
 const c=criarCadastro(webcrypto,hoje),vazio=c.snapshot(),p={nome:'Pessoa sintética',nascimento:'2000-02-29',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''},x=c.incluir(p),a=c.snapshot();
 assert.deepEqual(planejarDelta(vazio,a,hoje()).grupos[0].gravar,[x.id]);
 assert.equal(planejarDelta(a,a,hoje()).fundacaoAlterada,false);
 assert.ok(planejarDelta(a,a,hoje()).grupos.every(g=>!g.gravar.length&&!g.remover.length));
 const y=c.editar(x.id,x.revisao,{...p,nome:'Nome alterado'}),b=c.snapshot();assert.deepEqual(planejarDelta(a,b,hoje()).grupos[0].gravar,[x.id]);
 const z=c.arquivar(y.id,y.revisao,true);c.excluir(z.id,z.revisao);const d=planejarDelta(b,c.snapshot(),hoje());assert.deepEqual(d.grupos[0].remover,[x.id]);assert.ok(d.fundacaoAlterada);
});
test('R43: delta recusa snapshot inconsistente',()=>{const c=criarCadastro(webcrypto,hoje);assert.throws(()=>planejarDelta(c.snapshot(),{...c.snapshot(),perfis:[{}]},hoje()));});
test('R45: mantém caracteres suplementares em unidade e /ActualText preserva Unicode',()=>{
 assert.equal(textoRealHex('李😀'),'FEFF674ED83DDE00');
 assert.equal(quebrarOriginal('😀'.repeat(10),80,10).join(''),'😀'.repeat(10));
 const pdf=new TextDecoder().decode(gerar({titulo:'Ensaio',subtitulo:'',secoes:[{titulo:'Teste',linhas:['李😀']}]},padrao()));assert.match(pdf,/\/ActualText <FEFF674ED83DDE00>/);assert.match(pdf,/\[U\+674E\] \[U\+1F600\]|\[U\+674E\]\[U\+1F600\]/);
});
for(const [id,nome,fn] of require('../src/verificacoes/estabilizacao-r47.cjs'))test(id+' '+nome,()=>assert.equal(fn(),true));
