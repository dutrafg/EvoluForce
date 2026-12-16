// @ts-check
'use strict';
const { criarCadastro } = require('../../avaliados/cadastro.cjs');
const { validarCadastro, unirCadastros } = require('../../avaliados/estado.cjs');
const { idadeCivil, idsSuperados, idadeCompativel, avaliacoesVigentes } = require('../../fisica/contrato.cjs');
const HOJE = '2026-12-15';
function base() {
  let n=1;
  const crypto = /** @type {Crypto} */ (/** @type {unknown} */ ({randomUUID:()=>`12345678-1234-4123-8123-${String(n++).padStart(12,'0')}`}));
  const c=criarCadastro(crypto,()=>HOJE);
  const perfil={nome:'Pessoa fictícia',nascimento:'2000-12-16',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
  const aluno=c.incluir(perfil), outro=c.incluir(perfil);
  const entrada={metodo:'bia',data:HOJE,equipamento:'Balança de ensaio',protocolo:'manual-v1',idade:null,medidas:{peso:80,gordura:25},observacao:''};
  const jp={...entrada,metodo:'antropometria',protocolo:'jp3-m-v1',idade:25,medidas:{peitoral:15,abdominal:20,coxa:25}};
  return {c,aluno,outro,entrada,jp,perfil};
}
/** @param {()=>unknown} fn @param {string} erro */
function recusa(fn,erro) { try{fn();return false;}catch(e){return e instanceof Error && e.message===erro;} }
/** @type {[string,string,()=>boolean][]} */
const casos=[
  ['REVF01','Idade civil respeita aniversário e ano bissexto',()=>idadeCivil('2000-12-16',HOJE)===25 && idadeCivil('2000-02-29','2025-02-28')===24 && idadeCivil('2000-02-29','2025-03-01')===25],
  ['REVF02','Idade divergente bloqueia novo registro',()=>{const {c,aluno,jp}=base();return recusa(()=>c.registrarAvaliacao(aluno.id,1,{...jp,idade:26}),'AVALIACAO_INVALIDA');}],
  ['REVF03','Idade na data da avaliação aceita',()=>{const {c,aluno,jp}=base();return c.registrarAvaliacao(aluno.id,1,jp).idade===25;}],
  ['REVF04','Correção preserva original e usa novo ID',()=>{const {c,aluno,entrada}=base();const a=c.registrarAvaliacao(aluno.id,1,entrada),b=c.revisarAvaliacao(aluno.id,1,a.id,'correcao','Ajuste de peso',{...entrada,medidas:{peso:81,gordura:25}});const h=c.listarAvaliacoes(aluno.id);return h.length===2&&a.id!==b.id&&h[0].medidas.peso===80&&h[1].medidas.peso===81&&idsSuperados(h).has(a.id);}],
  ['REVF05','Anulação não apaga o original nem permite nova revisão',()=>{const {c,aluno,entrada}=base();const a=c.registrarAvaliacao(aluno.id,1,entrada),b=c.revisarAvaliacao(aluno.id,1,a.id,'anulacao','Duplicação de ensaio');return c.listarAvaliacoes(aluno.id).length===2&&b.auditoria?.acao==='anulacao'&&recusa(()=>c.revisarAvaliacao(aluno.id,1,b.id,'correcao','Novo ajuste',entrada),'AUDITORIA_INVALIDA');}],
  ['REVF06','Revisão não cruza alunos homônimos',()=>{const {c,aluno,outro,entrada}=base();const a=c.registrarAvaliacao(aluno.id,1,entrada);return recusa(()=>c.revisarAvaliacao(outro.id,1,a.id,'anulacao','Motivo fictício'),'AUDITORIA_INVALIDA');}],
  ['REVF07','Motivo vazio ou curto bloqueado',()=>{const {c,aluno,entrada}=base();const a=c.registrarAvaliacao(aluno.id,1,entrada);return recusa(()=>c.revisarAvaliacao(aluno.id,1,a.id,'anulacao','  '),'AUDITORIA_INVALIDA');}],
  ['REVF08','Registro superado não pode ser alterado novamente',()=>{const {c,aluno,entrada}=base();const a=c.registrarAvaliacao(aluno.id,1,entrada);c.revisarAvaliacao(aluno.id,1,a.id,'correcao','Primeiro ajuste',entrada);return recusa(()=>c.revisarAvaliacao(aluno.id,1,a.id,'anulacao','Segundo ajuste'),'AUDITORIA_INVALIDA');}],
  ['REVF09','Método original não pode ser trocado por correção',()=>{const {c,aluno,entrada,jp}=base();const a=c.registrarAvaliacao(aluno.id,1,entrada);return recusa(()=>c.revisarAvaliacao(aluno.id,1,a.id,'correcao','Troca indevida',jp),'AVALIACAO_INVALIDA');}],
  ['REVF10','Backup antigo não reativa registro superado',()=>{const {c,aluno,entrada}=base();const a=c.registrarAvaliacao(aluno.id,1,entrada),antigo=c.snapshot();c.revisarAvaliacao(aluno.id,1,a.id,'anulacao','Motivo de ensaio');const novo=unirCadastros(c.snapshot(),antigo,HOJE);return novo.avaliacoes.length===2&&idsSuperados(novo.avaliacoes).has(a.id);}],
  ['REVF11','Backup com anulação adulterada recusado',()=>{const {c,aluno,entrada}=base();const a=c.registrarAvaliacao(aluno.id,1,entrada);c.revisarAvaliacao(aluno.id,1,a.id,'anulacao','Motivo de ensaio');const s=c.snapshot();s.avaliacoes[1].medidas.peso=81;return recusa(()=>validarCadastro(s,HOJE),'AUDITORIA_INVALIDA');}],
  ['REVF12','Nascimento alterado não invalida idade ativa',()=>{const {c,aluno,jp,perfil}=base();c.registrarAvaliacao(aluno.id,1,jp);return recusa(()=>c.editar(aluno.id,1,{...perfil,nascimento:'2000-01-01'}),'IDADE_AVALIACAO_DIVERGENTE');}],
  ['REVF13','Legado divergente preservado e detectável',()=>{const {c,aluno,jp}=base();const a=c.registrarAvaliacao(aluno.id,1,jp),s=c.snapshot();s.avaliacoes[0].idade=26;const v=validarCadastro(s,HOJE);return v.avaliacoes[0].id===a.id&&!idadeCompativel(v.avaliacoes[0],aluno.perfil.nascimento);}],
  ['REVF14','Auditoria retornada é cópia defensiva',()=>{const {c,aluno,entrada}=base();const a=c.registrarAvaliacao(aluno.id,1,entrada),b=c.revisarAvaliacao(aluno.id,1,a.id,'correcao','Ajuste fictício',entrada);if(!b.auditoria)return false;b.auditoria.motivo='Alteração externa';return c.listarAvaliacoes(aluno.id)[1].auditoria?.motivo==='Ajuste fictício';}],
  ['REVF15','Backup com ramificações concorrentes é rejeitado',()=>{const {c,aluno,entrada}=base();const a=c.registrarAvaliacao(aluno.id,1,entrada),s=c.snapshot();c.revisarAvaliacao(aluno.id,1,a.id,'correcao','Ajuste local',entrada);const atual=c.snapshot();const outra={...atual.avaliacoes[1],id:'12345678-1234-4123-8123-999999999999'};s.avaliacoes.push(outra);return recusa(()=>unirCadastros(atual,s,HOJE),'AUDITORIA_INVALIDA');}],
  ['REVF16','Resultados vigentes excluem anulações e originais superados',()=>{const {c,aluno,entrada}=base();const a=c.registrarAvaliacao(aluno.id,1,entrada),b=c.revisarAvaliacao(aluno.id,1,a.id,'correcao','Ajuste de peso',entrada);if(avaliacoesVigentes(c.listarAvaliacoes(aluno.id),aluno.perfil.nascimento).map(r=>r.id).join()!==b.id)return false;c.revisarAvaliacao(aluno.id,1,b.id,'anulacao','Motivo fictício');return avaliacoesVigentes(c.listarAvaliacoes(aluno.id),aluno.perfil.nascimento).length===0;}],
  ['REVF17','Correção importada com idade incompatível é recusada',()=>{const {c,aluno,jp}=base();const a=c.registrarAvaliacao(aluno.id,1,jp);c.revisarAvaliacao(aluno.id,1,a.id,'correcao','Ajuste de ensaio',jp);const s=c.snapshot();s.avaliacoes[1].idade=26;return recusa(()=>validarCadastro(s,HOJE),'IDADE_AVALIACAO_DIVERGENTE');}],
];
module.exports=casos;
