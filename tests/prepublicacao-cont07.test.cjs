'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const {construir,massa}=require('../tools/estresse-completo.cjs');
const {validarCadastro}=require('../src/avaliados/estado.cjs');
const {criarRepositorioIncremental}=require('../src/armazenamento/incremental-transacao.cjs');
const hoje=()=> '2026-12-15',senha='senha sintética cont07';
// Mesmo se a cifra e o hash forem válidos, uma divergência do conteúdo
// normalizado deve bloquear a publicação; não se confia apenas na tag GCM.
test('CONT07: pré-publicação rejeita conteúdo válido porém divergente',async()=>{
 const estado=construir();let commits=0;
 const crypto={randomUUID:()=>webcrypto.randomUUID(),getRandomValues:b=>webcrypto.getRandomValues(b),subtle:new Proxy(webcrypto.subtle,{get(obj,k){if(k==='encrypt')return (alg,chave,bytes)=>{const dominio=JSON.parse(new TextDecoder().decode(alg.additionalData))[3];if(dominio==='perfis'){const p=JSON.parse(new TextDecoder().decode(bytes));p.perfil.nome='Outro nome válido';return obj.encrypt(alg,chave,new TextEncoder().encode(JSON.stringify(p)));}return obj.encrypt(alg,chave,bytes);};const v=obj[k];return typeof v==='function'?v.bind(obj):v;}})};
 const r=criarRepositorioIncremental({ler:async()=>null,commit:async()=>{commits++;}},crypto,hoje);
 await assert.rejects(r.publicar(estado,senha,null),/DIVERGENCIA_PUBLICACAO/);assert.equal(commits,0);
});
test('CONT07: pré-publicação segmentada verifica todas as linhas e permite abertura independente',async()=>{
 const estado=validarCadastro(massa(construir(),350),hoje(),true);let atual=null;const progresso=[];
 const r=criarRepositorioIncremental({ler:async()=>atual,commit:async(_,g)=>{atual=g;}},webcrypto,hoje);
 const p=await r.publicar(estado,senha,null,false,(fase,n,total)=>{if(fase==='verificacao')progresso.push([n,total]);});
 assert.ok(p.partesGravadas>0);assert.deepEqual(progresso.at(-1),[atual.linhas.length,atual.linhas.length]);assert.deepEqual((await r.abrir(senha)).estado,estado);
});
