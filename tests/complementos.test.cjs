// Ensaios integrados dos complementos Citius com Web Crypto real e CAS simulado.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {webcrypto:crypto}=require('node:crypto');
const {abrirServico}=require('../src/avaliados/servico.cjs');
const {diagnostico}=require('../src/diagnostico.cjs');
const {DOBRAS7,calcular}=require('../src/fisica/contrato.cjs');
const hoje=()=> '2026-12-15',senha='senha-ficticia-123';
/** Adaptador de ensaio, não IndexedDB. */
function disco(){let atual=null,anterior=null;return {ler:async()=>structuredClone(atual),anterior:async()=>structuredClone(anterior),async gravar(n,e){if(JSON.stringify(atual)!==JSON.stringify(e))throw Error('CONFLITO_REVISAO');anterior=atual;atual=structuredClone(n);return n.revisao;}};}
test('Preserva os 334 casos F08-r01 e valida os 20 complementos',()=>{const d=diagnostico();assert.equal(d.fail,0);assert.equal(d.resultados.filter(r=>!/^VIS2[5678]$/.test(r.id)&&!r.id.startsWith('OTIM')&&!r.id.startsWith('CIT')&&!r.id.startsWith('SES')&&!r.id.startsWith('MUS')&&!r.id.startsWith('FNAVA')&&!r.id.startsWith('LON')&&!r.id.startsWith('POS')&&!r.id.startsWith('SFT')&&!r.id.startsWith('ESTAB')&&!r.id.startsWith('MIGPARES')).length,334);assert.equal(d.resultados.filter(r=>r.id.startsWith('CIT')).length,20);});
test('JP7 e BIA complementar sobrevivem a backup autenticado e reabertura sem misturar homônimos',async()=>{
  const d=disco(),s=await abrirServico(d,crypto,senha,hoje,true);
  const perfil={nome:'Homônimo fictício',nascimento:'1996-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
  const a=await s.alterar(c=>c.incluir(perfil)),b=await s.alterar(c=>c.incluir(perfil));
  const base={data:hoje(),equipamento:'Modelo fictício',observacao:''};
  const x=await s.alterar(c=>c.registrarAvaliacao(a.id,1,{...base,metodo:'bia',protocolo:'manual-v1',idade:null,medidas:{peso:80,muscularPct:35,indiceVisceral:8,tmbInformada:1700,idadeMetabolica:32},escalaVisceral:'Índice 1 a 30'}));
  const y=await s.alterar(c=>c.registrarAvaliacao(b.id,1,{...base,metodo:'antropometria',protocolo:'jp7-f-v1',idade:30,medidas:{...Object.fromEntries(DOBRAS7.map(k=>[k,20])),biceps:10,panturrilha:10,ombros:100}}));
  const backup=await s.exportar();assert.ok(!JSON.stringify(await d.ler()).includes('Índice 1 a 30'));s.bloquear();
  const r=await abrirServico(d,crypto,senha,hoje,false);assert.equal(r.listarAvaliacoes(a.id)[0].id,x.id);assert.equal(r.listarAvaliacoes(b.id)[0].id,y.id);
  const t=await abrirServico(disco(),crypto,senha,hoje,true);await t.importar(backup,senha);assert.equal(t.listarAvaliacoes(a.id)[0].escalaVisceral,'Índice 1 a 30');assert.equal(calcular(t.listarAvaliacoes(b.id)[0]).soma9,160);assert.equal(t.listarAvaliacoes(a.id).length,1);r.bloquear();t.bloquear();
});

test('Backup portátil preserva rascunho, sessão concluída e revisão do registro físico', async () => {
  const origem = await abrirServico(disco(), crypto, senha, hoje, true);
  const pessoa = {nome:'Aluno fictício', nascimento:'1996-01-01', objetivo:'', atividade:'',
    dor:'', restricoes:'', medicamentos:'', observacoes:''};
  const aluno = await origem.alterar(c => c.incluir(pessoa));
  const dados = {peso:'80', gordura:'25', equipamentoBia:'Balança fictícia', objetivo:'Ensaio de backup'};
  const concluida = await origem.alterar(c => c.salvarSessao(aluno.id, aluno.revisao, hoje(), dados, 'concluida'));
  const anterior = await origem.exportarPortatil(senha);
  const rascunho = await origem.alterar(c => c.salvarSessao(aluno.id, aluno.revisao, hoje(), {peso:'81'}, 'rascunho'));
  await origem.alterar(c => c.revisarAvaliacao(aluno.id, aluno.revisao, concluida.avaliacoes[0], 'anulacao', 'Teste de anulação'));
  const copia = await origem.exportarPortatil(senha);
  assert.ok(!copia.includes(dados.objetivo));
  const destino = await abrirServico(disco(), crypto, senha, hoje, true);
  await destino.importar(copia, senha);
  assert.deepEqual(destino.listarSessoes(aluno.id).map(s => s.id), [concluida.id, rascunho.id]);
  assert.equal(destino.listarSessoes(aluno.id)[1].campos.peso, '81');
  await destino.importar(anterior, senha);
  assert.equal(destino.listarAvaliacoes(aluno.id).at(-1).auditoria.acao, 'anulacao');
  assert.equal(destino.listarSessoes(aluno.id).length, 2);
  origem.bloquear();
  destino.bloquear();
});
