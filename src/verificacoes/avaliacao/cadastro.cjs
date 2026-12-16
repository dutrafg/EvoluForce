// @ts-check
'use strict';
const { criarCadastro } = require('../../avaliados/cadastro.cjs');
const { normalizarPerfil } = require('../../avaliados/contrato.cjs');
const HOJE='2026-12-15';
/** Perfil exclusivamente fictício, compartilhado pelos ensaios. */
function perfil() { return {nome:'Pessoa Teste',nascimento:'2000-02-29',objetivo:'Ensaio',atividade:'leve',dor:'',restricoes:'',medicamentos:'',observacoes:''}; }
/** Gera sequência determinística de UUIDs somente para simular colisões. @param {number[]} [sequencia] */
function fabrica(sequencia=[]) { let n=100; return /** @type {Crypto} */ (/** @type {unknown} */ ({randomUUID:()=>`12345678-1234-4123-8123-${String(sequencia.shift()??n++).padStart(12,'0')}`})); }
/** Novo cadastro isolado; nenhum dado do usuário participa do diagnóstico. @param {number[]} [seq] */
function novo(seq) { return criarCadastro(fabrica(seq),()=>HOJE); }
/** Confere o código esperado sem propagar valores de cadastro. @param {()=>unknown} fn @param {string} codigo */
function recusa(fn,codigo) { try { fn(); return false; } catch(e) { return e instanceof Error && e.message===codigo; } }
/** @type {[string,string,()=>boolean][]} */
const casos=[
  ['CAD01','Perfil fictício válido',()=>!!normalizarPerfil(perfil(),HOJE)],
  ['CAD02','Data futura recusada',()=>!normalizarPerfil({...perfil(),nascimento:'2027-01-01'},HOJE)],
  ['CAD03','Data impossível recusada',()=>!normalizarPerfil({...perfil(),nascimento:'2025-02-29'},HOJE)],
  ['CAD04','Ausência de anamnese permanece vazia',()=>normalizarPerfil({...perfil(),dor:''},HOJE)?.dor===''],
  ['CAD05','Campos extras recusados',()=>!normalizarPerfil({...perfil(),id:'x'},HOJE)],
  ['CAD06','Getter recusado sem execução',()=>{let chamado=false; const p={...perfil(),get nome(){chamado=true;return 'Teste';}};return !normalizarPerfil(p,HOJE)&&!chamado;}],
  ['CAD07','Nome vazio e nível inválido recusados',()=>!normalizarPerfil({...perfil(),nome:' '},HOJE)&&!normalizarPerfil({...perfil(),atividade:'x'},HOJE)],
  ['CAD08','Homônimos possuem IDs distintos',()=>{const c=novo();return c.incluir(perfil()).id!==c.incluir(perfil()).id&&c.listar().length===2;}],
  ['CAD09','Edição mantém identidade e outro homônimo intacto',()=>{const c=novo(),a=c.incluir(perfil()),b=c.incluir(perfil());const e=c.editar(a.id,a.revisao,{...perfil(),nome:'Outro Teste'});return e.id===a.id&&e.revisao===2&&c.consultar(b.id)?.perfil.nome===perfil().nome;}],
  ['CAD10','Revisão antiga recusada',()=>{const c=novo(),a=c.incluir(perfil());c.editar(a.id,1,perfil());return recusa(()=>c.editar(a.id,1,perfil()),'CONFLITO_REVISAO');}],
  ['CAD11','Arquivar e reativar mantém ID',()=>{const c=novo(),a=c.incluir(perfil()),b=c.arquivar(a.id,1,true);return c.listar().length===0&&c.listar('',true)[0].id===a.id&&c.arquivar(b.id,b.revisao,false).id===a.id;}],
  ['CAD12','Exclusão de cadastro ativo recusada',()=>{const c=novo(),a=c.incluir(perfil());return recusa(()=>c.excluir(a.id,1),'ARQUIVAR_ANTES');}],
  ['CAD13','ID excluído não é reutilizado na sessão',()=>{const c=novo([1,2,3,2,4,5]),a=c.incluir(perfil());const b=c.arquivar(a.id,1,true);c.excluir(b.id,b.revisao);return c.incluir(perfil()).id!==a.id&&c.resumo().excluidos===1;}],
  ['CAD14','Colisão persistente preserva cadastro existente',()=>{const c=novo([1,2,3,2,2,2,2,2,2,2,2]),a=c.incluir(perfil());return recusa(()=>c.incluir(perfil()),'COLISAO_ID')&&c.listar().length===1&&c.consultar(a.id)?.revisao===1;}],
  ['CAD15','Pesquisa ignora acentos sem mesclar IDs',()=>{const c=novo();c.incluir({...perfil(),nome:'João Teste'});c.incluir({...perfil(),nome:'João Teste'});return c.listar('joao').length===2;}],
  ['CAD16','Cópia defensiva protege registros',()=>{const c=novo(),a=c.incluir(perfil());a.perfil.nome='Alterado';return c.consultar(a.id)?.perfil.nome===perfil().nome;}],
  ['CAD17','Edição de ID inexistente não cria registro',()=>{const c=novo();return recusa(()=>c.editar('inexistente',1,perfil()),'CONFLITO_REVISAO')&&c.listar().length===0;}],
  ['CAD18','Anamnese inválida não altera revisão ou perfil',()=>{const c=novo(),a=c.incluir(perfil());return recusa(()=>c.editar(a.id,1,{...perfil(),dor:'inventada'}),'PERFIL_INVALIDO')&&c.consultar(a.id)?.revisao===1;}],
  ['CAD19','Sessões isoladas não compartilham perfis',()=>{const a=novo(),b=novo();a.incluir(perfil());return b.listar().length===0;}],
  ['CAD20','Cadastro arquivado não aceita edição',()=>{const c=novo(),a=c.incluir(perfil()),b=c.arquivar(a.id,1,true);return recusa(()=>c.editar(b.id,b.revisao,perfil()),'CADASTRO_ARQUIVADO');}],
];
module.exports=casos;
