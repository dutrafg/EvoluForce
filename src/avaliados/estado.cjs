// @ts-check
'use strict';
const { validarEstado } = require('../armazenamento/repositorio.cjs');
const { camposProprios } = require('../armazenamento/esquema.cjs');
const { idValido, revisaoValida } = require('../armazenamento/contrato.cjs');
const { validarAvaliacoes, idadeCompativel, idsSuperados } = require('../fisica/contrato.cjs');
const { validarEquipamentos, validarVinculos } = require('../equipamentos/contrato.cjs');
const { validarSessoes } = require('../sessoes/contrato.cjs');
const { normalizarPerfil } = require('./contrato.cjs');
/** @typedef {import('./cadastro.cjs').Avaliado} Avaliado */
/** @typedef {{formato:3|4,sessoes?:import('../sessoes/contrato.cjs').Sessao[],equipamentos:import('../equipamentos/contrato.cjs').Equipamento[],avaliacoes:import('../fisica/contrato.cjs').Avaliacao[],fundacao:import('../armazenamento/repositorio.cjs').Estado,perfis:Avaliado[]}} EstadoCadastro */

/** Valida a correspondência bijetiva entre perfis, IDs ativos e revisões. @param {unknown} entrada @param {string} hoje @param {boolean} [ensaioAmpliado] @returns {EstadoCadastro} */
function validarCadastro(entrada, hoje, ensaioAmpliado = false) {
  const e = camposProprios(entrada);
  if (!e || !((e.formato === 1 && Object.keys(e).length === 3) || (e.formato === 2 && Object.keys(e).length === 4 && Object.hasOwn(e,'avaliacoes')) || (e.formato === 3 && Object.keys(e).length === 5 && Object.hasOwn(e,'avaliacoes') && Object.hasOwn(e,'equipamentos')) || (e.formato === 4 && Object.keys(e).length === 6 && Object.hasOwn(e,'avaliacoes') && Object.hasOwn(e,'equipamentos') && Object.hasOwn(e,'sessoes'))) || !Array.isArray(e.perfis)) throw new Error('CADASTRO_INVALIDO');
  const f = camposProprios(e.fundacao);
  if (!f || !camposProprios(f.reservas) || !camposProprios(f.configuracoes)) throw new Error('CADASTRO_INVALIDO');
  const fundacao = validarEstado(f);
  const ativos = new Map(fundacao.registros.map(r => [r.id, r]));
  if (e.perfis.length !== ativos.size || fundacao.registros.some(r => r.tipo !== 'avaliado')) throw new Error('VINCULO_PERFIL');
  const vistos = new Set();
  const perfis = Array.from(e.perfis, entrada => {
    const p = camposProprios(entrada);
    if (!p || Object.keys(p).length !== 4 || !idValido(p.id) || !revisaoValida(p.revisao) || typeof p.arquivado !== 'boolean' || vistos.has(p.id) || ativos.get(p.id)?.revisao !== p.revisao) throw new Error('VINCULO_PERFIL');
    const perfil = normalizarPerfil(p.perfil, hoje);
    if (!perfil) throw new Error('PERFIL_INVALIDO');
    vistos.add(p.id);
    return { id: p.id, revisao: p.revisao, arquivado: p.arquivado, perfil };
  });
  const avaliacoes = validarAvaliacoes(e.formato === 1 ? [] : e.avaliacoes, new Set(ativos.keys()), hoje, ensaioAmpliado);
  if (avaliacoes.some(a => Object.hasOwn(fundacao.reservas,a.id))) throw new Error('COLISAO_ID');
  const nascimentos = new Map(perfis.map(p => [p.id,p.perfil.nascimento]));
  if (avaliacoes.some(a => (nascimentos.get(a.avaliadoId) || '') > a.data)) throw new Error('DATA_AVALIACAO_INVALIDA');
  const superados = idsSuperados(avaliacoes);
  if (avaliacoes.some(a => a.auditoria?.acao === 'correcao' && !superados.has(a.id) && !idadeCompativel(a,nascimentos.get(a.avaliadoId)||''))) throw new Error('IDADE_AVALIACAO_DIVERGENTE');
  const equipamentos = validarEquipamentos(e.formato === 3 || e.formato === 4 ? e.equipamentos : [], hoje);
  const ids = new Set([...Object.keys(fundacao.reservas), ...avaliacoes.map(a=>a.id)]);
  if (equipamentos.some(r=>ids.has(r.id))) throw new Error('COLISAO_ID');
  for (const a of avaliacoes) validarVinculos(a,equipamentos);
  for (const r of equipamentos) ids.add(r.id);
  const sessoes = validarSessoes(e.formato === 4 ? e.sessoes : [], new Set(ativos.keys()), ids, avaliacoes, hoje, equipamentos);
  return sessoes.length ? { formato:4, fundacao, perfis, avaliacoes, equipamentos, sessoes } : { formato:3, fundacao, perfis, avaliacoes, equipamentos };
}

/** Restauração conservadora: somente cópia exata ou inclusão de identidades sem conflito.
 * Nunca ressuscita um ID excluído nem altera um perfil existente. @param {unknown} atual @param {unknown} importado @param {string} hoje */
function unirCadastros(atual, importado, hoje) {
  const a = validarCadastro(atual, hoje), b = validarCadastro(importado, hoje);
  const fa = a.fundacao, fb = b.fundacao;
  const mapa = new Map(a.perfis.map(p => [p.id, p]));
  const outros = new Map(b.perfis.map(p => [p.id, p]));
  for (const [id, origem] of Object.entries(fb.reservas)) {
    if (Object.hasOwn(fa.reservas, id) && (fa.linhagem !== fb.linhagem || fa.reservas[id] !== origem || JSON.stringify(mapa.get(id)) !== JSON.stringify(outros.get(id)))) throw new Error('CONFLITO_IDENTIDADE');
  }
  // Linhagens distintas são aceitas somente em um cofre vazio; não se misturam bases.
  if ((Object.keys(fa.reservas).length || a.equipamentos.length) && (Object.keys(fb.reservas).length || b.equipamentos.length) && fa.linhagem !== fb.linhagem) throw new Error('CONFLITO_LINHAGEM');
  for (const p of b.perfis) mapa.set(p.id, p);
  const registros = new Map([...fa.registros, ...fb.registros].map(r => [r.id, r]));
  const avaliacoes = new Map(a.avaliacoes.map(r => [r.id,r]));
  for (const r of b.avaliacoes) {
    const anterior = avaliacoes.get(r.id);
    if (anterior && JSON.stringify(anterior) !== JSON.stringify(r)) throw new Error('CONFLITO_AVALIACAO');
    avaliacoes.set(r.id,r);
  }
  const equipamentos = new Map(a.equipamentos.map(r=>[r.id,r]));
  for(const r of b.equipamentos){const anterior=equipamentos.get(r.id);if(anterior && JSON.stringify(anterior)!==JSON.stringify(r))throw Error('CONFLITO_EQUIPAMENTO');equipamentos.set(r.id,r);}
  const sessoes = new Map((a.sessoes || []).map(r => [r.id, r]));
  for (const r of b.sessoes || []) {
    const anterior = sessoes.get(r.id);
    if (anterior && JSON.stringify(anterior) !== JSON.stringify(r)) throw new Error('CONFLITO_SESSAO');
    sessoes.set(r.id, r);
  }
  return validarCadastro({ ...(sessoes.size ? {formato:4,sessoes:[...sessoes.values()]} : {formato:3}), equipamentos:[...equipamentos.values()], avaliacoes: [...avaliacoes.values()], fundacao: { ...fa, linhagem: (Object.keys(fa.reservas).length || a.equipamentos.length) ? fa.linhagem : fb.linhagem, revisao: fa.revisao + 1, registros: [...registros.values()], reservas: {...fa.reservas, ...fb.reservas}, excluidos: [...new Set([...fa.excluidos,...fb.excluidos])] }, perfis: [...mapa.values()] }, hoje);
}
module.exports = { validarCadastro, unirCadastros };
