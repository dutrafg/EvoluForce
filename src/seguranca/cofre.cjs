// @ts-check
'use strict';

const { validarColecao, planejarAlteracao } = require('../armazenamento/esquema.cjs');
const { idValido } = require('../armazenamento/contrato.cjs');
const { criarGeradorIV, POLITICA, codificar, decodificar, normalizarEnvelope, senhaValida, dadosAutenticados } = require('./envelope.cjs');
/** @typedef {import('./envelope.cjs').Envelope} Envelope */

/** Deriva chave AES não exportável com Web Crypto; não armazena a senha. @param {Crypto} crypto @param {unknown} senha @param {Uint8Array<ArrayBuffer>} sal */
async function derivar(crypto, senha, sal) {
  if (!crypto?.subtle || !senhaValida(senha)) throw new Error('CREDENCIAL_INVALIDA');
  const bytes = new TextEncoder().encode(senha);
  try {
    const base = await crypto.subtle.importKey('raw', bytes, 'PBKDF2', false, ['deriveKey']);
    return await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: POLITICA.iteracoes }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  } finally { bytes.fill(0); }
}

/** Protege uma coleção integral sintética com IV aleatório por gravação. @param {Crypto} crypto @param {CryptoKey} chave @param {string} id @param {number} revisao @param {string} sal @param {unknown} registros @param {Uint8Array<ArrayBuffer>} iv @returns {Promise<Envelope>} */
async function cifrar(crypto, chave, id, revisao, sal, registros, iv) {
  const meta = { formato: /** @type {const} */ (1), cofreId: id, revisao, iteracoes: /** @type {const} */ (600000), sal, iv: codificar(iv) };
  const bytes = new TextEncoder().encode(JSON.stringify(validarColecao(registros)));
  try {
    if (bytes.length > POLITICA.limiteBytes) throw new Error('LIMITE_COFRE');
    const cifra = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: dadosAutenticados(meta), tagLength: 128 }, chave, bytes);
    return { ...meta, cifra: codificar(new Uint8Array(cifra)) };
  } finally { bytes.fill(0); }
}

/** Autentica antes de interpretar JSON; credencial incorreta e adulteração têm resposta indistinguível. @param {Crypto} crypto @param {CryptoKey} chave @param {Envelope} envelope */
async function decifrar(crypto, chave, envelope) {
  let bytes;
  try {
    const iv = decodificar(envelope.iv, 12, 12);
    const cifra = decodificar(envelope.cifra, 16, POLITICA.limiteBytes + 16);
    if (!iv || !cifra) throw new Error('ENVELOPE_INVALIDO');
    bytes = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: dadosAutenticados(envelope), tagLength: 128 }, chave, cifra));
    return validarColecao(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)));
  } catch { throw new Error('COFRE_NAO_AUTENTICADO'); }
  finally { bytes?.fill(0); }
}

/** Sessão de ensaio: não persiste chaves nem mantém cópia decifrada dos registros. @param {Crypto} crypto @param {CryptoKey} inicial @param {Envelope} original */
function criarSessao(crypto, inicial, original) {
  /** @type {CryptoKey|null} */
  let chave = inicial;
  let envelope = original;
  const novoIV = criarGeradorIV(crypto, original.iv);
  let ocupado = false;
  /** @template T @param {(k:CryptoKey)=>Promise<T>} operacao */
  async function executar(operacao) {
    if (!chave) throw new Error('COFRE_BLOQUEADO');
    if (ocupado) throw new Error('COFRE_OCUPADO');
    ocupado = true;
    const atual = chave;
    try {
      const resultado = await operacao(atual);
      if (chave !== atual) throw new Error('COFRE_BLOQUEADO');
      return resultado;
    } finally { ocupado = false; }
  }
  return Object.freeze({
    bloquear() { chave = null; },
    bloqueado() { return chave === null; },
    exportar() { return { ...envelope }; },
    listar() { return executar((k) => decifrar(crypto, k, envelope)); },
    /** Aplica o mesmo contrato relacional, prepara nova revisão sem gravar em texto aberto. @param {unknown} entradas @param {unknown} [exclusoes] */
    alterar(entradas, exclusoes = []) {
      // Captura e normaliza a entrada antes do primeiro await.
      const salvar = validarColecaoParcial(entradas, exclusoes);
      return executar(async (k) => {
        const atuais = await decifrar(crypto, k, envelope);
        const plano = planejarAlteracao(atuais, salvar.entradas, salvar.exclusoes);
        const mapa = new Map(atuais.map((r) => [r.id, r]));
        for (const id of plano.excluir) mapa.delete(id);
        for (const r of plano.salvar) mapa.set(r.id, r);
        if (envelope.revisao >= Number.MAX_SAFE_INTEGER) throw new Error('LIMITE_REVISAO');
        const novo = await cifrar(crypto, k, envelope.cofreId, envelope.revisao + 1, envelope.sal, [...mapa.values()], novoIV());
        if (chave !== k) throw new Error('COFRE_BLOQUEADO');
        envelope = novo;
        return { ...novo };
      });
    },
  });
}

const { normalizarEntidade, normalizarExclusao, MAX_REGISTROS } = require('../armazenamento/esquema.cjs');
/** Copia o lote sem exigir que seus vínculos estejam todos no próprio lote. @param {unknown} entradas @param {unknown} exclusoes */
function validarColecaoParcial(entradas, exclusoes) {
  if (!Array.isArray(entradas) || !Array.isArray(exclusoes) || entradas.length + exclusoes.length > MAX_REGISTROS) throw new Error('LOTE_INVALIDO');
  return { entradas: Array.from(entradas, (r) => { const n = normalizarEntidade(r); if (!n) throw new Error('ENTIDADE_INVALIDA'); return n; }), exclusoes: Array.from(exclusoes, (r) => { const n = normalizarExclusao(r); if (!n) throw new Error('EXCLUSAO_INVALIDA'); return n; }) };
}

/** Cria cofre descartável; nenhum dado pessoal é aceito pelo esquema. @param {Crypto} crypto @param {string} senha @param {string} id @param {unknown} [registros] */
async function criarCofre(crypto, senha, id, registros = []) {
  if (!idValido(id) || !crypto?.subtle) throw new Error('COFRE_INVALIDO');
  const dados = validarColecao(registros);
  const sal = crypto.getRandomValues(new Uint8Array(POLITICA.salBytes));
  const chave = await derivar(crypto, senha, sal);
  return criarSessao(crypto, chave, await cifrar(crypto, chave, id, 1, codificar(sal), dados, criarGeradorIV(crypto)()));
}

/** Reabre somente envelope autenticado e com identidade esperada. @param {Crypto} crypto @param {string} senha @param {unknown} entrada @param {string} id */
async function abrirCofre(crypto, senha, entrada, id) {
  const envelope = normalizarEnvelope(entrada);
  if (!envelope || envelope.cofreId !== id || !crypto?.subtle) throw new Error('COFRE_INVALIDO');
  const sal = decodificar(envelope.sal, 16, 16);
  if (!sal) throw new Error('COFRE_INVALIDO');
  const chave = await derivar(crypto, senha, sal);
  await decifrar(crypto, chave, envelope);
  return criarSessao(crypto, chave, envelope);
}

module.exports = { criarCofre, abrirCofre, derivar };
