// Verifica o motor e a integração de sessões musculares com backup.
'use strict';
const { test }=require('node:test');
const assert=require('node:assert/strict');
const { webcrypto }=require('node:crypto');
const { criarCadastro }=require('../src/avaliados/cadastro.cjs');
const { abrirServico }=require('../src/avaliados/servico.cjs');
const { PROTOCOLOS }=require('../src/muscular/contrato.cjs');
const casos=require('../src/verificacoes/muscular.cjs');

for (const [id,nome,verificar] of casos) test(id+' '+nome,()=>assert.equal(verificar(),true));

const hoje=()=> '2026-12-15', senha='senha-sintetica-teste-123';
const perfil={nome:'Pessoa fictícia',nascimento:'1995-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
const tentativa=()=>({id:webcrypto.randomUUID(),valor:'20',descanso:'60',desconforto:'',interrupcao:''});
const isometria=(equipamentoId='')=>({id:webcrypto.randomUUID(),tipo:'isometria',modo:'sintetico',
  campos:{lado:'direito',movimento:'Movimento de ensaio',grupo:'Grupo fictício',
    equipamento:'Instrumento fictício',equipamentoId,protocolo:PROTOCOLOS.isometria,unidade:'kgf'},tentativas:[tentativa()]});
const instrumento = (tipo,nome,unidade)=>({tipo,nome,unidade,modelo:'',serie:'',capacidade:null,resolucao:null,verificacao:'',
  validade:'',evidencia:'',manual:'',pico:'desconhecido',ancoragem:'',arquivado:false});

test('Equipamento recém-cadastrado é selecionável por UUID na avaliação de ensaio',()=>{
  const c=criarCadastro(webcrypto,hoje), a=c.incluir(perfil);
  const fita=c.salvarEquipamento({...instrumento('fita','Fita teste','cm'),modelo:'Modelo de ensaio',capacidade:200,resolucao:0.1,verificacao:hoje(),validade:hoje(),evidencia:'Documento sintético',manual:'Manual sintético'});
  const s=c.salvarSessao(a.id,1,hoje(),{cintura:'80',idFita:fita.id},'concluida');
  assert.equal(s.campos.idFita,fita.id);
  assert.equal(c.listarAvaliacoes(a.id)[0].equipamento,'eq:'+fita.id);
  assert.throws(()=>c.salvarSessao(a.id,1,hoje(),{gordura:'25',peso:'80',idBalanca:fita.id},'concluida'),/REFERENCIA_EQUIPAMENTO|EQUIPAMENTO_INCOMPATIVEL/);
  assert.equal(c.listarSessoes(a.id).length,1);
});

test('Testes musculares e seus vínculos sobrevivem ao backup portátil; tentativas duplicadas falham atomicamente',async()=>{
  const disco=()=>{let atual=null;return {ler:async()=>atual,gravar:async(n,e)=>{
    if(e!==atual)throw Error('CONFLITO_REVISAO');atual=n;
  }};};
  const origem=await abrirServico(disco(),webcrypto,senha,hoje,true);
  const a=await origem.alterar(c=>c.incluir(perfil)), b=await origem.alterar(c=>c.incluir(perfil));
  const eq=await origem.alterar(c=>c.salvarEquipamento(instrumento('suspensao','Instrumento fictício','N')));
  const teste=isometria(eq.id);
  const rascunho=await origem.alterar(c=>c.salvarSessao(a.id,1,hoje(),{peso:'80'},'rascunho',null,[teste]));
  await assert.rejects(origem.alterar(c=>c.salvarSessao(b.id,1,hoje(),{peso:'80'},'concluida',null,[teste])),/MUSCULAR_TESTE_INVALIDO/);
  const s=await origem.alterar(c=>c.salvarSessao(a.id,1,hoje(),{peso:'80'},'concluida',rascunho,[teste]));
  assert.equal(s.id,rascunho.id);
  const backup=await origem.exportarPortatil(senha);
  assert.ok(!backup.includes('Movimento de ensaio'));
  const destino=await abrirServico(disco(),webcrypto,senha,hoje,true);
  await destino.importar(backup,senha);
  assert.equal(destino.listarSessoes(a.id)[0].musculares[0].tentativas[0].id,teste.tentativas[0].id);
  assert.equal(destino.listarSessoes(b.id).length,0);
  origem.bloquear();destino.bloquear();
});
