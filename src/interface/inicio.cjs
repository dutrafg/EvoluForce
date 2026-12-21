// @ts-check
'use strict';
const {estadoApp}=require('./contexto.cjs');
const {el,card,botao,paginado,vazio,selo}=require('./componentes.cjs');

const {normalizarBusca,dataBr}=require('../nucleo/usabilidade.cjs');
const {ir}=require('./shell.cjs');
const {sessoesAtivas}=require('../longitudinal/motor.cjs');

const {rotuloModelo}=require('../avaliados/resumo-perfil.cjs');
const {editarSessao}=require('./coleta.cjs');

/** Início operacional com rascunhos reais. */
function inicio(){
  const pessoas=estadoApp.repositorio.listar('avaliado'),sessoes=estadoApp.repositorio.resumoSessoes(),rascunhos=sessoes.filter(s=>s.dados.estado==='rascunho').sort((a,b)=>b.dados.data.localeCompare(a.dados.data)||a.id.localeCompare(b.id));
  const porId=new Map(pessoas.map(p=>[p.id,p])),achados=el('div',{class:'pilha'}),busca=el('input',{type:'search',placeholder:'Nome do avaliado',autocomplete:'off'});
  const nomes=new Map(pessoas.map(p=>[p.id,normalizarBusca(p.dados.nome)]));
  // Busca local por nome e identificação explícita de homônimos; não grava o termo.
  busca.addEventListener('input',()=>{const termo=normalizarBusca(busca.value);achados.replaceChildren();if(!termo)return;const lista=pessoas.filter(p=>nomes.get(p.id)?.includes(termo)).sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR'));achados.append(lista.length?paginado(lista,p=>el('div',{class:'linha linha-registro'},el('div',{class:'pilha texto-registro'},el('strong',{},p.dados.nome),vazio(dataBr(p.dados.nascimento)+' · '+p.id.slice(-8))),selo(p.dados.arquivado?'arquivado':'ativo'),botao('Abrir perfil',()=>{estadoApp.pessoaId=p.id;ir('perfil');})),8):vazio('Nenhum avaliado encontrado.'));});
  const recentes=sessoesAtivas(sessoes).sort((a,b)=>b.dados.data.localeCompare(a.dados.data)||a.id.localeCompare(b.id)).slice(0,8);
  const primeiros=(!pessoas.length||!estadoApp.repositorio.listar('preferencias').length)?card('Primeiros passos',el('div',{class:'grade-atalhos'},botao('1. Configurar perfil profissional',()=>{estadoApp.ajustesGrupo='conta';ir('ajustes');}),botao('2. Cadastrar instrumentos',()=>{estadoApp.ajustesGrupo='equipamentos';ir('ajustes');}),botao('3. Cadastrar avaliado',()=>require('./avaliados.cjs').editarPessoa(null),'primario'),botao('4. Configurar backup',()=>{estadoApp.ajustesGrupo='dados';ir('ajustes');}))):null;
  return el('div',{class:'pilha'},primeiros,card('Buscar avaliado',el('label',{class:'campo'},'Buscar pelo nome',busca),achados),el('div',{class:'grade indicadores-inicio'},
    card('Avaliados ativos',el('p',{class:'num'},pessoas.filter(p=>!p.dados.arquivado).length)),
    card('Rascunhos',el('p',{class:'num'},rascunhos.length)),
    card('Avaliações concluídas',el('p',{class:'num'},sessoesAtivas(sessoes).length))),
    el('div',{class:'linha atalhos-inicio'},botao('Localizar avaliado',()=>ir('avaliados')),botao('Gerador de PDF',()=>ir('relatorios')),botao('Consultar evolução',()=>ir('resultados')),botao('Ferramentas',()=>ir('ferramentas'))),
    card('Avaliações recentes',recentes.length?el('div',{class:'pilha'},...recentes.map(s=>el('div',{class:'linha linha-registro'},el('div',{class:'texto-registro'},el('strong',{},porId.get(s.dados.avaliadoId)?.dados.nome||'Avaliado'),vazio(dataBr(s.dados.data)+' · '+rotuloModelo(estadoApp.repositorio.obter(s.id)?.dados.modelo||''))),botao('Consultar',()=>editarSessao(s.id))))):vazio('Nenhuma avaliação concluída.')),
    card('Retomar avaliação',rascunhos.length?paginado(rascunhos,s=>el('div',{class:'linha'},el('strong',{},porId.get(s.dados.avaliadoId)?.dados.nome||'Avaliado'),el('span',{class:'muted'},dataBr(s.dados.data)),selo('rascunho'),botao('Retomar',()=>editarSessao(s.id))),15):vazio('Nenhum rascunho. Inicie pelo cadastro de um avaliado.')));
}
module.exports={inicio};
