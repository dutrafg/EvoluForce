// @ts-check
'use strict';

const { camposProprios } = require('../armazenamento/esquema.cjs');
const { idValido } = require('../armazenamento/contrato.cjs');
const { numero } = require('../numeros.cjs');

const {forcaNewton,razao,simetria}=require('../cientifico/motor.cjs');
const MAX_TESTES = 30;
const MAX_TENTATIVAS = 12;
const PROTOCOLOS = Object.freeze({isometria:'isometria-sintetica-v1', preensao:'preensao-sintetica-v1'});

/** @typedef {'isometria'|'preensao'} Tipo */
/** @typedef {{id:string, valor:string, descanso:string, desconforto:string, interrupcao:string}} Tentativa */
/** @typedef {{id:string,tipo:Tipo,modo:'sintetico',campos:Record<string,string>,tentativas:Tentativa[]}} Teste */

const CAMPOS = ['movimento','grupo','lado','equipamento','equipamentoId','protocolo','unidade','dominante','ajuste','posicao','observacoes'];

/** Obtém um mapa limitado de campos textuais e rejeita dados fora do contrato.
 * @param {unknown} entrada @param {string[]} chaves @param {number} tamanho
 */
function texto(entrada, chaves, tamanho) {
  const valores = camposProprios(entrada);
  if (!valores || Object.keys(valores).some(k => !chaves.includes(k))
    || Object.values(valores).some(v => typeof v !== 'string' || v.length > tamanho)) {
    throw new Error('MUSCULAR_CAMPO_INVALIDO');
  }
  return /** @type {Record<string,string>} */ ({...valores});
}

/** Valida medições completas, inclusive tentativas interrompidas.
 * @param {Teste} teste
 */
function validarConclusao(teste) {
  const {tipo, campos:c, tentativas} = teste;
  if (!c.equipamento?.trim() || c.protocolo !== PROTOCOLOS[tipo] || !['N','kgf'].includes(c.unidade)
    || !tentativas.length || !['direito','esquerdo',...(tipo === 'isometria' ? ['bilateral'] : [])].includes(c.lado)
    || (tipo === 'isometria' && (!c.movimento?.trim() || !c.grupo?.trim()))
    || (tipo === 'preensao' && (!['direito','esquerdo','ambidestro','nao-informado'].includes(c.dominante)
      || !c.ajuste?.trim() || !c.posicao?.trim()))) throw new Error('MUSCULAR_TESTE_INCOMPLETO');
  for (const t of tentativas) {
    const n = forcaNewton(t.valor,c.unidade), descanso = numero(t.descanso);
    if ((!t.interrupcao.trim() || t.valor.trim()) && n === null) {
      throw new Error('MUSCULAR_FORCA_INVALIDA');
    }
    if (t.descanso.trim() && (descanso === null || descanso < 0 || descanso > 3600)) throw new Error('MUSCULAR_DESCANSO_INVALIDO');
  }
}

/** Valida testes e reserva identidade de teste e tentativa no conjunto compartilhado.
 * @param {unknown} entrada @param {boolean} concluir @param {Set<string>} [ids] @returns {Teste[]}
 */
function validarTestes(entrada, concluir, ids = new Set()) {
  if (!Array.isArray(entrada) || entrada.length > MAX_TESTES) throw new Error('MUSCULAR_TESTES_INVALIDOS');
  return Array.from(entrada, v => {
    const r = camposProprios(v);
    if (r) exigirModoSintetico(r.modo);
    if (!r || Object.keys(r).length !== 5 || !idValido(r.id) || ids.has(r.id)
      || (r.tipo !== 'isometria' && r.tipo !== 'preensao') || r.modo !== 'sintetico'
      || !Array.isArray(r.tentativas) || r.tentativas.length > MAX_TENTATIVAS) throw new Error('MUSCULAR_TESTE_INVALIDO');
    ids.add(r.id);
    const tentativas = Array.from(r.tentativas, valor => {
      const t = camposProprios(valor);
      if (!t || !idValido(t.id) || ids.has(t.id)) throw new Error('MUSCULAR_TENTATIVA_INVALIDA');
      const {id, ...dados} = t;
      const campos = texto(dados, ['valor','descanso','desconforto','interrupcao'], 250);
      if (Object.keys(campos).length !== 4) throw new Error('MUSCULAR_TENTATIVA_INVALIDA');
      ids.add(t.id);
      return {id:String(id), valor:campos.valor, descanso:campos.descanso, desconforto:campos.desconforto, interrupcao:campos.interrupcao};
    });
    /** @type {Teste} */
    const teste = {id:r.id, tipo:r.tipo, modo:r.modo, campos:texto(r.campos,CAMPOS,250), tentativas};
    if (teste.campos.equipamentoId && !idValido(teste.campos.equipamentoId)) throw new Error('REFERENCIA_EQUIPAMENTO');
    if (concluir) validarConclusao(teste);
    return teste;
  });
}

/** Calcula somente tentativas concluídas e normaliza a força a newtons.
 * @param {Teste} teste @param {unknown} pesoKg
 */
function calcular(teste, pesoKg) {
  if (!['N','kgf'].includes(teste.campos.unidade)) return null;
  const valores = teste.tentativas.filter(t => !t.interrupcao.trim())
    .flatMap(t => {
      const n = forcaNewton(t.valor,teste.campos.unidade);
      return n===null?[]:[n];
    });
  if (!valores.length) return null;
  const maximo = Math.max(...valores), minimo = Math.min(...valores), peso = numero(pesoKg);
  return {validas:valores.length, maximo, minimo, media:valores.reduce((s,n)=>s+n,0)/valores.length,
    amplitude:valores.length > 1 ? maximo-minimo : null, relativa:peso !== null && peso >= 1 && peso <= 500 ? razao(maximo,peso) : null};
}

/** Compara preensão bilateral apenas entre configurações idênticas e pares inequívocos.
 * @param {Teste[]} testes
 */
function compararPreensao(testes) {
  const preensoes = testes.filter(t => t.tipo === 'preensao');
  const assinatura = (/** @type {Teste} */ t) => JSON.stringify(['equipamento','equipamentoId','protocolo','posicao','ajuste','dominante'].map(k=>t.campos[k]?.trim()));
  return preensoes.filter(t => t.campos.lado === 'direito').flatMap(d => {
    const pares = preensoes.filter(t => assinatura(t) === assinatura(d));
    if (pares.length !== 2) return [];
    const e = pares.find(t => t.campos.lado === 'esquerdo');
    const direita = calcular(d,null), esquerda = e && calcular(e,null);
    return direita && esquerda ? [{direita:direita.maximo, esquerda:esquerda.maximo,
      diferenca:Math.abs(direita.maximo-esquerda.maximo)}] : [];
  });
}

/** Confirma os limites da coleta. Esta versão aceita apenas a modalidade sintética.
 * @param {unknown} modo
 */
function exigirModoSintetico(modo) {
  if (modo !== 'sintetico') throw new Error('COLETA_REAL_BLOQUEADA');
}

/** @param {Teste[]} testes */
function compararSimetria(testes) {
  const grupos=new Map();
  for (const teste of testes) {
    const c=teste.campos;
    if (!['direito','esquerdo'].includes(c.lado)||!c.posicao?.trim())continue;
    const chave=JSON.stringify([teste.tipo,c.movimento,c.grupo,c.equipamentoId||c.equipamento,
      c.protocolo,c.posicao,c.ajuste,c.dominante].map(v=>v?.trim().toLocaleLowerCase('pt-BR')));
    const grupo=grupos.get(chave)||[];
    grupo.push(teste);
    grupos.set(chave,grupo);
  }
  return Array.from(grupos.values()).flatMap(grupo=>{
    if(grupo.length!==2)return [];
    const d=grupo.find((/** @type {Teste} */ t)=>t.campos.lado==='direito');
    const e=grupo.find((/** @type {Teste} */ t)=>t.campos.lado==='esquerdo');
    const direita=d&&calcular(d,null), esquerda=e&&calcular(e,null);
    if(!direita||!esquerda)return [];
    const r=simetria(direita.maximo,esquerda.maximo);
    // A assinatura preserva a configuração bilateral e a edição do equipamento.
    // Descrições livres permitem a leitura do par, mas não provam equivalência entre datas.
    const c=d?.campos;
    const assinatura=JSON.stringify([d?.tipo,c?.movimento,c?.grupo,c?.equipamentoId,c?.protocolo,c?.posicao,c?.ajuste,c?.dominante].map(v=>v?.trim()||''));
    return r?[{...r,nome:c?.movimento||'Preensão palmar',assinatura,comparavel:!!c?.equipamentoId}]:[];
  });
}

module.exports = { MAX_TESTES, MAX_TENTATIVAS, PROTOCOLOS, validarTestes, calcular, compararPreensao, compararSimetria, exigirModoSintetico };
