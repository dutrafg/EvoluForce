'use strict';
// Ensaio de CPU/memória e reutilização, sem presumir quota ou desempenho do IndexedDB.
const {webcrypto,createHash}=require('node:crypto'),{performance}=require('node:perf_hooks');
const {construir,massa}=require('./estresse-completo.cjs');
const {validarCadastro}=require('../src/avaliados/estado.cjs');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const {prepararIncremental,abrirIncremental}=require('../src/armazenamento/incremental-cifrado.cjs');
const hoje=()=> '2026-12-15',senha='senha-sintetica-estresse-r50';
const digest=e=>createHash('sha256').update(JSON.stringify(e)).digest('hex');
const volumes=process.argv.length>2?process.argv.slice(2).map(Number):[100,1000];
if(volumes.some(n=>![100,1000,10000,50000].includes(n)))throw Error('VOLUME_INVALIDO');
(async()=>{for(const n of volumes){const entrada=validarCadastro(massa(construir(),n),hoje(),true),inicio=performance.now();const p=await prepararIncremental(webcrypto,hoje,entrada,senha),l=await abrirIncremental(webcrypto,hoje,p.geracao,senha);if(digest(l)!==digest(entrada))throw Error('INTEGRIDADE');const c=criarCadastro(webcrypto,hoje,l),a=l.perfis[0];c.editar(a.id,a.revisao,{...a.perfil,nome:'Nome sintético revisado'});const novo=c.snapshot(),r=await prepararIncremental(webcrypto,hoje,novo,senha,p.geracao);if(digest(await abrirIncremental(webcrypto,hoje,r.geracao,senha))!==digest(novo)||r.gravadas!==2)throw Error('DELTA');console.log(JSON.stringify({sessoes:n,avaliacoes:l.avaliacoes.length,linhas:p.geracao.linhas.length,linhasRecifradas:r.gravadas,linhasReutilizadas:r.reutilizadas,totalMs:Math.round(performance.now()-inicio),rssMiB:Math.round(process.resourceUsage().maxRSS/1024),status:'PASS'}));}})().catch(e=>{console.error(e);process.exitCode=1;});
