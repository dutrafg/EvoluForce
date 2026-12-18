// @ts-check
'use strict';
const {estadoApp}=require('./contexto.cjs');
const {el,card,botao,paginado,vazio}=require('./componentes.cjs');

const {ir}=require('./shell.cjs');
const {sessoesAtivas}=require('../longitudinal/motor.cjs');

const {editarSessao}=require('./coleta.cjs');

/** Início operacional com rascunhos reais. */
function inicio(){
  const pessoas=estadoApp.repositorio.listar('avaliado'),sessoes=estadoApp.repositorio.listar('sessao'),rascunhos=sessoes.filter(s=>s.dados.estado==='rascunho');
  return el('div',{class:'pilha'},el('div',{class:'grade indicadores-inicio'},
    card('Avaliados ativos',el('p',{class:'num'},pessoas.filter(p=>!p.dados.arquivado).length)),
    card('Rascunhos',el('p',{class:'num'},rascunhos.length)),
    card('Avaliações concluídas',el('p',{class:'num'},sessoesAtivas(sessoes).length))),
    el('div',{class:'linha atalhos-inicio'},botao('Localizar avaliado',()=>ir('avaliados')),botao('Gerador de PDF',()=>ir('relatorios'))),
    card('Retomar avaliação',rascunhos.length?paginado(rascunhos,s=>el('div',{class:'linha'},el('strong',{},pessoas.find(p=>p.id===s.dados.avaliadoId)?.dados.nome||'Avaliado'),el('span',{class:'muted'},s.dados.data),botao('Retomar',()=>editarSessao(s.id))),15):vazio('Nenhum rascunho. Inicie pelo cadastro de um avaliado.')));
}
module.exports={inicio};
