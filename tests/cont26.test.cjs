'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash,webcrypto}=require('node:crypto');
const {referenciaAnterior,preset,revisarEtapas}=require('../src/sessoes/revisao.cjs');
const {compararListas,filtrarSeries,chaveSerie,periodoValido}=require('../src/longitudinal/consulta.cjs');
const {linhas,series}=require('../src/longitudinal/motor.cjs');
const {iniciais,ordenar}=require('../src/interface/avaliados/lista.cjs');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const {catalogo,diagnostico}=require('../src/diagnostico.cjs');
const {html,validarCanal}=require('../tools/build.cjs');
const fs=require('node:fs');
const path=require('node:path');
const hoje=()=> '2026-12-16';
const perfil={nome:'Pessoa sintética',nascimento:'1995-01-01',turma:'Azul',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
const campos={fluxo:'funcional-v3',etapas:'000110111110',peso:'80',estatura:'180',relatoProfissional:'Sessão sintética'};
const item=(id,aluno,data,valor,estado='concluida',auditoria)=>({id,avaliadoId:aluno,data,estado,campos:{peso:valor},...(auditoria?{auditoria}:{})});
const medida=(chave,valor,origem='eq-a')=>({chave,nome:'Gordura',grupo:'Composição corporal',unidade:'%',origem,comparavel:true,valor});
test('CONT21: iniciais Unicode e ordenação não alteram a identidade nem a lista original',()=>{
 const a={id:'a',perfil:{nome:'Álvaro Silva',turma:'B'}},b={id:'b',perfil:{nome:'Zélia',turma:'A'}};const itens=[a,b];
 assert.equal(iniciais('  Álvaro  Silva '),'ÁS');assert.deepEqual(ordenar(itens,'nome-desc'),[b,a]);assert.deepEqual(ordenar(itens,'turma'),[b,a]);assert.deepEqual(itens,[a,b]);
});
test('CONT22: referência anterior ignora outro UUID, rascunho, futuro e sessão superada',()=>{
 const sessoes=[item('a','p','2026-10-01','70'),item('b','p','2026-11-01','75','concluida',{anteriorId:'a'}),item('c','outro','2026-12-01','91'),item('d','p','2026-12-02','80','rascunho'),item('e','p','2026-12-16','85')];
 assert.deepEqual(referenciaAnterior(sessoes,'p','2026-12-15','peso'),{data:'2026-11-01',valor:75});
 assert.equal(referenciaAnterior(sessoes,'p','2026-12-15','peso','b'),null);
 assert.equal(referenciaAnterior([...sessoes,item('f','p','2026-11-01','77')],'p','2026-12-15','peso'),null);
});
test('CONT22: presets e estados de revisão não escondem medições existentes',()=>{
 const usadas=Array(12).fill(false);usadas[10]=true;const m=preset(campos.etapas,usadas,[5,6,8,9,10,11,12],false);
 assert.equal(m,'000110000010');assert.equal(preset(campos.etapas,usadas,[5,6,8,9,10,11,12],true),campos.etapas);
 assert.deepEqual(revisarEtapas([0,5,12,1,14],usadas,[{etapa:5,texto:'Incompleto'}],true,false).map(x=>x.estado),['registrada','pendencia','registrada','sem-registro']);
});
test('CONT23: comparação preserva pontos percentuais, zero inicial e métodos incompatíveis',()=>{
 const a=medida('g',25),b=medida('g',20);
 assert.equal(compararListas([a],[b])[0].resultado.delta,-5);assert.equal(compararListas([a],[b])[0].resultado.unidade,'p.p.');
 assert.equal(compararListas([medida('g',0)],[b])[0].resultado.relativo,null);
 assert.equal(compararListas([a,a],[b])[0].situacao,'ambiguo');
 assert.equal(compararListas([a],[])[0].situacao,'ausente');
 assert.ok(compararListas([a],[medida('outro',22,'eq-b')]).every(r=>r.situacao==='incompativel'&&r.resultado===null));
 assert.equal(periodoValido('2026-12-02','2026-12-01'),false);assert.equal(periodoValido('','2026-12-01'),true);
});
test('CONT23: filtros mantêm origens e séries estáveis e não tratam duas coletas no mesmo dia como recorrência',()=>{
 const a=medida('g',25),b={...medida('g2',20,'eq-b'),comparavel:false};
 const dados=[{id:'1',data:'2026-11-01',indicadores:[a,b]},{id:'2',data:'2026-11-01',indicadores:[a,b]},{id:'3',data:'2026-12-01',indicadores:[a]}];
 const grupos=series(dados);assert.equal(grupos.length,3);assert.equal(new Set(grupos.map(chaveSerie)).size,3);assert.equal(filtrarSeries(grupos,'Composição corporal','gordura',true).length,1);
 assert.equal(filtrarSeries(series(dados.slice(0,2)),'','',true).length,0);assert.equal(filtrarSeries(grupos,'','não existe',false).length,0);
});
test('CONT22–23 integrado: referências e consultas não cruzam homônimos nem modificam snapshots',()=>{
 const c=criarCadastro(webcrypto,hoje),a=c.incluir(perfil),b=c.incluir(perfil);
 c.salvarSessao(a.id,1,'2026-10-01',campos,'concluida');c.salvarSessao(b.id,1,'2026-11-01',{...campos,peso:'99'},'concluida');
 const antes=JSON.stringify(c.snapshot());const s=[...c.listarSessoes(a.id),...c.listarSessoes(b.id)];
 assert.deepEqual(referenciaAnterior(s,a.id,'2026-12-01','peso'),{data:'2026-10-01',valor:80});assert.equal(linhas(a.id,s,[]).length,1);assert.equal(JSON.stringify(c.snapshot()),antes);
});
test('CONT26: conserva os 491 casos da base e executa os novos contratos',()=>{
 const base=fs.readFileSync(path.resolve(__dirname,'../docs/CATALOGO-CONT20.sha256'),'utf8').trim();
 const atuais=catalogo().slice(0,491).map(([id,nome])=>[id,nome]);assert.equal(createHash('sha256').update(JSON.stringify(atuais)).digest('hex'),base);
 const d=diagnostico();assert.equal(d.pass,493);assert.equal(d.fail,0);
});
test('CONT26: os dois builds conservam proteções, modos e diagnóstico; produção permanece bloqueada',()=>{
 for(const canal of ['inspecao','candidato']){const doc=html(false,false,canal);assert.match(doc,/id="av-ordem"/);assert.match(doc,/id="modo-interface"/);assert.match(doc,/id="run"/);assert.match(doc,/somente dados fictícios/);assert.doesNotMatch(doc.split('<style>')[1].split('</style>')[0],/:has\s*\(/);}
 assert.throws(()=>validarCanal('producao'),/BUILD_PRODUCAO_NAO_HOMOLOGADA/);
});
test('CONT26: força não cruza grupos musculares ou dominância diferentes',()=>{
 const base={id:'s1',avaliadoId:'p',estado:'concluida',data:'2026-10-01',avaliacoes:[],campos:{peso:'80'}};
 const teste={id:'t1',tipo:'preensao',campos:{protocolo:'preensao-sintetica-v1',movimento:'Preensão',lado:'direito',posicao:'Sentada',ajuste:'2',equipamentoId:'eq',unidade:'N',grupo:'',dominante:'direito'},tentativas:[{valor:'300',interrupcao:''}]};
 const primeira={...base,musculares:[teste]},segunda={...base,id:'s2',data:'2026-11-01',musculares:[{...teste,id:'t2',campos:{...teste.campos,dominante:'esquerdo'}}]};
 const dados=linhas('p',[primeira,segunda],[]);
 assert.equal(dados.length,2);assert.equal(dados[0].indicadores.length,2);
 assert.ok(compararListas(dados[0].indicadores,dados[1].indicadores).every(r=>r.situacao==='incompativel'&&r.resultado===null));
 const terceira={...segunda,musculares:[{...teste,id:'t3',campos:{...teste.campos,grupo:'Outro grupo'}}]};
 const outras=linhas('p',[primeira,terceira],[]);
 assert.ok(compararListas(outras[0].indicadores,outras[1].indicadores).every(r=>r.situacao==='incompativel'&&r.resultado===null));
});
