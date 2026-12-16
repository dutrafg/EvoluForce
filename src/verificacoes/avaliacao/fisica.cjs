// @ts-check
'use strict';
const { normalizar, calcular, estimarJP3, validarAvaliacoes, DOBRAS7 } = require('../../fisica/contrato.cjs');
const { criarCadastro } = require('../../avaliados/cadastro.cjs');
const { validarCadastro, unirCadastros } = require('../../avaliados/estado.cjs');
const HOJE='2026-12-15';
/** @param {number} n */
function id(n) { return `12345678-1234-4123-8123-${String(n).padStart(12,'0')}`; }
function cadastro() { let n=100; return criarCadastro(/** @type {Crypto} */(/** @type {unknown} */({randomUUID:()=>id(n++)})),()=>HOJE); }
function perfil() {return {nome:'Pessoa Ensaio',nascimento:'2000-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};}
function bia() {return {metodo:'bia',data:HOJE,equipamento:'Balança A',protocolo:'manual-v1',idade:null,medidas:{peso:80,estatura:180,gordura:25,muscularKg:32,agua:52},observacao:''};}
function ant() {return {metodo:'antropometria',data:HOJE,equipamento:'Adipômetro A',protocolo:'manual-v1',idade:null,medidas:{peso:80,estatura:180,cintura:90,quadril:100,peitoral:15,abdominal:20,coxa:25},observacao:''};}
/** @param {unknown} e */
function resultado(e) {const n=normalizar(e,HOJE); if(!n) throw new Error('INVALIDO'); return calcular(n);}
/** @param {()=>unknown} fn @param {string} codigo */
function recusa(fn,codigo) {try{fn();return false;}catch(e){return e instanceof Error&&e.message===codigo;}}
/** @type {[string,string,()=>boolean][]} */
const casos=[
  ['FIS01','Massas BIA calculadas sem confundir massa muscular',()=>{const r=resultado(bia());return r.massaGorda===20&&r.massaLivre===60;}],
  ['FIS02','Peso obrigatório na BIA',()=>!normalizar({...bia(),medidas:{gordura:25}},HOJE)],
  ['FIS03','Percentual ausente não vira zero',()=>resultado({...bia(),medidas:{peso:80}}).gordura===null],
  ['FIS04','Percentual zero explícito preservado',()=>resultado({...bia(),medidas:{peso:80,gordura:0}}).massaLivre===80],
  ['FIS05','Vírgula decimal normalizada',()=>normalizar({...bia(),medidas:{peso:'80,5'}},HOJE)?.medidas.peso===80.5],
  ['FIS06','Gordura fora de 0 a 100 recusada',()=>!normalizar({...bia(),medidas:{peso:80,gordura:101}},HOJE)],
  ['FIS07','Massa muscular acima do peso recusada',()=>!normalizar({...bia(),medidas:{peso:80,muscularKg:81}},HOJE)],
  ['FIS08','BIA recusa dobras e protocolos de adipometria',()=>!normalizar({...bia(),medidas:{peso:80,coxa:20}},HOJE)&&!normalizar({...bia(),protocolo:'jp3-m-v1'},HOJE)],
  ['FIS09','Data impossível ou futura rejeitada',()=>!normalizar({...bia(),data:'2026-02-30'},HOJE)&&!normalizar({...bia(),data:'2026-12-16'},HOJE)],
  ['FIS10','Equipamento obrigatório',()=>!normalizar({...bia(),equipamento:' '},HOJE)],
  ['FIS11','Antropometria fornece RCQ sem inferir gordura',()=>{const r=resultado(ant());return r.rcq===0.9&&r.gordura===null&&r.massaGorda===null;}],
  ['FIS12','Soma de sete exige todos os pontos',()=>resultado(ant()).soma7===null&&resultado({...ant(),medidas:Object.fromEntries(DOBRAS7.map(k=>[k,10]))}).soma7===70],
  ['FIS13','Antropometria recusa percentual de BIA',()=>!normalizar({...ant(),medidas:{gordura:25}},HOJE)],
  ['FIS14','Jackson Pollock masculino reproduz referência aritmética',()=>{const r=estimarJP3('jp3-m-v1',30,{peitoral:15,abdominal:20,coxa:25});return r!==null&&Math.abs(r-(495/1.057816-450))<1e-8;}],
  ['FIS15','Jackson Pollock feminino reproduz referência aritmética',()=>{const r=estimarJP3('jp3-f-v1',30,{triceps:15,suprailiaca:20,coxa:25});return r!==null&&Math.abs(r-(495/1.0440221-450))<1e-8;}],
  ['FIS16','Equação recusa menores de idade e faixa superior',()=>estimarJP3('jp3-m-v1',17,{peitoral:15,abdominal:20,coxa:25})===null&&estimarJP3('jp3-f-v1',56,{triceps:15,suprailiaca:20,coxa:25})===null],
  ['FIS17','Equação não substitui dobras ausentes',()=>!normalizar({...ant(),protocolo:'jp3-f-v1',idade:30},HOJE)],
  ['FIS18','Dobras negativas e zeros ausentes recusados',()=>!normalizar({...ant(),medidas:{coxa:0}},HOJE)&&!normalizar({...ant(),medidas:{coxa:-1}},HOJE)],
  ['FIS19','Campo inesperado recusado',()=>!normalizar({...bia(),medidas:{peso:80,extra:1}},HOJE)],
  ['FIS20','Históricos de homônimos independentes',()=>{const c=cadastro(),a=c.incluir(perfil()),b=c.incluir(perfil());c.registrarAvaliacao(a.id,1,bia());return c.listarAvaliacoes(a.id).length===1&&c.listarAvaliacoes(b.id).length===0;}],
  ['FIS21','Registro órfão recusado',()=>recusa(()=>validarAvaliacoes([{...bia(),id:id(1),avaliadoId:id(2)}],new Set(),HOJE),'VINCULO_AVALIACAO')],
  ['FIS22','Revisão de aluno desatualizada recusada',()=>{const c=cadastro(),a=c.incluir(perfil());c.editar(a.id,1,perfil());return recusa(()=>c.registrarAvaliacao(a.id,1,bia()),'CONFLITO_REVISAO');}],
  ['FIS23','Arquivamento preserva histórico e bloqueia exclusão',()=>{const c=cadastro(),a=c.incluir(perfil());c.registrarAvaliacao(a.id,1,bia());const b=c.arquivar(a.id,1,true);return c.listarAvaliacoes(a.id).length===1&&recusa(()=>c.excluir(b.id,b.revisao),'AVALIACOES_EXISTENTES');}],
  ['FIS24','Migração F05 preserva IDs e cria histórico vazio',()=>{const c=cadastro(),a=c.incluir(perfil()),s=c.snapshot();const novo=validarCadastro({formato:1,fundacao:s.fundacao,perfis:s.perfis},HOJE);return novo.formato===3&&!novo.equipamentos.length&&novo.perfis[0].id===a.id&&!novo.avaliacoes.length;}],
  ['FIS25','Backup idêntico não duplica avaliação',()=>{const c=cadastro(),a=c.incluir(perfil());c.registrarAvaliacao(a.id,1,bia());return unirCadastros(c.snapshot(),c.snapshot(),HOJE).avaliacoes.length===1;}],
  ['FIS26','Backup divergente de avaliação recusado',()=>{const c=cadastro(),a=c.incluir(perfil());c.registrarAvaliacao(a.id,1,bia());const s=c.snapshot();s.avaliacoes[0].medidas.peso=81;return recusa(()=>unirCadastros(c.snapshot(),s,HOJE),'CONFLITO_AVALIACAO');}],
  ['FIS27','Backup não permite trocar vínculo de avaliação',()=>{const c=cadastro(),a=c.incluir(perfil()),b=c.incluir(perfil());c.registrarAvaliacao(a.id,1,bia());const s=c.snapshot();s.avaliacoes[0].avaliadoId=b.id;return recusa(()=>unirCadastros(c.snapshot(),s,HOJE),'CONFLITO_AVALIACAO');}],
  ['FIS28','Data anterior ao nascimento recusada',()=>{const c=cadastro(),a=c.incluir(perfil());return recusa(()=>c.registrarAvaliacao(a.id,1,{...bia(),data:'1999-01-01'}),'AVALIACAO_INVALIDA');}],
  ['FIS29','Cópia do histórico não modifica original',()=>{const c=cadastro(),a=c.incluir(perfil());c.registrarAvaliacao(a.id,1,bia());c.listarAvaliacoes(a.id)[0].medidas.peso=1;return c.listarAvaliacoes(a.id)[0].medidas.peso===80;}],
  ['FIS30','UUID de avaliação duplicado rejeitado',()=>{const c=cadastro(),a=c.incluir(perfil());c.registrarAvaliacao(a.id,1,bia());const s=c.snapshot();s.avaliacoes.push(s.avaliacoes[0]);return recusa(()=>validarCadastro(s,HOJE),'VINCULO_AVALIACAO');}],
];
module.exports=casos;
