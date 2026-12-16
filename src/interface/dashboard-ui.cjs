// @ts-check
'use strict';

const { exigirElemento } = require('./dom.cjs');
const { criarIcone } = require('./icones.cjs');
const { situacao } = require('../equipamentos/contrato.cjs');
const { hojeCivil } = require('../avaliados/contrato.cjs');

/** Renderiza indicadores e listas operacionais a partir do cadastro confirmado.
 * Não apresenta zeros como se fossem resultados quando a base não está aberta.
 * @param {Document} doc
 * @param {ReturnType<import('./avaliados-ui.cjs').iniciarAvaliados>} cadastro
 * @param {(id:string)=>void} abrirPerfil
 * @param {(id:string,rascunhoId:string)=>void} retomar
 */
function montarDashboard(doc, cadastro, abrirPerfil, retomar = () => {}) {
  const caixa = exigirElemento(doc, 'dashboard-resumo', HTMLElement);
  caixa.replaceChildren();
  const aberto = cadastro.aberta();
  const pessoas = aberto ? cadastro.listar().filter(p => !p.arquivado) : [];
  const sessoes = pessoas.flatMap(p => cadastro.sessoes(p.id));
  const superadas = new Set(sessoes.flatMap(s => s.auditoria ? [s.auditoria.anteriorId] : []));
  const vigentes = sessoes.filter(s => s.estado === 'concluida' && !superadas.has(s.id));
  const metricas = doc.createElement('div'); metricas.className = 'dashboard-kpis';
  for (const [rotulo, valor, icone] of [
    ['Avaliados ativos', pessoas.length, 'avaliados'],
    ['Avaliações vigentes', vigentes.length, 'avaliacoes'],
    ['Rascunhos', sessoes.filter(s => s.estado === 'rascunho').length, 'estatistica'],
  ]) {
    const card = doc.createElement('div'); card.className = 'card dashboard-kpi';
    const desenho = criarIcone(doc, String(icone));
    const numero = doc.createElement('strong'); numero.textContent = aberto ? String(valor) : '—';
    const titulo = doc.createElement('small'); titulo.textContent = String(rotulo);
    if (desenho) card.append(desenho);
    card.append(numero, titulo); metricas.append(card);

  }
  // Prioriza um rascunho realmente existente, pelo ID imutável da ficha.
  const rascunhos=sessoes.filter(s=>s.estado==='rascunho').reverse().sort((a,b)=>b.alteradaEm.localeCompare(a.alteradaEm)||b.data.localeCompare(a.data));
  const primeiro=rascunhos[0];
  if(primeiro){
    const contexto=doc.createElement('section');contexto.className='card dashboard-contexto';
    const titulo=doc.createElement('h2');titulo.textContent='Continuar avaliação';
    const nome=doc.createElement('p');nome.textContent=(pessoas.find(p=>p.id===primeiro.avaliadoId)?.perfil.nome||'Avaliado')+' · '+primeiro.data;
    const b=doc.createElement('button');b.type='button';b.textContent='Retomar rascunho';b.onclick=()=>retomar(primeiro.avaliadoId,primeiro.id);
    contexto.append(titulo,nome,b);caixa.append(contexto);
  }
  {
    const arquivo=cadastro.estadoArquivo();
    const card=doc.createElement('section');card.className='card dashboard-arquivo';const h=doc.createElement('h2');h.textContent='Backup e proteção dos dados';
    const p=doc.createElement('p');p.textContent=aberto?(arquivo||'Nenhuma cópia externa foi conferida nesta abertura. Exporte e verifique um backup em Dados e segurança.'):'Abra o cadastro para conferir a proteção e as cópias externas.';
    const acesso=doc.createElement('p');acesso.className='muted';acesso.textContent=!aberto?'Nenhum cadastro aberto.':cadastro.persistente()?'Cadastro cifrado neste navegador. A credencial local não impede o acesso de quem usa o mesmo perfil do navegador.':'Alterações em memória exigem arquivo de trabalho cifrado para permanecer após fechar.';
    const a=doc.createElement('a');a.className='botao secundario';a.href='#configuracoes';a.textContent=!aberto||cadastro.persistente()?'Abrir dados e segurança':'Abrir arquivo de trabalho';a.onclick=()=>cadastro.abrirPainelArquivo();card.append(h,p,acesso,a);caixa.append(card);
  }
  caixa.append(metricas);
  if(aberto)caixa.append(atividadeSemanal(doc, vigentes.map(s=>s.data)));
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
  const nomes = new Map(pessoas.map(p => [p.id, p.perfil.nome]));
  const ordenadas = [...vigentes].sort((a,b) => b.data.localeCompare(a.data) || b.alteradaEm.localeCompare(a.alteradaEm));
  if (!ordenadas.length) mensagem(recentes, 'Nenhuma sessão concluída.');
  for (const s of ordenadas.slice(0,5)) atalho(recentes, `${s.data} · ${nomes.get(s.avaliadoId)}`, s.avaliadoId);
  const idsRecentes=[...new Set(ordenadas.map(s=>s.avaliadoId))];
  if(!idsRecentes.length)mensagem(alunosRecentes,'Nenhum avaliado com sessão concluída.');
  for(const id of idsRecentes.slice(0,5))atalho(alunosRecentes,nomes.get(id)||'Avaliado',id);
  const porAluno = new Map();
  for (const s of ordenadas.slice().reverse()) porAluno.set(s.avaliadoId, s);
  const programadas = Array.from(porAluno.values()).filter(s => s.campos.proximaReavaliacao)
    .sort((a,b) => a.campos.proximaReavaliacao.localeCompare(b.campos.proximaReavaliacao));
  const hoje = hojeCivil(new Date());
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
module.exports = { montarDashboard };
