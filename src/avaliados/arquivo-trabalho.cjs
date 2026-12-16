// @ts-check
'use strict';
const {abrirSessao}=require('./cofre.cjs');
const {normalizarEnvelope,POLITICA}=require('../seguranca/envelope.cjs');
const LIMITE_ARQUIVO=Math.ceil((POLITICA.limiteBytes+16)*4/3)+2048;
/** Prepara o mesmo envelope portátil autenticado usado no backup da PWA. Nunca grava dados abertos.
 * @param {Crypto} crypto @param {()=>string} hoje @param {unknown} estado @param {string} senha
 */
async function salvarArquivo(crypto,hoje,estado,senha){
  if(!crypto?.subtle||typeof crypto.randomUUID!=='function')throw Error('CRIPTO_INDISPONIVEL');
  const chave=await abrirSessao(crypto,senha,hoje);
  try{return JSON.stringify({app:'EvoluForce',tipo:'cadastro-ensaio',formato:1,envelope:await chave.cifrar(estado,1)});}
  finally{chave.bloquear();}
}
/** Autentica e valida a base completa antes de permitir sua abertura, preservando IDs e revisões.
 * @param {Crypto} crypto @param {()=>string} hoje @param {string} texto @param {string} senha
 */
async function abrirArquivo(crypto,hoje,texto,senha){
  if(!crypto?.subtle)throw Error('CRIPTO_INDISPONIVEL');
  if(texto.length>LIMITE_ARQUIVO)throw Error('LIMITE_BACKUP');
  const a=JSON.parse(texto),e=normalizarEnvelope(a?.envelope);
  if(!e||a.app!=='EvoluForce'||a.tipo!=='cadastro-ensaio'||a.formato!==1||Object.keys(a).length!==4)throw Error('BACKUP_INVALIDO');
  const chave=await abrirSessao(crypto,senha,hoje,e);
  try{return await chave.abrir(e);}finally{chave.bloquear();}
}
module.exports={salvarArquivo,abrirArquivo,LIMITE_ARQUIVO};
