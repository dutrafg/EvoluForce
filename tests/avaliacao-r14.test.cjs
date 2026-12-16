'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {webcrypto,randomUUID}=require('node:crypto');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const {montarCompleto}=require('../src/relatorios/sessao-completa.cjs');
const {gerar}=require('../src/relatorios/pdf.cjs');
const {padrao}=require('../src/relatorios/preferencias.cjs');
const {SFT_ATUAIS}=require('../src/funcional/contrato.cjs');
const {PROTOCOLOS}=require('../src/muscular/contrato.cjs');
const {vazio}=require('../src/contexto.cjs');
const casos=require('../src/verificacoes/avaliacao-r14.cjs');
for(const [id,nome,fn] of casos)test(id+' '+nome,()=>assert.equal(fn(),true));
const hoje=()=> '2026-12-15';
function exemplo(){
  const c=criarCadastro(webcrypto,hoje),perfil={nome:'Pessoa fictícia',nascimento:'1952-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
  const a=c.incluir(perfil),b=c.incluir(perfil);
  const muscular=(tipo,lado,valor)=>({id:randomUUID(),tipo,modo:'sintetico',campos:{protocolo:PROTOCOLOS[tipo],lado,unidade:'N',equipamento:'Instrumento de ensaio',movimento:tipo==='isometria'?'Extensão do joelho':'',grupo:tipo==='isometria'?'Quadríceps':'',posicao:'Sentado',dominante:'direito',ajuste:'2',observacoes:'Ensaio bilateral'},tentativas:[{id:randomUUID(),valor,descanso:'60',desconforto:'',interrupcao:''},{id:randomUUID(),valor:'',descanso:'',desconforto:'Dor relatada',interrupcao:'Interrompida por desconforto'}]});
  const funcional=(protocolo,valores,lado='',auxilio='')=>({id:randomUUID(),protocolo,modo:'sintetico',lado,condicoes:'Ensaio controlado',auxilio,equipamentoId:'',tentativas:[{id:randomUUID(),distancia:'',tempo:'',repeticoes:'',observacoes:'',interrupcao:'',fadiga:'',...valores}]});
  const testes=[muscular('isometria','direito','220'),muscular('isometria','esquerdo','205'),muscular('preensao','direito','310'),muscular('preensao','esquerdo','285')];
  const funcionais=[funcional('cooper-12min-v1',{tempo:'720',distancia:'2400'}),funcional('sft-caminhada-v1',{tempo:'360',distancia:'610'}),funcional('sft-agilidade-v1',{tempo:'6.2'}),funcional('sft-costas-v1',{distancia:'0'},'esquerdo'),funcional('sft-alcance-v1',{distancia:'-4'},'direito'),funcional('sft-braco-v1',{tempo:'30',repeticoes:'16'},'direito','2.27'),funcional('sft-cadeira-v1',{tempo:'30',repeticoes:'12'}),funcional('prancha-v1',{tempo:'45',fadiga:'Moderada'})];
  const contexto=vazio();contexto.mapaId=randomUUID();contexto.marcas.push({regiao:'joelhos',vista:'anterior',lado:'direito',tipo:'dor relatada',intensidade:'0',observacao:'Observação de mapa'});contexto.posturaId=randomUUID();contexto.postura.push({regiao:'ombros',vista:'posterior',lado:'esquerdo',posicao:'em pé',observacao:'Observação postural',limitacao:'Inspeção visual'});
  const s=c.salvarSessao(a.id,a.revisao,hoje(),{fluxo:'funcional-v3',etapas:'000110111110',peso:'80',estatura:'170',avaliador:'Avaliador de ensaio',relatoProfissional:'Relato final integral.\nSegunda linha.',proximaReavaliacao:'2027-01-15'},'concluida',null,testes,funcionais,null,contexto);
  return {c,a,b,s,testes,funcionais};
}
test('PDF completo inclui quatro lados, tentativas brutas e interrompidas, SFT ordenado, Cooper, resistência, mapa, postura e relato',()=>{
  const {c,a,b,s,testes}=exemplo();
  const restaurado=criarCadastro(webcrypto,hoje,c.snapshot()),r=restaurado.listarSessoes(a.id)[0];assert.deepEqual(r.musculares,testes);assert.equal(restaurado.listarSessoes(b.id).length,0);
  const doc=montarCompleto(r,a);const texto=doc.secoes.flatMap(s=>[s.titulo,...s.linhas]).join('\n');
  for(const esperado of ['Força Membros inferiores · Lado direito','Força Membros inferiores · Lado esquerdo','Força Membros superiores · Lado direito','Força Membros superiores · Lado esquerdo','220 N','205 N','310 N','285 N','Interrompida por desconforto','VO2 máximo estimado: 42,37 mL/kg/min','Relato final integral.\nSegunda linha.','Observação de mapa','Observação postural','Intensidade relatada (0–10): 0','Prancha frontal','Próxima reavaliação: 15/01/2027'])assert.ok(texto.includes(esperado),esperado);
  const nomes=doc.secoes.filter(s=>s.titulo.startsWith('SFT ·')).map(s=>s.titulo);assert.deepEqual(nomes,SFT_ATUAIS.map(id=>require('../src/funcional/contrato.cjs').PROTOCOLOS[id].nome));
  assert.throws(()=>montarCompleto(s,b),/RELATORIO_SESSAO_INVALIDA/);
  assert.ok(new TextDecoder().decode(gerar(doc,padrao())).startsWith('%PDF-1.4'));
});
test('Uma avaliação unilateral não exige força inventada do lado ausente',()=>{
  const {c,a,testes}=exemplo();const r=c.salvarSessao(a.id,a.revisao,hoje(),{fluxo:'funcional-v3',etapas:'000100000000'},'concluida',null,[{...testes[0],id:randomUUID(),tentativas:testes[0].tentativas.map(t=>({...t,id:randomUUID()}))}]);
  assert.equal(montarCompleto(r,a).secoes.filter(s=>s.titulo.startsWith('Força')).length,1);
});
module.exports={exemplo};

test('Marcha estacionária é recusada em sessão nova, mas v2 histórico continua legível',()=>{
  const {c,a,funcionais}=exemplo();
  const marcha={...funcionais[0],id:randomUUID(),protocolo:'sft-marcha-v1',tentativas:[{...funcionais[0].tentativas[0],id:randomUUID(),tempo:'120',distancia:'',repeticoes:'45'}]};
  const campos={etapas:'000000100000'};
  assert.throws(()=>c.salvarSessao(a.id,a.revisao,hoje(),{...campos,fluxo:'funcional-v3'},'concluida',null,[],[marcha]),/CAMPOS_SESSAO_INVALIDOS/);
  const antigo=c.salvarSessao(a.id,a.revisao,hoje(),{...campos,fluxo:'funcional-v2'},'concluida',null,[],[marcha]);
  assert.equal(criarCadastro(webcrypto,hoje,c.snapshot()).listarSessoes(a.id).find(s=>s.id===antigo.id).funcionais[0].protocolo,'sft-marcha-v1');
});
test('Quebra em pontos preserva palavras extensas dentro da margem A4',()=>{
  const {quebrarPontos}=require('../src/relatorios/pdf.cjs');
  const texto='W'.repeat(4000);const linhas=quebrarPontos(texto,515,10);
  assert.equal(linhas.join(''),texto);assert.ok(linhas.every(l=>l.length*11<=515));
});
