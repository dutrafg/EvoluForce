// @ts-check
'use strict';
const {exigir, ErroDominio} = require('../nucleo/contratos.cjs');
const enc = new TextEncoder(), dec = new TextDecoder('utf-8', {fatal:true});
const ITERACOES = 600000;
const VERSAO = 1;

/** Codificação portátil de bytes, sem dependência de Buffer.
 * @param {Uint8Array} bytes */
function base64(bytes) {
  let resultado = '';
  for (let i=0;i<bytes.length;i+=8192) resultado += String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(resultado);
}
/** Decodifica base64 e verifica a representação canônica.
 * @param {string} valor */
function bytes64(valor) {
  exigir(typeof valor === 'string' && valor.length <= 100000000, 'FORMATO', 'Envelope inválido.');
  const binario=atob(valor);
  exigir(btoa(binario)===valor,'FORMATO','Envelope inválido.');
  const bytes=new Uint8Array(binario.length);
  for(let i=0;i<binario.length;i++)bytes[i]=binario.charCodeAt(i);
  return bytes;
}
/** Gera sal aleatório exclusivo de cada cofre. */
function novoSal() { return base64(crypto.getRandomValues(new Uint8Array(16))); }

/** Deriva uma chave AES não exportável; senha nunca é persistida.
 * @param {string} senha @param {string} sal */
async function derivar(senha, sal) {
  exigir(typeof senha === 'string' && senha.length >= 12 && senha.length <= 1024, 'SENHA', 'Use uma senha de pelo menos 12 caracteres.');
  const s = bytes64(sal);
  exigir(s.length===16, 'FORMATO', 'Sal inválido.');
  const material = enc.encode(senha);
  try {
    const base = await crypto.subtle.importKey('raw', material, 'PBKDF2', false, ['deriveKey']);
    return await crypto.subtle.deriveKey({name:'PBKDF2', salt:s, iterations:ITERACOES, hash:'SHA-256'}, base, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
  } finally { material.fill(0); }
}
/** Autentica contexto estável, evitando a troca de envelopes entre registros.
 * @param {string} contexto */
function aad(contexto) { return enc.encode(JSON.stringify(['evoluforce-2', VERSAO, contexto])); }

/** Cifra JSON com IV independente de 96 bits.
 * @param {CryptoKey} chave @param {unknown} valor @param {string} contexto */
async function cifrar(chave, valor, contexto) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const dados = enc.encode(JSON.stringify(valor));
  try {
    const cifra = await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(contexto),tagLength:128},chave,dados);
    return {v:VERSAO, iv:base64(iv), cifra:base64(new Uint8Array(cifra))};
  } finally { dados.fill(0); }
}
/** Autentica antes de decodificar ou interpretar JSON.
 * @param {CryptoKey} chave @param {{v:number,iv:string,cifra:string}} envelope @param {string} contexto */
async function abrir(chave, envelope, contexto) {
  let claro;
  try {
    exigir(envelope?.v===VERSAO&&Object.keys(envelope).length===3&&Object.hasOwn(envelope,'iv')&&Object.hasOwn(envelope,'cifra'), 'FORMATO', 'Envelope inválido.');
    const iv=bytes64(envelope.iv), cifra=bytes64(envelope.cifra);
    exigir(iv.length===12 && cifra.length>=16, 'FORMATO', 'Envelope inválido.');
    claro = new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad(contexto),tagLength:128},chave,cifra));
    return JSON.parse(dec.decode(claro));
  } catch { throw new ErroDominio('COFRE', 'Não foi possível autenticar os dados. Confira a senha e a integridade do arquivo.'); }
  finally { claro?.fill(0); }
}

module.exports={ITERACOES,novoSal,derivar,cifrar,abrir};
