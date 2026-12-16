'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
for(const [id,nome,fn] of require('../src/verificacoes/estabilizacao-r32.cjs'))test(id+' '+nome,()=>assert.equal(fn(),true));
const {webcrypto}=require('node:crypto');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const {linhas}=require('../src/longitudinal/motor.cjs');
const {montar}=require('../src/relatorios/conteudo.cjs');
const {gerar}=require('../src/relatorios/pdf.cjs');
const {padrao}=require('../src/relatorios/preferencias.cjs');
test('Escala histórica explicativa sobrevive a cadastro, validação e reabertura',()=>{
 const hoje=()=> '2026-12-15',c=criarCadastro(webcrypto,hoje),a=c.incluir({nome:'Pessoa fictícia',nascimento:'1960-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''});
 const escalaVisceral='Nível 1 a 59 (não é % de gordura)';
 c.registrarAvaliacao(a.id,a.revisao,{metodo:'bia',data:hoje(),equipamento:'Ensaio',protocolo:'manual-v1',idade:null,medidas:{peso:80,indiceVisceral:8},observacao:'',escalaVisceral});
 const r=criarCadastro(webcrypto,hoje,c.snapshot()).listarAvaliacoes(a.id);assert.equal(r[0].escalaVisceral,escalaVisceral);assert.equal(r[0].medidas.indiceVisceral,8);
 const i=linhas(a.id,[],r)[0].indicadores.find(i=>i.nome==='indiceVisceral');assert.equal(i.unidade,escalaVisceral);
 const doc=montar(linhas(a.id,[],r),'Ensaio','');assert.ok(doc.secoes.some(s=>s.linhas.some(l=>l.includes(escalaVisceral))));assert.equal(Buffer.from(gerar(doc,padrao())).subarray(0,8).toString(),'%PDF-1.4');
});
