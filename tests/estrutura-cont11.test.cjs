'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {destinoTeclado}=require('../src/interface/abas.cjs');
const {criarAcaoNovaAvaliacao}=require('../src/interface/experiencia-ui.cjs');
const {resolverRota,DESTINOS}=require('../src/nucleo/modulos.cjs');
const raiz=path.resolve(__dirname,'..');
const ler=p=>fs.readFileSync(path.join(raiz,p),'utf8');
test('CONT11: teclado circular, extremos e entradas inválidas',()=>{
  assert.equal(destinoTeclado(0,3,'ArrowLeft'),2);
  assert.equal(destinoTeclado(2,3,'ArrowDown'),0);
  assert.equal(destinoTeclado(1,3,'Home'),0);
  assert.equal(destinoTeclado(1,3,'End'),2);
  assert.equal(destinoTeclado(0,0,'ArrowRight'),-1);
  assert.equal(destinoTeclado(0,3,'Tab'),-1);
});
test('CONT11: ação central retoma em vez de substituir sessão',()=>{
  let aberta=false,retomadas=0,escolhas=0;
  const acao=criarAcaoNovaAvaliacao(()=>aberta,()=>retomadas++,()=>escolhas++);
  acao();aberta=true;acao();acao();assert.deepEqual([retomadas,escolhas],[2,1]);
});
test('CONT11: painéis canônicos, sete destinos e aliases explícitos',()=>{
  const html=ler('tools/template.html');
  for(const rota of [...DESTINOS.map(m=>m.id),'avaliar'])assert.match(html,new RegExp('id="painel-'+rota+'"'));
  assert.equal(resolverRota('#laboratorio'),'biblioteca');assert.equal(resolverRota('#avaliacao-unificada'),'avaliar');
  assert.doesNotMatch(html,/id="painel-(laboratorio|avaliacao-unificada)"/);
});
test('CONT11: controles de segurança declarados na configuração, não no cadastro',()=>{
  const html=ler('tools/template.html'),dados=html.slice(html.indexOf('data-grupo="dados"'));
  const cadastro=html.slice(html.indexOf('id="painel-avaliados"'),html.indexOf('id="painel-avaliar"'));
  for(const id of ['av-acesso','av-protecao','av-trabalho','av-ensaio-incremental']){
    assert.ok(dados.includes('id="'+id+'"'));assert.ok(!cadastro.includes('id="'+id+'"'));
  }
  assert.doesNotMatch(ler('src/interface/experiencia-ui.cjs'),/cards\[|dados\.prepend/);
  assert.doesNotMatch(ler('src/interface/app.cjs'),/['"]inicio-nova['"],HTMLButtonElement\)\.click\(/);
});
