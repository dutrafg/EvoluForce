'use strict';
const {webcrypto,createHash}=require('node:crypto'),{performance}=require('node:perf_hooks');
const {construir,massa}=require('./estresse-completo.cjs');
const {validarCadastro}=require('../src/avaliados/estado.cjs');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const {criarRepositorioIncremental,iguais}=require('../src/armazenamento/incremental-transacao.cjs');
const hoje=()=> '2026-12-15',senha='senha-sintetica-cont07';
// SHA-256 do mesmo JSON, em partes: evita uma string gigante na conferência.
function hash(e){const h=createHash('sha256');h.update('{');let primeiro=true;for(const [k,v] of Object.entries(e)){if(!primeiro)h.update(',');primeiro=false;h.update(JSON.stringify(k)+':');if(!Array.isArray(v))h.update(JSON.stringify(v));else{h.update('[');for(let i=0;i<v.length;i++){if(i)h.update(',');h.update(JSON.stringify(v[i]));}h.update(']');}}return h.update('}').digest('hex');}
const marco=(fase,extra={})=>console.error(JSON.stringify({fase,rssMiB:Math.round(process.resourceUsage().maxRSS/1024),...extra}));
(async()=>{
 const n=Number(process.argv[2]||1000),modo=process.argv[3]||'completo';if(![100,1000,10000,50000].includes(n))throw Error('VOLUME_INVALIDO');
 const seed=construir();let entrada=validarCadastro(massa(seed,n),hoje(),true);const esperado=hash(entrada);global.gc?.();marco('base');
 let atual=null,mapa=new Map();const r=criarRepositorioIncremental({ler:async()=>atual,manifesto:async()=>atual?{cabecalho:atual.cabecalho,ids:[...mapa.keys()]}:null,lote:async(ids,c)=>{if(JSON.stringify(c)!==JSON.stringify(atual?.cabecalho))throw Error('CONFLITO_REVISAO');return ids.map(id=>mapa.get(id)??null);},commit:async(a,b)=>{if(!iguais(a,atual))throw Error('CONFLITO_REVISAO');atual=b;mapa=new Map(b.linhas.map(l=>[l.id,l]));}},webcrypto,hoje);const t=performance.now();
 const p=await r.publicar(entrada,senha,null);marco('publicacao', {partes:p.partesGravadas,linhas:atual.linhas.length});global.gc?.();
 if(modo==='inicial'){
  entrada=null;global.gc?.();const lido=await r.abrir(senha);if(hash(lido.estado)!==esperado)throw Error('INTEGRIDADE');
  console.log(JSON.stringify({sessoes:n,avaliacoes:lido.estado.avaliacoes.length,partes:p.partesGravadas,linhas:atual.linhas.length,maiorCifraBase64:atual.linhas.reduce((m,l)=>Math.max(m,l.cifra.length),atual.cabecalho.indice.cifra.length),totalMs:Math.round(performance.now()-t),rssMiB:Math.round(process.resourceUsage().maxRSS/1024),status:'PASS',escopo:'publicacao inicial, reabertura e SHA-256; sem edicao'}));return;
 }
 // Gera a edição pelo serviço real em uma base pequena da mesma linhagem, e
 // preserva por referência as sessões e avaliações sintéticas inalteradas.
 const c=criarCadastro(webcrypto,hoje,seed),a=seed.perfis[0];c.editar(a.id,a.revisao,{...a.perfil,nome:'Sintético revisado'});const editado=c.snapshot();
 const novo={...entrada,fundacao:editado.fundacao,perfis:editado.perfis};entrada=null;const novoHash=hash(novo);global.gc?.();const inicio=performance.now();const delta=await r.publicar(novo,senha,p.revisao);const tempoDelta=performance.now()-inicio;marco('delta');global.gc?.();
 if(hash((await r.abrir(senha)).estado)!==novoHash||delta.gravadas!==2)throw Error('INTEGRIDADE');
 console.log(JSON.stringify({sessoes:n,avaliacoes:novo.avaliacoes.length,recifradas:delta.gravadas,reutilizadas:delta.reutilizadas,partesGravadas:delta.partesGravadas,partesReutilizadas:delta.partesReutilizadas,deltaMs:Math.round(tempoDelta),totalMs:Math.round(performance.now()-t),rssMiB:Math.round(process.resourceUsage().maxRSS/1024),status:'PASS',escopo:'Node Web Crypto e adaptador em memoria com leitura em lotes; GC explicito entre fases, SHA-256 em partes'}));
})().catch(e=>{console.error(e);process.exitCode=1;});
