'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const {construir,massa}=require('../tools/estresse-completo.cjs');
const {validarCadastro}=require('../src/avaliados/estado.cjs');
const {prepararIncremental,abrirIncrementalPorLotes,LOTE_ABERTURA}=require('../src/armazenamento/incremental-cifrado.cjs');
const hoje=()=> '2026-12-15',senha='senha sintetica de abertura';
let estado,g,mapa,ids;
test.before(async()=>{estado=validarCadastro(massa(construir(),350),hoje(),true);g=(await prepararIncremental(webcrypto,hoje,estado,senha)).geracao;mapa=new Map(g.linhas.map(l=>[l.id,l]));ids=[...mapa.keys()];});
// O adaptador simulado permite verificar o contrato sem depender de dados reais.
test('CONT06: abertura autenticada por lotes limitados',async()=>{let maior=0,confirmou=false;const lido=await abrirIncrementalPorLotes(webcrypto,hoje,g.cabecalho,ids,senha,async lote=>{maior=Math.max(maior,lote.length);return lote.map(k=>mapa.get(k));},async()=>{confirmou=true;});assert.ok(confirmou);assert.equal(maior,LOTE_ABERTURA);assert.deepEqual(lido,estado);});
test('CONT06: conflito final impede entrega de estado',async()=>{await assert.rejects(abrirIncrementalPorLotes(webcrypto,hoje,g.cabecalho,ids,senha,async lote=>lote.map(k=>mapa.get(k)),async()=>{throw Error('CONFLITO_REVISAO');}),/CONFLITO_REVISAO/);});
test('CONT06: ausência de registro impede entrega',async()=>{await assert.rejects(abrirIncrementalPorLotes(webcrypto,hoje,g.cabecalho,ids,senha,async lote=>lote.map(()=>null),async()=>{assert.fail('Não pode confirmar');}));});
