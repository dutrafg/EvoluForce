// @ts-check
'use strict';
const {estadoApp,hoje,profissionalPdf}=require('./contexto.cjs');
const {el,card,campo,seletor,botao,formulario,paginado,vazio,avisar,mensagem,confirmarAcao}=require('./componentes.cjs');
const {seletorPesquisa}=require('./selecao.cjs');
const {ir}=require('./shell.cjs');
const {dataBr,sufixoHomonimos}=require('../nucleo/usabilidade.cjs');
const {GRUPOS,treino,periodo,recorte,analisar,resumo,semanas,epley,chaveExercicio,reciboImportacao,planoReversao}=require('../estatistica/motor.cjs');
const {grafico}=require('./resultados.cjs');
const {pdfTreino}=require('../estatistica/relatorio.cjs');
const {exportarTreinos,prepararTreinos}=require('../estatistica/backup.cjs');
const {baixar,limparDownloads}=require('./arquivos.cjs');
/** @param {number|null} n */
const kg=n=>n===null?'—':n.toLocaleString('pt-BR',{maximumFractionDigits:2})+' kg';
/** @param {import('../estatistica/motor.cjs').RegistroTreino} r */
const nomeEx=r=>[r.dados.exercicio,r.dados.variante,r.dados.grupo].filter(Boolean).join(' · ');
/** @param {string} titulo @param {string|number} valor */
const kpi=(titulo,valor)=>el('div',{class:'metrica'},el('dt',{},titulo),el('dd',{},valor));
/** Estatística independente das avaliações; os controles usam os mesmos componentes do Design System. */
function estatisticaTreino(){
  const repo=estadoApp.repositorio,pessoas=repo.listar('avaliado').sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR')||a.id.localeCompare(b.id)),sufixo=sufixoHomonimos(pessoas);
  if(!pessoas.length)return card('Estatística de treinamento',vazio('Cadastre um avaliado para registrar cargas de treinamento.'),botao('Cadastrar avaliado',()=>ir('avaliados'),'primario'),botao('Resultados de avaliações',()=>ir('resultados')));
  const referencia=hoje(),pessoa=seletorPesquisa('treino-pessoa','Avaliado',pessoas.some(p=>p.id===estadoApp.pessoaId)?String(estadoApp.pessoaId):'',pessoas.map(p=>[p.id,p.dados.nome+' · '+dataBr(p.dados.nascimento)+sufixo(p)]),'Selecione o avaliado').elemento;
  const grupo=seletor('treino-grupo','Grupo muscular','todos',[['todos','Todos'],...GRUPOS.map(g=>[g,g])]),p=seletor('treino-periodo','Período','mes',[['mes','Mês atual'],['6m','Últimos 6 meses'],['12m','Últimos 12 meses'],['todos','Todo o histórico'],['personalizado','Personalizado']]);
  const inicio=campo('treino-inicio','Data inicial',referencia.slice(0,7)+'-01','date'),fim=campo('treino-fim','Data final',referencia,'date');
  const filtros=el('div',{class:'formgrade'},pessoa,grupo,p,inicio,fim),saida=el('div',{class:'pilha'}),editor=el('div',{class:'pilha'});
  /** @param {string} n */
  const ler=n=>/** @type {HTMLInputElement|HTMLSelectElement|null} */(filtros.querySelector('[name="'+n+'"]'))?.value||'';
  /** @param {string} n @param {string} v */
  function definir(n,v){const c=/** @type {HTMLInputElement|HTMLSelectElement|null} */(filtros.querySelector('[name="'+n+'"]'));if(c)c.value=v;}
  /** @type {import('../estatistica/motor.cjs').RegistroTreino|null} */ let edicao=null;
  let selecionado=ler('treino-pessoa');
  const chaveOpt='evoluforce-r94-copias-treino';
  const copiaAuto=()=>{try{return localStorage.getItem(chaveOpt)==='1';}catch{return false;}};
  async function autoSnapshot(){if(copiaAuto())try{await repo.snapshotTreino();}catch{repo.avisoBackup='Cópia privada de treinamento indisponível. Exporte um backup.';}}
  /** @param {any[]} novos @param {string} id */
  async function mesclarTreinos(novos,id){
    if(ler('treino-pessoa')!==id)throw Error('Avaliado alterado. Confira novamente.');
    if(!await confirmarAcao('Importar '+novos.length+' registros novos de treinamento? Nenhum registro existente será sobrescrito.',{titulo:'Prévia da importação',confirmarTexto:'Importar'}))return false;
    await autoSnapshot();
    const recibo={id:repo.gerarId(),tipo:'treino-importacao',rev:1,excluido:false,dados:reciboImportacao({avaliadoId:id,data:referencia,itens:novos.map(x=>({id:x.id,rev:x.rev}))})};
    await repo.restaurar([repo.obter(id),...novos,recibo]);estadoApp.coletaAlterada=false;abrirEditor();render();avisar('Backup de treino importado.');return true;
  }

  async function podeDescartar(){return !estadoApp.coletaAlterada||await confirmarAcao('Descartar alterações do registro de treinamento?',{titulo:'Alterações não salvas',confirmarTexto:'Descartar',perigo:true});}
  /** @param {import('../estatistica/motor.cjs').RegistroTreino|null} [registro] */
  function abrirEditor(registro=null){
    edicao=registro;editor.replaceChildren();const pessoaAtual=pessoas.find(q=>q.id===selecionado);if(!pessoaAtual||pessoaAtual.dados.arquivado)return;
    const t=registro?.dados,opcoes=[...new Set(repo.listar('treino').filter(r=>r.dados.avaliadoId===selecionado).map(r=>String(r.dados.exercicio)))].sort();
    const exercicio=campo('exercicio','Exercício',t?.exercicio||'','text',true);exercicio.querySelector('input')?.setAttribute('list','treino-catalogo');
    const form=formulario(async v=>{
      const id=selecionado;if(!id||id!==ler('treino-pessoa'))throw Error('Escolha o avaliado novamente.');
      const dados=treino({...v,avaliadoId:id});await autoSnapshot();await repo.salvar([{id:edicao?.id||repo.gerarId(),tipo:'treino',rev:edicao?.rev||0,dados}]);estadoApp.coletaAlterada=false;abrirEditor();render();avisar('Registro de treinamento salvo.');
    },registro?'Salvar edição':'Salvar registro',campo('data','Data do treino',t?.data||referencia,'date',true),exercicio,el('datalist',{id:'treino-catalogo'},...opcoes.map(x=>el('option',{value:x}))),campo('variante','Variante (opcional)',t?.variante||''),seletor('grupo','Grupo muscular',t?.grupo||'',[['','Selecione'],...GRUPOS.map(g=>[g,g])]),campo('series','Séries',String(t?.series??''),'number',true),campo('repeticoes','Repetições',String(t?.repeticoes??''),'number',true),campo('carga','Carga externa (kg)',String(t?.carga??''),'text',true));
    form.addEventListener('input',()=>{estadoApp.coletaAlterada=true;});
    for(const [n,min,max] of [['series','1','30'],['repeticoes','1','100']]){const c=form.querySelector('[name="'+n+'"]');c?.setAttribute('min',min);c?.setAttribute('max',max);}
    form.append(botao('Cancelar',async()=>{if(estadoApp.executando||!await podeDescartar())return;estadoApp.coletaAlterada=false;abrirEditor();}));
    editor.append(card(registro?'Editar registro':'Registrar exercício',vazio('Registre séries com as mesmas repetições e carga. Para cargas diferentes, crie um registro por série. Carga 0 é válida e não representa medida de força.'),form));
  }
  /** Recalcula com o UUID e período selecionados, nunca com nomes. */
  function render(){
    limparDownloads();saida.replaceChildren();const id=ler('treino-pessoa'),q=pessoas.find(x=>x.id===id);if(!q){saida.append(vazio('Selecione um avaliado.'));return;}
    estadoApp.pessoaId=id;
    try{
      const intervalo=periodo(ler('treino-inicio'),ler('treino-fim')),g=ler('treino-grupo'),todos=/** @type {import('../estatistica/motor.cjs').RegistroTreino[]} */(repo.listar('treino')),catalogo=recorte(todos,id,'1900-01-01',referencia,g),rows=recorte(todos,id,intervalo.inicio,intervalo.fim,g),ex=analisar(rows,catalogo),r=resumo(rows,ex),w=semanas(catalogo,referencia);
      const distribuicao=card('Séries por grupo muscular',r.grupos.length?el('div',{class:'pilha'},...r.grupos.map(x=>el('div',{class:'linha linha-registro'},el('strong',{},x.grupo),el('span',{},x.series+' séries · '+kg(x.volume)),el('meter',{min:0,max:Math.max(1,...r.grupos.map(j=>j.series)),value:x.series,'aria-label':'Séries de '+x.grupo})))):vazio('Sem registros no período.'));
      const top=card('Exercícios com maior volume',...ex.filter(x=>x.registros).sort((a,b)=>b.volume-a.volume).slice(0,10).map(x=>el('div',{class:'linha linha-registro'},el('strong',{},x.nome+' '+x.variante),el('span',{},kg(x.volume)))));
      const escolha=seletor('treino-exercicio','Exercício',ex[0]?.chave||'',ex.map(x=>[x.chave,[x.nome,x.variante,x.grupo].filter(Boolean).join(' · ')])),indicador=seletor('treino-indicador','Indicador','carga',[['carga','Carga externa'],['volume','Volume externo'],['rm','1RM estimado'],['recorde','Maior carga diária']]),graf=el('div',{class:'pilha'});
      function desenhar(){const item=ex.find(x=>x.chave===escolha.querySelector('select')?.value),metrica=indicador.querySelector('select')?.value;if(!item||!item.registros){graf.replaceChildren(vazio('Sem registros no período.'));return;}const pontos=metrica==='recorde'?item.pontos.map(z=>({data:z.data,valor:z.carga})):rows.filter(z=>chaveExercicio(z.dados)===item.chave).flatMap(z=>{const valor=metrica==='volume'?z.dados.volume:metrica==='rm'?epley(z.dados):z.dados.carga;return valor===null?[]:[{data:z.dados.data,valor}];});graf.replaceChildren(el('dl',{class:'metricas-resultados'},kpi('Primeira carga',kg(item.primeira)),kpi('Última carga',kg(item.ultima)),kpi('Variação',kg(item.delta)),kpi('Recorde',kg(item.maiorCarga)),kpi('1RM estimado',kg(item.maior1RM))),pontos.length?grafico(pontos,'kg'):vazio('Sem valores válidos para o indicador.'),vazio((item.percentual===null?'Sem percentual comparável':item.percentual+'% de variação')+' · '+item.progressoes+' progressões de recorde'),el('details',{},el('summary',{},'Valores do gráfico'),paginado(pontos,x=>el('div',{class:'linha'},dataBr(x.data),kg(x.valor)),60)));}
      escolha.addEventListener('change',desenhar);indicador.addEventListener('change',desenhar);desenhar();
      const prInicio=campo('treino-pr-inicio','Início dos recordes',intervalo.inicio,'date'),prFim=campo('treino-pr-fim','Fim dos recordes',intervalo.fim,'date'),prResultado=el('div',{class:'pilha'});
      function prRender(){try{const a=periodo(prInicio.querySelector('input')?.value||'',prFim.querySelector('input')?.value||''),lista=analisar(recorte(todos,id,a.inicio,a.fim,g),catalogo);
        prResultado.replaceChildren(paginado(lista,x=>el('div',{class:'linha linha-registro'},el('strong',{},[x.nome,x.variante,x.grupo].filter(Boolean).join(' · ')),vazio(!x.registros?'Sem registros':kg(x.maiorCarga)+' · '+(x.dataRecorde?dataBr(x.dataRecorde):'—')+' · 1RM '+kg(x.maior1RM)+' · Volume recorde '+kg(x.maiorVolume)+' · Δ '+kg(x.delta)+' / '+(x.percentual===null?'—':x.percentual+'%'))),30));
      }catch(e){prResultado.replaceChildren(vazio(mensagem(e)));}}
      prInicio.addEventListener('change',prRender);prFim.addEventListener('change',prRender);prRender();
      const marcas=card('Melhores marcas · período independente',el('div',{class:'formgrade'},prInicio,prFim),prResultado);
      const parecer=campo('treino-parecer','Parecer profissional (opcional)','','textarea'),check=el('input',{type:'checkbox',checked:true,'aria-label':'Incluir histórico detalhado'});parecer.querySelector('textarea')?.setAttribute('maxlength','3000');
      const copia=formulario(async v=>{if(!await confirmarAcao('Exportar somente os registros de treinamento deste avaliado em arquivo cifrado?',{titulo:'Backup de treino',confirmarTexto:'Exportar'}))return;await baixar(await exportarTreinos(todos,id,v.senha),'application/json','evoluforce-treino-'+id.slice(-8)+'.json');},'Exportar backup de treino',campo('senha','Senha do backup (12 caracteres ou mais)','','password',true));
      const arquivo=el('input',{type:'file',accept:'.json,application/json','aria-label':'Arquivo de backup de treino'}),senha=campo('senha-importar','Senha do arquivo','','password',true);
      const importar=botao('Conferir e importar backup',async()=>{try{
        if(estadoApp.executando||!await podeDescartar())return;estadoApp.executando=true;
        if(q.dados.arquivado)throw Error('Reative o avaliado antes de importar.');
        const f=arquivo.files?.[0];if(!f||f.size>25000000)throw Error('Escolha um backup de treinamento de até 25 MB.');
        const plano=await prepararTreinos(await f.text(),senha.querySelector('input')?.value||'',id,repo.exportar());
        if(plano.conflitos.length)throw Error('Conflito de identidade: nenhum registro foi importado.');
        if(!plano.novos.length){avisar('Todos os registros já estão neste aparelho. Nenhuma duplicação.');return;}
        await mesclarTreinos(plano.novos,id);
      }catch(e){avisar(mensagem(e),true);}finally{estadoApp.executando=false;}},'primario');
      const opt=el('input',{type:'checkbox',checked:copiaAuto(),'aria-label':'Cópias privadas automáticas de treinamento'}),listaCopias=el('div',{class:'pilha'});
      opt.addEventListener('change',()=>{try{localStorage.setItem(chaveOpt,opt.checked?'1':'0');avisar(opt.checked?'Cópias privadas ativadas.':'Cópias privadas desativadas.');}catch(e){opt.checked=copiaAuto();avisar(mensagem(e),true);}});
      repo.diasSnapshot().then(dias=>{if(!listaCopias.isConnected)return;listaCopias.replaceChildren(...dias.filter(d=>d.startsWith('treino-')).slice(0,5).map(d=>el('div',{class:'linha linha-registro'},vazio('Cópia '+d.slice(7,23).replace('T',' ')),botao('Conferir cópia',async()=>{if(estadoApp.executando||!await podeDescartar())return;estadoApp.executando=true;try{if(q.dados.arquivado)throw Error('Reative o avaliado antes de importar.');const registros=(await repo.abrirSnapshot(d)).filter((/** @type {any} */ x)=>x.tipo==='treino'&&x.dados.avaliadoId===id),plano=require('../armazenamento/repositorio.cjs').simularRestauracao(repo.exportar(),[repo.obter(id),...registros]);if(plano.conflitos.length)throw Error('Há registros divergentes. Nenhum dado foi alterado.');if(!plano.novos.length){avisar('Nenhum registro novo nesta cópia.');return;}await mesclarTreinos(plano.novos,id);}catch(e){avisar(mensagem(e),true);}finally{estadoApp.executando=false;}}))));}).catch(()=>listaCopias.replaceChildren(vazio('Cópias locais indisponíveis.')));
      const copiasPrivadas=el('details',{},el('summary',{},'Cópias privadas locais (até cinco)'),el('label',{class:'linha'},opt,'Criar cópia cifrada antes de alterações de treino'),botao('Criar cópia privada agora',async()=>{if(estadoApp.executando)return;estadoApp.executando=true;try{await repo.snapshotTreino();render();avisar('Cópia privada criada.');}catch(e){avisar(mensagem(e),true);}finally{estadoApp.executando=false;}}),listaCopias);
      const backups=card('Cópias de segurança',vazio('O backup completo e os snapshots cifrados do aplicativo também incluem todos os registros de treinamento. A cópia individual preserva somente este UUID.'),el('details',{},el('summary',{},'Backup individual de treino'),copia,el('div',{class:'pilha'},el('label',{class:'campo'},'Arquivo de backup de treino',arquivo),senha,importar)),copiasPrivadas,...repo.listar('treino-importacao').filter(x=>x.dados.avaliadoId===id).map(x=>el('div',{class:'linha linha-registro'},vazio('Importação '+dataBr(x.dados.data)+' · '+x.dados.itens.length+' registros'),botao('Desfazer importação',async()=>{if(estadoApp.executando||!await podeDescartar())return;if(!await confirmarAcao('Desfazer somente os registros novos desta importação? Se algum foi editado, a reversão será bloqueada.',{titulo:'Desfazer importação',confirmarTexto:'Desfazer',perigo:true}))return;estadoApp.executando=true;try{await autoSnapshot();await repo.salvar(planoReversao(x,repo.exportar()));estadoApp.coletaAlterada=false;abrirEditor();render();avisar('Importação desfeita. Registros anteriores preservados.');}catch(e){avisar(mensagem(e),true);}finally{estadoApp.executando=false;}},'perigo'))));
      const relatorio=card('Relatório PDF',vazio('O relatório inclui os exercícios do avaliado, inclusive os sem registros no período.'),parecer,el('label',{class:'linha'},check,'Incluir histórico detalhado'),botao('Gerar PDF de treinamento',async()=>{try{await baixar(pdfTreino(q.dados.nome,intervalo.inicio,intervalo.fim,rows,catalogo,parecer.querySelector('textarea')?.value||'',check.checked,profissionalPdf()),'application/pdf','estatistica-treinamento.pdf');}catch(e){avisar(mensagem(e),true);}},'primario'));
      saida.append(card('Resumo de treinamento',el('dl',{class:'metricas-resultados'},kpi('Registros',r.registros),kpi('Séries',r.series),kpi('Volume externo',kg(r.volume)),kpi('Dias com treino',r.dias),kpi('Repetições',r.repeticoes),kpi('Progressões de recorde',r.progressoes))),card('Volume semanal · últimas 8 semanas',vazio('Inclui a semana atual parcial, independentemente do período escolhido.'),grafico(w.map(x=>({data:x.data,valor:x.volume})),'kg')),distribuicao,top,card('Evolução por exercício',el('div',{class:'formgrade'},escolha,indicador),graf),marcas,card('Catálogo e recordes do avaliado',ex.length?paginado(ex,x=>el('div',{class:'linha linha-registro'},el('strong',{},[x.nome,x.variante,x.grupo].filter(Boolean).join(' · ')),el('span',{},!x.registros?'Sem registros no período':kg(x.primeira)+' → '+kg(x.ultima)+' · Recorde '+kg(x.maiorCarga)+' · 1RM '+kg(x.maior1RM))),30):vazio('Nenhum exercício registrado.')),card('Histórico de treinos',rows.length?paginado([...rows].reverse(),z=>el('div',{class:'linha linha-registro'},el('div',{class:'pilha texto-registro'},el('strong',{},nomeEx(z)),vazio(dataBr(z.dados.data)+' · '+z.dados.series+' × '+z.dados.repeticoes+' × '+kg(z.dados.carga)+' · Volume '+kg(z.dados.volume)+' · 1RM '+kg(epley(z.dados)))),!q.dados.arquivado?botao('Editar registro',async()=>{if(estadoApp.executando||!await podeDescartar())return;estadoApp.coletaAlterada=false;abrirEditor(z);editor.scrollIntoView({block:'start'});}):null,botao('Excluir registro',async()=>{if(estadoApp.executando||!await podeDescartar())return;if(await confirmarAcao('Excluir este registro de treinamento? O UUID ficará reservado.',{titulo:'Excluir registro',confirmarTexto:'Excluir',perigo:true})){estadoApp.executando=true;try{await autoSnapshot();await repo.salvar([{id:z.id,tipo:'treino',rev:z.rev,dados:null,excluido:true}]);estadoApp.coletaAlterada=false;abrirEditor();render();avisar('Registro excluído.');}catch(e){avisar(mensagem(e),true);}finally{estadoApp.executando=false;}}},'perigo')),30):vazio('Nenhum registro no período.')),relatorio,backups);
    }catch(e){saida.append(vazio(mensagem(e)));}
  }
  filtros.addEventListener('change',async e=>{
    if(estadoApp.executando&&ler('treino-pessoa')!==selecionado){definir('treino-pessoa',selecionado);avisar('Aguarde a operação atual para trocar o avaliado.');return;}
    if(ler('treino-pessoa')!==selecionado){
      if(estadoApp.coletaAlterada&&!await confirmarAcao('Descartar alterações do registro de treinamento?',{titulo:'Trocar avaliado',confirmarTexto:'Descartar',perigo:true})){definir('treino-pessoa',selecionado);return;}
      selecionado=ler('treino-pessoa');estadoApp.coletaAlterada=false;abrirEditor();
    }
    if(e.target===p.querySelector('select')){const v=ler('treino-periodo');if(v!=='personalizado'){let a=referencia.slice(0,7)+'-01';if(v==='todos')a='1900-01-01';else if(v!=='mes'){const d=new Date(a+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()-(v==='6m'?5:11));a=d.toISOString().slice(0,10);}definir('treino-inicio',a);definir('treino-fim',referencia);}}
    else if(e.target===inicio.querySelector('input')||e.target===fim.querySelector('input'))definir('treino-periodo','personalizado');
    render();
  });
  abrirEditor();render();
  return el('div',{class:'pilha'},card('Treinamento · acompanhamento complementar',vazio('Cargas externas, séries e repetições registradas separadamente dos testes musculares.'),botao('Resultados de avaliações',()=>ir('resultados')),filtros),editor,saida);
}
module.exports={estatisticaTreino};
