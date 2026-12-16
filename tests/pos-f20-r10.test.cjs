'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {webcrypto,randomUUID}=require('node:crypto');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const {unirCadastros,validarCadastro}=require('../src/avaliados/estado.cjs');
const {mascara,PREDEFINIDAS,compativel,preenchidas}=require('../src/sessoes/etapas.cjs');
const {vazio}=require('../src/contexto.cjs');
const {amostra,tendencia}=require('../src/longitudinal/apresentacao.cjs');
const {series}=require('../src/longitudinal/motor.cjs');
const {abrirSessao}=require('../src/avaliados/cofre.cjs');
const {usoCofre}=require('../src/seguranca/envelope.cjs');
const {criarTelemetria}=require('../src/nucleo/telemetria.cjs');
const {executarModo}=require('../src/diagnostico-modos.cjs');
const {abrirBanco,removerBancoEnsaio}=require('../src/avaliados/persistencia.cjs');
const {gerar}=require('../src/relatorios/pdf.cjs');
const {padrao}=require('../src/relatorios/preferencias.cjs');
const hoje=()=> '2026-12-15';
function base(){const c=criarCadastro(webcrypto,hoje);const perfil={nome:'Homônimo fictício',nascimento:'1990-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};return {c,a:c.incluir(perfil),b:c.incluir(perfil)};}
function mapa(){const ctx=vazio();ctx.mapaId=randomUUID();ctx.marcas.push({regiao:'joelhos',vista:'anterior',lado:'direito',tipo:'observação',intensidade:'0',observacao:''});return ctx;}
test('Máscara legada e novos tipos de avaliação são compatíveis',()=>{
  assert.equal(mascara('010'),'010111111111');assert.equal(mascara(),PREDEFINIDAS.completa);assert.equal(mascara(PREDEFINIDAS.fisica),PREDEFINIDAS.fisica);
  assert.equal(compativel(PREDEFINIDAS.fisica,preenchidas({gordura:'0'},[],[],vazio())),true);
  assert.equal(compativel(PREDEFINIDAS.muscular,preenchidas({gordura:'0'},[],[],vazio())),false);
  assert.equal(compativel('111',[]),false);
});
test('Conclusão personalizada salva somente etapa física selecionada',()=>{
  const {c,a,b}=base();const s=c.salvarSessao(a.id,a.revisao,hoje(),{etapas:'001000000000',peso:'80',gordura:'25',equipamentoBia:'Balança sintética'},'concluida');
  assert.equal(s.avaliacoes.length,1);assert.equal(c.listarAvaliacoes(a.id)[0].metodo,'bia');assert.equal(c.listarSessoes(b.id).length,0);
});
test('Não permite concluir nem importar máscara que oculta dados preenchidos',()=>{
  const {c,a}=base();const campos={etapas:PREDEFINIDAS.fisica,peso:'80',gordura:'25',equipamentoBia:'Balança sintética'};
  const r=c.salvarSessao(a.id,a.revisao,hoje(),campos,'rascunho');const antes=JSON.stringify(c.snapshot());
  assert.throws(()=>c.salvarSessao(a.id,a.revisao,hoje(),{...campos,etapas:PREDEFINIDAS.muscular},'concluida',r),/ETAPAS_COM_DADOS/);assert.equal(JSON.stringify(c.snapshot()),antes);
  const snapshot=c.snapshot();snapshot.sessoes[0].campos.etapas=PREDEFINIDAS.muscular;assert.throws(()=>validarCadastro(snapshot,hoje()),/ETAPAS_COM_DADOS/);
});
test('Rascunhos múltiplos independentes e revisão obsoleta recusada',()=>{
  const {c,a,b}=base();const r1=c.salvarSessao(a.id,a.revisao,hoje(),{objetivo:'A'},'rascunho');const r2=c.salvarSessao(a.id,a.revisao,hoje(),{objetivo:'B'},'rascunho');assert.notEqual(r1.id,r2.id);
  assert.throws(()=>c.salvarSessao(b.id,b.revisao,hoje(),{},'cancelada',r1),/CONFLITO_SESSAO/);
  c.salvarSessao(a.id,a.revisao,hoje(),{},'cancelada',r1);assert.equal(c.listarSessoes(a.id)[0].id,r2.id);assert.throws(()=>c.salvarSessao(a.id,a.revisao,hoje(),{},'rascunho',r1),/CONFLITO_SESSAO/);
});
test('ID do mapa removido é reservado após cancelamento e reabertura',()=>{
  const {c,a}=base();const ctx=mapa();const r=c.salvarSessao(a.id,a.revisao,hoje(),{etapas:PREDEFINIDAS.observacional},'rascunho',null,[],[],null,ctx);const anterior=c.snapshot();
  c.salvarSessao(a.id,a.revisao,hoje(),{},'cancelada',r);const atual=c.snapshot();assert.ok(atual.fundacao.excluidos.includes(ctx.mapaId));
  const reaberto=criarCadastro(webcrypto,hoje,atual);assert.throws(()=>reaberto.salvarSessao(a.id,a.revisao,hoje(),{etapas:PREDEFINIDAS.observacional},'rascunho',null,[],[],null,ctx));assert.throws(()=>unirCadastros(atual,anterior,hoje()));
});
test('Data da reavaliação opcional precisa ser civil e posterior',()=>{
  const {c,a}=base();assert.throws(()=>c.salvarSessao(a.id,a.revisao,hoje(),{proximaReavaliacao:'2026-02-30'},'rascunho'),/REAVALIACAO_INVALIDA/);assert.throws(()=>c.salvarSessao(a.id,a.revisao,hoje(),{proximaReavaliacao:hoje()},'rascunho'),/REAVALIACAO_INVALIDA/);
  assert.equal(c.salvarSessao(a.id,a.revisao,hoje(),{proximaReavaliacao:'2027-01-15'},'rascunho').campos.proximaReavaliacao,'2027-01-15');
});
test('Amostragem de 50 mil pontos inclui extremos e não modifica a série',()=>{
  const pontos=Array.from({length:50000},(_,i)=>i),r=amostra(pontos,120);assert.equal(r.length,120);assert.equal(r[0],0);assert.equal(r.at(-1),49999);assert.equal(pontos.length,50000);assert.throws(()=>amostra(pontos,1));
  assert.equal(tendencia([{data:'2026-01-01',valor:80},{data:'2026-02-01',valor:78}]).delta,-2);assert.equal(tendencia([{data:'2026-01-01',valor:1},{data:'2026-01-01',valor:2}]),null);
});
test('Agrupamento separa origens e unidades mesmo diante de chave conflitante',()=>{
 const i={chave:'x',nome:'Peso',grupo:'Composição corporal',unidade:'kg',origem:'a',comparavel:true,valor:80};
 assert.equal(series([{id:'a',data:hoje(),indicadores:[i]},{id:'b',data:hoje(),indicadores:[{...i,origem:'b'},{...i,unidade:'cm'}]}]).length,3);
});
test('Capacidade de snapshot confere exatamente com bytes antes da cifra',async()=>{
 const {c}=base();const estado=c.snapshot(),chave=await abrirSessao(webcrypto,'senha fictícia longa',hoje);try{const e=await chave.cifrar(estado,1);assert.equal(usoCofre(e).bytes,new TextEncoder().encode(JSON.stringify(validarCadastro(estado,hoje()))).length);assert.equal(usoCofre(e).limite,24*1024*1024);}finally{chave.bloquear();}
});
test('Diagnóstico cancela sem aprovar controles não executados e agrega resultados',async()=>{
 const r=await executarModo('auditoria',{cancelado:()=>true,progresso:()=>{}});assert.equal(r.executados,0);assert.equal(r.cancelado,true);assert.equal(r.pass,0);
 const curto=await executarModo('rapido',{cancelado:()=>false,progresso:()=>{}});assert.equal(Object.values(curto.categorias).reduce((s,c)=>s+c.pass,0),curto.pass);
});
test('Sandbox de diagnóstico rejeita nome arbitrário e nunca usa banco real',async()=>{
 const fabrica={open(){throw Error('Não deve abrir');},deleteDatabase(){throw Error('Não deve excluir');}};
 await assert.rejects(abrirBanco(fabrica,'evoluforce-f05-cadastro-ensaio-v1'),/SANDBOX_INVALIDO/);await assert.rejects(removerBancoEnsaio(fabrica,'evoluforce-f05-cadastro-ensaio-v1'),/SANDBOX_INVALIDO/);
});
test('Telemetria aceita somente evento técnico permitido, sem texto pessoal',()=>{
 const t=criarTelemetria();assert.equal(t.registrar('avaliacoes','sessao_gravada'),true);assert.equal(t.registrar('avaliados','nome de pessoa'),false);assert.equal(t.registrar('laboratorio',{nome:'Pessoa'}),false);assert.equal(t.consultar().length,1);
});
test('PDF com muitas linhas, títulos longos e gráfico preserva continuação e últimas medições',()=>{
 const bytes=gerar({titulo:'Ensaio',subtitulo:'Fictício',secoes:[{titulo:'Indicador '.repeat(12),linhas:Array.from({length:180},(_,i)=>'Linha '+i),grafico:Array.from({length:130},(_,i)=>i)}]},padrao());const txt=new TextDecoder().decode(bytes);assert.ok(txt.startsWith('%PDF-1.4'));assert.match(txt,/Continua/);assert.match(txt,/Linha 179/);assert.match(txt,/\/Count [3-9]/);
});
