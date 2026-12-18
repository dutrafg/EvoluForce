// @ts-check
'use strict';
const {exigir,objetoDados}=require('../nucleo/contratos.cjs');
const {novoSal,derivar,cifrar,abrir}=require('../seguranca/cofre.cjs');
const {validarRegistros}=require('../armazenamento/repositorio.cjs');
const FORMATO='evoluforce-2-backup',VERSAO=1,LIMITE=50000000;
/** Exporta pacote autenticado com sal e senha próprios do backup.
 * @param {unknown[]} registros @param {string} senha */
async function exportar(registros,senha){
  const copia=structuredClone(registros);validarRegistros(copia);const sal=novoSal(),chave=await derivar(senha,sal);
  const conteudo=JSON.stringify({formato:FORMATO,versao:VERSAO,sal,envelope:await cifrar(chave,{registros:copia},FORMATO+':'+VERSAO)});
  exigir(conteudo.length<=LIMITE,'LIMITE','O backup completo excede o limite de restauração. Nenhum arquivo foi gerado.');
  return conteudo;
}
/** Verifica formato, tamanho, autenticação e esquema antes de restaurar.
 * @param {string} conteudo @param {string} senha */
async function importar(conteudo,senha){
  exigir(typeof conteudo==='string'&&conteudo.length<=LIMITE,'LIMITE','Arquivo de backup excede o limite.');
  let arquivo;try{arquivo=JSON.parse(conteudo);}catch{throw new Error('Arquivo de backup inválido.');}
  exigir(objetoDados(arquivo)&&arquivo.formato===FORMATO&&arquivo.versao===VERSAO&&Object.keys(arquivo).length===4&&Object.hasOwn(arquivo,'sal')&&Object.hasOwn(arquivo,'envelope'),'FORMATO','Formato ou versão de backup incompatível.');
  exigir(typeof arquivo.sal==='string'&&objetoDados(arquivo.envelope),'FORMATO','Envelope de backup inválido.');
  const chave=await derivar(senha,arquivo.sal),dados=await abrir(chave,/** @type {{v:number,iv:string,cifra:string}} */(arquivo.envelope),FORMATO+':'+VERSAO);
  exigir(dados&&Object.keys(dados).length===1&&Object.hasOwn(dados,'registros'),'FORMATO','Conteúdo de backup incompatível.');
  validarRegistros(dados.registros);return dados.registros;
}
/** Autentica e valida a cópia sem gravar ou entregar os dados pessoais ao chamador.
 * @param {string} conteudo @param {string} senha */
async function verificar(conteudo,senha){const registros=await importar(conteudo,senha);return {registros:registros.length};}
module.exports={exportar,importar,verificar};
