'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {novoId}=require('../src/nucleo/contratos.cjs');
const {sessao}=require('../src/sessoes/contrato.cjs');
const {testesDoModelo,idadeCompativel,rotuloModelo}=require('../src/sessoes/modelos.cjs');
const {classificarResultado}=require('../src/funcional/classificacao.cjs');
const {linhasRelatorio,modeloRelatorio,gerarPdf}=require('../src/relatorios/pdf.cjs');
const {MANUAL_PRE,MANUAL_INF,testePreensao}=require('../src/muscular/preensao.cjs');
const {cadastro}=require('../src/avaliados/cadastro.cjs');
const adulto='adulto-18-59',senior='senior-60-mais',cooper='cooper-12min-v1';
function muscular(tipo,lado){return testePreensao({id:novoId(),tipo,lado,protocolo:tipo==='suspensao'?MANUAL_INF:MANUAL_PRE,unidade:'kg',equipamentoId:null,equipamento:null,perfil200:false,movimento:'Extensão',grupo:'Quadríceps',dominancia:'direita',ajuste:'A',posicao:'Sentada',tentativas:[{id:novoId(),valor:32,descanso:60,interrompida:false,desconforto:''}]})}
function registro(modelo,nascimento,categoria,resultados){
 const p={id:novoId(),dados:cadastro({nome:'Pessoa sintética',nascimento,categoria})},data='2026-12-01';
 const dados=sessao({avaliadoId:p.id,data,modelo,estado:'concluida',resultados,testeIds:Object.fromEntries(Object.keys(resultados).map(x=>[x,novoId()])),muscular:[muscular('preensao','direito'),muscular('preensao','esquerdo'),muscular('suspensao','direito')],classificacaoReferencia:{versao:'cooper1982-sft2002-v1',data,idade:modelo===adulto?30:65,categoria}});
 return {p,r:{id:novoId(),dados}};
}
test('R91: protocolos etários e escopo, limites de idade e conclusão obrigatória',()=>{
 assert.deepEqual(testesDoModelo(adulto).map(t=>t.id),[cooper]);
 assert.equal(testesDoModelo(senior).length,6);
 assert.ok(idadeCompativel(adulto,59));assert.ok(!idadeCompativel(adulto,60));assert.ok(idadeCompativel(senior,60));assert.ok(!idadeCompativel(senior,59));assert.ok(!idadeCompativel(adulto,17));
 const {r}=registro(adulto,'1996-01-01','masculina',{[cooper]:2500});
 const id='sft-cadeira-30s-v1';assert.throws(()=>sessao({...r.dados,resultados:{[id]:10},testeIds:{[id]:novoId()}}));
 assert.throws(()=>sessao({...r.dados,muscular:r.dados.muscular.filter(x=>x.tipo!=='suspensao')}));
 assert.equal(sessao({...r.dados,estado:'rascunho',resultados:{[cooper]:null}}).estado,'rascunho');
 assert.match(rotuloModelo(adulto),/18–59/);
});
test('R91: Cooper 1982, limites por sexo e idade, sem inferência de dados faltantes',()=>{
 assert.equal(classificarResultado(cooper,2100,30,'masculina'),'Média');
 assert.equal(classificarResultado(cooper,2500,30,'masculina'),'Boa');
 assert.equal(classificarResultado(cooper,2720,30,'masculina'),'Excelente');
 assert.equal(classificarResultado(cooper,2730,30,'masculina'),'Superior');
 assert.equal(classificarResultado(cooper,1700,39,'feminina'),'Média');
 assert.equal(classificarResultado(cooper,1700,40,'feminina'),'Média');
 assert.equal(classificarResultado(cooper,1700,30,'nao-informada'),null);
 assert.equal(classificarResultado(cooper,-1,30,'feminina'),null);
});
test('R91: SFT usa referência Rikli/Jones, cm e m convertidos, tempo menor melhor',()=>{
 assert.equal(classificarResultado('sft-cadeira-30s-v1',14,60,'masculina'),'Na faixa de referência');
 assert.equal(classificarResultado('sft-cadeira-30s-v1',13,60,'masculina'),'Abaixo da média');
 assert.equal(classificarResultado('sft-244-v1',3.7,60,'masculina'),'Acima da média');
 assert.equal(classificarResultado('sft-244-v1',6,60,'masculina'),'Abaixo da média');
 assert.equal(classificarResultado('sft-alcance-sentado-v1',-6.35,60,'masculina'),'Na faixa de referência');
 assert.equal(classificarResultado('sft-6min-v1',610*.9144,60,'masculina'),'Na faixa de referência');
 assert.equal(classificarResultado('sft-6min-v1',600,95,'masculina'),null);
});
test('R91: PDF adulto não inclui SFT; marca Avaliador, sem ressalva/bilateral/quali força',()=>{
 const {p,r}=registro(adulto,'1996-01-01','masculina',{[cooper]:2500});
 for(const exec of [true,false]){
   const linhas=linhasRelatorio(p,r,exec,'Avaliadora QA'),txt=linhas.join('\n'),doc=modeloRelatorio(linhas);
   assert.match(txt,/Avaliador: Avaliadora QA/);assert.match(txt,/Teste de Cooper.*Classificação: Boa/);
   assert.match(txt,/Ajuste do aparelho/);assert.match(txt,/Preensão palmar — esquerdo/);
   assert.doesNotMatch(txt,/Sentar e levantar|Ressalva:|Protocolo provisório|registro manual|capacidade e resolução|Força inferior experimental|Leitura experimental|não validados|Comparação bilateral/i);
   assert.deepEqual(doc.secoes.find(x=>x.titulo==='Resultados funcionais').tabela.linhas[0],['Teste de Cooper — 12 min','2.500 m','Boa']);
   assert.match(Buffer.from(gerarPdf(linhas)).toString('latin1'),/Avaliador: Avaliadora QA/);
 }
});
test('R91: PDF senior contém seis classificações e não inclui Cooper; snapshot preservado',()=>{
 const valores=Object.fromEntries(testesDoModelo(senior).map(t=>[t.id,({'sft-cadeira-30s-v1':15,'sft-flexao-30s-v1':15,'sft-alcance-sentado-v1':0,'sft-costas-v1':0,'sft-244-v1':5,'sft-6min-v1':500})[t.id]]));
 const {p,r}=registro(senior,'1961-01-01','feminina',valores);
 const doc=modeloRelatorio(linhasRelatorio(p,r,false,'QA'));
 const linhas=doc.secoes.find(x=>x.titulo==='Resultados funcionais').tabela.linhas;
 assert.equal(linhas.length,6);assert.ok(linhas.every(x=>x[2]!=='Não disponível'));
 assert.ok(!linhas.some(x=>x[0].includes('Cooper')));
 assert.throws(()=>sessao({...r.dados,resultados:{...valores,'sft-6min-v1':null}}));
 assert.deepEqual(sessao(JSON.parse(JSON.stringify(r.dados))),r.dados);
 assert.deepEqual(modeloRelatorio(linhasRelatorio({...p,dados:{...p.dados,categoria:'masculina'}},r,false)).secoes.find(x=>x.titulo==='Resultados funcionais').tabela.linhas,linhas);
});
