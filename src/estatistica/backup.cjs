// @ts-check
'use strict';
const {exigir,idValido,objetoDados,copiar}=require('../nucleo/contratos.cjs');
const {novoSal,derivar,cifrar,abrir}=require('../seguranca/cofre.cjs');
const {validarRegistros,simularRestauracao}=require('../armazenamento/repositorio.cjs');
const FORMATO='evoluforce-estatistica-treino',VERSAO=1,LIMITE=25000000;
/** Backup portátil e cifrado de registros de treino de um UUID, sem cadastro ou dados de outra pessoa.
 * @param {import('./motor.cjs').RegistroTreino[]} registros @param {string} id @param {string} senha */
async function exportarTreinos(registros,id,senha){
  exigir(idValido(id),'VINCULO','Selecione um avaliado válido.');
  const dados=registros.filter(r=>r.tipo==='treino'&&r.dados.avaliadoId===id).map(copiar);
  const sal=novoSal(),chave=await derivar(senha,sal),envelope=await cifrar(chave,{avaliadoId:id,registros:dados},FORMATO+':'+VERSAO);
  const pacote=JSON.stringify({formato:FORMATO,versao:VERSAO,sal,envelope});exigir(pacote.length<=LIMITE,'LIMITE','Backup de treino excede 25 MB.');return pacote;
}
/** Autentica e prepara somente registros do avaliado escolhido; nenhuma escrita.
 * @param {string} conteudo @param {string} senha @param {string} id @param {unknown[]} atuais */
async function prepararTreinos(conteudo,senha,id,atuais){
  exigir(typeof conteudo==='string'&&conteudo.length<=LIMITE,'LIMITE','Backup de treino excede 25 MB.');
  let pacote;try{pacote=JSON.parse(conteudo);}catch{throw Error('Arquivo de treinamento inválido.');}
  exigir(objetoDados(pacote)&&pacote.formato===FORMATO&&pacote.versao===VERSAO&&typeof pacote.sal==='string'&&objetoDados(pacote.envelope)&&Object.keys(pacote).length===4,'FORMATO','Backup de treinamento incompatível.');
  const payload=await abrir(await derivar(senha,pacote.sal),/** @type {{v:number,iv:string,cifra:string}} */(pacote.envelope),FORMATO+':'+VERSAO);
  exigir(payload&&payload.avaliadoId===id&&Array.isArray(payload.registros)&&payload.registros.length<=50000,'VINCULO','Arquivo pertence a outro avaliado ou está inválido.');
  const base=validarRegistros(atuais),p=base.get(id);exigir(p&&p.tipo==='avaliado'&&!p.excluido,'VINCULO','Avaliado não encontrado.');
  exigir(payload.registros.every((/** @type {any} */ r)=>r&&r.tipo==='treino'&&!r.excluido&&r.dados?.avaliadoId===id),'VINCULO','Arquivo contém registros fora do avaliado selecionado.');
  const plano=simularRestauracao(atuais,[p,...payload.registros]);return plano;
}
module.exports={exportarTreinos,prepararTreinos};
