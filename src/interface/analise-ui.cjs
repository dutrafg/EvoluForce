// @ts-check
'use strict';
const {baixarLocal}=require('./download-local.cjs');
const {linhas,series,resumir,descreverOrigem}=require('../longitudinal/motor.cjs');
const {chaveSerie,filtrarSeries,compararListas,periodoValido}=require('../longitudinal/consulta.cjs');
const {contarNomes}=require('./avaliados/lista.cjs');
const {amostra,tendencia}=require('../longitudinal/apresentacao.cjs');
const {montar,formatar}=require('../relatorios/conteudo.cjs');
const {gerar}=require('../relatorios/pdf.cjs');
const {padrao}=require('../relatorios/preferencias.cjs');
const {exigirElemento}=require('./dom.cjs');
const {criarSelecaoAnalise}=require('./selecao-analise.cjs');
const GRUPOS=['Dados e objetivos','Composição corporal','Antropometria','Força muscular','Preensão palmar','Simetria','Mobilidade e funcional','Senior Fitness Test','Teste de Cooper','Mapas e questionários'];

/** Cria uma instância de análise para um contêiner permanente. Cada tela possui
 * filtros e ouvintes próprios; o motor científico e o gerador de PDF são únicos.
 * @param {Document} doc
 * @param {ReturnType<import('./avaliados-ui.cjs').iniciarAvaliados>} cadastro
 * @param {HTMLElement} raiz
 * @param {string} rota
 * @param {boolean} modoPerfil
 * @param {boolean} soRelatorio
 * @param {(id:string)=>void} aoSelecionar
 */
function criarAnalise(doc,cadastro,raiz,rota,modoPerfil=false,soRelatorio=false,aoSelecionar=()=>{}){
  let aluno='',parecer='',contextoParecer='',modoAluno=false;
  function btn(/** @type {string} */ nome,/** @type {()=>void} */ acao){
    const b=doc.createElement('button');b.type='button';b.className='secundario';b.textContent=nome;b.onclick=acao;return b;
  }
  function opcao(/** @type {HTMLSelectElement} */ s,/** @type {string} */ valor,/** @type {string} */ nome){s.append(new Option(nome,valor));}
  /** Cria um campo rotulado e informa alterações ao controlador. */
  function entrada(/** @type {HTMLElement} */ pai,/** @type {string} */ nome,/** @type {string} */ tipo,/** @type {string} */ valor,/** @type {(v:string)=>void} */ mudar){
    const l=doc.createElement('label'),i=doc.createElement('input');i.type=tipo;i.value=valor;i.setAttribute('aria-label',nome);i.onchange=()=>mudar(i.value);l.append(nome,i);pai.append(l);return i;
  }
  function baixar(/** @type {Uint8Array} */ bytes,/** @type {string} */ nome){
    baixarLocal(doc,new Blob([new Uint8Array(bytes)],{type:'application/pdf'}),nome);
  }
  let grupoVisivel='',paginaHistorico=0,tipoRelatorio='periodo',buscaIndicador='',recorrentes=false,filtroComparacao='';
  let inicio='',fim='',sessaoA='',sessaoB='',indicadorSelecionado='',grupos=[...GRUPOS],sessaoRelatorio='';
  /** @type {Set<string>|null} */ let indicadoresRelatorio=null;
  /** Renderiza apenas dados do aluno selecionado e preserva as datas escolhidas. */
  function renderizar(){
    raiz.replaceChildren();
    const label=doc.createElement('label'),alunos=doc.createElement('select');alunos.setAttribute('aria-label','Avaliado');label.append('Avaliado',alunos);raiz.append(label);
    opcao(alunos,'','Selecione um avaliado');
    const todos=cadastro.listar(),ativos=todos.filter(p=>!modoPerfil||p.id===aluno),nomes=contarNomes(todos);
    for(const p of ativos)opcao(alunos,p.id,p.perfil.nome+(p.arquivado?' · Arquivado':'')+((nomes.get(p.perfil.nome)||0)>1?' · Ficha '+p.id.slice(-6).toUpperCase():''));
    alunos.value=aluno;alunos.disabled=modoPerfil;label.hidden=modoPerfil;
    alunos.onchange=()=>{if(modoPerfil)return;selecionar(alunos.value);aoSelecionar(aluno);};
    if(!aluno||!cadastro.listar().some(p=>p.id===aluno)){
      const p=doc.createElement('p');p.textContent=cadastro.aberta()?'Selecione um avaliado cadastrado para consultar o histórico.':'Abra o cadastro em Configurações › Dados e segurança.';raiz.append(p);
      if(!cadastro.aberta()){const a=doc.createElement('a');a.href='#configuracoes';a.className='botao secundario';a.textContent='Abrir dados e segurança';a.onclick=()=>{const b=doc.querySelector('.config-navegacao [aria-controls="config-secao-2"]');if(b instanceof HTMLButtonElement)b.click();};raiz.append(a);}
      else if(!ativos.length){const a=doc.createElement('a');a.href='#avaliados';a.className='botao secundario';a.textContent='Cadastrar avaliado';raiz.append(a);}
      return;
    }
    const filtros=doc.createElement('fieldset');filtros.className='analise-filtros';const leg=doc.createElement('legend');leg.textContent='Período';filtros.append(leg);raiz.append(filtros);
    entrada(filtros,'De','date',inicio,v=>{inicio=v;renderizar();});
    entrada(filtros,'Até','date',fim,v=>{fim=v;renderizar();});
    for(const dias of [30,60,90,120,180,365])filtros.append(btn(dias+' dias',()=>{
      const hoje=new Date();fim=[hoje.getFullYear(),String(hoje.getMonth()+1).padStart(2,'0'),String(hoje.getDate()).padStart(2,'0')].join('-');
      const d=new Date(hoje);d.setDate(d.getDate()-dias+1);inicio=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');renderizar();
    }));
    filtros.append(btn('Histórico completo',()=>{inicio='';fim='';renderizar();}));
    if(!periodoValido(inicio,fim)){const erro=doc.createElement('p');erro.setAttribute('role','status');erro.className='pendencias-coleta';erro.textContent='A data inicial deve ser anterior ou igual à final.';raiz.append(erro);return;}
    const dados=linhas(aluno,cadastro.sessoes(aluno),cadastro.historico(aluno),inicio,fim,cadastro.listar().find(p=>p.id===aluno)?.perfil.nascimento||'');
    const aviso=doc.createElement('p');aviso.textContent=dados.length+' registros vigentes no período. Métodos e equipamentos são separados.';raiz.append(aviso);
    if(!dados.length){const p=doc.createElement('p');p.className='analise-vazio';p.textContent=soRelatorio?'Registre uma avaliação para emitir o relatório.':'Nenhum registro vigente neste período. Altere as datas ou registre uma avaliação.';raiz.append(p);return;}
    if(!soRelatorio){
    const visao=btn(modoAluno?'Voltar à análise profissional':'Visualização resumida do aluno',()=>{modoAluno=!modoAluno;renderizar();});visao.setAttribute('aria-pressed',String(modoAluno));raiz.append(visao);
    if(modoAluno){
      const recente=dados.at(-1);if(!recente)return;
      const titulo=doc.createElement('h3');titulo.textContent='Resultados da última sessão do período · '+recente.data;raiz.append(titulo);
      const nota=doc.createElement('p');nota.textContent='Modo de apresentação, não é uma conta separada nem controla permissões. Exibe somente resultados numéricos.';raiz.append(nota);
      const lista=doc.createElement('ul');for(const i of recente.indicadores){const item=doc.createElement('li');item.textContent=i.nome+' · '+formatar(i.valor)+' '+i.unidade;lista.append(item);}raiz.append(lista);return;
    }

    if(rota==='evolucao'){
      const escolher=(/** @type {string} */ nome,/** @type {string} */ valor,/** @type {(v:string)=>void} */ mudar)=>{
        const l=doc.createElement('label'),s=doc.createElement('select');s.setAttribute('aria-label',nome);l.append(nome,s);opcao(s,'','Selecione');for(const d of dados)opcao(s,d.id,d.data+' · '+d.id.slice(-6));s.value=valor;s.onchange=()=>{mudar(s.value);renderizar();};raiz.append(l);
      };
      if(!dados.some(d=>d.id===sessaoA))sessaoA=dados[0].id;
      if(!dados.some(d=>d.id===sessaoB))sessaoB=dados.at(-1)?.id||'';
      escolher('Sessão inicial',sessaoA,v=>{sessaoA=v;});escolher('Sessão atual',sessaoB,v=>{sessaoB=v;});
      const a=dados.find(d=>d.id===sessaoA),b=dados.find(d=>d.id===sessaoB);
      if(a&&b&&a.id!==b.id&&a.data<=b.data){
        const comparacoes=compararListas(a.indicadores,b.indicadores);
        const resumo=doc.createElement('p');resumo.className='analise-resumo';resumo.textContent=comparacoes.filter(r=>r.situacao==='comparavel').length+' comparáveis · '+comparacoes.filter(r=>r.situacao!=='comparavel').length+' sem comparação segura';raiz.append(resumo);
        const filtro=doc.createElement('select'),rotulo=doc.createElement('label');filtro.setAttribute('aria-label','Filtrar comparativo');rotulo.append('Filtrar comparativo',filtro);for(const [v,n] of [['','Todos'],['comparavel','Comparáveis'],['ausente','Medida ausente'],['incompativel','Origem incompatível'],['ambiguo','Registros ambíguos']])opcao(filtro,v,n);filtro.value=filtroComparacao;filtro.onchange=()=>{filtroComparacao=filtro.value;renderizar();};raiz.append(rotulo);
        const lista=doc.createElement('section');lista.className='comparacoes-lista';
        for(const r of comparacoes.filter(r=>!filtroComparacao||r.situacao===filtroComparacao)){
          const item=doc.createElement('article'),h=doc.createElement('h4'),meta=doc.createElement('small'),valores=doc.createElement('p'),nota=doc.createElement('p');h.textContent=r.indicador.nome;meta.textContent=descreverOrigem(r.indicador.origem);valores.textContent=(r.inicial?formatar(r.inicial.valor):'—')+' → '+(r.atual?formatar(r.atual.valor):'—')+' '+r.indicador.unidade;
          nota.textContent=r.resultado?'Diferença '+formatar(r.resultado.delta)+' '+r.resultado.unidade+(r.resultado.relativo===null?'':' · '+formatar(r.resultado.relativo)+'%'):r.situacao==='ambiguo'?'Registros ambíguos: comparação indisponível.':r.situacao==='ausente'?'Sem medida compatível na outra sessão.':'Origem ou protocolo não comparável.';
          item.append(h,meta,valores,nota);lista.append(item);
        }if(!lista.childElementCount){const p=doc.createElement('p');p.textContent='Nenhum indicador corresponde a este filtro.';lista.append(p);}raiz.append(lista);
      }else{const p=doc.createElement('p');p.textContent='Selecione duas sessões distintas em ordem cronológica.';raiz.append(p);}
    }else{
      const resumo=doc.createElement('p');resumo.className='analise-resumo';resumo.textContent=dados.length+' registros vigentes · '+new Set(dados.map(d=>d.data)).size+' datas distintas no período.';raiz.append(resumo);
    }
    }
    const todosGrupos=series(dados);
    const areas=GRUPOS.filter(g=>todosGrupos.some(s=>s.indicador.grupo===g)||g==='Dados e objetivos'||g==='Mapas e questionários'&&dados.some(d=>d.contexto?.marcas.length||d.contexto?.postura.length||d.contexto?.questionarios.length));
    if(grupoVisivel&&!areas.includes(grupoVisivel)){grupoVisivel='';indicadorSelecionado='';paginaHistorico=0;}
    const nomeArea=(/** @type {string} */ g)=>({'Dados e objetivos':'Dados e observações','Força muscular':'Força Membros inferiores','Preensão palmar':'Força Membros superiores','Mapas e questionários':'Mapa corporal e postura'}[g]||g);
    if(!soRelatorio){
    const abas=doc.createElement('fieldset'),tituloAbas=doc.createElement('legend');tituloAbas.textContent='Área de análise';abas.append(tituloAbas);
    for(const grupo of ['',...areas]){const b=btn(nomeArea(grupo)||'Resumo',()=>{grupoVisivel=grupo;indicadorSelecionado='';paginaHistorico=0;renderizar();});b.setAttribute('aria-pressed',String(grupoVisivel===grupo));abas.append(b);}raiz.append(abas);
    // Aplicação explícita do filtro: sair do campo com Tab não reconstrói a tela.
    const buscaForm=doc.createElement('form');buscaForm.className='filtro-indicador';
    const busca=entrada(buscaForm,'Buscar indicador','search',buscaIndicador,()=>{});busca.maxLength=100;
    const aplicarBusca=doc.createElement('button');aplicarBusca.type='submit';aplicarBusca.className='secundario';aplicarBusca.textContent='Filtrar indicadores';buscaForm.append(aplicarBusca);
    buscaForm.addEventListener('submit',ev=>{ev.preventDefault();buscaIndicador=busca.value;paginaHistorico=0;renderizar();const b=raiz.querySelector('.filtro-indicador button');if(b instanceof HTMLElement)b.focus();});raiz.append(buscaForm);
    const filtrar=doc.createElement('label'),check=doc.createElement('input');filtrar.className='campo-opcao';check.type='checkbox';check.checked=recorrentes;check.onchange=()=>{recorrentes=check.checked;paginaHistorico=0;renderizar();};filtrar.append(check,'Somente séries comparáveis em duas ou mais datas');raiz.append(filtrar);
    const gruposDados=filtrarSeries(todosGrupos,grupoVisivel,buscaIndicador,recorrentes),l=doc.createElement('label'),s=doc.createElement('select');
    if(grupoVisivel==='Mapas e questionários'||grupoVisivel==='Dados e objetivos')for(const linha of dados){
      const detalhes=doc.createElement('details'),tit=doc.createElement('summary');tit.textContent=linha.data;detalhes.append(tit);
      const c=linha.contexto;
      const notas=grupoVisivel==='Dados e objetivos'?Object.entries(linha.dados||{}).map(([k,v])=>((/** @type {Record<string,string>} */ ({peso:'Peso',estatura:'Estatura',idade:'Idade',avaliador:'Avaliador',estabelecimento:'Estabelecimento',objetivo:'Objetivo anterior',objetivosSecundarios:'Objetivos anteriores',limitacoes:'Limitações',observacao:'Observações anteriores',relatoProfissional:'Observações do profissional',proximaReavaliacao:'Próxima reavaliação'}))[k]||k)+' · '+v):[...(c?.marcas||[]).map(m=>[m.regiao,m.vista,m.lado,m.tipo,m.intensidade,m.observacao].filter(Boolean).join(' · ')),...(c?.postura||[]).map(m=>Object.values(m).filter(Boolean).join(' · ')),...(c?.questionarios||[]).flatMap(q=>[q.titulo+' (personalizado)',...q.respostas.map(r=>r.pergunta+' · '+r.valor)])];
      for(const nota of notas){const p=doc.createElement('p');p.textContent=nota;detalhes.append(p);}if(notas.length)raiz.append(detalhes);
    }
    if(!gruposDados.length){const p=doc.createElement('p');p.textContent='Nenhum indicador numérico nesta área.';raiz.append(p);}

    s.disabled=!gruposDados.length;s.setAttribute('aria-label','Indicador');l.append('Indicador',s);raiz.append(l);
    gruposDados.forEach(g=>opcao(s,chaveSerie(g),g.indicador.grupo+' · '+g.indicador.nome+' · '+descreverOrigem(g.indicador.origem)));
    if(gruposDados.some(g=>chaveSerie(g)===indicadorSelecionado))s.value=indicadorSelecionado;
    else indicadorSelecionado=s.value;
    s.onchange=()=>{indicadorSelecionado=s.value;paginaHistorico=0;renderizar();};
    const g=gruposDados.find(g=>chaveSerie(g)===s.value);
    if(g){
      const r=resumir(g.pontos.map(p=>p.valor));
      const cobertura=doc.createElement('p');cobertura.className='analise-resumo';cobertura.textContent=g.pontos.length+' de '+dados.length+' registros no período · '+new Set(g.pontos.map(p=>p.data)).size+' datas distintas. Valores ausentes não são zeros.';raiz.append(cobertura);
      const p=doc.createElement('p');p.textContent=g.indicador.unidade+' · '+(r?'Média '+formatar(r.media)+' · Mediana '+formatar(r.mediana)+' · Mínimo '+formatar(r.min)+' · Máximo '+formatar(r.max)+' · Amplitude '+formatar(r.amplitude)+' · Desvio amostral '+formatar(r.desvio):'Sem dados');raiz.append(p);
      // Estrutura semântica e contêiner rolável mantêm o histórico legível em telas pequenas.
      const moldura=doc.createElement('div');moldura.className='tabela-rolavel';moldura.tabIndex=0;moldura.setAttribute('role','region');moldura.setAttribute('aria-label','Histórico rolável do indicador');
      const tabela=doc.createElement('table'),cab=doc.createElement('caption');cab.textContent='Histórico do indicador';tabela.append(cab);
      const tr=doc.createElement('tr');for(const t of ['Data','Resultado']){const th=doc.createElement('th');th.scope='col';th.textContent=t;tr.append(th);}const cabecalho=doc.createElement('thead');cabecalho.append(tr);tabela.append(cabecalho);
      const corpo=doc.createElement('tbody');tabela.append(corpo);
      paginaHistorico=Math.min(paginaHistorico,Math.max(0,Math.ceil(g.pontos.length/50)-1));
      for(const ponto of g.pontos.slice(paginaHistorico*50,(paginaHistorico+1)*50)){const linha=doc.createElement('tr');for(const t of [ponto.data,formatar(ponto.valor)+' '+g.indicador.unidade]){const td=doc.createElement('td');td.textContent=t;linha.append(td);}corpo.append(linha);}moldura.append(tabela);raiz.append(moldura);
      if(g.pontos.length>50){const nav=doc.createElement('div'),anterior=btn('Página anterior',()=>{paginaHistorico--;renderizar();}),proxima=btn('Próxima página',()=>{paginaHistorico++;renderizar();});anterior.disabled=paginaHistorico===0;proxima.disabled=(paginaHistorico+1)*50>=g.pontos.length;nav.append(anterior,doc.createTextNode(' '+(paginaHistorico+1)+' / '+Math.ceil(g.pontos.length/50)+' '),proxima);raiz.append(nav);}
      if(g.indicador.comparavel){
        const tend=tendencia(g.pontos);if(tend){const p=doc.createElement('p');p.textContent=tend.descricao+' · '+formatar(tend.delta)+' '+(g.indicador.unidade==='%'?'p.p.':g.indicador.unidade);raiz.append(p);}

        const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 500 100');svg.setAttribute('role','img');svg.setAttribute('aria-label','Pontos do histórico, detalhados na tabela');svg.setAttribute('class','grafico-historico');
        const pontos=amostra(g.pontos),vals=pontos.map(p=>p.valor),min=Math.min(...vals),max=Math.max(...vals);
        const t0=Date.parse(pontos[0].data),t1=Date.parse(pontos.at(-1)?.data||'');
        const coords=pontos.map((p,i)=>[12+(t1>t0?(Date.parse(p.data)-t0)/(t1-t0):i/Math.max(1,pontos.length-1))*476,88-(max===min?0.5:(p.valor-min)/(max-min))*76]);
        if(coords.length>1){const linha=doc.createElementNS(svg.namespaceURI,'polyline');linha.setAttribute('points',coords.map(c=>c.join(',')).join(' '));linha.setAttribute('class','grafico-linha');svg.append(linha);}
        // Linhas de referência são apenas guias visuais, não limites clínicos.
        for(const y of [12,50,88]){const guia=doc.createElementNS(svg.namespaceURI,'line');guia.setAttribute('x1','12');guia.setAttribute('x2','488');guia.setAttribute('y1',String(y));guia.setAttribute('y2',String(y));guia.setAttribute('class','grafico-guia');svg.prepend(guia);}
        coords.forEach(([x,y],i)=>{const c=doc.createElementNS(svg.namespaceURI,'circle');c.setAttribute('cx',String(x));c.setAttribute('cy',String(y));c.setAttribute('r','3');c.setAttribute('class',i===coords.length-1?'grafico-ponto grafico-ultimo':'grafico-ponto');svg.append(c);});
        const figura=doc.createElement('figure');figura.className='grafico-card';
        const legenda=doc.createElement('figcaption');legenda.textContent='Histórico · '+g.indicador.nome;
        const extremos=doc.createElement('div');extremos.className='grafico-extremos';
        for(const [nome,valor] of [['Primeiro',pontos[0].valor],['Último',pontos[pontos.length-1].valor]]){const item=doc.createElement('span');item.textContent=nome+' · '+formatar(Number(valor))+' '+g.indicador.unidade;extremos.append(item);}
        figura.append(legenda,svg,extremos);raiz.append(figura);
        if(pontos.length<g.pontos.length){const p=doc.createElement('p');p.textContent='Gráfico amostrado para visualização; cálculos e tabela usam todos os registros.';raiz.append(p);}
      }
    }
    }
    // No perfil, a emissão fica em uma aba própria, sem montar Estatística.
    if(modoPerfil&&!soRelatorio)return;
    const rel=doc.createElement('fieldset'),t=doc.createElement('legend');rel.className='analise-relatorio';t.textContent='Relatório PDF';rel.append(t);raiz.append(rel);
    const chave=aluno+'|'+rota;if(contextoParecer!==chave){parecer='';contextoParecer=chave;}
    const pl=doc.createElement('label'),pa=doc.createElement('textarea');pa.maxLength=3000;pa.value=parecer;pa.oninput=()=>{parecer=pa.value;};pl.append('Parecer técnico opcional',pa);rel.append(pl);
    for(const grupo of areas){const l=doc.createElement('label'),c=doc.createElement('input');l.classList.add('campo-opcao');c.type='checkbox';c.checked=grupos.includes(grupo);c.onchange=()=>{grupos=c.checked?[...grupos,grupo]:grupos.filter(g=>g!==grupo);};l.append(c,nomeArea(grupo));rel.append(l);}
    const tipo=doc.createElement('select'),tl=doc.createElement('label');tipo.setAttribute('aria-label','Tipo de relatório');tl.append('Tipo de relatório',tipo);for(const [v,n] of [['periodo','Período selecionado'],['individual','Sessão atual'],['comparativo','Comparativo'],['forca','Força muscular'],['funcional','Funcional']])opcao(tipo,v,n);tipo.value=tipoRelatorio;tipo.onchange=()=>{tipoRelatorio=tipo.value;};rel.append(tl);
    const sessaoPdf=doc.createElement('select'),sl=doc.createElement('label');sessaoPdf.setAttribute('aria-label','Sessão para relatório individual');sl.append('Sessão para relatório individual',sessaoPdf);
    for(const d of dados)opcao(sessaoPdf,d.id,d.data+' · '+d.id.slice(-6));
    if(sessaoRelatorio&&dados.some(d=>d.id===sessaoRelatorio))sessaoPdf.value=sessaoRelatorio;
    else sessaoRelatorio=sessaoPdf.value;
    sessaoPdf.onchange=()=>{sessaoRelatorio=sessaoPdf.value;};rel.append(sl);
    const detalhes=doc.createElement('details'),titulo=doc.createElement('summary');titulo.textContent='Selecionar indicadores do PDF';detalhes.append(titulo);rel.append(detalhes);
    for(const g of todosGrupos){
      const l=doc.createElement('label'),c=doc.createElement('input');l.classList.add('campo-opcao');c.type='checkbox';c.checked=indicadoresRelatorio===null||indicadoresRelatorio.has(g.indicador.chave);
      c.onchange=()=>{if(indicadoresRelatorio===null)indicadoresRelatorio=new Set(todosGrupos.map(x=>x.indicador.chave));
        if(c.checked)indicadoresRelatorio.add(g.indicador.chave);else indicadoresRelatorio.delete(g.indicador.chave);};
      l.append(c,g.indicador.nome+' · '+descreverOrigem(g.indicador.origem));detalhes.append(l);
    }
    rel.append(btn('Gerar PDF',()=>{
      const p=cadastro.listar().find(x=>x.id===aluno),selecionados=tipo.value==='individual'?dados.filter(d=>d.id===sessaoRelatorio):tipo.value==='comparativo'?(rota==='evolucao'?[sessaoA,sessaoB].flatMap(id=>dados.filter(d=>d.id===id)):[dados[0],dados[dados.length-1]].filter((d,i,a)=>a.findIndex(x=>x.id===d.id)===i)):dados;
      if(!p)return;
      if(!grupos.length){const aviso=doc.createElement('p');aviso.textContent='Selecione pelo menos uma seção.';rel.append(aviso);return;}
      const filtrados=selecionados.map(d=>({...d,indicadores:indicadoresRelatorio===null?d.indicadores:d.indicadores.filter(i=>indicadoresRelatorio?.has(i.chave))}));
      if(!selecionados.length||(tipo.value==='comparativo'&&(selecionados.length!==2||sessaoA===sessaoB&&rota==='evolucao'||(rota==='evolucao'&&(dados.find(d=>d.id===sessaoA)?.data||'')>(dados.find(d=>d.id===sessaoB)?.data||''))))){
        const aviso=doc.createElement('p');aviso.textContent='Selecione dois registros distintos em ordem cronológica para o comparativo.';rel.append(aviso);return;
      }
      const secoes=tipo.value==='forca'?grupos.filter(g=>['Força muscular','Preensão palmar','Simetria'].includes(g)):tipo.value==='funcional'?grupos.filter(g=>['Mobilidade e funcional','Senior Fitness Test','Teste de Cooper'].includes(g)):grupos;
      if(!secoes.length){const aviso=doc.createElement('p');aviso.textContent='Selecione seções compatíveis com o tipo de relatório.';rel.append(aviso);return;}
      const conteudo=montar(filtrados,p.perfil.nome,parecer,secoes,/** @type {'periodo'|'individual'|'comparativo'} */(['forca','funcional'].includes(tipo.value)?'periodo':tipo.value));
      if(tipo.value==='forca')conteudo.titulo='Relatório de força muscular';if(tipo.value==='funcional')conteudo.titulo='Relatório funcional';
      baixar(gerar(conteudo,cadastro.preferenciasRelatorio()||padrao()),'EvoluForce-relatorio.pdf');
    }));
  }
  /** Reinicia somente esta instância ao trocar a identidade do avaliado. @param {string} id */
  function selecionar(id){
    if(aluno!==id){
      aluno=id;modoAluno=false;parecer='';contextoParecer='';inicio='';fim='';
      sessaoA='';sessaoB='';indicadorSelecionado='';sessaoRelatorio='';
      indicadoresRelatorio=null;grupoVisivel='';paginaHistorico=0;tipoRelatorio='periodo';buscaIndicador='';recorrentes=false;filtroComparacao='';grupos=[...GRUPOS];
    }
    renderizar();
  }
  /** Remove dados e controles antigos quando o cofre deixa de estar disponível. */
  function limpar(){
    aluno='';modoAluno=false;parecer='';contextoParecer='';inicio='';fim='';sessaoA='';sessaoB='';
    indicadorSelecionado='';sessaoRelatorio='';indicadoresRelatorio=null;grupoVisivel='';paginaHistorico=0;buscaIndicador='';recorrentes=false;filtroComparacao='';
    tipoRelatorio='periodo';grupos=[...GRUPOS];raiz.replaceChildren();
  }
  return {selecionar,limpar};
}

/** Coordena os destinos independentes e os contêineres descartáveis do perfil.
 * Uma seleção global nunca altera o aluno de uma ficha aberta. O WeakMap não
 * retém fichas removidas do DOM nem exige devolver elementos a outro painel.
 * @param {Document} doc
 * @param {ReturnType<import('./avaliados-ui.cjs').iniciarAvaliados>} cadastro
 */
function iniciarAnalise(doc,cadastro){
  const selecao=criarSelecaoAnalise();
  const globais=new Map(['evolucao','estatistica'].map(tipo=>[
    tipo,criarAnalise(doc,cadastro,exigirElemento(doc,'analise-'+tipo,HTMLElement),tipo,false,false,selecao.selecionar)
  ]));
  /** @type {WeakMap<HTMLElement,ReturnType<typeof criarAnalise>>} */
  let perfis=new WeakMap();
  /** Renderiza exclusivamente no destino recebido. @param {string} id @param {string} tipo @param {HTMLElement} raiz */
  function exibirNoPerfil(id,tipo,raiz){
    if(!['evolucao','estatistica','relatorios'].includes(tipo))throw Error('ANALISE_INVALIDA');
    selecao.sugerir(id);
    let controle=perfis.get(raiz);
    if(!controle){
      controle=criarAnalise(doc,cadastro,raiz,tipo,true,tipo==='relatorios');
      perfis.set(raiz,controle);
    }
    controle.selecionar(id);
  }
  /** Atualiza o módulo principal, sem tocar no contêiner do perfil. @param {string} destino */
  function navegar(destino){globais.get(destino)?.selecionar(selecao.consultar());}
  /** Limpa ambas as apresentações ao bloquear ou trocar a base. */
  function limpar(){
    selecao.limpar();for(const controle of globais.values())controle.limpar();
    for(const raiz of doc.querySelectorAll('[data-analise-perfil]')){
      if(raiz instanceof HTMLElement)perfis.get(raiz)?.limpar();
    }
    perfis=new WeakMap();
  }
  return {navegar,exibirNoPerfil,limpar};
}
module.exports={iniciarAnalise};
