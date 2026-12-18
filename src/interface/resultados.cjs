// @ts-check
'use strict';
const {estadoApp,profissional}=require('./contexto.cjs');
const {vazio,el,seletor,campo,botao,card}=require('./componentes.cjs');
const {TESTES}=require('../funcional/protocolos.cjs');
const {INDICADORES}=require('../muscular/preensao.cjs');

const {serie,analisar}=require('../longitudinal/motor.cjs');

const {relatorioPeriodo,gerarPdf}=require('../relatorios/pdf.cjs');

const {baixar}=require('./arquivos.cjs');

/** Gráfico de série compatível, com escala sobre todos os pontos.
 * @param {{data:string,valor:number}[]} pontos @param {string} unidade */
function grafico(pontos,unidade){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 600 240');svg.setAttribute('role','img');svg.setAttribute('aria-label','Série temporal; valores completos na tabela abaixo.');svg.classList.add('grafico');
  /** @param {string} tag @param {Record<string,string|number>} attrs @param {string} [texto] */
  function desenhar(tag,attrs,texto){const n=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,String(v));if(texto!==undefined)n.textContent=texto;svg.append(n);}
  const valores=pontos.map(p=>p.valor),min=Math.min(...valores),max=Math.max(...valores),datas=pontos.map(p=>Date.parse(p.data)),primeira=Math.min(...datas),ultima=Math.max(...datas);
  const x=(/** @type {number} */ i)=>primeira===ultima?320:58+(datas[i]-primeira)/(ultima-primeira)*500;
  const y=(/** @type {number} */ v)=>max===min?110:190-(v-min)/(max-min)*160;
  const fmt=(/** @type {number} */ v)=>v.toLocaleString('pt-BR',{maximumFractionDigits:2});
  desenhar('line',{x1:58,y1:190,x2:558,y2:190,stroke:'currentColor','stroke-opacity':.3});
  desenhar('text',{x:10,y:20,fill:'currentColor','font-size':12},unidade);
  // Escala explícita e linhas guias, sem sugerir melhoria clínica.
  const marcas=min===max?[min]:[min,min+(max-min)/2,max];
  for(const v of marcas){desenhar('line',{x1:58,x2:558,y1:y(v),y2:y(v),stroke:'currentColor','stroke-opacity':.18,'stroke-dasharray':'4 4'});desenhar('text',{x:52,y:y(v)+4,fill:'currentColor','font-size':12,'text-anchor':'end'},fmt(v));}
  if(new Set(datas).size===datas.length&&pontos.length>1)desenhar('polyline',{points:pontos.map((p,i)=>x(i)+','+y(p.valor)).join(' '),fill:'none',stroke:'currentColor','stroke-width':2});
  const passo=Math.max(1,Math.ceil(pontos.length/1200));pontos.forEach((p,i)=>{if(i%passo===0||i===pontos.length-1)desenhar('circle',{cx:x(i),cy:y(p.valor),r:pontos.length>1200?2:4,fill:'currentColor'});});
  desenhar('text',{x:58,y:215,fill:'currentColor','font-size':12},pontos[0].data);
  if(primeira!==ultima)desenhar('text',{x:558,y:215,fill:'currentColor','font-size':12,'text-anchor':'end'},pontos[pontos.length-1].data);
  return svg;
}

/** Resultados individuais com comparação e estatística separadas na exibição. */
function resultados(){
  const pessoas=estadoApp.repositorio.listar('avaliado'),sessoes=estadoApp.repositorio.listar('sessao');
  if(!pessoas.length)return vazio('Cadastre um avaliado para consultar resultados.');
  const indicadores=[...TESTES,...INDICADORES];const filtros=el('div',{class:'formgrade'},seletor('pessoa','Avaliado',estadoApp.pessoaId||pessoas[0].id,pessoas.map(p=>[p.id,p.dados.nome])),seletor('protocolo','Indicador',indicadores[0].id,indicadores.map(t=>[t.id,t.nome])),campo('inicio','Início','','date'),campo('fim','Fim','','date'));
  const saida=el('div',{class:'pilha'});
  function atualizarSerie(){const f=(/** @type {string} */ n)=>/** @type {HTMLInputElement|HTMLSelectElement} */(filtros.querySelector('[name="'+n+'"]'))?.value||'',t=indicadores.find(t=>t.id===f('protocolo'));if(!t)return;const p=serie(sessoes,f('pessoa'),t.id,f('inicio'),f('fim')||'9999-12-31'),a=analisar(p),fmt=(/** @type {number|null} */ v)=>v===null?'Não disponível':Number(v).toLocaleString('pt-BR',{maximumFractionDigits:2});const tabela=el('table',{class:'tabela'},el('thead',{},el('tr',{},el('th',{scope:'col'},'Data'),el('th',{scope:'col'},t.unidade)))),corpo=el('tbody',{}),paginaStatus=el('span',{class:'muted',role:'status'});tabela.append(corpo);let pag=0;const maxPag=Math.max(1,Math.ceil(p.length/60));const prev=botao('Anterior',()=>{pag=Math.max(0,pag-1);linhas();}),next=botao('Próxima',()=>{pag=Math.min(maxPag-1,pag+1);linhas();});function linhas(){corpo.replaceChildren(...p.slice(pag*60,(pag+1)*60).map(x=>el('tr',{},el('td',{},x.data),el('td',{},x.valor))));prev.disabled=pag===0;next.disabled=pag===maxPag-1;paginaStatus.textContent='Página '+(pag+1)+' de '+maxPag;}linhas();const v=el('div',{class:'pilha'},tabela,maxPag>1?el('div',{class:'linha'},prev,paginaStatus,next):null);
    saida.replaceChildren(card('Evolução',el('p',{},'Diferença absoluta: '+fmt(a.diferenca)+' · Percentual: '+fmt(a.percentual)+(a.percentual===null?'':'%')),a.comparavel&&p.length?grafico(p,t.unidade):null,p.length?v:vazio('Nenhum resultado disponível.'),p.length?botao('PDF do período',()=>{const pessoa=pessoas.find(x=>x.id===f('pessoa'));if(!pessoa)return;const r=relatorioPeriodo(pessoa,t,p,f('inicio'),f('fim'),profissional());baixar(gerarPdf(r.linhas,r.grafico),'application/pdf','evolucao-periodo.pdf');},'primario'):null),card('Estatística',el('p',{},'Observações (n): '+a.n),el('p',{},'Média: '+fmt(a.media)+' | Mínimo: '+fmt(a.min)+' | Máximo: '+fmt(a.max)),!a.comparavel&&p.length?vazio('Métodos ou equipamentos incompatíveis: agregação indisponível.'):null));}
  filtros.addEventListener('input',atualizarSerie);atualizarSerie();
  return el('div',{class:'pilha'},card('Filtros',filtros),saida);
}
module.exports={grafico,resultados};
