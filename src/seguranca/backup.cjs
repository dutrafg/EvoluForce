// @ts-check
'use strict';

const { validarEstado, transacionar, restaurar, abrirFundacao, inicializar } = require('../armazenamento/repositorio.cjs');
const { criarGeradorIV, POLITICA, codificar, decodificar, senhaValida } = require('./envelope.cjs');
const LIMITE = 32 * 1024 * 1024;
const RETENCAO = 3;
/** @typedef {import('../armazenamento/repositorio.cjs').Estado} Estado */
/** @typedef {{app:'EvoluForce',formato:1,iteracoes:600000,sal:string,iv:string,cifra:string}} Arquivo */

/** Deriva chave temporária não exportável. @param {Crypto} crypto @param {string} senha @param {Uint8Array<ArrayBuffer>} sal */
async function derivar(crypto, senha, sal) {
  if (!senhaValida(senha)) throw new Error('CREDENCIAL_INVALIDA');
  const bytes = new TextEncoder().encode(senha);
  try {
    const base = await crypto.subtle.importKey('raw', bytes, 'PBKDF2', false, ['deriveKey']);
    return await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: POLITICA.iteracoes },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  } finally { bytes.fill(0); }
}

/** Autentica os parâmetros do arquivo para impedir troca de contexto. @param {Omit<Arquivo,'cifra'>} a */
function autenticados(a) {
  return new TextEncoder().encode(JSON.stringify([a.app, a.formato, a.iteracoes, a.sal, a.iv]));
}

/** Cria uma sessão de backup. A chave permanece apenas na memória até o bloqueio.
 * @param {Crypto} crypto @param {string} senha
 */
async function sessaoBackup(crypto, senha) {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  /** @type {CryptoKey|null} */
  let chave = await derivar(crypto, senha, sal);
  const salTexto = codificar(sal);
  const novoIV = criarGeradorIV(crypto);
  return Object.freeze({
    bloquear() { chave = null; },
    /** Cifra uma coleção sintética validada com IV novo. @param {unknown} estado @returns {Promise<Arquivo>} */
    async exportar(estado) {
      if (!chave) throw new Error('COFRE_BLOQUEADO');
      const atual = chave;
      const dados = new TextEncoder().encode(JSON.stringify(validarEstado(estado)));
      try {
        if (dados.length > LIMITE) throw new Error('LIMITE_BACKUP');
        const iv = novoIV();
        const meta = { app: /** @type {const} */ ('EvoluForce'), formato: /** @type {const} */ (1),
          iteracoes: /** @type {const} */ (600000), sal: salTexto, iv: codificar(iv) };
        const cifra = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: autenticados(meta), tagLength: 128 }, atual, dados);
        if (chave !== atual) throw new Error('COFRE_BLOQUEADO');
        return { ...meta, cifra: codificar(new Uint8Array(cifra)) };
      } finally { dados.fill(0); }
    },
  });
}

/** Valida tamanho, versão e autenticidade antes de retornar dados. @param {Crypto} crypto @param {string} senha @param {string} texto @returns {Promise<Estado>} */
async function importar(crypto, senha, texto) {
  if (typeof texto !== 'string' || texto.length > Math.ceil((LIMITE + 16) / 3) * 4 + 1024) throw new Error('LIMITE_BACKUP');
  let a;
  try { a = JSON.parse(texto); } catch { throw new Error('ARQUIVO_INVALIDO'); }
  if (!a || Object.keys(a).length !== 6 || a.app !== 'EvoluForce' || a.formato !== 1 || a.iteracoes !== 600000) throw new Error('FORMATO_INCOMPATIVEL');
  const sal = decodificar(a.sal, 16, 16), iv = decodificar(a.iv, 12, 12), cifra = decodificar(a.cifra, 16, LIMITE + 16);
  if (!sal || !iv || !cifra) throw new Error('ARQUIVO_INVALIDO');
  const chave = await derivar(crypto, senha, sal);
  let bytes;
  try {
    bytes = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: autenticados(a), tagLength: 128 }, chave, cifra));
  } catch { throw new Error('BACKUP_NAO_AUTENTICADO'); }
  try { return validarEstado(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))); }
  finally { bytes.fill(0); }
}

/** Guarda somente snapshots cifrados e completos, com retenção limitada.
 * A comparação de revisão evita publicar um snapshot obsoleto após uma gravação concorrente.
 * @param {IDBDatabase} banco @param {Awaited<ReturnType<typeof sessaoBackup>>} sessao
 */
async function snapshot(banco, sessao) {
  const estado = await transacionar(banco, 'readonly', e => {
    if (!e) throw new Error('NAO_INICIALIZADO');
    return e;
  });
  const arquivo = await sessao.exportar(estado);
  return transacionar(banco, 'readwrite', (atual, tx) => {
    if (!atual || atual.revisao !== estado.revisao || atual.linhagem !== estado.linhagem) throw new Error('CONFLITO_REVISAO');
    const loja = tx.objectStore('snapshots');
    loja.put({ revisao: estado.revisao, completo: true, arquivo });
    const chaves = loja.getAllKeys();
    chaves.onsuccess = () => {
      const anteriores = chaves.result.filter(k => typeof k === 'number' && k !== estado.revisao).sort((a, b) => Number(b) - Number(a));
      for (const chave of anteriores.slice(RETENCAO - 1)) loja.delete(chave);
    };
    return estado.revisao;
  });
}

/** Lê o último snapshot completo. A autenticação ainda deve ser verificada por importar. @param {IDBDatabase} banco */
function ultimoSnapshot(banco) {
  return new Promise((resolve, reject) => {
    const tx = banco.transaction('snapshots', 'readonly');
    const pedido = tx.objectStore('snapshots').openCursor(null, 'prev');
    /** @type {unknown} */
    let arquivo = null;
    pedido.onsuccess = () => {
      const cursor = pedido.result;
      if (!cursor) return;
      if (cursor.value.completo === true) arquivo = cursor.value.arquivo;
      else cursor.continue();
    };
    tx.oncomplete = () => resolve(arquivo);
    tx.onabort = () => reject(new Error('LEITURA_FALHOU'));
  });
}

/** Recupera em um novo banco isolado. O banco de origem permanece intacto.
 * @param {IDBDatabase} origem @param {IDBFactory} fabrica @param {Crypto} crypto @param {string} senha
 */
async function recuperarEmNovoBanco(origem, fabrica, crypto, senha) {
  const arquivo = await ultimoSnapshot(origem);
  if (!arquivo) throw new Error('SEM_SNAPSHOT');
  const dados = await importar(crypto, senha, JSON.stringify(arquivo));
  const destino = await abrirFundacao(fabrica, crypto.randomUUID());
  try {
    const vazio = await inicializar(destino, crypto);
    const recuperado = await restaurar(destino, dados, vazio.revisao);
    return { banco: destino, estado: recuperado };
  } catch (erro) {
    destino.close();
    throw erro;
  }
}

/** Valida em memória e aplica somente após uma cópia de recuperação confirmada.
 * @param {IDBDatabase} banco @param {Crypto} crypto @param {string} senha @param {string} texto
 * @param {number} revisao @param {Awaited<ReturnType<typeof sessaoBackup>>} sessao
 */
async function restaurarArquivo(banco, crypto, senha, texto, revisao, sessao) {
  const dados = await importar(crypto, senha, texto);
  const copia = await snapshot(banco, sessao);
  if (copia !== revisao) throw new Error('CONFLITO_REVISAO');
  return restaurar(banco, dados, revisao);
}

module.exports = { sessaoBackup, importar, snapshot, ultimoSnapshot, recuperarEmNovoBanco, restaurarArquivo, LIMITE, RETENCAO };
