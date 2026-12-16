// Regressões reproduzíveis da auditoria pós-F20, sem dados pessoais.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const {resolve}=require('node:path');
// Permite reproduzir a falha contra o pacote anterior sem modificá-lo.
const raiz=process.env.EF_BASE_TESTE||resolve(__dirname,'..');
const {criarCadastro}=require(resolve(raiz,'src/avaliados/cadastro.cjs'));
const {linhas,comparar,resumir,series}=require(resolve(raiz,'src/longitudinal/motor.cjs'));
const {montar}=require(resolve(raiz,'src/relatorios/conteudo.cjs'));
const {executarModo}=require(resolve(raiz,'src/diagnostico-modos.cjs'));
const {filtrarResultados}=require(resolve(raiz,'src/interface/formularios.cjs'));
const hoje=()=> '2026-12-15';
const perfil={nome:'Homônimo sintético',nascimento:'1995-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
const entrada={metodo:'bia',data:'2026-12-01',equipamento:'Balança de ensaio',protocolo:'manual-v1',idade:null,medidas:{peso:80,gordura:25},observacao:''};
function fixture(){const c=criarCadastro(webcrypto,hoje),a=c.incluir(perfil),b=c.incluir(perfil);return {c,a,b};}
function consulta(c,a,inicio='',fim=''){return linhas(a.id,c.listarSessoes(a.id),c.listarAvaliacoes(a.id),inicio,fim,a.perfil.nascimento);}
function valor(l,nome){return l.indicadores.find(i=>i.nome===nome)?.valor;}
test('Avaliação independente entra na consulta sem agrupamento por data nem homônimos',()=>{
  const {c,a,b}=fixture();const x=c.registrarAvaliacao(a.id,1,entrada);c.registrarAvaliacao(a.id,1,entrada);c.registrarAvaliacao(b.id,1,entrada);
  const l=consulta(c,a);assert.equal(l.length,2);assert.ok(l.some(r=>r.id===x.id));assert.equal(valor(l[0],'Massa gorda'),20);assert.equal(consulta(c,b).length,1);
});
test('Correção independente substitui original e respeita data corrigida e anulação',()=>{
  const {c,a}=fixture();const x=c.registrarAvaliacao(a.id,1,entrada);
  const y=c.revisarAvaliacao(a.id,1,x.id,'correcao','Corrigir medição',{...entrada,data:'2026-12-02',medidas:{peso:80,gordura:20}});
  assert.equal(consulta(c,a,'2026-12-01','2026-12-01').length,0);assert.equal(valor(consulta(c,a)[0],'Massa gorda'),16);
  c.revisarAvaliacao(a.id,1,y.id,'anulacao','Medição duplicada');assert.equal(consulta(c,a).length,0);
});
test('Correção física dentro da sessão não desaparece nem é duplicada',()=>{
  const {c,a}=fixture();const s=c.salvarSessao(a.id,1,entrada.data,{peso:'80',gordura:'25',equipamentoBia:'Balança sintética'},'concluida');
  const x=c.listarAvaliacoes(a.id)[0];const {id,avaliadoId,...e}=x;
  c.revisarAvaliacao(a.id,1,id,'correcao','Corrigir gordura',{...e,medidas:{...e.medidas,gordura:20}});
  const l=consulta(c,a);assert.equal(l.length,1);assert.equal(l[0].id,s.id);assert.equal(valor(l[0],'Massa gorda'),16);
  c.salvarSessao(a.id,1,entrada.data,{},'anulada',null,[],[],{anteriorId:s.id,motivo:'Sessão cancelada'});assert.equal(consulta(c,a).length,0);
});
test('Correção de data da avaliação vinculada aparece somente na data efetiva',()=>{
  const {c,a}=fixture();c.salvarSessao(a.id,1,entrada.data,{peso:'80',gordura:'25',equipamentoBia:'Balança sintética'},'concluida');
  const {id,avaliadoId,...e}=c.listarAvaliacoes(a.id)[0];c.revisarAvaliacao(a.id,1,id,'correcao','Corrigir data',{...e,data:'2026-12-02'});
  assert.equal(consulta(c,a,'2026-12-01','2026-12-01')[0].indicadores.length,0);assert.equal(valor(consulta(c,a,'2026-12-02','2026-12-02')[0],'Massa gorda'),20);
});
const i={chave:'g',nome:'Gordura',grupo:'Composição corporal',unidade:'%',origem:'bia-v1',comparavel:true,valor:25};
test('Comparação bloqueia origem ou unidade diferente mesmo se a chave coincidir',()=>{
  assert.equal(comparar(i,{...i,origem:'dobras-v1'}),null);assert.equal(comparar(i,{...i,unidade:'kg'}),null);assert.equal(comparar(i,{...i,valor:Infinity}),null);assert.equal(resumir([Number.MAX_VALUE,Number.MAX_VALUE]),null);
});
test('PDF comparativo informa diferença em pontos percentuais e bloqueia métodos distintos',()=>{
  const a={id:'a',data:'2026-12-01',indicadores:[i]},b={id:'b',data:'2026-12-02',indicadores:[{...i,valor:20}]};
  const pdf=montar([a,b],'Fictício','',[],'comparativo');assert.equal(pdf.titulo,'Relatório comparativo');assert.ok(pdf.secoes[0].linhas.some(x=>x.includes('-5 p.p.')));
  const diferente=montar([a,{...b,indicadores:[{...i,chave:'outra',origem:'dobras',valor:20}]}],'Fictício','',[],'comparativo');assert.ok(diferente.secoes.every(s=>s.linhas.some(x=>x.includes('Comparação indisponível'))));
});
test('Auditoria inclui cinco ensaios externos no total e nos estados exibíveis',async()=>{
  const progresso=[];const r=await executarModo('auditoria',{cancelado:()=>false,progresso:(n,total)=>progresso.push([n,total])});
  assert.equal(r.executados,r.resultados.length+r.externos.length);assert.equal(r.total,r.executados);assert.equal(r.pass+r.fail+r.blocked,r.total);assert.deepEqual(progresso.at(-1),[r.total,r.total]);
  assert.equal(filtrarResultados([...r.resultados,...r.externos],'BLOCKED').length,r.blocked);
});
test('50 mil pontos de mesma série mantêm IDs distintos e valores estáveis',()=>{
  const dados=Array.from({length:50000},(_,n)=>({id:String(n),data:hoje(),indicadores:[i]}));
  const r=series(dados);assert.equal(r.length,1);assert.equal(r[0].pontos.length,50000);assert.equal(resumir(r[0].pontos.map(p=>p.valor)).media,25);
});
