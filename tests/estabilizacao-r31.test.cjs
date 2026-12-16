'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {webcrypto,randomUUID}=require('node:crypto');
const {clonar}=require('../src/nucleo/clonar.cjs');
const {escapar}=require('../src/relatorios/pdf.cjs');
const {tendencia}=require('../src/longitudinal/apresentacao.cjs');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const {classificar}=require('../src/funcional/sft-normas.cjs');
const {html}=require('../tools/build.cjs');
test('Clonar mantém independência sem structuredClone',()=>{
  const nativo=globalThis.structuredClone;try{globalThis.structuredClone=undefined;const origem={lista:[{v:'-2,5'}],idade:null};const copia=clonar(origem);copia.lista[0].v='3';assert.equal(origem.lista[0].v,'-2,5');assert.equal(clonar(undefined),undefined);}finally{globalThis.structuredClone=nativo;}
});
test('PDF representa os símbolos científicos legíveis sem interrogação',()=>assert.equal(escapar('VO₂ 80 → 75 ≤ ≥ − ×'),'VO2 80 -> 75 <= >= - x'));
test('Variação longitudinal ordenada com oscilações e entrada original intacta',()=>{
  const p=[{data:'2026-03-01',valor:10},{data:'2026-01-01',valor:10},{data:'2026-02-01',valor:13}];const r=tendencia(p);assert.equal(r.delta,0);assert.match(r.descricao,/oscilações/);assert.equal(p[0].data,'2026-03-01');assert.equal(tendencia([...p,{data:'2026-02-01',valor:9}]),null);assert.equal(tendencia([...p,{data:'2026-04-01',valor:Infinity}]),null);
});
test('CSP permite somente imagem local e mantém rede bloqueada no HTML',()=>{const h=html();assert.match(h,/img-src data: blob:/);assert.match(h,/connect-src 'none'/);assert.match(h,/default-src 'none'/);assert.match(html(true),/img-src 'self' data: blob:/);});
test('Histórico SFT mantém idade ausente até revisão justificada e preserva original',()=>{
 const hoje=()=> '2026-12-15',c=criarCadastro(webcrypto,hoje),p={nome:'Pessoa fictícia',nascimento:'',sexoSft:'',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};const a=c.incluir(p);
 const teste={id:randomUUID(),protocolo:'sft-cadeira-v1',modo:'sintetico',lado:'',condicoes:'',auxilio:'',equipamentoId:'',tentativas:[{id:randomUUID(),distancia:'',tempo:'30',repeticoes:'14',observacoes:'',interrupcao:'',fadiga:''}]};
 const campos={fluxo:'funcional-v3',etapas:'000000100000'};
 const s=c.salvarSessao(a.id,a.revisao,hoje(),campos,'concluida',null,[],[teste]);assert.equal(s.campos.idade,'');
 const b=c.editar(a.id,a.revisao,{...p,nascimento:'1956-12-15',sexoSft:'feminino'});
 assert.equal(c.listarSessoes(a.id).find(r=>r.id===s.id).campos.idade,'');
 const novo=c.salvarSessao(b.id,b.revisao,hoje(),campos,'concluida',null,[],[{...teste,id:randomUUID(),tentativas:teste.tentativas.map(t=>({...t,id:randomUUID()}))}],{anteriorId:s.id,motivo:'Referência corrigida'});
 assert.equal(novo.campos.idade,'70');assert.equal(novo.campos.sexoSft,'feminino');assert.equal(c.listarSessoes(a.id).length,2);assert.equal(c.listarSessoes(a.id).find(r=>r.id===s.id).campos.idade,'');
});
test('QA02: lacuna conhecida de 650 m não recebe classificação',()=>{const r=classificar('sft-caminhada-v1',650,87,'masculino');assert.equal(r.classe,null);assert.match(r.motivo,/Lacuna/);});
