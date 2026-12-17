'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {createHash}=require('node:crypto');
const {montar,html,validarCanal}=require('../tools/build.cjs');
const {catalogo,diagnostico}=require('../src/diagnostico.cjs');
const {CONSULTAS}=require('../src/interface/layout.cjs');
const raiz=path.resolve(__dirname,'..');
const exclusivos=['interface/avaliados/ensaio-ui.cjs','interface/backup-ui.cjs','interface/armazenamento-ui.cjs'];

/** Examina o bundle real no VM substituindo apenas a chamada de entrada para
 * consultar módulos internos. O artefato distribuído nunca expõe esse acesso. */
function examinar(canal){
 const original=montar(false,canal);
 assert.doesNotMatch(original,/window\.efTeste\s*=/);
 const codigo=original.replace("carregar('interface/app.cjs');", "window.resultado={perfil:carregar('nucleo/distribuicao.cjs'),persistencia:carregar('avaliados/persistencia.cjs'),diagnostico:carregar('diagnostico.cjs').diagnostico()};");
 assert.notEqual(codigo,original);
 const contexto={window:{},TextEncoder,TextDecoder,Event,atob,btoa,URL,console};
 vm.runInNewContext(codigo,contexto);
 return contexto.window.resultado;
}

test('CONT16: canais separados, candidato sem harness e produção ainda bloqueada',()=>{
 assert.equal(validarCanal('inspecao'),'inspecao');assert.equal(validarCanal('candidato'),'candidato');
 assert.throws(()=>validarCanal('producao'),/BUILD_PRODUCAO_NAO_HOMOLOGADA/);
 assert.throws(()=>montar(true,'candidato'),/HARNESS_RESTRITO_INSPECAO/);
 for(const modulo of exclusivos){assert.ok(montar().includes('EF_MODULO_INICIO:'+modulo));assert.ok(!montar(false,'candidato').includes('EF_MODULO_INICIO:'+modulo));}
 const candidato=html(false,false,'candidato');
 assert.match(candidato,/Candidato à produção · não homologado · somente dados fictícios/);
 assert.match(candidato,/id="ensaios-manuais" hidden inert/);
 assert.doesNotMatch(candidato,/window\.efTeste\s*=/);
});
test('CONT16: candidato e inspeção usam bancos próprios e preservam o diagnóstico',()=>{
 const inspecao=examinar('inspecao'),candidato=examinar('candidato');
 assert.equal(inspecao.perfil.piloto,true);assert.equal(candidato.perfil.piloto,false);
 assert.equal(inspecao.persistencia.NOME,'evoluforce-f05-cadastro-ensaio-v1');
 assert.equal(candidato.persistencia.NOME,'evoluforce-candidato-cadastro-v1');
 assert.equal(candidato.diagnostico.canal,'candidato');assert.equal(inspecao.diagnostico.canal,'inspecao');
 assert.ok(inspecao.diagnostico.pass>=489);assert.equal(candidato.diagnostico.pass,inspecao.diagnostico.pass);assert.equal(candidato.diagnostico.fail,0);
 assert.equal(JSON.stringify(inspecao.diagnostico.resultados.map(r=>[r.id,r.nome,r.status])),JSON.stringify(candidato.diagnostico.resultados.map(r=>[r.id,r.nome,r.status])));
});
test('CONT16: abertura do cadastro candidato não seleciona o banco de inspeção',async()=>{
 const {persistencia}=examinar('candidato');let nome;
 await assert.rejects(persistencia.abrirBanco({open(n){nome=n;throw Error('SINTETICO');}}),/SINTETICO/);
 assert.equal(nome,'evoluforce-candidato-cadastro-v1');
 assert.throws(()=>persistencia.criarPersistenciaCadastro({name:'evoluforce-f05-cadastro-ensaio-v1',version:1}),/BANCO_INVALIDO/);
});
test('CONT16: consultas principais têm somente um bloco físico e mantêm limites',()=>{
 const css=fs.readFileSync(path.join(raiz,'tools/estilos.css'),'utf8');
 for(const chave of Object.keys(CONSULTAS))assert.equal((css.match(new RegExp('@media --ef-'+chave+'(?=\\s|\\{)','g'))||[]).length,1,chave);
 const final=html().split('<style>')[1].split('</style>')[0];
 for(const consulta of Object.values(CONSULTAS))assert.equal(final.split('@media '+consulta).length-1,1);
 assert.doesNotMatch(final,/:has\s*\(|@media --ef-/);assert.match(final,/\[hidden\]\s*\{\s*display:\s*none\s*!important/);
});
test('CONT16: todos os 488 contratos anteriores permanecem e diagnóstico ganha caso de canal',()=>{
 const anteriores=catalogo().slice(0,488).map(([id,nome])=>[id,nome]);
 assert.equal(createHash('sha256').update(JSON.stringify(anteriores)).digest('hex'), '24ed21d4129df01691501bdd9930e842313db3b72910b9379c6f1552ca1429e9');
 const d=diagnostico();assert.ok(d.pass>=489);assert.equal(d.fail,0);
});
