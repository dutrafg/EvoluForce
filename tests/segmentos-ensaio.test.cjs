'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {webcrypto,randomUUID}=require('node:crypto');
const {cifrarSegmentado,abrirSegmentado,TAMANHO}=require('../src/armazenamento/segmentos-ensaio.cjs');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const {salvarArquivo,abrirArquivo}=require('../src/avaliados/arquivo-trabalho.cjs');
const hoje=()=> '2026-12-15',senha='senha-de-ensaio-123456';
function base(n){const c=criarCadastro(webcrypto,hoje),a=c.incluir({nome:'Ficha de ensaio',nascimento:'1955-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''});const b=c.snapshot();return {...b,formato:4,sessoes:Array.from({length:n},()=>({id:randomUUID(),avaliadoId:a.id,revisao:1,criadaEm:hoje(),alteradaEm:hoje(),data:hoje(),estado:'concluida',campos:{fluxo:'funcional-v3',etapas:'000000000000',relatoProfissional:'Relato de ensaio '.repeat(210)},avaliacoes:[],motorCientifico:'v1'}))};}
test('Segmentos experimentais preservam base integral e recusam truncamento, ordem e cifra modificada',async()=>{
 const estado=base(400),e=await cifrarSegmentado(webcrypto,hoje,estado,senha);assert.ok(e.quantidade>1);assert.ok(e.totalBytes>TAMANHO);
 const recuperado=await abrirSegmentado(webcrypto,hoje,e,senha);assert.deepEqual(recuperado.sessoes,estado.sessoes);
 assert.ok(!JSON.stringify(e).includes('Relato de ensaio'));
 await assert.rejects(abrirSegmentado(webcrypto,hoje,{...e,segmentos:e.segmentos.slice(1)},senha),/MANIFESTO_INVALIDO/);
 await assert.rejects(abrirSegmentado(webcrypto,hoje,{...e,segmentos:[...e.segmentos].reverse()},senha),/SEGMENTADO_NAO_AUTENTICADO/);
 const ruim=structuredClone(e);ruim.segmentos[0].cifra=(ruim.segmentos[0].cifra[0]==='A'?'B':'A')+ruim.segmentos[0].cifra.slice(1);
 await assert.rejects(abrirSegmentado(webcrypto,hoje,ruim,senha),/SEGMENTADO_NAO_AUTENTICADO/);
 await assert.rejects(abrirSegmentado(webcrypto,hoje,e,'outra-senha-de-ensaio'),/SEGMENTADO_NAO_AUTENTICADO/);
});
test('Conversão experimental de arquivo v1 preserva a origem e não altera o envelope antigo',async()=>{
 const estado=base(1),original=await salvarArquivo(webcrypto,hoje,estado,senha),v1=await abrirArquivo(webcrypto,hoje,original,senha);
 const v2=await cifrarSegmentado(webcrypto,hoje,v1,senha);assert.deepEqual(await abrirSegmentado(webcrypto,hoje,v2,senha),v1);assert.deepEqual(await abrirArquivo(webcrypto,hoje,original,senha),v1);
});
