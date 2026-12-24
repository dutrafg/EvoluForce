'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {novoId}=require('../src/nucleo/contratos.cjs');
const {sessao}=require('../src/sessoes/contrato.cjs');
const {testePreensao,resumo,PROTOCOLO,SUSPENSAO,MANUAL_PRE,MANUAL_INF,pendenciasMusculares}=require('../src/muscular/preensao.cjs');
const {serie,analisar}=require('../src/longitudinal/motor.cjs');
const {compararLados}=require('../src/muscular/bilateral.cjs');
const {linhasRelatorio,csvSessao}=require('../src/relatorios/pdf.cjs');
const f='sft-cadeira-30s-v1';
function t(tipo='preensao',protocolo=MANUAL_PRE,extra={}){
 const inferior=tipo==='suspensao',eq=protocolo===PROTOCOLO||protocolo===SUSPENSAO;
 return {id:novoId(),tipo,protocolo,unidade:'kg',lado:'direito',dominancia:'nao-informada',ajuste:'',posicao:'',movimento:'',grupo:'',perfil200:protocolo===SUSPENSAO,equipamentoId:eq?novoId():null,equipamento:eq?{tipo:inferior?'suspensao':'dinamometro',nome:'QA',modelo:inferior?'QA 200':'EH101',edicao:'1',rev:1}:null,tentativas:[{id:novoId(),valor:34.5,interrompida:false}],...extra};
}
const b=(muscular,extra={})=>({avaliadoId:novoId(),data:'2025-01-01',modelo:'muscular',estado:'concluida',muscular,...extra});
test('R93: leitura manual nos dois protocolos sem contexto ou cadastro; zero válido',()=>{
 for(const [tipo,p] of [['preensao',MANUAL_PRE],['suspensao',MANUAL_INF]]){
  const g=t(tipo,p,{tentativas:[{id:novoId(),valor:0,interrompida:false}]});
  const s=sessao(b([g]));assert.equal(s.muscular[0].equipamentoId,null);assert.deepEqual(resumo(s.muscular[0]),{n:1,pico:0,media:0});
  assert.deepEqual(sessao(JSON.parse(JSON.stringify(s))),s);
 }
});
test('R93: EH101 e balança declarada exigem somente os campos de seu protocolo; descanso e limite preservados',()=>{
 const g=t('preensao',PROTOCOLO),i=t('suspensao',SUSPENSAO);
 assert.deepEqual(pendenciasMusculares(testePreensao(g)).map(p=>p.campo),['ajuste','posicao']);
 assert.deepEqual(pendenciasMusculares(testePreensao(i)).map(p=>p.campo),['ajuste','posicao','movimento','grupo']);
 for(const v of [g,i])assert.throws(()=>sessao(b([v])),{codigo:'PENDENCIA'});
 assert.equal(sessao(b([{...g,ajuste:'A',posicao:'B'}])).estado,'concluida');
 assert.throws(()=>testePreensao({...g,tentativas:[{id:novoId(),valor:90.1,interrompida:false}]}));
 assert.throws(()=>testePreensao({...i,tentativas:[{id:novoId(),valor:200.1,interrompida:false}]}));
});
test('R93: ausência explícita preserva IDs, exclui cálculos e não permite concluir avaliação muscular vazia',()=>{
 const g=t(),aus=t('suspensao',SUSPENSAO,{naoRealizado:true,tentativas:[]});
 const s=sessao(b([g,aus]));assert.equal(s.muscular[1].naoRealizado,true);assert.equal(s.muscular[1].id,aus.id);assert.deepEqual(resumo(s.muscular[1]),{n:0,pico:null,media:null});
 assert.deepEqual(sessao(JSON.parse(JSON.stringify(s))),s);
 assert.throws(()=>sessao(b([aus])),/ao menos uma tentativa muscular válida/);
 assert.throws(()=>sessao(b([{...g,naoRealizado:true}])),/Há uma leitura válida/);
 const p={id:s.avaliadoId,dados:{nome:'QA',nascimento:'1980-01-01',categoria:'nao-informada'}},r={id:novoId(),dados:s};
 const pdf=linhasRelatorio(p,r,false).join('\n');assert.match(pdf,/Estado do teste: Não realizado/);assert.doesNotMatch(pdf,/Classificação: (Boa|Excelente|Superior)/);
 const csv=csvSessao(p,r);assert.match(csv,/Força inferior — Não realizado/);
 assert.equal(serie([r],s.avaliadoId,'suspensao-direito-pico-v1').length,0);
});
test('R93: parcial do modelo Completa só após identificar componentes ausentes; funcional mantém exigência',()=>{
 const g=t(),aus=t('suspensao',MANUAL_INF,{naoRealizado:true,tentativas:[]}),dados=b([g,aus],{modelo:'completa',resultados:{[f]:12},testeIds:{[f]:novoId()}});
 assert.equal(sessao(dados).estado,'concluida');
 assert.throws(()=>sessao({...dados,muscular:[g]}),/força inferior/);
 assert.throws(()=>sessao({...dados,resultados:{}}),/teste funcional/);
 assert.throws(()=>sessao({...dados,modelo:'senior-60-mais'}),/todos os testes funcionais/);
});
test('R93: tentativa interrompida exige marcação explícita, leitura bruta preservada sem virar resultado',()=>{
 const g=t(),i=t('suspensao',MANUAL_INF,{tentativas:[{id:novoId(),valor:30,interrompida:true}]});
 assert.throws(()=>sessao(b([g,i])),/tentativa válida/);
 const s=sessao(b([g,{...i,naoRealizado:true}]));assert.equal(s.muscular[1].tentativas[0].valor,30);assert.equal(resumo(s.muscular[1]).n,0);
});
test('R93: rascunho de revisão incompleto permanece editável, motivo obrigatório na conclusão',()=>{
 const g=t('preensao',PROTOCOLO,{tentativas:[]}),d=b([g],{estado:'rascunho',revisaoDe:novoId(),motivoRevisao:''});
 const s=sessao(d);assert.equal(s.estado,'rascunho');assert.equal(s.motivoRevisao,'');assert.equal(s.muscular[0].id,g.id);
 const c={...g,ajuste:'A',posicao:'B',tentativas:[{id:novoId(),valor:32,interrompida:false}]};
 assert.throws(()=>sessao({...d,estado:'concluida',muscular:[c]}),{codigo:'TEXTO'});
 assert.equal(sessao({...d,estado:'concluida',muscular:[c],motivoRevisao:'Complementar coleta'}).estado,'concluida');
});
test('R93: ausência de contexto não produz comparação entre medições de equipamento genérico',()=>{
 const e={tipo:'dinamometro',nome:'QA',modelo:'Genérico',edicao:'1',rev:1},eid=novoId(),a=t('preensao',MANUAL_PRE,{equipamentoId:eid,equipamento:e}),c=t('preensao',MANUAL_PRE,{equipamentoId:eid,equipamento:e});
 const s=sessao(b([a])),s2=sessao({...s,data:'2025-02-01',muscular:[c]});
 assert.equal(analisar(serie([{id:novoId(),dados:s},{id:novoId(),dados:s2}],s.avaliadoId,'preensao-direita-pico-v1')).comparavel,false);
 assert.equal(compararLados([testePreensao(a),testePreensao({...c,lado:'esquerdo'})]).comparavel,false);
});
