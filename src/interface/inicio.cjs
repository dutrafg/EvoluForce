// @ts-check
'use strict';
const {estadoApp,prefixoPreferencias,hoje}=require('./contexto.cjs');
const {el,card,botao,paginado,vazio,selo}=require('./componentes.cjs');

const {normalizarBusca,dataBr}=require('../nucleo/usabilidade.cjs');
const {ir}=require('./shell.cjs');
const {sessoesAtivas}=require('../longitudinal/motor.cjs');

const {ROTULO_EXPERIMENTAL}=require('../sessoes/liberacao.cjs');
const {rotuloModelo}=require('../avaliados/resumo-perfil.cjs');
const {editarSessao}=require('./coleta.cjs');
const {pendenciasAgenda}=require('./planejamento.cjs');
const {somarDias}=require('../planejamento/contrato.cjs');

/** Início operacional com rascunhos reais. */
function inicio(){
  const pessoas=estadoApp.repositorio.listar('avaliado'),sessoes=estadoApp.repositorio.resumoSessoes(),ativos=new Set(pessoas.filter(p=>!p.dados.arquivado).map(p=>p.id)),rascunhos=sessoes.filter(s=>s.dados.estado==='rascunho'&&ativos.has(s.dados.avaliadoId)).sort((a,b)=>b.dados.data.localeCompare(a.dados.data)||a.id.localeCompare(b.id));
  const porId=new Map(pessoas.map(p=>[p.id,p])),achados=el('div',{class:'pilha'}),busca=el('input',{type:'search',placeholder:'Nome do avaliado',autocomplete:'off'});
  const sufixo=require('../nucleo/usabilidade.cjs').sufixoHomonimos(pessoas);
  const nomes=new Map(pessoas.map(p=>[p.id,normalizarBusca(p.dados.nome)]));
  // Busca local por nome e identificação explícita de homônimos; não grava o termo.
  busca.addEventListener('input',()=>{const termo=normalizarBusca(busca.value);achados.replaceChildren();if(!termo)return;const lista=pessoas.filter(p=>nomes.get(p.id)?.includes(termo)).sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR'));achados.append(lista.length?paginado(lista,p=>el('div',{class:'linha linha-registro'},el('div',{class:'pilha texto-registro'},el('strong',{},p.dados.nome),vazio(dataBr(p.dados.nascimento)+sufixo(p))),selo(p.dados.arquivado?'arquivado':'ativo'),botao('Abrir perfil',()=>{estadoApp.pessoaId=p.id;ir('perfil');})),8):vazio('Nenhum avaliado encontrado.'));});
  const recentes=sessoesAtivas(sessoes).sort((a,b)=>b.dados.data.localeCompare(a.dados.data)||a.id.localeCompare(b.id)).slice(0,8);
  const temPerfil=!!estadoApp.repositorio.listar('preferencias')[0]?.dados.profissional,temEquip=estadoApp.repositorio.listar('equipamento').length>0;
  let dispensado=false;try{dispensado=localStorage.getItem(prefixoPreferencias+'dispensar-inicio')==='sim';}catch{}
  const primeiros=!dispensado?card('Primeiros passos',vazio(pessoas.length?'Configurações opcionais para seu trabalho.':'Comece uma avaliação; o cadastro pode ser completado depois.'),
    el('div',{class:'linha'},botao('Avaliar sem cadastro',()=>require('./avaliados.cjs').avaliarSemCadastro(),'primario'),botao('Cadastrar avaliado',()=>require('./avaliados.cjs').editarPessoa(null))),
    el('details',{},el('summary',{},'Configurar depois'),el('div',{class:'grade-atalhos'},botao((temPerfil?'✓ ':'')+'Configurar perfil profissional',()=>{estadoApp.ajustesGrupo='conta';ir('ajustes');}),botao((temEquip?'✓ ':'')+'Cadastrar instrumentos',()=>{estadoApp.ajustesGrupo='equipamentos';ir('ajustes');}),botao('Configurar backup',()=>{estadoApp.ajustesGrupo='dados';ir('ajustes');}))),
    botao('Dispensar',()=>{try{localStorage.setItem(prefixoPreferencias+'dispensar-inicio','sim');}catch{}primeiros?.remove();})):null;
  let ultimo='';try{ultimo=localStorage.getItem(prefixoPreferencias+'ultima-exportacao-backup')||'';}catch{}
  const lembrete=pessoas.length&&(!ultimo||Date.now()-Date.parse(ultimo)>7*86400000)?card('Cópia de segurança',vazio(ultimo?'Última exportação iniciada há mais de 7 dias. Confira se o arquivo está guardado.':'Ainda não há exportação de backup registrada neste navegador.'),botao('Exportar backup',()=>{estadoApp.ajustesGrupo='dados';ir('ajustes');})):null;
  const pendencias=pendenciasAgenda(),concluidas=sessoesAtivas(sessoes),numero=el('p',{class:'num'},concluidas.length),contagemExperimental=vazio(''),periodo=el('select',{'aria-label':'Período das avaliações concluídas'},...['Todos','7','30','90'].map(x=>el('option',{value:x},x==='Todos'?'Todo o histórico':x+' dias')));
  /** Mantém o total administrativo e informa o subconjunto experimental no mesmo recorte. */
  function atualizarContagem(){
    const recorte=periodo.value==='Todos'?concluidas:concluidas.filter(s=>s.dados.data>=somarDias(hoje(),1-Number(periodo.value)));
    numero.textContent=String(recorte.length);
    const n=recorte.filter(s=>s.dados.forcaInferiorExperimental).length;
    contagemExperimental.textContent=n?n+' com força inferior experimental':'';
    contagemExperimental.hidden=!n;
  }
  periodo.addEventListener('change',atualizarContagem);atualizarContagem();
  // DS05: a visão operacional começa pelas métricas e atalhos existentes; onboarding e backup não desaparecem.
  return el('div',{class:'pilha dashboard-inicio'},(pessoas.length||sessoes.length)?el('div',{class:'grade indicadores-inicio'},
    card('Avaliados ativos',el('p',{class:'num'},pessoas.filter(p=>!p.dados.arquivado).length)),
    card('Rascunhos',el('p',{class:'num'},rascunhos.length)),
    card('Avaliações concluídas',numero,contagemExperimental,el('label',{class:'campo largo'},'Período',periodo))):null,
    el('div',{class:'linha atalhos-inicio'},botao('Agenda',()=>ir('agenda')),botao('Metas',()=>ir('metas')),botao('Ferramentas',()=>ir('ferramentas')),botao('Estatística de treinamento',()=>ir('treino-estatistica'))),
    pessoas.length?card('Treinamento registrado',el('p',{class:'num'},estadoApp.repositorio.listar('treino').filter(r=>r.dados.data>=somarDias(hoje(),-29)&&r.dados.data<=hoje()).length),vazio('Registros de carga nos últimos 30 dias'),botao('Consultar estatística',()=>ir('treino-estatistica'))):null,primeiros,lembrete,pessoas.length?card('Buscar avaliado',el('label',{class:'campo'},'Buscar pelo nome',busca),achados):null,
    card('Próximas avaliações',pendencias.length?el('div',{class:'pilha'},...pendencias.slice(0,5).map(r=>el('div',{class:'linha linha-registro'},el('strong',{},r.dados.titulo),vazio((porId.get(r.dados.avaliadoId)?.dados.nome||'Avaliado')+' · '+dataBr(r.dados.data))))):vazio('Nenhum agendamento pendente nos próximos sete dias.'),botao('Abrir agenda',()=>ir('agenda'))),
    card('Avaliações recentes',recentes.length?el('div',{class:'pilha'},...recentes.map(s=>el('div',{class:'linha linha-registro'},el('div',{class:'texto-registro'},el('strong',{},porId.get(s.dados.avaliadoId)?.dados.nome||'Avaliado'),vazio(dataBr(s.dados.data)+' · '+rotuloModelo(s.dados.modelo||'')),s.dados.forcaInferiorExperimental?el('span',{class:'aviso-experimental'},ROTULO_EXPERIMENTAL):null),botao('Consultar',()=>editarSessao(s.id))))):vazio('Nenhuma avaliação concluída.')),
    card('Retomar avaliação',rascunhos.length?paginado(rascunhos,s=>el('div',{class:'linha'},el('strong',{},porId.get(s.dados.avaliadoId)?.dados.nome||'Avaliado'),el('span',{class:'muted'},dataBr(s.dados.data)),selo('rascunho'),botao('Retomar',()=>editarSessao(s.id))),15):vazio('Nenhum rascunho. Comece uma avaliação quando quiser.')));
}
module.exports={inicio};
