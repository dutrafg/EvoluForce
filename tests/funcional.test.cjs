// Exercita o motor em isolamento e a atomicidade da sessão funcional.
'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {webcrypto}=require('node:crypto');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const casos=require('../src/verificacoes/funcional.cjs');
for(const [id,nome,verificar] of casos)test(id+' '+nome,()=>assert.equal(verificar(),true));

test('Sessão funcional preserva UUIDs, tentativas e isolamento dos avaliados',()=>{
  const hoje=()=> '2026-12-15';
  const cadastro=criarCadastro(webcrypto,hoje);
  const perfil={nome:'Pessoa fictícia',nascimento:'1995-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
  const a=cadastro.incluir(perfil), b=cadastro.incluir(perfil);
  const tentativa={id:webcrypto.randomUUID(),distancia:'6',tempo:'3',repeticoes:'',observacoes:'',interrupcao:'',fadiga:''};
  const teste={id:webcrypto.randomUUID(),modo:'sintetico',protocolo:'marcha-v1',lado:'',condicoes:'Piso sintético',auxilio:'',equipamentoId:'',tentativas:[tentativa]};
  const s=cadastro.salvarSessao(a.id,1,hoje(),{},'rascunho',null,[ ],[teste]);
  const restaurado=criarCadastro(webcrypto,hoje,cadastro.snapshot());
  assert.equal(restaurado.listarSessoes(a.id)[0].funcionais[0].tentativas[0].id,tentativa.id);
  assert.throws(()=>restaurado.salvarSessao(b.id,1,hoje(),{},'concluida',s,[],[teste]),/CONFLITO_SESSAO/);
  assert.throws(()=>restaurado.salvarSessao(a.id,1,hoje(),{},'concluida',s,[],[{...teste,tentativas:[{...tentativa,tempo:'0'}]}]),/FUNCIONAL_MEDIDA_INVALIDA/);
  assert.equal(restaurado.listarSessoes(a.id)[0].estado,'rascunho');
  const final=restaurado.salvarSessao(a.id,1,hoje(),{},'concluida',s,[],[teste]);
  assert.equal(final.id,s.id);
  assert.equal(final.estado,'concluida');
  assert.equal(restaurado.listarSessoes(b.id).length,0);
});
