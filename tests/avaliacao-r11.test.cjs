'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {webcrypto,randomUUID}=require('node:crypto');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const {validarCadastro}=require('../src/avaliados/estado.cjs');
const {linhas}=require('../src/longitudinal/motor.cjs');
const {montar}=require('../src/relatorios/conteudo.cjs');
const {gerar}=require('../src/relatorios/pdf.cjs');
const {padrao}=require('../src/relatorios/preferencias.cjs');
const {vazio}=require('../src/contexto.cjs');
const casos=require('../src/verificacoes/avaliacao-atual.cjs');
for(const [id,nome,fn] of casos)test(id+' '+nome,()=>assert.equal(fn(),true));
const hoje=()=> '2026-12-15';
function base(){const c=criarCadastro(webcrypto,hoje);const perfil={nome:'Homônimo fictício',nascimento:'1952-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};return {c,a:c.incluir(perfil),b:c.incluir(perfil)};}
function teste(protocolo,valores,lado='',auxilio=''){return {id:randomUUID(),protocolo,modo:'sintetico',lado,condicoes:'Ensaio',auxilio,equipamentoId:'',tentativas:[{id:randomUUID(),distancia:'',tempo:'',repeticoes:'',observacoes:'',interrupcao:'',fadiga:'',...valores}]};}
const campos={fluxo:'funcional-v2',etapas:'000110111110',relatoProfissional:'Observação fictícia.\nRegistro do profissional.'};
test('SFT completo, Cooper e relato persistem sem criar registros físicos e sem cruzar alunos',()=>{
 const {c,a,b}=base();const testes=[teste('sft-cadeira-v1',{tempo:'30',repeticoes:'12'}),teste('sft-braco-v1',{tempo:'30',repeticoes:'16'},'direito','2.27'),teste('sft-caminhada-v1',{tempo:'360',distancia:'610'}),teste('sft-alcance-v1',{distancia:'-4'},'direito'),teste('sft-costas-v1',{distancia:'0'},'esquerdo'),teste('sft-agilidade-v1',{tempo:'6.2'}),teste('cooper-12min-v1',{tempo:'720',distancia:'2400'})];
 const s=c.salvarSessao(a.id,a.revisao,hoje(),campos,'concluida',null,[],testes,null,vazio());
 const restaurado=criarCadastro(webcrypto,hoje,validarCadastro(c.snapshot(),hoje()));assert.equal(restaurado.listarSessoes(b.id).length,0);assert.equal(restaurado.listarAvaliacoes(a.id).length,0);assert.deepEqual(restaurado.listarSessoes(a.id)[0].funcionais,testes);assert.equal(s.campos.relatoProfissional,campos.relatoProfissional);
 const l=linhas(a.id,restaurado.listarSessoes(a.id),[]);assert.equal(l[0].indicadores.filter(i=>i.grupo==='Senior Fitness Test').length,6);assert.equal(l[0].indicadores.filter(i=>i.grupo==='Teste de Cooper').length,2);assert.equal(l[0].dados.relatoProfissional,campos.relatoProfissional);assert.ok(l[0].indicadores.some(i=>i.nome==='VO2 máximo estimado'&&Math.abs(i.valor-42.37)<0.02));
 const conteudo=montar(l,'Fictício','',[],'individual');assert.ok(conteudo.secoes.some(s=>s.linhas.some(t=>t.includes('Relato profissional'))));assert.ok(new TextDecoder().decode(gerar(conteudo,padrao())).includes('Relato profissional'));
});
test('Relato isolado é válido; sessão vazia não conclui; não injeta testes legados no novo fluxo',()=>{
 const {c,a}=base();assert.throws(()=>c.salvarSessao(a.id,a.revisao,hoje(),{...campos,relatoProfissional:''},'concluida'),/SESSAO_INVALIDA/);
 const r=c.salvarSessao(a.id,a.revisao,hoje(),{...campos,etapas:'000000000000'},'concluida');assert.equal(r.avaliacoes.length,0);
 assert.throws(()=>c.salvarSessao(a.id,a.revisao,hoje(),campos,'concluida',null,[],[teste('marcha-v1',{tempo:'5',distancia:'10'})]),/CAMPOS_SESSAO_INVALIDOS/);
});
test('Registro de bioimpedância antigo permanece legível e separado de sessão nova',()=>{
 const {c,a}=base();const antigo=c.salvarSessao(a.id,a.revisao,hoje(),{etapas:'001000000000',peso:'80',gordura:'25',equipamentoBia:'Balança fictícia'},'concluida');
 c.salvarSessao(a.id,a.revisao,hoje(),campos,'concluida');const novo=criarCadastro(webcrypto,hoje,c.snapshot());assert.equal(novo.listarAvaliacoes(a.id).length,1);assert.ok(novo.listarSessoes(a.id).some(s=>s.id===antigo.id));
});
