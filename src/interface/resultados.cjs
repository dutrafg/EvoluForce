// @ts-check
'use strict';
const {estadoApp,profissional,profissionalPdf,hoje,prefixoPreferencias}=require('./contexto.cjs');
const {vazio,el,seletor,campo,botao,card,avisar,mensagem}=require('./componentes.cjs');
const {seletorPesquisa}=require('./selecao.cjs');
const {TESTES}=require('../funcional/protocolos.cjs');
const {indicadorExperimental,AVISO_EXPERIMENTAL}=require('../sessoes/liberacao.cjs');
const {INDICADORES}=require('../muscular/preensao.cjs');

const {dataBr,periodoDias,rotuloPeriodo}=require('../nucleo/usabilidade.cjs');
const {serie}=require('../longitudinal/motor.cjs');
const {cobertura,lerSerie,medida,resumoRecente,resumoAcumulado}=require('../longitudinal/leitura.cjs');
const {indicesGrafico}=require('../longitudinal/amostragem.cjs');

const {planoPeriodo,exportarPeriodo}=require('../relatorios/periodo.cjs');

const {ir}=require('./shell.cjs');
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
  const x=(/** @type {number} */ i)=>primeira===ultima?320:74+(datas[i]-primeira)/(ultima-primeira)*484;
  const y=(/** @type {number} */ v)=>max===min?110:190-(v-min)/(max-min)*140;
  const fmt=(/** @type {number} */ v)=>v.toLocaleString('pt-BR',{maximumFractionDigits:2});
  desenhar('line',{x1:74,y1:190,x2:558,y2:190,stroke:'var(--evolu-secundario)','stroke-opacity':.4});
  desenhar('text',{x:74,y:18,fill:'var(--evolu-secundario)','font-size':15},unidade);
  // Escala explícita e linhas guias, sem sugerir melhoria clínica.
  const marcas=min===max?[min]:[min,min+(max-min)/2,max];
  for(const v of marcas){desenhar('line',{x1:74,x2:558,y1:y(v),y2:y(v),stroke:'var(--evolu-secundario)','stroke-opacity':.25,'stroke-dasharray':'4 4'});desenhar('text',{x:68,y:y(v)+4,fill:'var(--evolu-secundario)','font-size':15,'text-anchor':'end'},fmt(v));}
  if(new Set(datas).size===datas.length&&pontos.length>1)desenhar('polyline',{points:indices.map(i=>x(i)+','+y(pontos[i].valor)).join(' '),fill:'none',stroke:'currentColor','stroke-width':3,'stroke-linejoin':'round','stroke-linecap':'round'});
  for(const i of indices){const p=pontos[i],no=desenhar('circle',{cx:x(i),cy:y(p.valor),r:pontos.length>1200?2:4,fill:'currentColor'});const titulo=document.createElementNS(ns,'title');titulo.textContent=p.data+' · '+fmt(p.valor)+' '+unidade;no.append(titulo);}
  if(indices.length<pontos.length)desenhar('text',{x:558,y:20,fill:'currentColor','font-size':16,'text-anchor':'end'},'Amostra visual: '+indices.length+' / '+pontos.length);
  desenhar('text',{x:74,y:215,fill:'var(--evolu-secundario)','font-size':15},dataBr(pontos[0].data));
  if(primeira!==ultima)desenhar('text',{x:558,y:215,fill:'var(--evolu-secundario)','font-size':15,'text-anchor':'end'},dataBr(pontos[pontos.length-1].data));
  return svg;
}

/** Exibe os números com nomes estáveis e hierarquia visual.
 * @param {[string,string|number][]} valores */
function metricas(valores){
  return el('dl',{class:'metricas-resultados'},...valores.map(([nome,valor])=>el('div',{class:'metrica'},el('dt',{},nome),el('dd',{},valor))));
}

/** Tabela sempre disponível, com paginação sem mover o foco nos filtros.
 * @param {{data:string,valor:number}[]} pontos @param {string} nome @param {string} unidade */
function tabelaSerie(pontos,nome,unidade){
  const corpo=el('tbody',{}),status=el('span',{class:'muted',role:'status'});
  const tabela=el('table',{class:'tabela'},el('caption',{},'Medições registradas · '+nome),
    el('thead',{},el('tr',{},el('th',{scope:'col'},'Data'),el('th',{scope:'col'},'Valor ('+unidade+')'))),corpo);
  let pagina=0;const total=Math.ceil(pontos.length/60);
  const voltar=botao('Anterior',()=>{pagina--;atualizar();}),avancar=botao('Próxima',()=>{pagina++;atualizar();});
  /** Mantém no DOM só a página atual. */
  function atualizar(){
    corpo.replaceChildren(...pontos.slice(pagina*60,(pagina+1)*60).map(p=>el('tr',{},el('td',{},dataBr(p.data)),el('td',{},p.valor.toLocaleString('pt-BR',{maximumFractionDigits:20})))));
    voltar.disabled=pagina===0;avancar.disabled=pagina===total-1;
    status.textContent='Página '+(pagina+1)+' de '+total;
  }
  atualizar();return el('div',{class:'pilha'},tabela,total>1?el('div',{class:'linha'},voltar,status,avancar):null);
}

 /** Exemplo isolado: não cria registro, não entra em estatística ou backup. */
function exemploResultados(){
  const t=TESTES[0],pontos=[{data:'2025-01-10',valor:12,origem:'exemplo'},{data:'2025-02-10',valor:15,origem:'exemplo'}];
  return card('Exemplo fictício',vazio('Veja como a evolução é exibida antes de cadastrar uma pessoa. Estes números não são seus dados.'),el('figure',{class:'figura-resultados'},grafico(pontos,t.unidade),el('figcaption',{},'12 → 15 repetições · +25% (exemplo)')),el('div',{class:'linha'},botao('Ver relatório de exemplo (PDF)',()=>baixar(exportarPeriodo(planoPeriodo('EXEMPLO FICTÍCIO','','',[{...t,pontos,semMedida:0,total:2}],false,'Profissional fictício'),{nome:'Profissional fictício',cref:'',estabelecimento:'EVOLUFORCE · EXEMPLO',contato:'',cor:'#17568c',logo:''}),'application/pdf','evoluforce-exemplo.pdf')),botao('Começar avaliação',()=>ir('selecionar-avaliado'),'primario')));
}
/** Exibe evolução, estatística e cobertura do mesmo indicador e recorte. */
function resultados(){
  const pessoas=estadoApp.repositorio.listar('avaliado').sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR')||a.id.localeCompare(b.id));
  if(!pessoas.length)return el('div',{class:'pilha'},botao('Estatística de treinamento',()=>ir('treino-estatistica')),exemploResultados());
  const indicadores=[...TESTES,...INDICADORES];
  const inicio=campo('inicio','Início','','date'),fim=campo('fim','Fim','','date');
  const sufixo=require('../nucleo/usabilidade.cjs').sufixoHomonimos(pessoas);
  const filtros=el('div',{class:'formgrade resultados-filtros'},seletorPesquisa('pessoa','Avaliado',pessoas.some(p=>p.id===estadoApp.pessoaId)?String(estadoApp.pessoaId):'',pessoas.map(p=>[p.id,p.dados.nome+' · '+dataBr(p.dados.nascimento)+sufixo(p)]),'Selecione o avaliado').elemento,
    seletor('protocolo','Indicador',indicadores[0].id,indicadores.map(t=>[t.id,t.nome])),inicio,fim);
  const saida=el('div',{class:'pilha'});
  // Preferências guardam somente IDs de indicadores, nunca pessoas ou medições.
  const chaveFavoritos=prefixoPreferencias+'indicadores-favoritos';
  const favoritos=new Set();
  try{const ids=JSON.parse(localStorage.getItem(chaveFavoritos)||'[]');if(Array.isArray(ids))for(const t of indicadores)if(ids.includes(t.id))favoritos.add(t.id);}catch{/* A consulta funciona mesmo sem localStorage. */}
  const atalhosFavoritos=el('div',{class:'linha'});
  const favorito=botao('Favoritar indicador',()=>{
    const id=/** @type {HTMLSelectElement|null} */(filtros.querySelector('select[name=protocolo]'))?.value;if(!id)return;
    if(favoritos.has(id))favoritos.delete(id);else favoritos.add(id);
    try{localStorage.setItem(chaveFavoritos,JSON.stringify([...favoritos]));}catch{/* Preferência permanece disponível na tela. */}
    renderFavoritos();
  });
  /** Sincroniza atalhos e estado do botão com o indicador atual. */
  function renderFavoritos(){
    const seletor=/** @type {HTMLSelectElement|null} */(filtros.querySelector('select[name=protocolo]'));
    const marcado=favoritos.has(seletor?.value);favorito.textContent=marcado?'Remover favorito':'Favoritar indicador';favorito.setAttribute('aria-pressed',String(marcado));
    atalhosFavoritos.replaceChildren(...indicadores.filter(t=>favoritos.has(t.id)).map(t=>botao(t.nome,()=>{if(seletor)seletor.value=t.id;atualizarSerie();})));
  }
  const abas=[['evolucao','Evolução'],['estatistica','Estatística'],['qualidade','Qualidade dos dados']];
  let aba='evolucao',consultada='',sessoes=estadoApp.repositorio.listarSessoes('');
  const botoes=abas.map(([id,nome])=>botao(nome,()=>{aba=id;atualizarSerie();}));
  /** Define o intervalo de uma vez e recalcula apenas após a alteração completa.
   * @param {string} a @param {string} b */
  function aplicarPeriodo(a,b){
    const i=inicio.querySelector('input'),f=fim.querySelector('input');
    if(i&&f){i.value=a;f.value=b;}atualizarSerie();
  }
  const atalhos=el('div',{class:'linha resultados-periodos'},...[7,30,90,180].map(d=>botao(d+' dias',()=>{const p=periodoDias(hoje(),d);aplicarPeriodo(p.inicio,p.fim);})),botao('Todo o histórico',()=>aplicarPeriodo('','')));
  /** Atualiza as visualizações sem misturar pessoas, métodos ou versões. */
  function atualizarSerie(){
    renderFavoritos();
    botoes.forEach((b,i)=>{b.setAttribute('aria-pressed',String(abas[i][0]===aba));});
    const ler=(/** @type {string} */ n)=>/** @type {HTMLInputElement|HTMLSelectElement|null} */(filtros.querySelector('[name="'+n+'"]'))?.value||'';
    const p=pessoas.find(p=>p.id===ler('pessoa')),t=indicadores.find(t=>t.id===ler('protocolo')),a=ler('inicio'),b=ler('fim');
    limparDownloads();
    if(!p||!t){saida.replaceChildren(card('Escolha o avaliado',vazio('Selecione um avaliado para consultar a evolução.')));return;}
    if(a&&b&&a>b){saida.replaceChildren(card('Período inválido',vazio('O início não pode ser posterior ao fim.')));return;}
    estadoApp.pessoaId=p.id;
    if(consultada!==p.id){consultada=p.id;sessoes=estadoApp.repositorio.listarSessoes(p.id);}
    const pontos=serie(sessoes,p.id,t.id,a,b||'9999-12-31'),r=lerSerie(pontos),c=cobertura(sessoes,pontos,p.id,a,b);
    const contexto=vazio(p.dados.nome+sufixo(p)+' · '+t.nome+' · '+rotuloPeriodo(a,b));
    const avisoExperimental=indicadorExperimental(t.id)?el('p',{class:'aviso-experimental'},AVISO_EXPERIMENTAL):null;
    const n=vazio('Observações (n): '+r.geral.n);
    const coberturaResumo=vazio(c.semMedida+' de '+c.total+' avaliações vigentes sem medição deste indicador no período.');
    const limite=pontos.length&&!r.geral.comparavel?vazio('Métodos ou equipamentos incompatíveis no período. Sem gráfico nem agregação para a série inteira.'):null;
    const f=(/** @type {number|null} */ v)=>medida(v,t.unidade);
    if(aba==='estatistica'){
      saida.replaceChildren(card('Estatística',contexto,avisoExperimental,n,metricas([['Mediana',f(r.geral.mediana)],['Média',f(r.geral.media)],['Amplitude',f(r.d.amplitude)],['Desvio-padrão amostral',f(r.d.desvio)],['Mínimo',f(r.geral.min)],['Máximo',f(r.geral.max)],['1º quartil (Q1)',f(r.d.q1)],['3º quartil (Q3)',f(r.d.q3)]]),coberturaResumo,limite,
        el('details',{class:'detalhe-resultados'},el('summary',{},'Como os números são calculados'),vazio('Quartis por interpolação linear. Desvio-padrão exige duas ou mais medições compatíveis. Ausência não vale zero e não é classificação clínica.'))));return;
    }
    if(aba==='qualidade'){
      saida.replaceChildren(card('Qualidade dos dados',contexto,avisoExperimental,metricas([['Avaliações vigentes',c.total],['Com medição',c.comMedida],['Sem medição',c.semMedida],['Rascunhos',c.rascunhos],['Conjuntos de métodos',r.d.origens]]),n,coberturaResumo,limite,
        vazio('Rascunhos, registros anulados e revisões substituídas não compõem a série. Uma avaliação sem o indicador pode simplesmente não ter aplicado esse teste.')));return;
    }
    saida.replaceChildren(card('Evolução',contexto,avisoExperimental,el('div',{class:'resumo-resultados'},el('h3',{},'Comparação mais recente'),el('p',{},resumoRecente(r,t.unidade)),r.geral.n>2?el('h3',{},'Evolução acumulada'):null,r.geral.n>2?el('p',{},resumoAcumulado(r,t.unidade)):null,n),limite,
      pontos.length===1?card('Última medição',el('p',{class:'num'},medida(pontos[0].valor,t.unidade)),vazio('Faça uma segunda avaliação para ver a evolução.')):r.geral.comparavel&&pontos.length>1?el('figure',{class:'figura-resultados'},grafico(pontos,t.unidade),el('figcaption',{class:'muted'},'Histórico em '+t.unidade+'. Datas repetidas são exibidas sem linha.')):null,
      pontos.length?tabelaSerie(pontos,t.nome,t.unidade):vazio('Nenhum resultado disponível.'),
      pontos.length?el('div',{class:'linha'},botao('PDF do período',async()=>{try{const doc=planoPeriodo(p.dados.nome,a,b,[{...t,pontos,...c}],false,profissional(),{id:p.id,nascimento:p.dados.nascimento});await baixar(exportarPeriodo(doc,profissionalPdf()),'application/pdf','evolucao-periodo.pdf');}catch(e){avisar(mensagem(e),true);}},'primario')):null));
  }
  filtros.addEventListener('change',atualizarSerie);atualizarSerie();
  return el('div',{class:'resultados-layout'},card('Filtros',botao('Estatística de treinamento',()=>ir('treino-estatistica')),filtros,atalhos,botao('Exportar relatórios',()=>ir('relatorios')),el('details',{},el('summary',{},'Indicadores favoritos'),favorito,atalhosFavoritos)),el('div',{class:'pilha'},el('div',{class:'filtro-ajustes abas-resultados',role:'group','aria-label':'Visualização dos resultados'},...botoes),saida));
}
module.exports={grafico,resultados,exemploResultados};
