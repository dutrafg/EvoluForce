'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {compararLados,linhasBilaterais}=require('../src/muscular/bilateral.cjs');
const {executar}=require('../src/diagnostico/central.cjs');
/** Pares sintéticos, sem classificação clínica. */
function par(a=40,b=30){const t={tipo:'preensao',protocolo:'preensao-eh101-visor-v1',unidade:'kg',lado:'direito',equipamentoId:'id',equipamento:{rev:1,edicao:'1'},ajuste:'A',posicao:'B',dominancia:'direita',tentativas:[{valor:a,descanso:60,interrompida:false}]};return [t,{...t,lado:'esquerdo',tentativas:[{valor:b,descanso:60,interrompida:false}]}];}
test('Comparação bilateral descritiva com denominador explícito',()=>{const r=compararLados(par());assert.equal(r.diferenca,10);assert.equal(r.percentual,25);assert.match(linhasBilaterais(r).join(' '),/maior pico/);});
test('Ambos zero: diferença zero, percentual indisponível',()=>{const r=compararLados(par(0,0));assert.equal(r.diferenca,0);assert.equal(r.percentual,null);});
test('Ausência, lado repetido e suspensao não comparáveis',()=>{const [a,b]=par();for(const p of [[a],[a,b,a],[a,{...b,tipo:'suspensao'}],[a,{...b,tentativas:[]}]])assert.equal(compararLados(p).comparavel,false);});
test('Bloqueia mudanças de contexto, edição, repouso ou dominância',()=>{const [a,b]=par();for(const alt of [{ajuste:'C'},{posicao:'C'},{equipamentoId:'outro'},{equipamento:{rev:2,edicao:'2'}},{dominancia:'esquerda'},{tentativas:[{valor:30,descanso:30,interrompida:false}]}])assert.equal(compararLados([a,{...b,...alt}]).comparavel,false);});
test('Diagnóstico completo cobre força e mantém bloqueios declarados',async()=>{const r=await executar('completo');assert.equal(r.filter(x=>x.estado==='FAIL').length,0);assert.ok(r.some(x=>x.nome.includes('força inferior')&&x.estado==='PASS'));assert.ok(r.some(x=>x.nome.includes('balança de suspensão')&&x.estado==='BLOQUEADO'));});
