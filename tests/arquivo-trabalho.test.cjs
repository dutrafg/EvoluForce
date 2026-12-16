'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const {salvarArquivo,abrirArquivo}=require('../src/avaliados/arquivo-trabalho.cjs');
const {pendenciasColeta}=require('../src/sessoes/pendencias.cjs');
const hoje=()=> '2026-12-15', senha='senha-ficticia-123456';
const perfil={nome:'Pessoa Teste',nascimento:'1952-01-01',sexoSft:'feminino',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
test('Arquivo cifrado reabre exatamente a mesma base, com avaliação, rascunho e IDs preservados',async()=>{
  const c=criarCadastro(webcrypto,hoje),a=c.incluir(perfil),b=c.incluir(perfil);
  const s=c.salvarSessao(a.id,a.revisao,hoje(),{fluxo:'funcional-v3',etapas:'000000000000',relatoProfissional:'Relato fictício completo'},'concluida',null,[],[]);
  const d=c.salvarSessao(b.id,b.revisao,hoje(),{fluxo:'funcional-v3',etapas:'000000000000',relatoProfissional:'Rascunho fictício'},'rascunho',null,[],[]);
  const txt=await salvarArquivo(webcrypto,hoje,c.snapshot(),senha);
  assert.ok(!txt.includes('Pessoa Teste')&&!txt.includes('Relato fictício'));
  const estado=await abrirArquivo(webcrypto,hoje,txt,senha),reaberto=criarCadastro(webcrypto,hoje,estado);
  assert.deepEqual(reaberto.snapshot(),c.snapshot());assert.equal(reaberto.listarSessoes(a.id)[0].id,s.id);assert.equal(reaberto.listarSessoes(b.id)[0].id,d.id);
  await assert.rejects(abrirArquivo(webcrypto,hoje,txt,'senha-errada-123456'),/COFRE_NAO_AUTENTICADO/);
  const modificado=JSON.parse(txt);const cifra=modificado.envelope.cifra;modificado.envelope.cifra=(cifra[0]==='A'?'B':'A')+cifra.slice(1);
  await assert.rejects(abrirArquivo(webcrypto,hoje,JSON.stringify(modificado),senha),/COFRE_NAO_AUTENTICADO/);
  await assert.rejects(abrirArquivo(webcrypto,hoje,'{"app":"EvoluForce"}',senha),/BACKUP_INVALIDO/);
});
test('Coleta SFT incompleta indica o teste e os campos, e deixa de bloquear após preenchimento',()=>{
  const t={id:webcrypto.randomUUID(),protocolo:'sft-cadeira-v1',modo:'sintetico',lado:'',condicoes:'',auxilio:'',equipamentoId:'',tentativas:[{id:webcrypto.randomUUID(),distancia:'',tempo:'',repeticoes:'12',observacoes:'',interrupcao:'',fadiga:''}]};
  assert.match(pendenciasColeta([],[t])[0].texto,/30 s/);t.tentativas[0].tempo='30';assert.deepEqual(pendenciasColeta([],[t]),[]);
});


test('Uma avaliação concluída pode ser revisada depois de reabrir o arquivo e o original permanece intacto',async()=>{
  const c=criarCadastro(webcrypto,hoje),a=c.incluir(perfil);
  const original=c.salvarSessao(a.id,a.revisao,hoje(),{fluxo:'funcional-v3',etapas:'000000000000',relatoProfissional:'Primeiro relato fictício'},'concluida');
  const arquivo1=await salvarArquivo(webcrypto,hoje,c.snapshot(),senha);
  const aberto=criarCadastro(webcrypto,hoje,await abrirArquivo(webcrypto,hoje,arquivo1,senha));
  const corrigida=aberto.salvarSessao(a.id,a.revisao,hoje(),{...original.campos,relatoProfissional:'Relato fictício revisado'},'concluida',null,[],[],{anteriorId:original.id,motivo:'Ajuste de ensaio'});
  const arquivo2=await salvarArquivo(webcrypto,hoje,aberto.snapshot(),senha);
  const final=criarCadastro(webcrypto,hoje,await abrirArquivo(webcrypto,hoje,arquivo2,senha));
  const sessoes=final.listarSessoes(a.id);assert.equal(sessoes.length,2);assert.equal(sessoes.find(r=>r.id===original.id).campos.relatoProfissional,'Primeiro relato fictício');
  assert.equal(sessoes.find(r=>r.id===corrigida.id).auditoria.anteriorId,original.id);assert.equal(sessoes.find(r=>r.id===corrigida.id).campos.relatoProfissional,'Relato fictício revisado');
  assert.equal(criarCadastro(webcrypto,hoje,await abrirArquivo(webcrypto,hoje,arquivo1,senha)).listarSessoes(a.id).length,1);
});

test('Diagnóstico de arquivo de trabalho executa cifragem e revisão isolada',async()=>{assert.equal(await require('../src/avaliados/ensaio-arquivo.cjs').ensaiarArquivoTrabalho(webcrypto),true);});
