// @ts-check
'use strict';
const {derivar}=require('../../seguranca/cofre.cjs');
const {codificar,decodificar,criarGeradorIV,POLITICA}=require('../../seguranca/envelope.cjs');
const {idValido}=require('../contrato.cjs');
const {camposProprios}=require('../esquema.cjs');
const {validarCadastro}=require('../../avaliados/estado.cjs');
const TAMANHO=1024*1024, LIMITE=256*TAMANHO;
/** @typedef {{indice:number,iv:string,cifra:string}} Segmento */
/** @typedef {{formato:2,id:string,sal:string,iteracoes:600000,totalBytes:number,quantidade:number,segmentos:Segmento[]}} ArquivoSegmentado */
/** Cada segmento autentica a identidade do arquivo, a ordem, tamanho total e parâmetros.
 * O formato experimental é separado do envelope ativo, e não substitui o banco existente.
 * @param {Omit<ArquivoSegmentado,'segmentos'>} meta @param {number} indice @param {string} iv
 */
function aad(meta,indice,iv){return new TextEncoder().encode(JSON.stringify(['EvoluForce-segmentos-ensaio-v2',meta.formato,meta.id,meta.sal,meta.iteracoes,meta.totalBytes,meta.quantidade,indice,iv]));}
/** Codifica JSON por registros, sem criar uma string monolítica de centenas de MB.
 * Mantém o formato v2 e os limites autenticados.
 * @param {import('../../avaliados/estado.cjs').EstadoCadastro} estado
 */
function prepararPartes(estado){
  const encoder=new TextEncoder(),partes=/** @type {Uint8Array<ArrayBuffer>[]} */([]);
  let buffer=new Uint8Array(TAMANHO),pos=0,total=0;
  /** @param {string} texto */
  function emitir(texto){
    const bytes=encoder.encode(texto);
    try{
      if(total+bytes.length>LIMITE)throw Error('LIMITE_SEGMENTADO');
      total+=bytes.length;
      for(let i=0;i<bytes.length;){
        const n=Math.min(bytes.length-i,TAMANHO-pos);buffer.set(bytes.subarray(i,i+n),pos);pos+=n;i+=n;
        if(pos===TAMANHO){partes.push(buffer);buffer=new Uint8Array(TAMANHO);pos=0;}
      }
    }finally{bytes.fill(0);}
  }
  try{
    emitir('{');let primeira=true;
    for(const [campo,valor] of Object.entries(estado)){
      if(!primeira)emitir(',');primeira=false;emitir(JSON.stringify(campo)+':');
      if(Array.isArray(valor)){emitir('[');for(let i=0;i<valor.length;i++){if(i)emitir(',');emitir(JSON.stringify(valor[i]));}emitir(']');}
      else emitir(JSON.stringify(valor));
    }
    emitir('}');if(pos)partes.push(buffer.slice(0,pos));buffer.fill(0);
    return {partes,total};
  }catch(e){for(const p of partes)p.fill(0);buffer.fill(0);throw e;}
}
/** Cifra uma cópia validada em segmentos de até 1 MiB, exclusivamente em ensaio.
 * @param {Crypto} crypto @param {()=>string} hoje @param {unknown} entrada @param {string} senha
 * @returns {Promise<ArquivoSegmentado>}
 */
async function cifrarSegmentado(crypto,hoje,entrada,senha){
  const {partes,total}=prepararPartes(validarCadastro(entrada,hoje(),true));
  try{
    const sal=crypto.getRandomValues(new Uint8Array(16)),chave=await derivar(crypto,senha,sal),gerarIV=criarGeradorIV(crypto);
    const meta={formato:/** @type {const} */(2),id:crypto.randomUUID(),sal:codificar(sal),iteracoes:POLITICA.iteracoes,totalBytes:total,quantidade:partes.length};
    /** @type {Segmento[]} */ const segmentos=[];
    for(let i=0;i<meta.quantidade;i++){
      const iv=gerarIV(),codigo=codificar(iv);
      const cifra=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(meta,i,codigo),tagLength:128},chave,partes[i]);
      partes[i].fill(0);segmentos.push({indice:i,iv:codigo,cifra:codificar(new Uint8Array(cifra))});
    }
    return {...meta,segmentos};
  }finally{for(const p of partes)p.fill(0);}
}
/** Valida manifesto e autentica todos os segmentos antes de entregar qualquer dado.
 * Segmento ausente, reordenado, duplicado ou adulterado invalida toda a abertura.
 * @param {Crypto} crypto @param {()=>string} hoje @param {unknown} entrada @param {string} senha
 */
async function abrirSegmentado(crypto,hoje,entrada,senha){
  const e=camposProprios(entrada);
  if(!e||Object.keys(e).length!==7||e.formato!==2||!idValido(e.id)||e.iteracoes!==POLITICA.iteracoes||typeof e.totalBytes!=='number'||!Number.isSafeInteger(e.totalBytes)||e.totalBytes<1||e.totalBytes>LIMITE||e.quantidade!==Math.ceil(e.totalBytes/TAMANHO)||!Array.isArray(e.segmentos)||e.segmentos.length!==e.quantidade)throw Error('MANIFESTO_INVALIDO');
  const sal=decodificar(e.sal,16,16);if(!sal)throw Error('MANIFESTO_INVALIDO');
  const meta=/** @type {Omit<ArquivoSegmentado,'segmentos'>} */(e);
  const chave=await derivar(crypto,senha,sal),bytes=new Uint8Array(meta.totalBytes),ivs=new Set();
  try{
    for(let i=0;i<meta.quantidade;i++){
      const s=camposProprios(e.segmentos[i]),esperado=Math.min(TAMANHO,meta.totalBytes-i*TAMANHO);
      if(!s||Object.keys(s).length!==3||s.indice!==i||typeof s.iv!=='string'||ivs.has(s.iv))throw Error('SEGMENTO_INVALIDO');
      const iv=decodificar(s.iv,12,12),cifra=decodificar(s.cifra,esperado+16,esperado+16);if(!iv||!cifra)throw Error('SEGMENTO_INVALIDO');ivs.add(s.iv);
      const parte=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad(meta,i,s.iv),tagLength:128},chave,cifra));
      try{if(parte.length!==esperado)throw Error('SEGMENTO_INVALIDO');bytes.set(parte,i*TAMANHO);}finally{parte.fill(0);}
    }
    return validarCadastro(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),hoje(),true);
  }catch{throw Error('SEGMENTADO_NAO_AUTENTICADO');}finally{bytes.fill(0);}
}
module.exports={TAMANHO,LIMITE,cifrarSegmentado,abrirSegmentado};
