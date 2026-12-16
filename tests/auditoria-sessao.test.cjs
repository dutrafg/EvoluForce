// Confere revisão e anulação de sessão, inclusive a trilha física de correções.
'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {webcrypto}=require('node:crypto');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const {avaliacoesVigentes}=require('../src/fisica/contrato.cjs');
const {unirCadastros}=require('../src/avaliados/estado.cjs');

const hoje=()=> '2026-12-15';
const perfil={nome:'Homônimo fictício',nascimento:'1995-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
const campos={peso:'80',cintura:'85',gordura:'25',equipamentoAnt:'Fita sintética',equipamentoBia:'Balança sintética'};

test('Revisão e anulação da sessão formam cadeia imutável e retiram medições superadas',()=>{
  const c=criarCadastro(webcrypto,hoje),a=c.incluir(perfil),b=c.incluir(perfil);
  const original=c.salvarSessao(a.id,1,hoje(),campos,'concluida');
  const antes=c.snapshot();
  assert.throws(()=>c.salvarSessao(b.id,1,hoje(),campos,'concluida',null,[],[],{anteriorId:original.id,motivo:'Sem vínculo'}),/CONFLITO_SESSAO/);
  assert.throws(()=>c.salvarSessao(a.id,1,hoje(),{...campos,peso:'9999'},'concluida',null,[],[],{anteriorId:original.id,motivo:'Corrigir peso'}),/AVALIACAO_INVALIDA/);
  assert.deepEqual(c.snapshot(),antes);
  const ant=c.listarAvaliacoes(a.id).find(r=>r.metodo==='antropometria');
  const {id,avaliadoId,...entrada}=ant;
  const correcaofisica=c.revisarAvaliacao(a.id,1,id,'correcao','Corrigir cintura',{...entrada,medidas:{...entrada.medidas,cintura:86}});
  const nova=c.salvarSessao(a.id,1,hoje(),{...campos,peso:'82'},'concluida',null,[],[],{anteriorId:original.id,motivo:'Corrigir peso da sessão'});
  assert.equal(nova.auditoria.anteriorId,original.id);
  assert.equal(c.listarAvaliacoes(a.id).find(r=>r.auditoria?.anteriorId===correcaofisica.id).auditoria.acao,'anulacao');
  assert.deepEqual(avaliacoesVigentes(c.listarAvaliacoes(a.id),perfil.nascimento).map(r=>r.medidas.peso),[82,82]);
  assert.throws(()=>c.salvarSessao(a.id,1,hoje(),{},'anulada',null,[],[],{anteriorId:original.id,motivo:'Já revisada'}),/CONFLITO_SESSAO/);
  const anulacao=c.salvarSessao(a.id,1,hoje(),{},'anulada',null,[],[],{anteriorId:nova.id,motivo:'Sessão duplicada'});
  assert.equal(anulacao.estado,'anulada');
  assert.equal(avaliacoesVigentes(c.listarAvaliacoes(a.id),perfil.nascimento).length,0);
  const reaberto=criarCadastro(webcrypto,hoje,unirCadastros(c.snapshot(),antes,hoje()));
  assert.equal(reaberto.listarSessoes(a.id).length,3);
  assert.equal(reaberto.listarSessoes(a.id)[0].campos.peso,'80');
  assert.equal(avaliacoesVigentes(reaberto.listarAvaliacoes(a.id),perfil.nascimento).length,0);
  assert.equal(reaberto.listarSessoes(b.id).length,0);
});
