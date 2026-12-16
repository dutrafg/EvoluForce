// @ts-check
'use strict';
const { criarCadastro } = require('../../avaliados/cadastro.cjs');
const { resumoPerfil } = require('../../avaliados/perfil-resumo.cjs');
const HOJE='2026-12-15';
/** Gera duas fichas homônimas com identidade independente para verificar o resumo. */
function base() {
  let n=1;
  const crypto=/** @type {Pick<Crypto,'randomUUID'>} */(/** @type {unknown} */({randomUUID:()=>`12345678-1234-4123-8123-${String(n++).padStart(12,'0')}`}));
  const c=criarCadastro(crypto,()=>HOJE);
  const perfil={nome:'Pessoa fictícia',nascimento:'2000-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
  const aluno=c.incluir(perfil), outro=c.incluir(perfil);
  const e={metodo:'bia',data:'2026-12-01',equipamento:'Balança de ensaio',protocolo:'manual-v1',idade:null,medidas:{peso:80},observacao:''};
  return {c,aluno,outro,e};
}
/** @type {[string,string,()=>boolean][]} */
const casos=[
  ['PERF01','Perfil vazio não inventa última avaliação',()=>{const {aluno}=base();const r=resumoPerfil(aluno,[]);return r.vigentes===0&&r.ultimaData===null;}],
  ['PERF02','Resumo exclui avaliações de aluno homônimo',()=>{const {c,aluno,outro,e}=base();const a=c.registrarAvaliacao(aluno.id,1,e),b=c.registrarAvaliacao(outro.id,1,{...e,data:HOJE});const r=resumoPerfil(aluno,[a,b]);return r.total===1&&r.bia===1&&r.ultimaData===e.data;}],
  ['PERF03','Correção e anulação não duplicam avaliação vigente',()=>{const {c,aluno,e}=base();const a=c.registrarAvaliacao(aluno.id,1,e),b=c.revisarAvaliacao(aluno.id,1,a.id,'correcao','Correção de ensaio',e);c.revisarAvaliacao(aluno.id,1,b.id,'anulacao','Anulação de ensaio');const r=resumoPerfil(aluno,c.listarAvaliacoes(aluno.id));return r.total===3&&r.vigentes===0&&r.ultimaData===null;}],
  ['PERF04','Resumo separa métodos e ordena pela data civil',()=>{const {c,aluno,e}=base();const a=c.registrarAvaliacao(aluno.id,1,e),b=c.registrarAvaliacao(aluno.id,1,{...e,metodo:'antropometria',data:HOJE,medidas:{cintura:90}});const r=resumoPerfil(aluno,[b,a]);return r.bia===1&&r.antropometria===1&&r.vigentes===2&&r.ultimaData===HOJE;}],
];
module.exports=casos;
