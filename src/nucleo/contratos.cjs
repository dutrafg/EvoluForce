// @ts-check
'use strict';

/** Erro com código estável e mensagem adequada à interface. */
class ErroDominio extends Error {
  /** @param {string} codigo @param {string} mensagem */
  constructor(codigo, mensagem) { super(mensagem); this.codigo = codigo; }
}

/** Interrompe uma operação inválida antes de alterar dados. 
 * @param {unknown} condicao @param {string} codigo @param {string} mensagem
 * @returns {asserts condicao}
 */
function exigir(condicao, codigo, mensagem) {
  if (!condicao) throw new ErroDominio(codigo, mensagem);
}

/** Reconhece somente objetos de dados, não listas, datas ou valores nulos.
 * @param {unknown} valor @returns {valor is Record<string,unknown>} */
function objetoDados(valor){
  return valor!==null&&typeof valor==='object'&&!Array.isArray(valor)&&Object.getPrototypeOf(valor)===Object.prototype;
}

/** Gera identidade imutável com fonte criptograficamente segura. */
function novoId() { return crypto.randomUUID(); }

/** Verifica UUID v4 canônico.
 * @param {unknown} id
 */
function idValido(id) {
  return typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
}

/** Valida nome, texto ou descrição sem interpretar HTML.
 * @param {unknown} valor @param {number} max @param {boolean} [obrigatorio]
 */
function texto(valor, max, obrigatorio = false) {
  exigir(typeof valor === 'string', 'TEXTO', 'Texto inválido.');
  const limpo = valor.trim();
  exigir(limpo.length <= max && (!obrigatorio || limpo.length > 0), 'TEXTO', 'Preencha o texto dentro do limite permitido.');
  return limpo;
}

/** Aceita somente data civil real, sem inferência de fuso horário.
 * @param {unknown} valor
 */
function dataCivil(valor) {
  exigir(typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor), 'DATA', 'Data inválida.');
  const data = new Date(valor + 'T00:00:00Z');
  exigir(Number.isFinite(data.getTime()) && data.toISOString().slice(0,10) === valor && valor >= '1900-01-01', 'DATA', 'Data inválida.');
  return valor;
}

/** Calcula idade na data da avaliação.
 * @param {string} nascimento @param {string} referencia
 */
function idadeEm(nascimento, referencia) {
  const a = dataCivil(nascimento), b = dataCivil(referencia);
  exigir(a <= b, 'DATA', 'Nascimento posterior à avaliação.');
  return Number(b.slice(0,4)) - Number(a.slice(0,4)) - (b.slice(5) < a.slice(5) ? 1 : 0);
}

/** Distingue ausência, zero e formato decimal inválido; não aceita milhares.
 * @param {unknown} entrada
 * @returns {number|null}
 */
function decimal(entrada) {
  if (entrada === null || entrada === undefined || (typeof entrada === 'string' && entrada.trim() === '')) return null;
  if (typeof entrada === 'string') {
    exigir(/^-?\d+(?:[.,]\d+)?$/.test(entrada.trim()), 'NUMERO', 'Digite apenas números (ex.: 15 ou 5,2), sem separador de milhares.');
    entrada = Number(entrada.replace(',', '.'));
  }
  exigir(typeof entrada === 'number' && Number.isFinite(entrada), 'NUMERO', 'Número inválido.');
  return entrada;
}

/** Converte dados copiáveis em uma cópia independente.
 * @template T @param {T} valor @returns {T}
 */
function copiar(valor) { return structuredClone(valor); }

module.exports = {ErroDominio, exigir, novoId, idValido, texto, dataCivil, idadeEm, decimal, copiar, objetoDados};
