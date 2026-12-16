// @ts-check
'use strict';

const { camposProprios } = require('../armazenamento/esquema.cjs');
const { idValido } = require('../armazenamento/contrato.cjs');
const POLITICA = Object.freeze({ formato: 1, iteracoes: 600000, limiteBytes: 24 * 1024 * 1024, salBytes: 16, ivBytes: 12 });
/** @typedef {{formato:1,cofreId:string,revisao:number,iteracoes:600000,sal:string,iv:string,cifra:string}} Envelope */

/** Base64 em blocos múltiplos de três, sem criar uma string binária integral. @param {Uint8Array} bytes */
function codificar(bytes) {
  const partes = [];
  for (let i = 0; i < bytes.length; i += 8190) partes.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 8190))));
  return partes.join('');
}
/** Confere alfabeto, tamanho e bits de padding sem decodificar nem recifrar toda a entrada.
 * @param {unknown} valor @param {number} minimo @param {number} maximo */
function tamanhoBase64(valor,minimo,maximo){
  if(typeof valor!=='string'||valor.length>Math.ceil(maximo/3)*4||valor.length%4!==0)return null;
  const pad=valor.endsWith('==')?2:valor.endsWith('=')?1:0;
  const n=valor.length*3/4-pad;
  if(n<minimo||n>maximo)return null;
  const fim=valor.length-pad;
  // Examina em blocos para evitar regex com pilha proporcional ao tamanho do cofre.
  for(let i=0;i<fim;i+=32768)if(/[^A-Za-z0-9+/]/.test(valor.slice(i,Math.min(i+32768,fim))))return null;
  if(pad){const c='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.indexOf(valor.charAt(fim-1));if(c<0||(c & (pad===2?15:3)))return null;}
  return n;
}
/** Decodifica somente após validação canônica; limita o texto binário temporário. @param {unknown} valor @param {number} minimo @param {number} maximo */
function decodificar(valor,minimo,maximo){
  const n=tamanhoBase64(valor,minimo,maximo);
  if(n===null||typeof valor!=='string')return null;
  try{const bytes=new Uint8Array(n);let pos=0;
    for(let i=0;i<valor.length;i+=32768){const texto=atob(valor.slice(i,i+32768));for(let j=0;j<texto.length;j++)bytes[pos++]=texto.charCodeAt(j);}
    return bytes;
  }catch{return null;}
}

/** Aceita somente a política versionada; dados externos não escolhem algoritmos ou custo. @param {unknown} entrada @returns {Envelope|null} */
function normalizarEnvelope(entrada) {
  const r = camposProprios(entrada);
  if (!r || Object.keys(r).length !== 7 || r.formato !== 1 || !idValido(r.cofreId) || typeof r.revisao !== 'number' || !Number.isSafeInteger(r.revisao) || r.revisao < 1 || r.iteracoes !== POLITICA.iteracoes || !decodificar(r.sal, 16, 16) || !decodificar(r.iv, 12, 12) || tamanhoBase64(r.cifra, 16, POLITICA.limiteBytes + 16) === null) return null;
  return { formato: 1, cofreId: /** @type {string} */ (r.cofreId), revisao: r.revisao, iteracoes: 600000, sal: /** @type {string} */ (r.sal), iv: /** @type {string} */ (r.iv), cifra: /** @type {string} */ (r.cifra) };
}

/** Política de tamanho da senha; não normaliza nem trunca o segredo. @param {unknown} senha @returns {senha is string} */
function senhaValida(senha) {
  return typeof senha === 'string' && senha.length >= 12 && senha.length <= 256 && new TextEncoder().encode(senha).length <= 1024 && !/^\s+$/.test(senha) && !/[\uD800-\uDFFF]/u.test(senha);
}

/** Vincula identidade, revisão e parâmetros ao conteúdo autenticado. @param {Omit<Envelope,'cifra'>} meta */
function dadosAutenticados(meta) {
  return new TextEncoder().encode(JSON.stringify(['EvoluForce-sandbox', meta.formato, meta.cofreId, meta.revisao, meta.iteracoes, meta.sal, meta.iv]));
}

/** Gera IVs aleatórios sem repetição dentro da sessão. Limita o uso da chave.
 * A reabertura reserva o IV conhecido do envelope anterior. @param {Crypto} crypto @param {string} [anterior]
 */
function criarGeradorIV(crypto, anterior) {
  const usados = new Set(anterior ? [anterior] : []);
  return () => {
    if (usados.size >= 100000) throw new Error('LIMITE_CHAVE');
    for (let tentativa = 0; tentativa < 8; tentativa++) {
      const iv = crypto.getRandomValues(new Uint8Array(POLITICA.ivBytes));
      const codigo = codificar(iv);
      if (!usados.has(codigo)) { usados.add(codigo); return iv; }
    }
    throw new Error('COLISAO_IV');
  };
}

/** Compara envelopes já normalizados sem serializar a cifra inteira novamente.
 * @param {Envelope|null} a @param {Envelope|null} b
 */
function envelopesIguais(a, b) {
  if (!a || !b) return a === b;
  return a.formato === b.formato && a.cofreId === b.cofreId && a.revisao === b.revisao &&
    a.iteracoes === b.iteracoes && a.sal === b.sal && a.iv === b.iv && a.cifra === b.cifra;
}

/** Tamanho do texto autenticado do último snapshot confirmado, sem revelar conteúdo.
 * @param {Envelope} envelope
 */
function usoCofre(envelope){
  const cifra=envelope.cifra, padding=cifra.endsWith('==')?2:cifra.endsWith('=')?1:0;
  const bytes=cifra.length*3/4-padding-16;
  return {bytes,limite:POLITICA.limiteBytes,percentual:100*bytes/POLITICA.limiteBytes};
}
module.exports = { tamanhoBase64, usoCofre, envelopesIguais, criarGeradorIV, POLITICA, codificar, decodificar, normalizarEnvelope, senhaValida, dadosAutenticados };
