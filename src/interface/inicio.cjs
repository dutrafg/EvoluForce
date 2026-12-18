// @ts-check
'use strict';
const {estadoApp}=require('./contexto.cjs');
const {el,card,botao,paginado,vazio,selo}=require('./componentes.cjs');

const {ir}=require('./shell.cjs');
const {sessoesAtivas}=require('../longitudinal/motor.cjs');

const {editarSessao}=require('./coleta.cjs');

/** Início operacional com rascunhos reais. */
function inicio(){
  const pessoas=estadoApp.repositorio.listar('avaliado'),sessoes=estadoApp.repositorio.listar('sessao'),rascunhos=sessoes.filter(s=>s.dados.estado==='rascunho');
  const porId=new Map(pessoas.map(p=>[p.id,p])),achados=el('div',{class:'pilha'}),busca=el('input',{type:'search',placeholder:'Nome do avaliado',autocomplete:'off'});
  // Busca local por nome e identificação explícita de homônimos; não grava o termo.
  busca.addEventListener('input',()=>{const termo=busca.value.trim().toLocaleLowerCase('pt-BR');achados.replaceChildren();if(!termo)return;const lista=pessoas.filter(p=>p.dados.nome.toLocaleLowerCase('pt-BR').includes(termo)).sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR'));achados.append(lista.length?paginado(lista,p=>el('div',{class:'linha linha-registro'},el('div',{class:'pilha texto-registro'},el('strong',{},p.dados.nome),vazio(p.dados.nascimento)),selo(p.dados.arquivado?'arquivado':'ativo'),botao('Abrir perfil',()=>{estadoApp.pessoaId=p.id;ir('perfil');})),8):vazio('Nenhum avaliado encontrado.'));});
  return el('div',{class:'pilha'},card('Buscar avaliado',el('label',{class:'campo'},'Buscar pelo nome',busca),achados),el('div',{class:'grade indicadores-inicio'},
    card('Avaliados ativos',el('p',{class:'num'},pessoas.filter(p=>!p.dados.arquivado).length)),
    card('Rascunhos',el('p',{class:'num'},rascunhos.length)),
    card('Avaliações concluídas',el('p',{class:'num'},sessoesAtivas(sessoes).length))),
    el('div',{class:'linha atalhos-inicio'},botao('Localizar avaliado',()=>ir('avaliados')),botao('Gerador de PDF',()=>ir('relatorios'))),
    card('Retomar avaliação',rascunhos.length?paginado(rascunhos,s=>el('div',{class:'linha'},el('strong',{},porId.get(s.dados.avaliadoId)?.dados.nome||'Avaliado'),el('span',{class:'muted'},s.dados.data),selo('rascunho'),botao('Retomar',()=>editarSessao(s.id))),15):vazio('Nenhum rascunho. Inicie pelo cadastro de um avaliado.')));
}
module.exports={inicio};
