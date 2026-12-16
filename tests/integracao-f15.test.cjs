// Homologação sintética da transação F01–F15 e do backup portátil.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const {abrirServico}=require('../src/avaliados/servico.cjs');
const {compararSimetria}=require('../src/muscular/contrato.cjs');
const {fase}=require('../src/nucleo/versao.cjs');

if(Number(fase.slice(1))>=15)test('Uma sessão mista reúne medidas físicas, força e F13–F15 e reabre pelo backup',async()=>{
  const hoje=()=> '2026-12-15', senha='credencial-sintetica-cenario-integrado';
  const disco=()=>{let confirmado=null;return {ler:async()=>confirmado,gravar:async(n,esperado)=>{
    if(confirmado!==esperado)throw Error('CONFLITO_REVISAO');
    confirmado=n;
  }};};
  const origem=await abrirServico(disco(),webcrypto,senha,hoje,true);
  const perfil={nome:'Homônimo fictício',nascimento:'1995-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
  const a=await origem.alterar(c=>c.incluir(perfil)), b=await origem.alterar(c=>c.incluir(perfil));
  const id=()=>webcrypto.randomUUID();
  const campos={peso:'80',cintura:'85',gordura:'25',equipamentoAnt:'Fita sintética',equipamentoBia:'Balança sintética'};
  const musculares=['direito','esquerdo'].map((lado,i)=>({id:id(),tipo:'preensao',modo:'sintetico',
    campos:{lado,unidade:'N',equipamento:'Dinamômetro sintético',protocolo:'preensao-sintetica-v1',posicao:'Sentado',
      ajuste:'2',dominante:'direito'},tentativas:[{id:id(),valor:i?'80':'100',descanso:'',desconforto:'',interrupcao:''}]}));
  const funcionais=['joelho-parede-v1','marcha-v1','prancha-v1'].map(protocolo=>({id:id(),protocolo,modo:'sintetico',
    lado:'direito',condicoes:'Condições sintéticas',auxilio:'',equipamentoId:'',
    tentativas:[{id:id(),distancia:'6',tempo:'4',repeticoes:'',observacoes:'',interrupcao:'',fadiga:''}]}));
  const r=await origem.alterar(c=>c.salvarSessao(a.id,1,hoje(),campos,'rascunho',null,musculares,funcionais));
  const antiga=await origem.exportarPortatil(senha);
  await origem.alterar(c=>c.salvarSessao(a.id,1,hoje(),campos,'concluida',r,musculares,funcionais));
  const backup=await origem.exportarPortatil(senha);
  assert.ok(!backup.includes('Homônimo'));
  const restaurado=await abrirServico(disco(),webcrypto,senha,hoje,true);
  await restaurado.importar(backup,senha);
  const final=restaurado.listarSessoes(a.id)[0];
  assert.equal(final.id,r.id);
  assert.equal(final.motorCientifico,'v1');
  assert.equal(final.avaliacoes.length,2);
  assert.equal(final.funcionais.length,3);
  assert.equal(compararSimetria(final.musculares)[0].assimetria,20);
  assert.equal(restaurado.listarSessoes(b.id).length,0);
  await assert.rejects(restaurado.importar(antiga,senha),/CONFLITO_SESSAO/);
  origem.bloquear();restaurado.bloquear();
});
