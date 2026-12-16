'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {webcrypto,randomUUID}=require('node:crypto');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const {cifrarSegmentado,abrirSegmentado}=require('../src/armazenamento/segmentos-ensaio.cjs');
const {criarRepositorioSegmentado}=require('../src/armazenamento/segmentos-transacao.cjs');
const hoje=()=> '2026-12-15',senha='senha-sintetica-r40-123';
for(const [id,nome,fn] of require('../src/verificacoes/estabilizacao-r40.cjs'))test(id+' '+nome,()=>assert.equal(fn(),true));
// Adaptador de corrida controlada, não homologação de IndexedDB.
test('R37: alteração entre autenticação e CAS impede qualquer escrita',async()=>{
 const estado=criarCadastro(webcrypto,hoje).snapshot(),arquivo=await cifrarSegmentado(webcrypto,hoje,estado,senha),{segmentos,...meta}=arquivo;let escritas=0;
 const db={name:'evoluforce-segmentos-p0-ensaio-'+randomUUID(),version:1,transaction(nomes,modo){
   let pendentes=0,abortada=false;const tx={abort(){abortada=true;queueMicrotask(()=>tx.onabort?.());},objectStore(nome){return {get(chave){const r={};pendentes++;queueMicrotask(()=>{if(abortada)return;r.result=nome==='manifestos'?(chave==='atual'?meta:undefined):modo==='readwrite'?{...segmentos[chave[1]],cifra:'ALTERADA'}:segmentos[chave[1]];r.onsuccess?.();if(--pendentes===0&&!abortada)queueMicrotask(()=>tx.oncomplete?.());});return r;},add(){escritas++;},put(){escritas++;},delete(){escritas++;}};}};return tx;
 }};
 await assert.rejects(criarRepositorioSegmentado(db,webcrypto,hoje).publicar(estado,senha,meta.id),/CONFLITO_SEGMENTO/);assert.equal(escritas,0);
});
test('R37: serialização incremental mantém UTF-8 e fronteiras de 1 MiB',async()=>{
 const c=criarCadastro(webcrypto,hoje),a=c.incluir({nome:'Pessoa fictícia',nascimento:'1990-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''});
 const estado=c.snapshot(),sessoes=Array.from({length:400},()=>({id:randomUUID(),avaliadoId:a.id,revisao:1,criadaEm:hoje(),alteradaEm:hoje(),data:hoje(),estado:'concluida',campos:{relatoProfissional:'é漢🧪'.repeat(700)},avaliacoes:[]}));
 const e=await cifrarSegmentado(webcrypto,hoje,{...estado,formato:4,sessoes},senha);assert.ok(e.quantidade>1);const l=await abrirSegmentado(webcrypto,hoje,e,senha);assert.equal(l.sessoes.length,400);assert.equal(l.sessoes[399].campos.relatoProfissional,sessoes[399].campos.relatoProfissional);
});
