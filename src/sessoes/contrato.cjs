// @ts-check
'use strict';

const { idValido, revisaoValida } = require('../armazenamento/contrato.cjs');
const { camposProprios } = require('../armazenamento/esquema.cjs');
const { formatarData } = require('../datas.cjs');
const {validar:validarFuncionais,instrumento,PROTOCOLOS}=require('../funcional/contrato.cjs');
const {validarContexto}=require('../contexto.cjs');
const { validarTestes } = require('../muscular/contrato.cjs');
const { DOBRAS, CIRC, CAMPOS_BIA, normalizarMotivo } = require('../fisica/contrato.cjs');

const FLUXO_ATUAL='funcional-v3';
/** Reconhece a coleta simplificada e suas versões históricas. @param {unknown} fluxo */
function fluxoFuncional(fluxo){return fluxo==='funcional-v2'||fluxo===FLUXO_ATUAL;}

const CAMPOS = Object.freeze([
  'etapaRascunho', 'peso', 'estatura', 'avaliador', 'estabelecimento', 'observacao', 'relatoProfissional', 'fluxo', 'objetivo',
  'objetivosSecundarios', 'limitacoes', 'proximaReavaliacao', 'etapas', 'equipamentoAnt', 'equipamentoBia',
  'protocolo', 'idade', 'sexoSft', 'sftNorma', 'escalaVisceral', 'idFita', 'idAdipometro', 'idBalanca', ...DOBRAS, ...CIRC, ...CAMPOS_BIA,
]);

/** @typedef {{anteriorId:string, motivo:string}} AuditoriaSessao */
/** @typedef {{id:string, avaliadoId:string, revisao:number, criadaEm:string, alteradaEm:string, data:string, estado:'rascunho'|'concluida'|'cancelada'|'anulada', auditoria?:AuditoriaSessao, campos:Record<string,string>, avaliacoes:string[], musculares?:import('../muscular/contrato.cjs').Teste[],funcionais?:import('../funcional/contrato.cjs').Teste[],motorCientifico?:'v1',contexto?:import('../contexto.cjs').Contexto}} Sessao */

/** Valida o rascunho sem exigir que a coleta já esteja completa.
 * @param {unknown} valores @returns {Record<string,string>}
 */
function validarCampos(valores) {
  const campos = camposProprios(valores);
  if (!campos || Object.entries(campos).some(([chave, valor]) =>
    !CAMPOS.includes(chave) || typeof valor !== 'string' || valor.length > (chave==='relatoProfissional'?4000:500)
  )) throw new Error('CAMPOS_SESSAO_INVALIDOS');
  if(campos.fluxo!==undefined&&(!fluxoFuncional(campos.fluxo)||typeof campos.etapas!=='string'||!/^000[01][01]0[01]{5}0$/.test(campos.etapas)||[...CIRC,...DOBRAS,...CAMPOS_BIA,'idFita','idAdipometro','idBalanca','equipamentoAnt','equipamentoBia'].some(k=>String(campos[k]||'').trim())))throw Error('CAMPOS_SESSAO_INVALIDOS');
  if(campos.etapaRascunho!==undefined&&!/^(?:[0-9]|1[0-4])$/.test(String(campos.etapaRascunho)))throw Error('ETAPA_RASCUNHO_INVALIDA');
  if(campos.sexoSft!==undefined&&!['','masculino','feminino'].includes(String(campos.sexoSft)))throw Error('CAMPOS_SESSAO_INVALIDOS');
  if(campos.sftNorma!==undefined&&campos.sftNorma!=='pdf-v1')throw Error('CAMPOS_SESSAO_INVALIDOS');
  for (const k of ['idFita','idAdipometro','idBalanca']) {
    if (campos[k] && !idValido(campos[k])) throw new Error('REFERENCIA_EQUIPAMENTO');
  }
  if (campos.etapas !== undefined && (typeof campos.etapas !== 'string' || !/^(?:[01]{3}|[01]{12})$/.test(campos.etapas))) {
    throw new Error('ETAPAS_INVALIDAS');
  }
  if(campos.proximaReavaliacao&& !formatarData(/** @type {string} */(campos.proximaReavaliacao)))throw Error('REAVALIACAO_INVALIDA');
  return /** @type {Record<string,string>} */ ({...campos});
}

/** Valida identidade, versão e referências de sessões, inclusive as vindas de backup.
 * @param {unknown} entradas @param {ReadonlySet<string>} ativos
 * @param {Set<string>} reservados @param {import('../fisica/contrato.cjs').Avaliacao[]} avaliacoes
 * @param {string} hoje @param {import('../equipamentos/contrato.cjs').Equipamento[]} [equipamentos] @returns {Sessao[]}
 */
function validarSessoes(entradas, ativos, reservados, avaliacoes, hoje, equipamentos = []) {
  if (!Array.isArray(entradas)) throw new Error('SESSOES_INVALIDAS');
  const registros = new Map(avaliacoes.map(a => [a.id, a]));
  const vinculados = new Set();
  const catalogo = new Map(equipamentos.map(e=>[e.id,e]));
  const sessoes = /** @type {Sessao[]} */ ([]);
  for (const valor of entradas) {
    const s = camposProprios(valor);
    if (!s || Object.keys(s).length !== (9 + ['musculares','funcionais','motorCientifico','auditoria','contexto'].filter(k=>Object.hasOwn(s,k)).length) || !idValido(s.id) || reservados.has(s.id)
      || !idValido(s.avaliadoId) || !revisaoValida(s.revisao)
      || (s.estado !== 'rascunho' && s.estado !== 'concluida' && s.estado !== 'cancelada' && s.estado !== 'anulada')
      || (s.estado !== 'cancelada' && !ativos.has(s.avaliadoId))
      || typeof s.criadaEm !== 'string' || !formatarData(s.criadaEm)
      || typeof s.alteradaEm !== 'string' || !formatarData(s.alteradaEm)
      || s.alteradaEm < s.criadaEm || s.alteradaEm > hoje
      || typeof s.data !== 'string' || !formatarData(s.data) || s.data > hoje
      || (Object.hasOwn(s,'motorCientifico')&&s.motorCientifico!=='v1')
      || !Array.isArray(s.avaliacoes)) throw new Error('SESSAO_INVALIDA');
    reservados.add(s.id);
    const musculares = Object.hasOwn(s,'musculares') ? validarTestes(s.musculares,s.estado === 'concluida',reservados) : [];
    const funcionais = Object.hasOwn(s,'funcionais') ? validarFuncionais(s.funcionais,s.estado==='concluida',reservados) : [];
    const campos = validarCampos(s.campos);
    if (s.estado === 'concluida' ? (!campos.relatoProfissional?.trim() && !s.avaliacoes.length && !musculares.length && !funcionais.length && !/** @type {import('../contexto.cjs').Contexto|undefined} */(s.contexto)?.marcas?.length && !/** @type {import('../contexto.cjs').Contexto|undefined} */(s.contexto)?.postura?.length && !/** @type {import('../contexto.cjs').Contexto|undefined} */(s.contexto)?.questionarios?.length) || s.avaliacoes.length > 2
      : s.avaliacoes.length !== 0 || ((s.estado === 'cancelada' || s.estado === 'anulada') && (musculares.length > 0 || funcionais.length > 0))) {
      throw new Error('SESSAO_INVALIDA');
    }
    const metodos = new Set();
    for (const id of s.avaliacoes) {
      const r = registros.get(id);
      if (!r || r.avaliadoId !== s.avaliadoId || r.data !== s.data || r.auditoria
        || metodos.has(r.metodo) || vinculados.has(id)) throw new Error('VINCULO_SESSAO_INVALIDO');
      metodos.add(r.metodo);
      vinculados.add(id);
    }
    const contexto=Object.hasOwn(s,'contexto')?validarContexto(s.contexto,reservados):undefined;
    if(fluxoFuncional(campos.fluxo)&&(s.avaliacoes.length||contexto?.questionarios.length||funcionais.some(t=>[13,14].includes(PROTOCOLOS[t.protocolo].fase)&&!t.protocolo.startsWith('sft-')&&t.protocolo!=='cooper-12min-v1')))throw Error('CAMPOS_SESSAO_INVALIDOS');
    if(campos.fluxo===FLUXO_ATUAL&&funcionais.some(t=>t.protocolo==='sft-marcha-v1'))throw Error('CAMPOS_SESSAO_INVALIDOS');
    if(contexto && (s.estado==='cancelada'||s.estado==='anulada'))throw Error('CONTEXTO_INVALIDO');
    if(campos.proximaReavaliacao&&campos.proximaReavaliacao<=s.data)throw Error('REAVALIACAO_INVALIDA');
    const etapas=require('./etapas.cjs');
    if(campos.etapas?.length===12&&!etapas.compativel(campos.etapas,etapas.preenchidas(campos,musculares,funcionais,contexto)))throw Error('ETAPAS_COM_DADOS');
    for (const [chave,tipo] of [['idFita','fita'],['idAdipometro','adipometro'],['idBalanca','bioimpedancia']]) {
      if (campos[chave] && catalogo.get(campos[chave])?.tipo !== tipo) throw new Error('REFERENCIA_EQUIPAMENTO');
    }
    for (const teste of musculares) {
      const id = teste.campos.equipamentoId;
      if (id && catalogo.get(id)?.tipo !== (teste.tipo === 'isometria' ? 'suspensao' : 'preensao')) throw new Error('REFERENCIA_EQUIPAMENTO');
    }
    for (const teste of funcionais) {
      if(teste.equipamentoId&&catalogo.get(teste.equipamentoId)?.tipo!==instrumento(teste.protocolo))throw Error('REFERENCIA_EQUIPAMENTO');
    }
    sessoes.push(/** @type {Sessao} */ ({...s, ...(contexto?{contexto}:{}), campos, avaliacoes:[...s.avaliacoes], ...(Object.hasOwn(s,'musculares') ? {musculares} : {}), ...(Object.hasOwn(s,'funcionais') ? {funcionais} : {}),
      ...(Object.hasOwn(s,'auditoria') ? {auditoria:{.../** @type {AuditoriaSessao} */(s.auditoria)}} : {})}));
  }
  validarAuditoria(sessoes,avaliacoes);
  return sessoes;
}

/** Confere a cadeia de revisões e a anulação dos registros físicos associados.
 * @param {Sessao[]} sessoes @param {import('../fisica/contrato.cjs').Avaliacao[]} avaliacoes
 */
function validarAuditoria(sessoes,avaliacoes) {
  const vistas = new Map();
  const sucessores = new Map(avaliacoes.filter(a=>a.auditoria).map(a=>[a.auditoria?.anteriorId,a]));
  const superadas = new Set();
  for (const sessao of sessoes) {
    const a = camposProprios(sessao.auditoria);
    if (Object.hasOwn(sessao,'auditoria')) {
      const anterior = a && vistas.get(a.anteriorId);
      if (!a || Object.keys(a).length !== 2 || !anterior || anterior.estado !== 'concluida'
        || anterior.avaliadoId !== sessao.avaliadoId || superadas.has(anterior.id)
        || anterior.alteradaEm > sessao.alteradaEm || !normalizarMotivo(a.motivo)
        || (sessao.estado !== 'concluida' && sessao.estado !== 'anulada')) throw Error('AUDITORIA_SESSAO_INVALIDA');
      for (const id of anterior.avaliacoes) {
        let terminal=sucessores.get(id);
        while (terminal && sucessores.has(terminal.id)) terminal=sucessores.get(terminal.id);
        if(terminal?.auditoria?.acao!=='anulacao')throw Error('AUDITORIA_SESSAO_INVALIDA');
      }
      superadas.add(anterior.id);
    } else if (sessao.estado === 'anulada') throw Error('AUDITORIA_SESSAO_INVALIDA');
    vistas.set(sessao.id,sessao);
  }
}

/** Reúne somente medições preenchidas, mantendo os métodos em entradas independentes.
 * @param {string} data @param {Record<string,string>} campos
 * @param {import('../equipamentos/contrato.cjs').Equipamento[]} [equipamentos]
 */
function entradasFisicas(data, campos, equipamentos = []) {
  if(fluxoFuncional(campos.fluxo))return [];
  const comuns = ['peso', 'estatura'];
  const entradas = [];
  const etapas = campos.etapas || '111';
  const antropometria = [...(etapas[0] === '1' ? CIRC : []), ...(etapas[1] === '1' ? DOBRAS : [])];
  for (const [metodo, chaves, modelo] of /** @type {const} */ ([
    ['antropometria', antropometria, 'equipamentoAnt'],
    ['bia', etapas[2] === '1' ? CAMPOS_BIA : [], 'equipamentoBia'],
  ])) {
    if (!chaves.length) continue;
    const referencias = metodo === 'bia' ? [campos.idBalanca] :
      [etapas[0] === '1' ? campos.idFita : '', etapas[1] === '1' ? campos.idAdipometro : ''];
    const nomes = referencias.map(id => equipamentos.find(e => e.id === id)?.nome).filter(Boolean);
    const ids=referencias.filter(Boolean);
    if(metodo==='antropometria'&&ids.length&&campos.idBalanca&&campos.peso?.trim())ids.push(campos.idBalanca);
    const equipamento = ids.length ? 'eq:'+ids.join(',') : nomes.length ? nomes.join(' / ').slice(0,120) : campos[modelo];
    const leituraComum = (metodo === 'bia' ? equipamento : campos[modelo])?.trim() && comuns.some(k=>campos[k]?.trim());
    if (!chaves.some(chave => campos[chave]?.trim()) && !leituraComum) continue;
    const medidas = Object.fromEntries([...comuns, ...chaves]
      .filter(chave => campos[chave]?.trim() && !(metodo==='antropometria' && referencias.some(Boolean) && !campos.idBalanca && chave==='peso')).map(chave => [chave, campos[chave]]));
    const protocolo = (metodo === 'antropometria' && etapas[1] === '1' && campos.protocolo) || 'manual-v1';
    entradas.push({metodo, data, medidas, protocolo, equipamento,
      idade:protocolo === 'manual-v1' ? null : campos.idade, observacao:campos.observacao || '',
      ...(metodo === 'bia' && Object.hasOwn(medidas, 'indiceVisceral') ? {escalaVisceral:campos.escalaVisceral} : {})});
  }
  return entradas;
}

module.exports = { FLUXO_ATUAL, fluxoFuncional, validarCampos, validarSessoes, entradasFisicas };
