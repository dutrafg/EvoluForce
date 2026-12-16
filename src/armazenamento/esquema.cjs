// @ts-check
'use strict';

const { idValido, revisaoValida, valorValido, LIMITE_LOTE } = require('./contrato.cjs');
const { formatarData } = require('../datas.cjs');
const ESQUEMA_RELACIONAL = 2;
const MAX_REGISTROS = LIMITE_LOTE;
const COMPATIBILIDADE = Object.freeze({
  bioimpedancia: Object.freeze(['massa', 'kg']),
  adipometro: Object.freeze(['dobra', 'mm']),
  fita: Object.freeze(['perimetro', 'cm']),
  suspensao: Object.freeze(['forca', 'kgf']),
  preensao: Object.freeze(['forca', 'kgf']),
  cronometro: Object.freeze(['tempo', 's']),
});
/** @typedef {keyof typeof COMPATIBILIDADE} TipoEquipamento */
/** @typedef {{id:string,revisao:number,esquema:2}} Base */
/** @typedef {Base & ({tipo:'avaliado'}|{tipo:'avaliacao',avaliadoId:string,data:string}|{tipo:'equipamento',equipamentoTipo:TipoEquipamento}|{tipo:'protocolo',equipamentoTipo:TipoEquipamento,metrica:string,unidade:string,edicao:number}|{tipo:'medicao',avaliacaoId:string,equipamentoId:string,protocoloId:string,valor:number,lado:string,tentativa:number}|{tipo:'resultado',medicaoId:string,algoritmo:'ensaio',valor:number})} Registro */
/** @typedef {{id:string,revisao:number}} Exclusao */

/** Lê somente propriedades de dados de objetos comuns; não executa getters. @param {unknown} entrada @returns {Record<string,unknown>|null} */
function camposProprios(entrada) {
  try {
    if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) return null;
    const proto = Object.getPrototypeOf(entrada);
    if (proto !== Object.prototype && proto !== null) return null;
    const descritores = Object.getOwnPropertyDescriptors(entrada);
    const chaves = Reflect.ownKeys(descritores);
    if (chaves.some((k) => typeof k !== 'string' || ['__proto__', 'constructor', 'prototype'].includes(k) || !Object.hasOwn(descritores[k], 'value'))) return null;
    return Object.fromEntries(Object.entries(descritores).map(([k, d]) => [k, d.value]));
  } catch { return null; }
}

/** Confere exatamente os campos permitidos, sem carregar atributos extras. @param {Record<string,unknown>} obj @param {string[]} chaves */
function camposExatos(obj, chaves) {
  return Object.keys(obj).length === chaves.length && chaves.every((k) => Object.hasOwn(obj, k));
}

/** Restringe equipamentos aos seis tipos disponíveis. Não valida uso clínico. @param {unknown} tipo @returns {tipo is TipoEquipamento} */
function equipamentoValido(tipo) {
  return typeof tipo === 'string' && Object.hasOwn(COMPATIBILIDADE, tipo);
}

/** Valida cada entidade do ensaio relacional; não aceita nomes nem dados clínicos. @param {unknown} entrada @returns {Registro|null} */
function normalizarEntidade(entrada) {
  const r = camposProprios(entrada);
  if (!r || !idValido(r.id) || !revisaoValida(r.revisao) || r.esquema !== ESQUEMA_RELACIONAL) return null;
  const base = { id: /** @type {string} */ (r.id), revisao: r.revisao, esquema: /** @type {const} */ (2) };
  /** @param {string[]} extras */
  const exatos = (extras) => camposExatos(r, ['id', 'revisao', 'esquema', 'tipo', ...extras]);
  switch (r.tipo) {
    case 'avaliado': return exatos([]) ? { ...base, tipo: 'avaliado' } : null;
    case 'avaliacao': return exatos(['avaliadoId', 'data']) && idValido(r.avaliadoId) && formatarData(r.data) ? { ...base, tipo: 'avaliacao', avaliadoId: /** @type {string} */ (r.avaliadoId), data: /** @type {string} */ (r.data) } : null;
    case 'equipamento': return exatos(['equipamentoTipo']) && equipamentoValido(r.equipamentoTipo) ? { ...base, tipo: 'equipamento', equipamentoTipo: r.equipamentoTipo } : null;
    case 'protocolo': {
      if (!exatos(['equipamentoTipo', 'metrica', 'unidade', 'edicao']) || !equipamentoValido(r.equipamentoTipo) || !revisaoValida(r.edicao)) return null;
      const [metrica, unidade] = COMPATIBILIDADE[r.equipamentoTipo];
      return r.metrica === metrica && r.unidade === unidade ? { ...base, tipo: 'protocolo', equipamentoTipo: r.equipamentoTipo, metrica, unidade, edicao: r.edicao } : null;
    }
    case 'medicao': return exatos(['avaliacaoId', 'equipamentoId', 'protocoloId', 'valor', 'lado', 'tentativa']) && idValido(r.avaliacaoId) && idValido(r.equipamentoId) && idValido(r.protocoloId) && valorValido(r.valor) && typeof r.lado === 'string' && ['na', 'direita', 'esquerda'].includes(r.lado) && revisaoValida(r.tentativa) && r.tentativa <= 100 ? { ...base, tipo: 'medicao', avaliacaoId: /** @type {string} */ (r.avaliacaoId), equipamentoId: /** @type {string} */ (r.equipamentoId), protocoloId: /** @type {string} */ (r.protocoloId), valor: r.valor, lado: r.lado, tentativa: r.tentativa } : null;
    case 'resultado': return exatos(['medicaoId', 'algoritmo', 'valor']) && idValido(r.medicaoId) && r.algoritmo === 'ensaio' && valorValido(r.valor) ? { ...base, tipo: 'resultado', medicaoId: /** @type {string} */ (r.medicaoId), algoritmo: 'ensaio', valor: r.valor } : null;
    default: return null;
  }
}

/** Normaliza um conjunto limitado e rejeita IDs duplicados antes de verificar vínculos. @param {unknown} entradas @returns {Map<string,Registro>} */
function indexar(entradas) {
  if (!Array.isArray(entradas) || entradas.length > MAX_REGISTROS) throw new Error('CONJUNTO_INVALIDO');
  /** @type {Map<string,Registro>} */
  const mapa = new Map();
  for (const entrada of entradas) {
    const r = normalizarEntidade(entrada);
    if (!r || mapa.has(r.id)) throw new Error('ENTIDADE_INVALIDA_OU_DUPLICADA');
    mapa.set(r.id, r);
  }
  return mapa;
}

/** Exige vínculos por UUID e tipo, equipamento compatível e tentativa única. @param {Map<string,Registro>} mapa */
function validarVinculos(mapa) {
  const tentativas = new Set();
  for (const r of mapa.values()) {
    if (r.tipo === 'avaliacao' && mapa.get(r.avaliadoId)?.tipo !== 'avaliado') throw new Error('VINCULO_AVALIADO_INVALIDO');
    if (r.tipo === 'medicao') {
      const eq = mapa.get(r.equipamentoId), pr = mapa.get(r.protocoloId);
      if (mapa.get(r.avaliacaoId)?.tipo !== 'avaliacao' || eq?.tipo !== 'equipamento' || pr?.tipo !== 'protocolo') throw new Error('VINCULO_MEDICAO_INVALIDO');
      if (eq.equipamentoTipo !== pr.equipamentoTipo) throw new Error('EQUIPAMENTO_INCOMPATIVEL');
      const chave = JSON.stringify([r.avaliacaoId, r.protocoloId, r.lado, r.tentativa]);
      if (tentativas.has(chave)) throw new Error('TENTATIVA_DUPLICADA');
      tentativas.add(chave);
    }
    if (r.tipo === 'resultado' && mapa.get(r.medicaoId)?.tipo !== 'medicao') throw new Error('VINCULO_RESULTADO_INVALIDO');
  }
}

/** Valida toda a coleção sem modificar os dados recebidos. @param {unknown} entradas @returns {Registro[]} */
function validarColecao(entradas) {
  const mapa = indexar(entradas);
  validarVinculos(mapa);
  return [...mapa.values()];
}

/** Normaliza exclusão explícita com revisão esperada. @param {unknown} entrada @returns {Exclusao|null} */
function normalizarExclusao(entrada) {
  const r = camposProprios(entrada);
  return r && camposExatos(r, ['id', 'revisao']) && idValido(r.id) && revisaoValida(r.revisao) ? { id: /** @type {string} */ (r.id), revisao: r.revisao } : null;
}

/** Mantém identidade, vínculos e versões de protocolos imutáveis. @param {Registro} anterior @param {Registro} novo */
function verificarEdicao(anterior, novo) {
  if (novo.revisao !== anterior.revisao + 1) throw new Error('CONFLITO_REVISAO');
  if (anterior.tipo !== novo.tipo || anterior.tipo === 'protocolo' || anterior.tipo === 'equipamento') throw new Error('ENTIDADE_IMUTAVEL');
  for (const chave of ['avaliadoId', 'avaliacaoId', 'equipamentoId', 'protocoloId', 'medicaoId', 'lado', 'tentativa', 'algoritmo']) {
    const a = /** @type {Record<string,unknown>} */ (anterior), b = /** @type {Record<string,unknown>} */ (novo);
    if (a[chave] !== b[chave]) throw new Error('VINCULO_IMUTAVEL');
  }
}

/** Planeja uma alteração atômica; exclusões dependentes precisam ser explícitas. @param {unknown} atuais @param {unknown} entradas @param {unknown} [exclusoes] */
function planejarAlteracao(atuais, entradas, exclusoes = []) {
  const mapa = indexar(atuais);
  validarVinculos(mapa);
  const novos = indexar(entradas);
  if (!Array.isArray(exclusoes) || exclusoes.length > MAX_REGISTROS || novos.size + exclusoes.length < 1 || novos.size + exclusoes.length > MAX_REGISTROS) throw new Error('LOTE_INVALIDO');
  const removidos = new Set();
  for (const item of exclusoes) {
    const r = normalizarExclusao(item);
    if (!r || removidos.has(r.id) || novos.has(r.id)) throw new Error('EXCLUSAO_INVALIDA');
    if (mapa.get(r.id)?.revisao !== r.revisao) throw new Error('CONFLITO_REVISAO');
    removidos.add(r.id);
    mapa.delete(r.id);
  }
  const medicoesEditadas = new Set();
  for (const r of novos.values()) {
    const anterior = mapa.get(r.id);
    if (anterior) {
      verificarEdicao(anterior, r);
      if (r.tipo === 'medicao') medicoesEditadas.add(r.id);
    } else if (r.revisao !== 1) throw new Error('REVISAO_INICIAL_INVALIDA');
    mapa.set(r.id, r);
  }
  if (mapa.size > MAX_REGISTROS) throw new Error('LIMITE_REGISTROS');
  validarVinculos(mapa);
  for (const r of mapa.values()) {
    if (r.tipo === 'resultado' && medicoesEditadas.has(r.medicaoId)) throw new Error('RESULTADO_DESATUALIZADO');
  }
  return { salvar: [...novos.values()], excluir: [...removidos], total: mapa.size };
}

module.exports = { ESQUEMA_RELACIONAL, MAX_REGISTROS, normalizarEntidade, validarColecao, planejarAlteracao, camposProprios, normalizarExclusao, equipamentoValido };
