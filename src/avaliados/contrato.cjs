// @ts-check
'use strict';
const { camposProprios } = require('../armazenamento/esquema.cjs');
const { formatarData } = require('../datas.cjs');
const CAMPOS = Object.freeze(['nome', 'nascimento', 'objetivo', 'atividade', 'dor', 'restricoes', 'medicamentos', 'observacoes', 'historico', 'cirurgias', 'sono', 'rotina', 'sexoSft', 'turma']);
/** @typedef {{nome:string,nascimento:string,objetivo:string,atividade:string,dor:string,restricoes:string,medicamentos:string,observacoes:string,historico:string,cirurgias:string,sono:string,rotina:string,sexoSft?:string,turma?:string}} Perfil */

/** Valida texto e limita tamanho; vazio é informação ausente, nunca um diagnóstico. @param {unknown} valor @param {number} limite */
function texto(valor, limite) {
  return typeof valor === 'string' && valor.length <= limite && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(valor) ? valor.trim() : null;
}

/** Normaliza exclusivamente campos conhecidos de cadastro e anamnese fictícios. @param {unknown} entrada @param {string} hoje @returns {Perfil|null} */
function normalizarPerfil(entrada, hoje) {
  const p = camposProprios(entrada);
  if (!p || !CAMPOS.slice(0, 8).every(k => Object.hasOwn(p,k)) || Object.keys(p).some(k => !CAMPOS.includes(k)) || !formatarData(hoje)) return null;
  // Campos novos são opcionais para migrar perfis da revisão anterior sem inventar respostas.
  const historico = texto(Object.hasOwn(p,'historico') ? p.historico : '', 1000), cirurgias = texto(Object.hasOwn(p,'cirurgias') ? p.cirurgias : '', 1000);
  const sono = texto(Object.hasOwn(p,'sono') ? p.sono : '', 300), rotina = texto(Object.hasOwn(p,'rotina') ? p.rotina : '', 1000);
  if (historico === null || cirurgias === null || sono === null || rotina === null) return null;
  const nome = texto(p.nome, 100), nascimento = texto(p.nascimento, 10), objetivo = texto(p.objetivo, 300);
  const atividade = texto(p.atividade, 30), dor = texto(p.dor, 30), restricoes = texto(p.restricoes, 1000);
  const medicamentos = texto(p.medicamentos, 1000), observacoes = texto(p.observacoes, 1000);
  if (!nome || nome.length < 2 || nascimento === null || (nascimento && (!formatarData(nascimento) || nascimento > hoje)) || objetivo === null || atividade === null || dor === null || restricoes === null || medicamentos === null || observacoes === null) return null;
  if (!['', 'sedentario', 'leve', 'moderado', 'intenso'].includes(atividade) || !['', 'sim', 'nao'].includes(dor)) return null;
  const sexoSft=Object.hasOwn(p,'sexoSft')?p.sexoSft:'';
  if(typeof sexoSft!=='string'||!['','masculino','feminino'].includes(sexoSft))return null;
  const turma=texto(Object.hasOwn(p,'turma')?p.turma:'',80);if(turma===null)return null;
  return { nome, nascimento, objetivo, atividade, dor, restricoes, medicamentos, observacoes, historico, cirurgias, sono, rotina, ...(sexoSft?{sexoSft}:{}), ...(turma?{turma}:{}) };
}

/** Data civil local, sem conversão de fuso via UTC. @param {Date} data */
function hojeCivil(data) {
  return `${String(data.getFullYear()).padStart(4,'0')}-${String(data.getMonth()+1).padStart(2,'0')}-${String(data.getDate()).padStart(2,'0')}`;
}
module.exports = { CAMPOS, normalizarPerfil, hojeCivil };
