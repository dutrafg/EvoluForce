// @ts-check
'use strict';
const {estadoApp,profissional,profissionalPdf,hoje}=require('./contexto.cjs');
const {vazio,el,seletor,campo,botao,card}=require('./componentes.cjs');
const {seletorPesquisa}=require('./selecao.cjs');
const {TESTES}=require('../funcional/protocolos.cjs');
const {INDICADORES}=require('../muscular/preensao.cjs');

const {dataBr,periodoDias,dispersao}=require('../nucleo/usabilidade.cjs');
const {serie,analisar,sessoesAtivas}=require('../longitudinal/motor.cjs');
const {indicesGrafico}=require('../longitudinal/amostragem.cjs');

const {relatorioPeriodo,gerarPdf}=require('../relatorios/pdf.cjs');

const {baixar,limparDownloads}=require('./arquivos.cjs');

/** Gráfico de série compatível, com escala sobre todos os pontos.
 * @param {{data:string,valor:number}[]} pontos @param {string} unidade */
function grafico(pontos,unidade){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 600 240');svg.setAttribute('role','img');svg.setAttribute('aria-label','Série temporal; valores completos na tabela abaixo.');svg.classList.add('grafico');
  /** @param {string} tag @param {Record<string,string|number>} attrs @param {string} [texto] */
  function desenhar(tag,attrs,texto){const n=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,String(v));if(texto!==undefined)n.textContent=texto;svg.append(n);return n;}
  const datas=pontos.map(p=>Date.parse(p.data));let min=Infinity,max=-Infinity,primeira=Infinity,ultima=-Infinity;
  for(let i=0;i<pontos.length;i++){min=Math.min(min,pontos[i].valor);max=Math.max(max,pontos[i].valor);primeira=Math.min(primeira,datas[i]);ultima=Math.max(ultima,datas[i]);}
  const indices=indicesGrafico(pontos);
  const x=(/** @type {number} */ i)=>primeira===ultima?320:58+(datas[i]-primeira)/(ultima-primeira)*500;
  const y=(/** @type {number} */ v)=>max===min?110:190-(v-min)/(max-min)*160;
  const fmt=(/** @type {number} */ v)=>v.toLocaleString('pt-BR',{maximumFractionDigits:2});
  desenhar('line',{x1:58,y1:190,x2:558,y2:190,stroke:'currentColor','stroke-opacity':.3});
  desenhar('text',{x:10,y:20,fill:'currentColor','font-size':12},unidade);
  // Escala explícita e linhas guias, sem sugerir melhoria clínica.
  const marcas=min===max?[min]:[min,min+(max-min)/2,max];
  for(const v of marcas){desenhar('line',{x1:58,x2:558,y1:y(v),y2:y(v),stroke:'currentColor','stroke-opacity':.18,'stroke-dasharray':'4 4'});desenhar('text',{x:52,y:y(v)+4,fill:'currentColor','font-size':12,'text-anchor':'end'},fmt(v));}
  if(new Set(datas).size===datas.length&&pontos.length>1)desenhar('polyline',{points:indices.map(i=>x(i)+','+y(pontos[i].valor)).join(' '),fill:'none',stroke:'currentColor','stroke-width':2});
  for(const i of indices){const p=pontos[i],no=desenhar('circle',{cx:x(i),cy:y(p.valor),r:pontos.length>1200?2:4,fill:'currentColor'});const titulo=document.createElementNS(ns,'title');titulo.textContent=p.data+' · '+fmt(p.valor)+' '+unidade;no.append(titulo);}
  if(indices.length<pontos.length)desenhar('text',{x:558,y:20,fill:'currentColor','font-size':11,'text-anchor':'end'},'Amostra visual: '+indices.length+' / '+pontos.length);
  desenhar('text',{x:58,y:215,fill:'currentColor','font-size':12},pontos[0].data);
  if(primeira!==ultima)desenhar('text',{x:558,y:215,fill:'currentColor','font-size':12,'text-anchor':'end'},pontos[pontos.length-1].data);
  return svg;
}

/** Resultados individuais com comparação e estatística separadas na exibição. */
function resultados(){
  const pessoas=estadoApp.repositorio.listar('avaliado').sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR')||a.id.localeCompare(b.id));
  let pessoaConsultada='',sessoes=estadoApp.repositorio.listarSessoes(null);
  if(!pessoas.length)return vazio('Cadastre um avaliado para consultar resultados.');
  const indicadores=[...TESTES,...INDICADORES];const filtros=el('div',{class:'formgrade'},seletorPesquisa('pessoa','Avaliado',pessoas.some(p=>p.id===estadoApp.pessoaId)?String(estadoApp.pessoaId):'',pessoas.map(p=>[p.id,p.dados.nome+' · '+dataBr(p.dados.nascimento)+' · '+p.id.slice(-8)]),'Selecione o avaliado').elemento,seletor('protocolo','Indicador',indicadores[0].id,indicadores.map(t=>[t.id,t.nome])),campo('inicio','Início','','date'),campo('fim','Fim','','date'));
  const saida=el('div',{class:'pilha'});let aba='evolucao';
  const abas=[['evolucao','Evolução'],['estatistica','Estatística'],['qualidade','Qualidade dos dados']];
  const botoes=abas.map(([id,nome])=>botao(nome,()=>{aba=id;atualizarSerie();}));
  const atalhos=el('div',{class:'linha'},...[30,90,180].map(d=>botao(d+' dias',()=>{const periodo=periodoDias(hoje(),d);/** @type {HTMLInputElement} */(filtros.querySelector('[name=inicio]')).value=periodo.inicio;/** @type {HTMLInputElement} */(filtros.querySelector('[name=fim]')).value=periodo.fim;atualizarSerie();})),botao('Todo o histórico',()=>{for(const n of ['inicio','fim'])/** @type {HTMLInputElement} */(filtros.querySelector('[name='+n+']')).value='';atualizarSerie();}));
  function atualizarSerie(){botoes.forEach((b,i)=>{b.setAttribute('aria-pressed',String(abas[i][0]===aba));b.classList.toggle('primario',abas[i][0]===aba);});const f=(/** @type {string} */ n)=>/** @type {HTMLInputElement|HTMLSelectElement} */(filtros.querySelector('[name="'+n+'"]'))?.value||'',t=indicadores.find(t=>t.id===f('protocolo'));if(!t)return;limparDownloads();if(!f('pessoa')){saida.replaceChildren(card('Escolha o avaliado',vazio('Selecione um avaliado para consultar a evolução.')));return;}if(pessoaConsultada!==f('pessoa')){pessoaConsultada=f('pessoa');sessoes=estadoApp.repositorio.listarSessoes(pessoaConsultada);}if(f('inicio')&&f('fim')&&f('inicio')>f('fim')){saida.replaceChildren(card('Período inválido',vazio('O início não pode ser posterior ao fim.')));return;}const p=serie(sessoes,f('pessoa'),t.id,f('inicio'),f('fim')||'9999-12-31'),a=analisar(p),fmt=(/** @type {number|null} */ v)=>v===null?'Não disponível':Number(v).toLocaleString('pt-BR',{maximumFractionDigits:2});const tabela=el('table',{class:'tabela'},el('thead',{},el('tr',{},el('th',{scope:'col'},'Data'),el('th',{scope:'col'},t.unidade)))),corpo=el('tbody',{}),paginaStatus=el('span',{class:'muted',role:'status'});tabela.append(corpo);let pag=0;const maxPag=Math.max(1,Math.ceil(p.length/60));const prev=botao('Anterior',()=>{pag=Math.max(0,pag-1);linhas();}),next=botao('Próxima',()=>{pag=Math.min(maxPag-1,pag+1);linhas();});function linhas(){corpo.replaceChildren(...p.slice(pag*60,(pag+1)*60).map(x=>el('tr',{},el('td',{},dataBr(x.data)),el('td',{},x.valor))));prev.disabled=pag===0;next.disabled=pag===maxPag-1;paginaStatus.textContent='Página '+(pag+1)+' de '+maxPag;}linhas();const v=el('div',{class:'pilha'},tabela,maxPag>1?el('div',{class:'linha'},prev,paginaStatus,next):null);
    // As estatísticas adicionais usam exatamente a mesma série validada do gráfico e do PDF.
    const d=dispersao(p),estatistica=card('Estatística',el('p',{},'Observações (n): '+a.n),el('p',{},'Média: '+fmt(a.media)+' | Mediana: '+fmt(a.mediana)+' | Mínimo: '+fmt(a.min)+' | Máximo: '+fmt(a.max)),!a.comparavel&&p.length?vazio('Métodos ou equipamentos incompatíveis: agregação indisponível.'):null);
    if(aba==='estatistica'){
      estatistica.append(el('div',{class:'grade-atalhos'},...([['1º quartil (Q1)',d.q1],['3º quartil (Q3)',d.q3],['Desvio-padrão amostral',d.desvio],['Amplitude',d.amplitude]]).map(([nome,valor])=>el('div',{class:'metrica'},el('small',{},nome),el('strong',{},fmt(/** @type {number|null} */(valor)))))),vazio('Quartis por interpolação linear. Desvio-padrão exige duas ou mais observações compatíveis. Não é classificação clínica.'));
      saida.replaceChildren(estatistica);return;
    }
    if(aba==='qualidade'){
      const registros=sessoes.filter(s=>s.dados.avaliadoId===f('pessoa')&&(!f('inicio')||s.dados.data>=f('inicio'))&&(!f('fim')||s.dados.data<=f('fim'))),vigentes=sessoesAtivas(registros);
      // Uma revisão fora do período ainda pode substituir o registro original: usa a série global para o indicador.
      const totalValidas=sessoesAtivas(sessoes).filter(s=>s.dados.avaliadoId===f('pessoa')&&(!f('inicio')||s.dados.data>=f('inicio'))&&(!f('fim')||s.dados.data<=f('fim'))).length;
      saida.replaceChildren(card('Qualidade dos dados',el('p',{},'Avaliações vigentes no período: '+totalValidas),el('p',{},'Rascunhos no período: '+registros.filter(s=>s.dados.estado==='rascunho').length),el('p',{},'Medições do indicador: '+p.length),el('p',{},'Conjuntos de métodos/equipamentos: '+d.origens),vazio(p.length===0?'Nenhuma medição válida para este indicador.':d.origens>1?'As medições pertencem a métodos incompatíveis. Comparações e agregações foram bloqueadas.':'A série tem método consistente; isso não comprova validade científica.'),vigentes.length!==totalValidas?vazio('Existem revisões que alteram a vigência de registros fora do período selecionado.'):null));return;
    }
    saida.replaceChildren(card('Evolução',el('p',{},'Diferença absoluta: '+fmt(a.diferenca)+' · Percentual: '+fmt(a.percentual)+(a.percentual===null?'':'%')),p.length>1&&a.comparavel&&a.diferenca===null?vazio('Variação indisponível: datas extremas sem ordem de medição inequívoca.'):null,a.comparavel&&p.length?grafico(p,t.unidade):null,p.length?v:vazio('Nenhum resultado disponível.'),p.length?botao('PDF do período',()=>{const pessoa=pessoas.find(x=>x.id===f('pessoa'));if(!pessoa)return;const r=relatorioPeriodo(pessoa,t,p,f('inicio'),f('fim'),profissional());baixar(gerarPdf(r.linhas,r.grafico,profissionalPdf()),'application/pdf','evolucao-periodo.pdf');},'primario'):null),estatistica);
  }
  filtros.addEventListener('input',atualizarSerie);atualizarSerie();
  return el('div',{class:'resultados-layout'},card('Filtros',filtros,atalhos),el('div',{class:'pilha'},el('div',{class:'filtro-ajustes','aria-label':'Visualização dos resultados'},...botoes),saida));
}
module.exports={grafico,resultados};
