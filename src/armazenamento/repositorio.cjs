// @ts-check
'use strict';

const { idValido } = require('./contrato.cjs');
const { validarColecao, planejarAlteracao, normalizarEntidade, normalizarExclusao, MAX_REGISTROS } = require('./esquema.cjs');
const { gerarIdentidade } = require('./identidade.cjs');
const preferencias=require('../relatorios/preferencias.cjs');
const PREFIXO = 'evoluforce-f04-fundacao-';
const LIMITE_RESERVAS = 50000;
/** @typedef {import('./esquema.cjs').Registro} Registro */
/** @typedef {{formato:1,banco:1,aplicativo:'EvoluForce',linhagem:string,revisao:number,registros:Registro[],reservas:Record<string,string>,excluidos:string[],configuracoes:{tema:'sistema'|'claro'|'escuro',relatorio?:import('../relatorios/preferencias.cjs').Preferencias}}} Estado */

/** Valida reservas e referências, incluindo tombstones permanentes. @param {unknown} entrada @returns {Estado} */
function validarEstado(entrada) {
  if (!entrada || typeof entrada !== 'object') throw new Error('ESTADO_INVALIDO');
  const e = /** @type {Estado} */ (entrada);
  if (e.formato !== 1 || e.banco !== 1 || e.aplicativo !== 'EvoluForce' || !idValido(e.linhagem) ||
    !Number.isSafeInteger(e.revisao) || e.revisao < 0 || !e.reservas || typeof e.reservas !== 'object' ||
    Array.isArray(e.reservas) || !Array.isArray(e.excluidos)) throw new Error('ESTADO_INVALIDO');
  const tema = e.configuracoes?.tema ?? 'sistema';
  if (!['sistema', 'claro', 'escuro'].includes(tema)) throw new Error('CONFIGURACAO_INVALIDA');
  const registros = validarColecao(e.registros);
  const entradas = Object.entries(e.reservas);
  if (entradas.length > LIMITE_RESERVAS || entradas.some(([id, origem]) => !idValido(id) || !idValido(origem)) ||
    new Set(entradas.map(([, origem]) => origem)).size !== entradas.length) throw new Error('RESERVAS_INVALIDAS');
  const ativos = new Set(registros.map(r => r.id));
  const excluidos = new Set(e.excluidos);
  if (excluidos.size !== e.excluidos.length || e.excluidos.some(id => !idValido(id) || !Object.hasOwn(e.reservas, id) || ativos.has(id)) ||
    registros.some(r => !Object.hasOwn(e.reservas, r.id)) || entradas.length !== ativos.size + excluidos.size) throw new Error('RESERVAS_INVALIDAS');
  return { formato: 1, banco: 1, aplicativo: 'EvoluForce', linhagem: e.linhagem, revisao: e.revisao,
    registros, reservas: Object.fromEntries(entradas), excluidos: [...excluidos], configuracoes: { tema, ...(e.configuracoes?.relatorio?{relatorio:preferencias.validar(e.configuracoes.relatorio)}:{}) } };
}

/** Abre um banco descartável de homologação. O nome aleatório isola cada ensaio. @param {IDBFactory} fabrica @param {string} id */
function abrirFundacao(fabrica, id) {
  if (!idValido(id)) return Promise.reject(new Error('SANDBOX_INVALIDO'));
  return new Promise((resolve, reject) => {
    const pedido = fabrica.open(PREFIXO + id, 1);
    let bloqueado = false;
    pedido.onblocked = () => { bloqueado = true; reject(new Error('BANCO_BLOQUEADO')); };
    pedido.onerror = () => reject(new Error('ABERTURA_FALHOU'));
    pedido.onupgradeneeded = () => {
      if (bloqueado) { pedido.transaction?.abort(); return; }
      pedido.result.createObjectStore('estado');
      pedido.result.createObjectStore('snapshots', { keyPath: 'revisao' });
    };
    pedido.onsuccess = () => {
      if (bloqueado) { pedido.result.close(); return; }
      pedido.result.onversionchange = () => pedido.result.close();
      resolve(pedido.result);
    };
  });
}

/** Executa leitura e escrita de estado na mesma transação serializada pelo IndexedDB.
 * O callback é síncrono para manter a transação ativa. @template T
 * @param {IDBDatabase} banco @param {IDBTransactionMode} modo
 * @param {(estado:Estado|null, tx:IDBTransaction)=>T} operar @returns {Promise<T>}
 */
function transacionar(banco, modo, operar) {
  if (!banco.name.startsWith(PREFIXO) || !idValido(banco.name.slice(PREFIXO.length))) return Promise.reject(new Error('SANDBOX_INVALIDO'));
  return new Promise((resolve, reject) => {
    const tx = banco.transaction(['estado', 'snapshots'], modo);
    const pedido = tx.objectStore('estado').get('atual');
    let resultado = /** @type {T} */ (undefined);
    let erro = 'TRANSACAO_ABORTADA';
    tx.oncomplete = () => resolve(resultado);
    tx.onabort = () => reject(new Error(erro));
    pedido.onsuccess = () => {
      try { resultado = operar(pedido.result === undefined ? null : validarEstado(pedido.result), tx); }
      catch (e) { erro = e instanceof Error ? e.message : erro; tx.abort(); }
    };
  });
}

/** Inicializa a linhagem uma única vez; uma segunda aba recebe o estado já criado.
 * @param {IDBDatabase} banco @param {Pick<Crypto,'randomUUID'>} crypto
 */
function inicializar(banco, crypto) {
  return transacionar(banco, 'readwrite', (estado, tx) => {
    if (estado) return estado;
    const novo = validarEstado({ formato: 1, banco: 1, aplicativo: 'EvoluForce', linhagem: crypto.randomUUID(),
      revisao: 0, registros: [], reservas: {}, excluidos: [], configuracoes: { tema: 'sistema' } });
    tx.objectStore('estado').add(novo, 'atual');
    return novo;
  });
}

/** Planeja alterações com reservas permanentes. Inclusões recebem ID e origem no servidor local da transação.
 * Os dados de inclusão são fábricas síncronas que recebem o ID recém-gerado.
 * @param {IDBDatabase} banco @param {Pick<Crypto,'randomUUID'>} crypto
 * @param {{incluir?:((id:string)=>unknown)[],editar?:{idEsperado:string,registro:unknown}[],excluir?:unknown[]}} lote
 */
function alterar(banco, crypto, lote) {
  let preparado;
  try { preparado = prepararLote(lote); }
  catch (erro) { return Promise.reject(erro); }
  return transacionar(banco, 'readwrite', (estado, tx) => {
    if (!estado) throw new Error('NAO_INICIALIZADO');
    const proximo = aplicarLotePreparado(estado, crypto, preparado);
    tx.objectStore('estado').put(proximo, 'atual');
    return proximo;
  });
}

/** Captura e valida o lote antes da operação, compartilhado pelos adaptadores. @param {Parameters<typeof alterar>[2]} lote */
function prepararLote(lote) {
  // Captura o lote antes de aguardar a transação para evitar alterações pelo chamador.
  if (!lote || !Array.isArray(lote.incluir ?? []) || !Array.isArray(lote.editar ?? []) ||
    !Array.isArray(lote.excluir ?? [])) throw new Error('LOTE_INVALIDO');
  const incluir = [...(lote.incluir ?? [])];
  const editar = (lote.editar ?? []).map(item => ({
    idEsperado: item?.idEsperado, registro: normalizarEntidade(item?.registro),
  }));
  const excluir = (lote.excluir ?? []).map(normalizarExclusao);
  if (incluir.length + editar.length + excluir.length > MAX_REGISTROS ||
    incluir.some(fn => typeof fn !== 'function') || editar.some(e => !e.registro) ||
    excluir.some(e => !e)) throw new Error('LOTE_INVALIDO');
  return { incluir, editar, excluir };
}

/** Aplica a mesma regra de identidade em qualquer adaptador. Não altera o estado recebido.
 * @param {Estado} estado @param {Pick<Crypto,'randomUUID'>} crypto @param {ReturnType<typeof prepararLote>} lote
 */
function aplicarLotePreparado(estado, crypto, { incluir, editar, excluir }) {
  if (!estado) throw new Error('NAO_INICIALIZADO');
  const reservas = { ...estado.reservas };
  const reservados = new Set(Object.keys(reservas));
  const origens = new Set(Object.values(reservas));
  const novos = [];
  for (const criar of incluir) {
    const id = gerarIdentidade(() => crypto.randomUUID(), reservados);
    const origem = gerarIdentidade(() => crypto.randomUUID(), origens);
    const registro = criar(id);
    if (!registro || typeof registro !== 'object' || /** @type {{id?:unknown}} */ (registro).id !== id) throw new Error('ID_IMUTAVEL');
    reservados.add(id);
    reservas[id] = origem;
    origens.add(origem);
    novos.push(registro);
  }
  // Uma edição exige um ID ativo e nunca cria um registro novo.
  const idsAtivos = new Set(estado.registros.map(r => r.id));
  const edicoes = editar.map(item => {
    const registro = item?.registro;
    if (!registro || typeof registro !== 'object' || /** @type {{id?:unknown}} */ (registro).id !== item.idEsperado) throw new Error('ID_IMUTAVEL');
    if (!idsAtivos.has(item.idEsperado)) throw new Error('EDICAO_INEXISTENTE');
    return registro;
  });
  const plano = planejarAlteracao(estado.registros, [...novos, ...edicoes], excluir);
  const mapa = new Map(estado.registros.map(r => [r.id, r]));
  for (const id of plano.excluir) mapa.delete(id);
  for (const r of plano.salvar) mapa.set(r.id, r);
  const proximo = validarEstado({ ...estado, revisao: estado.revisao + 1, registros: [...mapa.values()],
    reservas, excluidos: [...estado.excluidos, ...plano.excluir] });
  return proximo;
}

/** Transição pura para ensaios em memória; o adaptador IndexedDB usa a mesma regra dentro de transação. @param {unknown} estado @param {Pick<Crypto,'randomUUID'>} crypto @param {Parameters<typeof alterar>[2]} lote */
function aplicarLote(estado, crypto, lote) {
  return aplicarLotePreparado(validarEstado(estado), crypto, prepararLote(lote));

}

/** Aplica restauração previamente autenticada, em modo somente inclusão de identidades compatíveis.
 * Conflitos exigem resolução explícita fora deste fluxo. @param {IDBDatabase} banco @param {unknown} entrada
 * @param {number} revisaoEsperada Revisão observada antes da confirmação.
 */
function restaurar(banco, entrada, revisaoEsperada) {
  const importado = validarEstado(entrada);
  return transacionar(banco, 'readwrite', (atual, tx) => {
    if (!atual || atual.revisao !== revisaoEsperada) throw new Error('CONFLITO_REVISAO');
    // Um UUID sozinho não prova identidade. Linhagem, origem e conteúdo precisam coincidir.
    const mapaAtual = new Map(atual.registros.map(r => [r.id, r]));
    const mapaImportado = new Map(importado.registros.map(r => [r.id, r]));
    for (const [id, origem] of Object.entries(importado.reservas)) {
      if (Object.hasOwn(atual.reservas, id)) {
        const a = mapaAtual.get(id);
        const b = mapaImportado.get(id);
        if (atual.linhagem !== importado.linhagem || atual.reservas[id] !== origem ||
          JSON.stringify(a) !== JSON.stringify(b)) throw new Error('CONFLITO_IDENTIDADE');
      }
    }
    const mapa = new Map(atual.registros.map(r => [r.id, r]));
    for (const r of importado.registros) mapa.set(r.id, r);
    const reservas = { ...atual.reservas, ...importado.reservas };
    const excluidos = [...new Set([...atual.excluidos, ...importado.excluidos])];
    const linhagem = Object.keys(atual.reservas).length === 0 ? importado.linhagem : atual.linhagem;
    const proximo = validarEstado({ ...atual, linhagem, configuracoes: Object.keys(atual.reservas).length === 0 ? importado.configuracoes : atual.configuracoes, revisao: atual.revisao + 1, registros: [...mapa.values()], reservas, excluidos });
    tx.objectStore('estado').put(proximo, 'atual');
    return proximo;
  });
}

module.exports = { aplicarLote, validarEstado, abrirFundacao, transacionar, inicializar, alterar, restaurar, LIMITE_RESERVAS };
