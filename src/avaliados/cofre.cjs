// @ts-check
'use strict';
const { derivar } = require('../seguranca/cofre.cjs');
const { normalizarEnvelope, codificar, decodificar, criarGeradorIV, POLITICA } = require('../seguranca/envelope.cjs');
const { validarCadastro } = require('./estado.cjs');
/** @typedef {import('../seguranca/envelope.cjs').Envelope} Envelope */
/** @typedef {import('./estado.cjs').EstadoCadastro} EstadoCadastro */
/** Autentica o domínio F05, separado dos cofres sintéticos F04. @param {Omit<Envelope,'cifra'>} meta */
function aad(meta) { return new TextEncoder().encode(JSON.stringify(['EvoluForce-cadastro-ensaio-v1',meta.formato,meta.cofreId,meta.revisao,meta.iteracoes,meta.sal,meta.iv])); }
/** Sessão com chave não exportável, cifragem e validação de toda a unidade de dados. @param {Crypto} crypto @param {CryptoKey} inicial @param {string} id @param {string} sal @param {()=>string} hoje @param {string} [ivAnterior] */
function sessao(crypto, inicial, id, sal, hoje, ivAnterior) {
  /** @type {CryptoKey|null} */ let chave = inicial;
  const ivNovo = criarGeradorIV(crypto, ivAnterior);
  return Object.freeze({
    bloquear() { chave = null; },
    /** Cifra estado inteiro com contexto e revisão autenticados. @param {unknown} entrada @param {number} revisao @returns {Promise<Envelope>} */
    async cifrar(entrada, revisao) {
      if (!chave) throw new Error('COFRE_BLOQUEADO');
      if (!Number.isSafeInteger(revisao) || revisao < 1) throw new Error('REVISAO_INVALIDA');
      const k = chave, iv = ivNovo();
      const meta = {formato: /** @type {const} */ (1), cofreId:id, revisao, iteracoes: /** @type {const} */ (600000), sal, iv:codificar(iv)};
      const bytes = new TextEncoder().encode(JSON.stringify(validarCadastro(entrada, hoje())));
      try {
        if (bytes.length > POLITICA.limiteBytes) throw new Error('LIMITE_COFRE');
        const cifra = await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(meta),tagLength:128},k,bytes);
        if (chave !== k) throw new Error('COFRE_BLOQUEADO');
        return {...meta,cifra:codificar(new Uint8Array(cifra))};
      } finally { bytes.fill(0); }
    },
    /** Autentica antes de interpretar e validar o conteúdo. @param {unknown} entrada @returns {Promise<EstadoCadastro>} */
    async abrir(entrada) {
      const e = normalizarEnvelope(entrada);
      if (!chave || !e || e.cofreId !== id || e.sal !== sal) throw new Error('COFRE_INVALIDO');
      const k = chave, iv = decodificar(e.iv,12,12), cifra = decodificar(e.cifra,16,POLITICA.limiteBytes+16);
      if (!iv || !cifra) throw new Error('COFRE_INVALIDO');
      let bytes;
      try {
        bytes = new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad(e),tagLength:128},k,cifra));
        if (chave !== k) throw new Error('COFRE_BLOQUEADO');
        return validarCadastro(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),hoje());
      } catch { throw new Error('COFRE_NAO_AUTENTICADO'); }
      finally { bytes?.fill(0); }
    },
  });
}
/** Abre um cofre existente ou cria uma chave nova. @param {Crypto} crypto @param {string} senha @param {()=>string} hoje @param {unknown} [anterior] */
async function abrirSessao(crypto, senha, hoje, anterior) {
  const e = anterior === undefined ? null : normalizarEnvelope(anterior);
  if (anterior !== undefined && !e) throw new Error('COFRE_INVALIDO');
  const sal = e ? decodificar(e.sal,16,16) : crypto.getRandomValues(new Uint8Array(16));
  if (!sal) throw new Error('COFRE_INVALIDO');
  const chave = await derivar(crypto, senha, sal);
  return sessao(crypto,chave,e?.cofreId ?? crypto.randomUUID(),codificar(sal),hoje,e?.iv);
}
module.exports = { abrirSessao };
