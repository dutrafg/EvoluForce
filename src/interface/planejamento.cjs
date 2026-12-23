// @ts-check
'use strict';
const {estadoApp,hoje}=require('./contexto.cjs');
const {el,card,botao,campo,seletor,formulario,vazio,avisar,mensagem,paginado,confirmarAcao,erroCampo}=require('./componentes.cjs');
const {dataBr}=require('../nucleo/usabilidade.cjs');
const {indicadorExperimental,AVISO_EXPERIMENTAL}=require('../sessoes/liberacao.cjs');
const {compromisso,meta,recorrencia,situacao,somarDias,progresso,indicadores}=require('../planejamento/contrato.cjs');
const {serie}=require('../longitudinal/motor.cjs');
/** Persiste ações de planejamento com o mesmo repositório cifrado das avaliações. @param {any[]} mudancas */
async function gravar(mudancas){await estadoApp.repositorio.salvar(mudancas);estadoApp.coletaAlterada=false;require('./shell.cjs').renderizar();avisar('Planejamento salvo.');}
/** Opções de pessoas ativas; homônimos são diferenciados por UUID. */
function pessoasAtivas(){return estadoApp.repositorio.listar('avaliado').filter(p=>!p.dados.arquivado).sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR'));}
/** Exibe agenda mensal e lista filtrada, com edição e recorrência explícitas. */
function agenda(){
  const repo=estadoApp.repositorio,pessoas=repo.listar('avaliado'),ativos=pessoasAtivas(),nomes=new Map(pessoas.map(p=>[p.id,p.dados.nome])),itens=repo.listar('compromisso');
  let dia=hoje(),mes=dia.slice(0,7),filtro='dia';
  const painel=el('div',{class:'pilha'}),lista=el('div',{class:'pilha'}),cal=el('div',{class:'calendario'}),rotulo=el('strong',{'aria-live':'polite'}),editor=el('div',{class:'pilha'});
  /** Edita um compromisso existente ou cria uma série limitada de compromissos. @param {any} [r] */
  function editar(r){
    const sufixo=require('../nucleo/usabilidade.cjs').sufixoHomonimos(ativos);
    const opcoes=r?[[r.dados.avaliadoId,nomes.get(r.dados.avaliadoId)||'Avaliado']]:[['','Selecione'],...ativos.map(p=>[p.id,p.dados.nome+sufixo(p)])];
    const d=r?.dados;
    const f=formulario(async v=>{
      const item=compromisso({...v,estado:d?.estado||'agendada'});
      if(item.data<hoje()&&item.estado==='agendada'&&!await confirmarAcao('Data no passado: ficará como atrasado. Deseja salvar?',{titulo:'Data anterior a hoje',confirmarTexto:'Salvar agendamento'}))return;
      const ocorrencias=r?[item]:recorrencia(item,Number(v.intervalo),Number(v.total));
      await gravar(ocorrencias.map(x=>({id:r?.id||repo.gerarId(),tipo:'compromisso',rev:r?.rev||0,dados:x})));
    },r?'Salvar alteração':'Salvar agendamento',seletor('avaliadoId','Avaliado',d?.avaliadoId||(ativos.some(p=>p.id===estadoApp.pessoaId)?String(estadoApp.pessoaId):''),opcoes),campo('titulo','Compromisso',d?.titulo||'Reavaliação','text',true),campo('data','Data agendada',d?.data||dia,'date',true),campo('hora','Horário',d?.hora||'','time'),
      r?null:seletor('intervalo','Repetir a cada','0',[['0','Não repetir'],...['30','60','90','120'].map(x=>[x,x+' dias'])]),r?null:seletor('total','Total de ocorrências','1',Array.from({length:12},(_,i)=>[String(i+1),String(i+1)])));
    const titulo=f.querySelector('input[name=titulo]');
    if(titulo instanceof HTMLInputElement){const validar=()=>{const m=!titulo.value.trim()?'Informe o compromisso.':titulo.value.trim().length>120?'Use até 120 caracteres.':'';erroCampo(titulo,m);titulo.setCustomValidity(m);};titulo.addEventListener('input',validar);titulo.addEventListener('invalid',validar);}
    f.addEventListener('input',()=>{estadoApp.coletaAlterada=true;});
    f.append(botao('Fechar formulário',async()=>{if(!estadoApp.coletaAlterada||await confirmarAcao('Descartar as alterações deste agendamento?')){estadoApp.coletaAlterada=false;editor.replaceChildren();}}));
    editor.replaceChildren(card(r?'Editar compromisso':'Novo compromisso',f));editor.scrollIntoView({block:'nearest'});
  }
  /** Salva mudança de situação sem criar, concluir ou apagar avaliações. @param {any} r @param {string} estado */
  async function mudar(r,estado){if(estadoApp.coletaAlterada){avisar('Salve ou feche o formulário primeiro.',true);return;}if(!await confirmarAcao('Alterar a situação deste compromisso? Isso não altera avaliações.'))return;try{await gravar([{...r,dados:compromisso({...r.dados,estado})}]);}catch(e){avisar(mensagem(e),true);}}
  /** Renderiza apenas a lista selecionada; dias vazios permanecem selecionáveis. */
  function atualizar(){
    const [a,m]=mes.split('-').map(Number),inicio=new Date(Date.UTC(a,m-1,1)),dias=new Date(Date.UTC(a,m,0)).getUTCDate(),porDia=new Map();
    for(const r of itens)if(r.dados.data.startsWith(mes)){const chave=r.dados.data;porDia.set(chave,[...(porDia.get(chave)||[]),r]);}
    rotulo.textContent=inicio.toLocaleDateString('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'});
    cal.replaceChildren(...['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(n=>el('span',{class:'muted calendario-semana'},n)),...Array.from({length:inicio.getUTCDay()},()=>el('span',{'aria-hidden':'true'})),...Array.from({length:dias},(_,i)=>{
      const data=mes+'-'+String(i+1).padStart(2,'0'),eventos=porDia.get(data)||[],estados=[...new Set(eventos.map(/** @param {any} r */r=>situacao(r.dados,hoje())))];
      return el('button',{type:'button',class:'botao calendario-dia','aria-label':String(i+1)+', '+dataBr(data)+': '+eventos.length+' compromissos '+estados.join(', '),'aria-pressed':String(data===dia),onclick:()=>{dia=data;filtro='dia';atualizar();}},String(i+1),eventos.length?el('span',{class:'calendario-marcas'},...estados.map(e=>el('span',{'data-agenda':e,'aria-hidden':'true'},'●'))):null);
    }));
    const selecionados=itens.filter(r=>filtro==='dia'?r.dados.data===dia:filtro==='pendentes'?r.dados.estado==='agendada':r.dados.data.startsWith(mes)).sort((a,b)=>(a.dados.data+a.dados.hora).localeCompare(b.dados.data+b.dados.hora));
    lista.replaceChildren(el('h3',{},filtro==='dia'?dataBr(dia):filtro==='pendentes'?'Pendências da agenda':'Compromissos do mês'),selecionados.length?paginado(selecionados,r=>el('div',{class:'linha linha-registro'},el('div',{class:'texto-registro'},el('strong',{},r.dados.titulo),vazio((nomes.get(r.dados.avaliadoId)||'Avaliado')+' · '+dataBr(r.dados.data)+' '+r.dados.hora),el('span',{class:'selo','data-agenda':situacao(r.dados,hoje())},situacao(r.dados,hoje()))),botao('Editar',()=>{if(estadoApp.coletaAlterada)avisar('Feche o formulário primeiro.',true);else editar(r);}),r.dados.estado==='agendada'?botao('Marcar realizada',()=>mudar(r,'realizada')):null,r.dados.estado==='agendada'?botao('Cancelar compromisso',()=>mudar(r,'cancelada')):null),20):vazio('Nenhum compromisso neste recorte.'));
  }
  /** Alteração de mês não modifica o cofre. @param {number} passo */
  function navegar(passo){const [a,m]=mes.split('-').map(Number),d=new Date(Date.UTC(a,m-1+passo,1));if(d.getUTCFullYear()<1900||d.getUTCFullYear()>9999)return;mes=d.toISOString().slice(0,7);dia=mes+'-01';atualizar();}
  painel.append(card('Calendário',el('div',{class:'linha agenda-controles'},botao('Mês anterior',()=>navegar(-1)),rotulo,botao('Próximo mês',()=>navegar(1)),botao('Hoje',()=>{dia=hoje();mes=dia.slice(0,7);filtro='dia';atualizar();})),cal,el('div',{class:'linha'},...['agendada','realizada','atrasada','cancelada'].map(e=>el('small',{'data-agenda':e},'● '+e))),el('div',{class:'linha'},botao('Ver mês',()=>{filtro='mes';atualizar();}),botao('Ver pendências',()=>{filtro='pendentes';atualizar();}),botao('Novo agendamento',()=>{if(!ativos.length){avisar('Cadastre um avaliado ativo primeiro.',true);return;}if(estadoApp.coletaAlterada)avisar('Feche o formulário primeiro.',true);else editar();},'primario'))),editor,card('Compromissos',lista));atualizar();return painel;
}
/** Metas opcionais, vinculadas por UUID, com avaliação de progresso conservadora. */
function metas(){
  const repo=estadoApp.repositorio,ativos=pessoasAtivas(),pessoas=repo.listar('avaliado'),nomes=new Map(pessoas.map(p=>[p.id,p.dados.nome])),editor=el('div',{class:'pilha'});
  const lista=repo.listar('meta');
  /** Formulário isolado de meta. @param {any} [r] */
  function editar(r){
    if(estadoApp.coletaAlterada){avisar('Feche o formulário primeiro.',true);return;}
    const sufixo=require('../nucleo/usabilidade.cjs').sufixoHomonimos(ativos);
    const d=r?.dados,opcoes=r?[[d.avaliadoId,nomes.get(d.avaliadoId)||'Avaliado']]:[['','Selecione'],...ativos.map(p=>[p.id,p.dados.nome+sufixo(p)])];
    const f=formulario(async v=>{const m=meta({...v,arquivada:d?.arquivada||false});const {TESTES,resultado}=require('../funcional/protocolos.cjs');const funcional=TESTES.find(t=>t.id===m.indicador);if(funcional)resultado(m.indicador,m.alvo);else if(m.alvo<0)throw Error('Informe um alvo não negativo.');const atipico=require('../funcional/conferencia.cjs').conferir(m.indicador,m.alvo);if((atipico||(m.ate&&m.ate<hoje())||(m.ate&&Number(m.ate.slice(0,4))>Number(hoje().slice(0,4))+10))&&!await confirmarAcao('Confira o valor alvo ou o prazo incomum da meta. Deseja manter?',{titulo:'Conferir meta',confirmarTexto:'Salvar meta'}))return;await gravar([{id:r?.id||repo.gerarId(),tipo:'meta',rev:r?.rev||0,dados:m}]);},'Salvar meta',seletor('avaliadoId','Avaliado',d?.avaliadoId||(ativos.some(p=>p.id===estadoApp.pessoaId)?String(estadoApp.pessoaId):''),opcoes),seletor('indicador','Indicador',d?.indicador||indicadores[0].id,indicadores.map(t=>[t.id,t.nome+' ('+t.unidade+')'])),seletor('sentido','Objetivo',d?.sentido||'maior',[['maior','Atingir ou superar'],['menor','Atingir ou ficar abaixo']]),campo('alvo','Valor alvo',d?String(d.alvo):'','text',true),campo('ate','Prazo opcional',d?.ate||'','date'));
    const alvo=f.querySelector('input[name=alvo]'),indicador=f.querySelector('select[name=indicador]');
    function validarAlvo(){if(!(alvo instanceof HTMLInputElement)||!(indicador instanceof HTMLSelectElement))return;let m='';try{const v=require('../nucleo/contratos.cjs').decimal(alvo.value);if(v===null)throw Error('Informe o valor alvo.');const {TESTES,resultado}=require('../funcional/protocolos.cjs');if(TESTES.some(t=>t.id===indicador.value))resultado(indicador.value,v);else if(v<0)throw Error('Informe um alvo não negativo.');}catch(e){m=mensagem(e);}erroCampo(alvo,m);alvo.setCustomValidity(m);}
    alvo?.addEventListener('input',validarAlvo);indicador?.addEventListener('change',validarAlvo);alvo?.addEventListener('invalid',validarAlvo);
    f.addEventListener('input',()=>{estadoApp.coletaAlterada=true;});f.append(botao('Fechar formulário',async()=>{if(!estadoApp.coletaAlterada||await confirmarAcao('Descartar alterações da meta?')){estadoApp.coletaAlterada=false;editor.replaceChildren();}}));editor.replaceChildren(card('Editar meta',f));
  }
  return el('div',{class:'pilha'},card('Metas individuais',vazio('Objetivos definidos pelo profissional, sem prescrição ou classificação automática.'),botao('Nova meta',()=>ativos.length?editar():avisar('Cadastre um avaliado ativo primeiro.',true),'primario')),editor,lista.length?paginado(lista,r=>{
    const d=r.dados,t=indicadores.find(t=>t.id===d.indicador),p=progresso(d,serie(repo.listarSessoes(d.avaliadoId),d.avaliadoId,d.indicador));
    return card(nomes.get(d.avaliadoId)||'Avaliado',el('p',{},t?.nome+' · alvo '+d.alvo+' '+t?.unidade),indicadorExperimental(d.indicador)?el('p',{class:'aviso-experimental'},AVISO_EXPERIMENTAL):null,vazio((d.arquivada?'Arquivada':p.estado)+' · '+(p.valor===null?'Sem medição comparável':'Última medição: '+p.valor+' '+t?.unidade)+(d.ate?' · prazo '+dataBr(d.ate):'')),el('div',{class:'linha'},botao('Editar meta',()=>editar(r)),botao(d.arquivada?'Reativar meta':'Arquivar meta',async()=>{if(estadoApp.coletaAlterada){avisar('Feche o formulário primeiro.',true);return;}try{await gravar([{...r,dados:meta({...d,arquivada:!d.arquivada})}]);}catch(e){avisar(mensagem(e),true);}})));
  },15,'grade'):vazio('Nenhuma meta cadastrada.'));
}
/** Retorna pendências dos próximos sete dias, sem registrar notificações sensíveis no dispositivo. */
function pendenciasAgenda(){const h=hoje(),fim=somarDias(h,7);return estadoApp.repositorio.listar('compromisso').filter(r=>r.dados.estado==='agendada'&&r.dados.data<=fim).sort((a,b)=>a.dados.data.localeCompare(b.dados.data));}
module.exports={agenda,metas,pendenciasAgenda};
