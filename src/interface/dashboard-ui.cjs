// @ts-check
'use strict';

const { exigirElemento } = require('./dom.cjs');
const { mascara } = require('../sessoes/etapas.cjs');
const { situacao } = require('../equipamentos/contrato.cjs');
const { hojeCivil } = require('../avaliados/contrato.cjs');

/** Escolhe uma única prioridade sem presumir que existe uma cópia externa.
 * @param {boolean} aberto @param {boolean} rascunho @param {boolean} risco @param {number} vencidas @param {number} ativos
 */
function prioridadeInicio(aberto,rascunho,risco,vencidas,ativos){
  if(!aberto)return 'acesso';
  if(rascunho)return 'retomar';
  if(risco&&ativos>0)return 'protecao';
  if(vencidas>0)return 'reavaliar';
  return ativos===0?'cadastro':'nova';
}
/** Usa a mesma máscara das etapas ativas do assistente, sem inferir conclusão.
 * @param {Record<string,string>} campos
 */
function posicaoRascunho(campos){
  const m=mascara(campos.etapas),ativas=[0,...[5,6,8,9,10,11,12].filter(i=>m[i-2]==='1'),1,14];
  return {posicao:Math.max(0,ativas.indexOf(Number(campos.etapaRascunho||0)))+1,total:ativas.length};
}
/** Renderiza indicadores e listas operacionais a partir do cadastro confirmado.
 * Não apresenta zeros como se fossem resultados quando a base não está aberta.
 * @param {Document} doc
 * @param {ReturnType<import('./avaliados-ui.cjs').iniciarAvaliados>} cadastro
 * @param {(id:string)=>void} abrirPerfil
 * @param {(id:string,rascunhoId:string)=>void} retomar
 * @param {()=>void} nova @param {()=>void} cadastrar
 */
function montarDashboard(doc, cadastro, abrirPerfil, retomar = () => {}, nova=()=>{}, cadastrar=()=>{}) {
  const caixa = exigirElemento(doc, 'dashboard-resumo', HTMLElement);
  caixa.replaceChildren();
  const aberto = cadastro.aberta();
  const pessoas = aberto ? cadastro.listar().filter(p => !p.arquivado) : [];
  const sessoes = pessoas.flatMap(p => cadastro.sessoes(p.id));
  const superadas = new Set(sessoes.flatMap(s => s.auditoria ? [s.auditoria.anteriorId] : []));
  const vigentes = sessoes.filter(s => s.estado === 'concluida' && !superadas.has(s.id));
  const hoje = hojeCivil(new Date());
  const nomes = new Map(pessoas.map(p => [p.id, p.perfil.nome]));
  const ordenadas = [...vigentes].sort((a,b) => b.data.localeCompare(a.data) || b.alteradaEm.localeCompare(a.alteradaEm));
  const porAluno = new Map();
  for(const s of ordenadas.slice().reverse())porAluno.set(s.avaliadoId,s);
  const programadas=Array.from(porAluno.values()).filter(s=>s.campos.proximaReavaliacao).sort((a,b)=>a.campos.proximaReavaliacao.localeCompare(b.campos.proximaReavaliacao));
  const vencidas=programadas.filter(s=>s.campos.proximaReavaliacao<=hoje);
  const rascunhos=sessoes.filter(s=>s.estado==='rascunho').reverse().sort((a,b)=>b.alteradaEm.localeCompare(a.alteradaEm)||b.data.localeCompare(a.data));
  const primeiro=rascunhos[0];
  const protecao=cadastro.estadoArquivo();
  const risco=!!protecao&&!cadastro.copiaConferida();
  const prioridade=prioridadeInicio(aberto,!!primeiro,risco,vencidas.length,pessoas.length);
  const contexto=doc.createElement('section');contexto.className='card dashboard-contexto card-elevado';contexto.dataset.prioridade=prioridade;
  const rotulo=doc.createElement('small');rotulo.className='dashboard-rotulo';rotulo.textContent='PRÓXIMA AÇÃO';
  const titulo=doc.createElement('h2'),descricao=doc.createElement('p');descricao.className='muted';
  const b=doc.createElement('button');b.type='button';b.className='destaque-acao';
  /** Encaminha ao painel existente, sem criar uma segunda sessão. */
  function dados(){cadastro.abrirPainelArquivo();location.hash='configuracoes';}
  if(prioridade==='retomar'&&primeiro){
    const etapa=posicaoRascunho(primeiro.campos);
    titulo.textContent='Continuar avaliação de '+(nomes.get(primeiro.avaliadoId)||'Avaliado');
    descricao.textContent='Etapa '+etapa.posicao+' de '+etapa.total+' · rascunho de '+primeiro.data;
    b.textContent='Continuar avaliação';b.onclick=()=>retomar(primeiro.avaliadoId,primeiro.id);
  }else if(prioridade==='acesso'){
    titulo.textContent='Abra seu cadastro';descricao.textContent='Consulte a disponibilidade e a proteção dos dados.';b.textContent='Abrir dados e segurança';b.onclick=dados;
  }else if(prioridade==='protecao'){
    titulo.textContent='Proteja seus dados';descricao.textContent=protecao;b.textContent='Conferir proteção';b.onclick=dados;
  }else if(prioridade==='reavaliar'){
    titulo.textContent=vencidas.length+' '+(vencidas.length===1?'reavaliação prevista':'reavaliações previstas');descricao.textContent='Datas de hoje ou anteriores, conforme a última avaliação vigente.';b.textContent='Consultar reavaliações';b.onclick=()=>abrirPerfil(vencidas[0].avaliadoId);
  }else if(prioridade==='cadastro'){
    titulo.textContent='Cadastre seu primeiro avaliado';descricao.textContent='Comece pela identificação. Depois registre a primeira avaliação.';b.textContent='Novo avaliado';b.onclick=cadastrar;
  }else{
    titulo.textContent='Pronto para uma nova avaliação';descricao.textContent='Selecione um avaliado para começar.';b.textContent='Nova avaliação';b.onclick=nova;
  }
  contexto.append(rotulo,titulo,descricao,b);caixa.append(contexto);
  // Exibe contagens reais, não zeros de um cadastro fechado.
  const metricas=doc.createElement('div');metricas.className='dashboard-kpis';
  for(const [rotulo,valor] of [['Avaliados ativos',pessoas.length],['Avaliações no mês',vigentes.filter(s=>s.data.slice(0,7)===hoje.slice(0,7)).length],['Reavaliações previstas',vencidas.length]]){
    const card=doc.createElement('div');card.className='dashboard-kpi';
    const numero=doc.createElement('strong');numero.textContent=aberto?String(valor):'—';
    const legenda=doc.createElement('small');legenda.textContent=String(rotulo);card.append(numero,legenda);metricas.append(card);
  }
  caixa.append(metricas);
  if(aberto)caixa.append(atividadeSemanal(doc,vigentes.map(s=>s.data)));
  // Nunca confundir download iniciado com backup comprovado ou inventar uma data.
  const arquivo=doc.createElement('section');arquivo.className='card dashboard-arquivo';
  const h=doc.createElement('h2');h.textContent='Proteção dos dados';
  const p=doc.createElement('p');p.textContent=aberto?(protecao||'Nenhuma cópia externa atual foi confirmada nesta abertura. Exporte e verifique seu backup.'):'Abra o cadastro para consultar as cópias.';
  const acesso=doc.createElement('p');acesso.className='muted';acesso.textContent=!aberto?'Nenhum cadastro aberto.':cadastro.persistente()?'Cadastro cifrado neste navegador. Quem usa o mesmo perfil do navegador pode ter acesso ao cadastro.':'Alterações em memória exigem arquivo de trabalho cifrado antes de fechar.';
  const a=doc.createElement('a');a.className='botao secundario';a.href='#configuracoes';a.textContent=!aberto||cadastro.persistente()?'Abrir dados e segurança':'Abrir arquivo de trabalho';a.onclick=()=>cadastro.abrirPainelArquivo();arquivo.append(h,p,acesso,a);caixa.append(arquivo);
  const grade = doc.createElement('div'); grade.className = 'dashboard-grid'; caixa.append(grade);
  /** @param {string} titulo @param {string} [classe] */
  function painel(titulo, classe = '') {
    const card = doc.createElement('section'); card.className = 'card ' + classe;
    const h = doc.createElement('h2'); h.textContent = titulo; card.append(h); grade.append(card);
    const lista = doc.createElement('div'); lista.className = 'dashboard-lista'; card.append(lista);
    return lista;
  }
  /** @param {HTMLElement} lista @param {string} texto */
  function mensagem(lista, texto) {
    const p = doc.createElement('p'); p.className = 'dashboard-vazio'; p.textContent = texto; lista.append(p);
  }
  /** @param {HTMLElement} lista @param {string} texto @param {string} id */
  function atalho(lista, texto, id) {
    const b = doc.createElement('button'); b.type = 'button'; b.className = 'secundario';
    b.textContent = texto; b.onclick = () => abrirPerfil(id); lista.append(b);
  }
  const recentes = painel('Avaliações recentes');
  const alunosRecentes = painel('Avaliados com atividade recente');
  const agenda = painel('Reavaliações programadas');
  const alertas = painel('Equipamentos que requerem atenção', 'dashboard-alertas');
  if (!aberto) {
    for (const lista of [recentes, alunosRecentes, agenda, alertas]) mensagem(lista, 'Abra o cadastro em Configurações › Dados e segurança.');
    return;
  }
  if (!ordenadas.length) mensagem(recentes, 'Nenhuma sessão concluída.');
  for (const s of ordenadas.slice(0,5)) atalho(recentes, `${s.data} · ${nomes.get(s.avaliadoId)}`, s.avaliadoId);
  const idsRecentes=[...new Set(ordenadas.map(s=>s.avaliadoId))];
  if(!idsRecentes.length)mensagem(alunosRecentes,'Nenhum avaliado com sessão concluída.');
  for(const id of idsRecentes.slice(0,5))atalho(alunosRecentes,nomes.get(id)||'Avaliado',id);
  if (!programadas.length) mensagem(agenda, 'Nenhuma data programada na última sessão vigente.');
  for (const s of programadas.slice(0,10)) atalho(agenda, `${s.campos.proximaReavaliacao} · ${nomes.get(s.avaliadoId)}${s.campos.proximaReavaliacao < hoje ? ' · Data prevista já passou' : ''}`, s.avaliadoId);
  const pendentes = cadastro.equipamentos().filter(e => situacao(e, hoje) !== 'Documentação registrada — não homologado');
  mensagem(alertas, pendentes.length ? `${pendentes.length} equipamentos com documentação, validade ou segurança pendente.` : 'Nenhum alerta documental no catálogo atual. Isso não comprova homologação física.');
  for (const e of pendentes.slice(0,5)) mensagem(alertas, `${e.nome} · ${situacao(e, hoje)}`);
}
/** Exibe contagem real de sessões vigentes nos últimos sete dias civis, sem projeções.
 * @param {Document} doc @param {string[]} datas
 */
function atividadeSemanal(doc,datas){
  const dias=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return hojeCivil(d);});
  const porDia=new Map(dias.map(d=>[d,0]));for(const d of datas)if(porDia.has(d))porDia.set(d,(porDia.get(d)||0)+1);
  const valores=[...porDia.values()],total=valores.reduce((a,b)=>a+b,0),max=Math.max(1,...valores);
  const caixa=doc.createElement('div');caixa.className='card dashboard-semana';
  const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 112 24');svg.setAttribute('role','img');svg.setAttribute('aria-label',dias.map((d,i)=>d+': '+valores[i]).join('; '));
  valores.forEach((v,i)=>{const barra=doc.createElementNS(ns,'rect'),h=v?Math.max(3,22*v/max):2;barra.setAttribute('x',String(i*16+2));barra.setAttribute('y',String(24-h));barra.setAttribute('width','11');barra.setAttribute('height',String(h));barra.setAttribute('rx','2');barra.setAttribute('fill','currentColor');if(!v)barra.setAttribute('opacity','.3');svg.append(barra);});
  const legenda=doc.createElement('span');legenda.textContent=total+' '+(total===1?'avaliação':'avaliações')+' nos últimos 7 dias';caixa.append(legenda,svg);return caixa;
}
module.exports = { montarDashboard,prioridadeInicio,posicaoRascunho };
