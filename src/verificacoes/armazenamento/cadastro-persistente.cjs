// @ts-check
'use strict';
const { criarCadastro } = require('../../avaliados/cadastro.cjs');
const { validarCadastro, unirCadastros } = require('../../avaliados/estado.cjs');
const { normalizarPerfil } = require('../../avaliados/contrato.cjs');
const { envelopesIguais, codificar, decodificar } = require('../../seguranca/envelope.cjs');
const HOJE = '2026-12-15';
/** @param {number[]} [seq] */
function fabrica(seq=[]) { let n=100; return /** @type {Crypto} */ (/** @type {unknown} */ ({randomUUID:()=>`12345678-1234-4123-8123-${String(seq.shift()??n++).padStart(12,'0')}`})); }
function perfil() { return {nome:'Pessoa Ensaio',nascimento:'',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''}; }
/** @param {number[]} [seq] */
function cadastro(seq) { return criarCadastro(fabrica(seq),()=>HOJE); }
/** @param {()=>unknown} fn @param {string} codigo */
function recusa(fn,codigo) { try {fn();return false;} catch(e) {return e instanceof Error && e.message===codigo;} }
/** @type {[string,string,()=>boolean][]} */
const casos = [
  ['CAP01','Campos adicionais ausentes preservados como não informados',()=>normalizarPerfil(perfil(),HOJE)?.cirurgias===''],
  ['CAP02','Anamnese ampliada rejeita campo inválido',()=>!normalizarPerfil({...perfil(),sono:null},HOJE)],
  ['CAP03','Anamnese ampliada preserva relato',()=>normalizarPerfil({...perfil(),cirurgias:'Relato fictício'},HOJE)?.cirurgias==='Relato fictício'],
  ['CAP04','Snapshot contém identidade, reserva e revisão correspondente',()=>{const c=cadastro(),a=c.incluir(perfil()),s=c.snapshot();return s.perfis[0].id===a.id&&s.fundacao.registros[0].revisao===a.revisao&&Object.hasOwn(s.fundacao.reservas,a.id);}],
  ['CAP05','Reabertura lógica preserva perfil',()=>{const c=cadastro(),a=c.incluir(perfil());return criarCadastro(fabrica(),()=>HOJE,c.snapshot()).consultar(a.id)?.perfil.nome===perfil().nome;}],
  ['CAP06','Perfil sem registro correspondente bloqueado',()=>{const c=cadastro();c.incluir(perfil());const s=c.snapshot();return recusa(()=>validarCadastro({...s,perfis:[]},HOJE),'VINCULO_PERFIL');}],
  ['CAP07','Revisão divergente bloqueada',()=>{const c=cadastro();c.incluir(perfil());const s=c.snapshot();s.perfis[0].revisao++;return recusa(()=>validarCadastro(s,HOJE),'VINCULO_PERFIL');}],
  ['CAP08','Perfis duplicados bloqueados',()=>{const c=cadastro();c.incluir(perfil());c.incluir(perfil());const s=c.snapshot();s.perfis[1]=s.perfis[0];return recusa(()=>validarCadastro(s,HOJE),'VINCULO_PERFIL');}],
  ['CAP09','Reserva excluída preservada ao reabrir',()=>{const c=cadastro([1,2,3]),a=c.incluir(perfil()),b=c.arquivar(a.id,1,true);c.excluir(b.id,b.revisao);const d=criarCadastro(fabrica([2,4,5]),()=>HOJE,c.snapshot());return d.incluir(perfil()).id!==a.id&&d.resumo().excluidos===1;}],
  ['CAP10','Snapshot defensivo não altera perfil original',()=>{const c=cadastro(),a=c.incluir(perfil());c.snapshot().perfis[0].perfil.nome='Alterado';return c.consultar(a.id)?.perfil.nome===perfil().nome;}],
  ['CAP11','Importação de cópia idêntica não duplica',()=>{const c=cadastro();c.incluir(perfil());return unirCadastros(c.snapshot(),c.snapshot(),HOJE).perfis.length===1;}],
  ['CAP12','Backup antigo não reativa aluno excluído',()=>{const c=cadastro(),a=c.incluir(perfil()),s=c.snapshot(),b=c.arquivar(a.id,1,true);c.excluir(b.id,b.revisao);return recusa(()=>unirCadastros(c.snapshot(),s,HOJE),'CONFLITO_IDENTIDADE');}],
  ['CAP13','Backup divergente não sobrescreve perfil',()=>{const c=cadastro(),a=c.incluir(perfil()),s=c.snapshot();c.editar(a.id,1,{...perfil(),nome:'Outro nome'});return recusa(()=>unirCadastros(c.snapshot(),s,HOJE),'CONFLITO_IDENTIDADE');}],
  ['CAP14','Linhagem distinta e mesmo UUID são recusados',()=>{const a=cadastro([1,2,3]),b=cadastro([4,2,5]);a.incluir(perfil());b.incluir(perfil());return recusa(()=>unirCadastros(a.snapshot(),b.snapshot(),HOJE),'CONFLITO_IDENTIDADE');}],
  ['CAP15','Importação em cofre vazio preserva origem e IDs',()=>{const a=cadastro([1,2,3]),b=cadastro([4]);const p=a.incluir(perfil()),r=unirCadastros(b.snapshot(),a.snapshot(),HOJE);return r.perfis[0].id===p.id&&r.fundacao.linhagem===a.snapshot().fundacao.linhagem;}],
  ['CAP16','Reservas de origem não podem ser alteradas na importação',()=>{const c=cadastro(),a=c.incluir(perfil()),s=c.snapshot();s.fundacao.reservas[a.id]=fabrica([999]).randomUUID();return recusa(()=>unirCadastros(c.snapshot(),s,HOJE),'CONFLITO_IDENTIDADE');}],
  ['CAP17','Comparação de envelopes distingue ausência de conteúdo',()=>envelopesIguais(null,null) && !envelopesIguais(null,{formato:1,cofreId:fabrica().randomUUID(),revisao:1,iteracoes:600000,sal:'',iv:'',cifra:''})],
  ['CAP18','CAS distingue a revisão e a cifra de um mesmo envelope',()=>{const e={formato:/** @type {const} */(1),cofreId:fabrica().randomUUID(),revisao:1,iteracoes:/** @type {const} */(600000),sal:'',iv:'',cifra:'A'};return envelopesIguais(e,{...e})&&!envelopesIguais(e,{...e,revisao:2})&&!envelopesIguais(e,{...e,cifra:'B'});}],
  ['CAP19','Codificação e decodificação preservam bytes em lote',()=>{const b=Uint8Array.from({length:32769},(_,i)=>i%256);const d=decodificar(codificar(b),b.length,b.length);return !!d&&b.every((v,i)=>v===d[i]);}],
  ['CAP20','Decodificação mantém rejeição de padding não canônico',()=>decodificar('AB==',1,1)===null&&decodificar('AA==',1,1)?.[0]===0],
];
module.exports=casos;
