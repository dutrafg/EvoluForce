'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {vazio,validarContexto,copiarContexto}=require('../src/contexto.cjs');
const {resumir,comparar,linhas,series}=require('../src/longitudinal/motor.cjs');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const hoje=()=> '2026-12-15';
test('Mapa, postura e formulário versionado preservam IDs e rejeitam escala inválida',()=>{
  const c=vazio();c.mapaId=randomUUID();c.marcas.push({regiao:'joelhos',vista:'anterior',lado:'direito',tipo:'dor relatada',intensidade:'0',observacao:''});
  c.posturaId=randomUUID();c.postura.push({regiao:'ombros',vista:'posterior',lado:'bilateral',posicao:'observada',observacao:'',limitacao:''});
  c.questionarios.push({id:randomUUID(),versao:'personalizado-v1',titulo:'Ensaio',respostas:[{pergunta:'Relato?',tipo:'sim-nao',opcoes:'',valor:'sim'}]});
  assert.deepEqual(validarContexto(c,new Set()),c);
  const copia=copiarContexto(c,randomUUID);assert.notEqual(copia.mapaId,c.mapaId);assert.notEqual(copia.posturaId,c.posturaId);assert.notEqual(copia.questionarios[0].id,c.questionarios[0].id);
  assert.throws(()=>validarContexto({...c,marcas:[{...c.marcas[0],intensidade:'11'}]},new Set()));
  assert.throws(()=>validarContexto(c,new Set([c.mapaId])));
});
test('Contexto é salvo, isolado e restaurado com a sessão',()=>{
  const cad=criarCadastro(require('node:crypto').webcrypto,hoje);
  const perfil={nome:'Pessoa Exemplo',nascimento:'',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
  const a=cad.incluir(perfil),b=cad.incluir(perfil);
  const c=vazio();c.mapaId=randomUUID();c.marcas.push({regiao:'joelhos',vista:'anterior',lado:'direito',tipo:'dor relatada',intensidade:'5',observacao:''});
  cad.salvarSessao(a.id,a.revisao,hoje(),{},'concluida',null,[],[],null,c);
  const novo=criarCadastro(require('node:crypto').webcrypto,hoje,cad.snapshot());
  assert.equal(novo.listarSessoes(a.id)[0].contexto.marcas[0].intensidade,'5');assert.equal(novo.listarSessoes(b.id).length,0);
});
test('Estatística não imputa dados nem divide por zero',()=>{
  assert.equal(resumir([]),null);assert.equal(resumir([2]).desvio,null);
  assert.deepEqual(resumir([1,2,3]),{n:3,min:1,max:3,media:2,mediana:2,amplitude:2,desvio:1});
  const a={chave:'x',nome:'x',grupo:'g',unidade:'%',origem:'o',comparavel:true,valor:0};
  assert.deepEqual(comparar(a,{...a,valor:3}),{delta:3,relativo:null,unidade:'p.p.'});
  assert.equal(comparar(a,{...a,origem:'outro',chave:'y'}),null);
  assert.equal(series([{id:'a',data:hoje(),indicadores:[a]},{id:'b',data:hoje(),indicadores:[a]}])[0].pontos.length,2);
});
test('Consulta longitudinal exclui anuladas, rascunhos e homônimos',()=>{
  const a=randomUUID(),b=randomUUID(),s=(id,aluno,estado)=>({id,avaliadoId:aluno,estado,data:hoje(),avaliacoes:[]});
  assert.equal(linhas(a,[s('1',a,'concluida'),s('2',b,'concluida'),s('3',a,'rascunho'),s('4',a,'anulada')],[]).length,1);
});
