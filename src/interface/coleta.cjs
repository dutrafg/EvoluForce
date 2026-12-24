// @ts-check
'use strict';
const {temporizadorTeste}=require('./temporizador-teste.cjs');
const {salvarRota}=require('./navegacao.cjs');
const {vincular}=require('./ciclo.cjs');
const {validarDataColeta}=require('../nucleo/data-coleta.cjs');
const {criarAutosave}=require('../sessoes/autosave.cjs');
const {rotuloModelo}=require('../avaliados/resumo-perfil.cjs');
const {MODELOS,testesDoModelo,modeloEtario,temMuscular,idadeCompativel,modeloSugerido}=require('../sessoes/modelos.cjs');
const {classificarResultado,FONTE_COOPER,FONTE_SFT}=require('../funcional/classificacao.cjs');
const {Cronometro}=require('../funcional/cronometro.cjs');
const {el,botao,avisar,mensagem,seletor,campo,card,erroCampo,confirmarAcao}=require('./componentes.cjs');
const {equipamento:criarEquipamento}=require('../equipamentos/contrato.cjs');

const {disponibilidade,eh101,suspensao,tipoCompativel,protocoloLeitura,leituraProtocolo,testePreensao,SUSPENSAO,requisitosMusculares,pendenciasMusculares}=require('../muscular/preensao.cjs');

const {dataBr}=require('../nucleo/usabilidade.cjs');
const {novoId,idadeEm,decimal}=require('../nucleo/contratos.cjs');

const {estadoApp,hoje,profissional,profissionalPdf}=require('./contexto.cjs');

const {ir,area}=require('./shell.cjs');
const {linhasRelatorio,gerarPdf,modeloRelatorio,csvSessao}=require('../relatorios/pdf.cjs');

const {baixar,copiaExternaAposAvaliacao}=require('./arquivos.cjs');

const {superadas}=require('../longitudinal/motor.cjs');
const {anterioresFuncionais}=require('../longitudinal/anterior.cjs');
const {sessao}=require('../sessoes/contrato.cjs');
const {motivoBloqueioConclusao,avisoCientificoConclusao}=require('../sessoes/liberacao.cjs');
const {conferir,atipicos,faixas}=require('../funcional/conferencia.cjs');
const {TESTES,resultado}=require('../funcional/protocolos.cjs');

const {resumo:resumoPreensao}=require('../muscular/preensao.cjs');
const {linhasBilaterais,compararLados}=require('../muscular/bilateral.cjs');

const {linhasSft}=require('../funcional/sft-normas.cjs');
const {vo2Cooper}=require('../cientifico/motor.cjs');

/** Cronômetro auxiliar, sem atribuir automaticamente resultados de distância/repetições.
 * @param {HTMLFormElement} formularioColeta */
function painelCronometro(formularioColeta){
  const relogio=new Cronometro(),visor=el('output',{class:'num','aria-label':'Tempo decorrido'},'0,00 s'),painel=el('div',{class:'pilha'});
  let intervalo=0;
  /** Atualiza o visor; interrompe o intervalo quando a coleta foi fechada. */
  function mostrar(){if(!painel.isConnected){window.clearInterval(intervalo);intervalo=0;return;}visor.textContent=relogio.segundos().toFixed(2).replace('.',',')+' s';}
  painel.append(el('h3',{},'Cronômetro auxiliar'),visor,el('div',{class:'linha'},
    botao('Iniciar',()=>{relogio.iniciar();if(!intervalo)intervalo=window.setInterval(mostrar,50);}),
    botao('Pausar',()=>{relogio.pausar();window.clearInterval(intervalo);intervalo=0;mostrar();}),
    botao('Zerar',()=>{relogio.zerar();window.clearInterval(intervalo);intervalo=0;mostrar();}),
    botao('Aplicar ao teste 2,44 m',()=>{try{const input=/** @type {HTMLInputElement|null} */(formularioColeta.querySelector('[name="sft-244-v1"]'));if(input){input.value=String(relogio.medida());input.dispatchEvent(new Event('input',{bubbles:true}));}}catch(e){avisar(mensagem(e),true);}})));
  vincular(painel,()=>{window.clearInterval(intervalo);intervalo=0;});
  return painel;
}

/** Editor muscular bilateral e força inferior experimental, com tentativas identificadas,
 * destaque da melhor tentativa, simetria bilateral ao vivo e cadastro rápido do Camry EH101.
 * @param {HTMLFormElement} form @param {any[]} equipamentos @param {any[]} iniciais */
function painelPreensao(form,equipamentos,iniciais){
  const lista=el('div',{class:'pilha coleta-testes-forca'}),painel=el('div',{class:'pilha'});
  const elegiveis=equipamentos.filter(e=>tipoCompativel(e.dados,false)||tipoCompativel(e.dados,true));
  // Valor reservado à interface; nunca é salvo como UUID fictício.
  const SEM='sem-equipamento';
  /** Resolve a seleção atual e conserva a identificação histórica de testes salvos.
   * @param {any} t @param {string} chave @param {boolean} perfil */
  function instrumentoAtual(t,chave,perfil){
    const inferior=t.original.tipo==='suspensao';
    const eq=elegiveis.find(e=>e.id===chave);
    const snapshot=!chave||chave===SEM?null:chave&&chave===t.original.equipamentoId?t.original.equipamento:eq?{...eq.dados,rev:eq.rev}:null;
    const protocolo=protocoloLeitura(inferior,snapshot,perfil);
    return {snapshot,protocolo,perfil200:protocolo===SUSPENSAO,equipamentoId:!chave||chave===SEM?null:chave};
  }
  const simetriaBox=el('div',{class:'simetria-box',hidden:true,'aria-live':'polite'});
  /** @type {{id:string, lado:string,original:any, bloco:HTMLElement|null, tentativas:{id:string,original:any,wrap:HTMLElement,badge:HTMLElement}[]}[]} */ const testes=[];
  /** Sinaliza alteração para revisão e persistência de rascunho. */
  function mudou(){atualizarIndicadores();form.dispatchEvent(new Event('input',{bubbles:true}));}
  /** Atualiza destaque da melhor tentativa por bloco e barra visual de simetria bilateral. */
  function atualizarIndicadores(){
    for(const t of testes){
      let melhorVal=-Infinity,melhorItem=null;
      const sel=/** @type {HTMLSelectElement|null} */(t.bloco?.querySelector('select[name$="-eq"]'));
      const perfil=/** @type {HTMLInputElement|null} */(t.bloco?.querySelector('input[name$="-perfil200"]'));
      const instrumento=instrumentoAtual(t,sel?.value||'',!!perfil?.checked);
      if(perfil){perfil.disabled=!suspensao(instrumento.snapshot);if(perfil.disabled)perfil.checked=false;}
      for(const a of t.tentativas){
        const inp=/** @type {HTMLInputElement|null} */(a.wrap.querySelector('input[name$="-valor"]'));
        const inter=/** @type {HTMLInputElement|null} */(a.wrap.querySelector('input[name$="-interrompida"]'));
        a.wrap.classList.remove('tentativa-melhor');a.badge.hidden=true;
        try{const num=leituraProtocolo(String(inp?.value||''),instrumento.protocolo);if(inp)erroCampo(inp,'');if(num!==null&&!inter?.checked&&num>melhorVal){melhorVal=num;melhorItem=a;}}catch(e){if(inp)erroCampo(inp,mensagem(e));}
      }
      const ignorado=Boolean(/** @type {HTMLInputElement|null} */(t.bloco?.querySelector('input[name$="-naoRealizado"]'))?.checked);
      if(melhorItem&&!ignorado){melhorItem.wrap.classList.add('tentativa-melhor');melhorItem.badge.hidden=false;}
      const status=t.bloco?.querySelector('.coleta-status-teste');
      for(const nome of ['ajuste','posicao','movimento','grupo']){
        const campo=t.bloco?.querySelector('input[name$="-'+nome+'"]');
        if(campo)campo.setAttribute('aria-required',String(!ignorado&&Boolean(melhorItem)&&requisitosMusculares(instrumento.protocolo).includes(nome)));
      }
      const teveTentativa=t.tentativas.some(a=>{const inp=/** @type {HTMLInputElement|null} */(a.wrap.querySelector('input[name$="-valor"]')),inter=/** @type {HTMLInputElement|null} */(a.wrap.querySelector('input[name$="-interrompida"]'));return Boolean(inp?.value.trim()||inter?.checked);});
      if(status)status.textContent=ignorado?'Não realizado — sem resultado de força.':melhorItem?'Leitura registrada. '+(requisitosMusculares(instrumento.protocolo).length?'Complete o contexto específico do protocolo.':'Contexto opcional; resultado descritivo.'):teveTentativa?'Tentativa sem leitura válida. Corrija a leitura ou marque Não realizado em caso de interrupção.':'Sem tentativa informada; será identificado como não realizado ao concluir.';
    }
    simetriaBox.hidden=true;
    try{
      const r=compararLados(coletar(Object.fromEntries(new FormData(form))));
      if(!r.comparavel||r.percentual===null)return;
      const sim=100-r.percentual;
      simetriaBox.replaceChildren(el('strong',{},'Diferença bilateral descritiva'),
        el('progress',{max:100,value:sim,'aria-label':'Proximidade entre os picos'}),
        el('p',{},'Δ '+r.percentual.toFixed(1).replace('.',',')+'% · '+r.motivo));
      simetriaBox.hidden=false;
    }catch{/* Não comparar valores inválidos ou contextos incompletos. */}
  }
  /** Cadastro rápido de Camry EH101 direto na coleta, sem sair da avaliação. */
  const eh101Painel=el('div',{class:'eh101-rapido',hidden:elegiveis.some(e=>tipoCompativel(e.dados,false))});
  const eh101Edicao=campo('eh101-edicao-rapida','Identificação / série do Camry EH101','');
  const btnSalvarEh101=botao('Cadastrar Camry EH101 agora',async()=>{
    if(estadoApp.executando||estadoApp.repositorio.ocupado)return;
    const inp=eh101Edicao.querySelector('input');
    const edicao=(inp?.value||'').trim();if(!edicao){avisar('Informe a identificação do equipamento.',true);return;}
    estadoApp.executando=true;
    try{
      const id=estadoApp.repositorio.gerarId();
      const dados=criarEquipamento({tipo:'dinamometro',nome:'Camry EH101',modelo:'EH101',edicao,observacoes:'Cadastro rápido na coleta.'});
      await estadoApp.repositorio.salvar([{id,tipo:'equipamento',rev:0,dados}]);
      const salvo=estadoApp.repositorio.obter(id);
      if(salvo){
        equipamentos.push(salvo);elegiveis.push(salvo);
        const rotulo=salvo.dados.nome+' · '+salvo.dados.edicao;
        for(const sel of lista.querySelectorAll('select[name$="-eq"]')){
          const tId=sel.getAttribute('name')?.slice(2,-3);
          const teste=testes.find(x=>x.id===tId);
          if(teste&&teste.original.tipo!=='suspensao'){
            sel.append(el('option',{value:salvo.id},rotulo));
            if(sel instanceof HTMLSelectElement&&!sel.value)sel.value=salvo.id;
            teste.bloco?.querySelector('.aviso-equipamento')?.setAttribute('hidden','');
          }
        }
        const geral=form.querySelector('select[name=equipamentoId]');geral?.append(el('option',{value:salvo.id},salvo.dados.nome));
        // Não vincula o instrumento geral automaticamente: a coleta pode utilizar vários aparelhos.
        eh101Painel.hidden=true;
        avisar('Camry EH101 cadastrado e disponível para a preensão.');
        mudou();
      }
    }catch(e){avisar(mensagem(e),true);}
    finally{estadoApp.executando=false;}
  },'primario compacto');
  eh101Painel.append(el('strong',{},'Nenhum dinamômetro Camry EH101 cadastrado'),el('small',{class:'muted'},'Opcional: cadastre sem sair da coleta ou continue sem equipamento.'),el('div',{class:'linha'},eh101Edicao,btnSalvarEh101));

  /** Corrige um cadastro existente ou cadastra balança sem sair da avaliação.
   * Usa o mesmo UUID para corrigir e preserva as edições históricas.
   */
  const reparar=el('details',{},el('summary',{},'Equipamento não aparece? Corrigir ou cadastrar'));
  const candidatos=equipamentos.filter(e=>['dinamometro','suspensao'].includes(e.dados.tipo)&&!eh101(e.dados)&&!suspensao(e.dados));
  const escolhas=seletor('eq-reparar','Cadastro a corrigir','',[['','Nova balança de suspensão'],...candidatos.map(e=>[e.id,e.dados.nome+' · '+e.dados.edicao])]);
  const nomeReparo=campo('eq-nome','Nome do instrumento',''),modeloReparo=campo('eq-modelo','Modelo real do instrumento',''),edicaoReparo=campo('eq-edicao','Identificação / edição','');
  const escolha=/** @type {HTMLSelectElement} */(escolhas.querySelector('select'));
  const nomeInput=/** @type {HTMLInputElement} */(nomeReparo.querySelector('input')),modeloInput=/** @type {HTMLInputElement} */(modeloReparo.querySelector('input')),edicaoInput=/** @type {HTMLInputElement} */(edicaoReparo.querySelector('input'));
  escolha.addEventListener('change',()=>{const r=candidatos.find(r=>r.id===escolha.value);nomeInput.value=r?.dados.nome||'';modeloInput.value=r?.dados.modelo||'';edicaoInput.value=r?.dados.edicao||'';});
  const salvarReparo=botao('Salvar instrumento na coleta',async()=>{
    if(estadoApp.executando||estadoApp.repositorio.ocupado)return;
    estadoApp.executando=true;
    try{
      const r=candidatos.find(r=>r.id===escolha.value),tipo=r?.dados.tipo||'suspensao';
      const dados=criarEquipamento({...r?.dados,tipo,nome:nomeInput.value,modelo:modeloInput.value,edicao:edicaoInput.value});
      if(!(tipoCompativel(dados,false)||tipoCompativel(dados,true)))throw Error(disponibilidade(dados));
      const id=r?.id||estadoApp.repositorio.gerarId();
      await estadoApp.repositorio.salvar([{id,tipo:'equipamento',rev:r?.rev||0,dados}]);
      const salvo=estadoApp.repositorio.obter(id);if(!salvo)throw Error('Instrumento não localizado após a gravação.');
      const pos=equipamentos.findIndex(e=>e.id===id);if(pos>=0)equipamentos[pos]=salvo;else equipamentos.push(salvo);
      const anterior=elegiveis.findIndex(e=>e.id===id);if(anterior>=0)elegiveis[anterior]=salvo;else elegiveis.push(salvo);
      for(const t of testes){
        if(!tipoCompativel(dados,t.original.tipo==='suspensao'))continue;
        const sel=t.bloco?.querySelector('select[name$="-eq"]');if(!(sel instanceof HTMLSelectElement))continue;
        const existente=[...sel.options].find(o=>o.value===id);if(existente)existente.textContent=dados.nome+' · '+dados.edicao;else sel.append(el('option',{value:id},dados.nome+' · '+dados.edicao));
        if(!sel.value)sel.value=id;
        t.bloco?.querySelector('.aviso-equipamento')?.setAttribute('hidden','');
      }
      const geral=form.querySelector('select[name=equipamentoId]');
      if(geral instanceof HTMLSelectElement){const opt=[...geral.options].find(o=>o.value===id);if(opt)opt.textContent=dados.nome;else geral.append(el('option',{value:id},dados.nome));}
      if(r){escolha.querySelector('option[value="'+id+'"]')?.remove();candidatos.splice(candidatos.indexOf(r),1);}
      if(eh101(dados))eh101Painel.hidden=true;
      escolha.value='';nomeInput.value='';modeloInput.value='';edicaoInput.value='';reparar.open=false;
      avisar('Instrumento salvo e disponível na coleta.');mudou();
    }catch(e){avisar(mensagem(e),true);}finally{estadoApp.executando=false;}
  });
  reparar.append(el('p',{class:'muted'},'Escolha o cadastro a corrigir. Não troque o modelo por outro aparelho. Balança: registro experimental do visor, sem classificação normativa.'),...candidatos.map(e=>el('p',{class:'muted'},e.dados.nome+' — '+disponibilidade(e.dados))),el('div',{class:'formgrade'},escolhas,nomeReparo,modeloReparo,edicaoReparo),salvarReparo);

  /** @param {any} inicial */
  function adicionar(inicial){
    if(testes.length>=30){avisar('Limite de 30 testes.',true);return;}
    const id=inicial.id||novoId(),prefixo='g-'+id+'-',lado=inicial.lado;
    const t={id,lado,original:inicial,bloco:/** @type {HTMLElement|null} */(null),tentativas:/** @type {{id:string,original:any,wrap:HTMLElement,badge:HTMLElement}[]} */([])};
    testes.push(t);
    const linhas=el('div',{class:'coleta-tentativas'}),numero=testes.length;
    const inferior=inicial.tipo==='suspensao';
    const elegiveisTipo=elegiveis.filter(e=>tipoCompativel(e.dados,inferior));
    const opcoes=/** @type {string[][]} */([[SEM,'Ignorar equipamento / registro manual'],...elegiveisTipo.map(e=>[e.id,e.dados.nome+' · '+e.dados.edicao])]);
    if(inicial.equipamentoId&&!opcoes.some(o=>o[0]===inicial.equipamentoId))opcoes.push([inicial.equipamentoId,inicial.equipamento.nome+' (histórico)']);
    // Um cadastro existente nunca vincula automaticamente uma nova medição.
    const eqPadrao=inicial.equipamentoId||SEM;
    const eq=seletor(prefixo+'eq','Equipamento '+numero,eqPadrao,opcoes);
    const semEquip=el('small',{class:'muted aviso-equipamento',hidden:elegiveisTipo.length>0},inferior?'Nenhuma balança cadastrada. Você pode ignorar o equipamento e registrar os dados.':'Nenhum dinamômetro cadastrado. Você pode ignorar o equipamento e registrar os dados.');
    /** @param {any} a */
    function tentativa(a){
      if(t.tentativas.length>=12){avisar('Limite de 12 tentativas.',true);return;}
      const tid=a.id||novoId(),chave=prefixo+tid+'-',n=t.tentativas.length+1;
      const valor=campo(chave+'valor','Tentativa '+n+' — '+lado+' (kg no visor)',String(a.valor??''));
      const input=valor.querySelector('input');if(input)input.inputMode='decimal';
      const badge=el('span',{class:'badge-melhor',hidden:true},'★ Melhor');
      const wrap=el('div',{class:'tentativa'},el('div',{class:'linha'},valor,badge),el('details',{},el('summary',{},'Detalhes da tentativa '+n),el('div',{class:'formgrade'},campo(chave+'descanso','Descanso (s)',String(a.descanso??'')),campo(chave+'desconforto','Desconforto',a.desconforto||''),el('label',{class:'linha'},el('input',{type:'checkbox',name:chave+'interrompida',checked:!!a.interrompida}),'Interrompida — excluir do cálculo'))));
      t.tentativas.push({id:tid,original:a,wrap,badge});
      linhas.append(wrap);
    }
    for(const a of inicial.tentativas??[])tentativa(a);
    if(!t.tentativas.length)for(let i=0;i<3;i++)tentativa({});
    const optAusencia=el('label',{class:'linha coleta-nao-realizado'},el('input',{type:'checkbox',name:prefixo+'naoRealizado',checked:inicial.naoRealizado===true,'aria-label':'Não realizado — registrar ausência do teste'}),'Não realizado — registrar ausência do teste');
    const status=el('small',{class:'muted coleta-status-teste'});
    const bloco=card((inferior?'Força inferior experimental ':'Preensão ')+lado+' · teste '+numero,optAusencia,status,el('div',{class:'formgrade'},eq,semEquip,seletor(prefixo+'dominancia','Dominância',inicial.dominancia||'nao-informada',[['nao-informada','Não informada'],['direita','Direita'],['esquerda','Esquerda'],['ambidestra','Ambidestra']]),inferior?el('label',{class:'linha'},el('input',{type:'checkbox',name:prefixo+'perfil200',checked:inicial.perfil200===true}),'Indicação declarada: 200 kg / 0,1 kg'):null,inferior?campo(prefixo+'movimento','Movimento',inicial.movimento||''):null,inferior?campo(prefixo+'grupo','Grupo muscular',inicial.grupo||''):null,campo(prefixo+'ajuste',inferior?'Configuração registrada':'Ajuste da empunhadura',inicial.ajuste||''),campo(prefixo+'posicao','Posição de coleta',inicial.posicao||'')),linhas,el('div',{class:'linha'},botao('Adicionar tentativa',()=>{tentativa({});mudou();}),!inicial.id?botao('Remover teste novo',()=>{if(t.original.id){avisar('Teste já salvo. Preserve seu histórico.',true);return;}testes.splice(testes.indexOf(t),1);bloco.remove();mudou();},'perigo'):null));
    bloco.classList.add('coleta-teste-forca');bloco.dataset.testeId=id;t.bloco=bloco;lista.append(bloco);
  }
  for(const t of iniciais)adicionar(t);
  painel.addEventListener('input',e=>{const i=e.target;if(i instanceof HTMLInputElement&&i.value.trim()&&!i.name.endsWith('-valor'))erroCampo(i,'');atualizarIndicadores();});
  painel.addEventListener('change',atualizarIndicadores);
  painel.append(
    el('p',{class:'muted'},'Selecione o aparelho real ou ignore o equipamento. EH101: 0 a 90 kg; balança com perfil declarado: 0 a 200 kg. Outros modelos e registros manuais: leitura em kg, sem capacidade verificada, conversão ou classificação normativa.'),
    eh101Painel,reparar,
    el('div',{class:'linha'},
      botao('Adicionar preensão direita',()=>{adicionar({lado:'direito'});mudou();},'primario'),
      botao('Adicionar preensão esquerda',()=>{adicionar({lado:'esquerdo'});mudou();},'primario'),
      ...['direito','esquerdo','bilateral'].map(lado=>botao('Adicionar força inferior — '+lado,()=>{adicionar({tipo:'suspensao',lado});mudou();}))),
    simetriaBox,
    lista);
  atualizarIndicadores();

  /** Coleta um teste e mantém IDs, inclusive nas ausências e revisões.
   * @param {typeof testes[number]} t @param {Record<string,FormDataEntryValue>} v @param {boolean} finalizar */
  function coletarUm(t,v,finalizar){
    const inferior=t.original.tipo==='suspensao',prefixo='g-'+t.id+'-',eqId=String(v[prefixo+'eq']||SEM);
    const instrumento=instrumentoAtual(t,eqId,v[prefixo+'perfil200']!==undefined);
    const tentativas=t.tentativas.flatMap(a=>{
      const chave=prefixo+a.id+'-',valor=String(v[chave+'valor']??''),descanso=String(v[chave+'descanso']??''),desconforto=String(v[chave+'desconforto']??''),interrompida=v[chave+'interrompida']!==undefined;
      if(!a.original.id&&!valor&&!descanso&&!desconforto&&!interrompida)return [];
      return [{id:a.id,valor:leituraProtocolo(valor,instrumento.protocolo),descanso,desconforto,interrompida}];
    });
    const naoRealizado=v[prefixo+'naoRealizado']!==undefined||(finalizar&&tentativas.every(a=>a.valor===null&&!a.interrompida));
    return testePreensao({id:t.id,tipo:inferior?'suspensao':'preensao',protocolo:instrumento.protocolo,unidade:'kg',lado:t.lado,perfil200:instrumento.perfil200,movimento:v[prefixo+'movimento'],grupo:v[prefixo+'grupo'],dominancia:v[prefixo+'dominancia'],ajuste:String(v[prefixo+'ajuste']??''),posicao:String(v[prefixo+'posicao']??''),equipamentoId:instrumento.equipamentoId,equipamento:instrumento.snapshot,tentativas,...(naoRealizado?{naoRealizado:true}:{})});
  }
  /** @param {Record<string,FormDataEntryValue>} v @param {boolean} [finalizar] */
  function coletar(v,finalizar=false){return testes.map(t=>coletarUm(t,v,finalizar));}
    /** Marca somente IDs efetivamente persistidos; não substitui valores atuais do formulário.
   * @param {any[]} salvos */
  function confirmar(salvos){
    for(const salvo of salvos){
      const t=testes.find(x=>x.id===salvo.id);if(!t)continue;
      t.original=salvo;
      const bloco=[...lista.children].find(x=>x.getAttribute('data-teste-id')===t.id);
      for(const b of bloco?.querySelectorAll('button')??[])if(b.textContent==='Remover teste novo')b.remove();
      for(const a of t.tentativas){const gravada=salvo.tentativas.find((/** @type {any} */ x)=>x.id===a.id);if(gravada)a.original=gravada;}
    }
  }
  /** Valida cada campo separadamente usando a mesma regra de conclusão do domínio.
   * Campos incompletos não invalidam um rascunho. */
  function validarConclusao(){
    atualizarIndicadores();
    const v=Object.fromEntries(new FormData(form));
    /** @type {HTMLInputElement[]} */ const invalidos=[];
    /** @param {HTMLInputElement|null} inp @param {string} msg */
    function marcar(inp,msg){if(!inp)return;erroCampo(inp,msg);if(msg)invalidos.push(inp);}
    for(const t of testes){
      const prefixo='g-'+t.id+'-',sel=/** @type {HTMLSelectElement|null} */(t.bloco?.querySelector('select[name$="-eq"]'));
      const instrumento=instrumentoAtual(t,sel?.value||SEM,v[prefixo+'perfil200']!==undefined);
      const antes=invalidos.length;
      for(const [nome,limite] of [['ajuste',100],['posicao',200],['movimento',120],['grupo',120]]){
        const inp=/** @type {HTMLInputElement|null} */(t.bloco?.querySelector('input[name$="-'+nome+'"]'));
        if(inp)marcar(inp,inp.value.trim().length>Number(limite)?'Use até '+limite+' caracteres.':'');
      }
      const ausente=/** @type {HTMLInputElement|null} */(t.bloco?.querySelector('input[name$="-naoRealizado"]'));marcar(ausente,'');
      for(const a of t.tentativas){
        const inp=/** @type {HTMLInputElement|null} */(a.wrap.querySelector('input[name$="-valor"]'));
        try{leituraProtocolo(inp?.value||'',instrumento.protocolo);marcar(inp,'');}catch(e){marcar(inp,mensagem(e));}
        const descanso=/** @type {HTMLInputElement|null} */(a.wrap.querySelector('input[name$="-descanso"]'));
        let msg='';try{const n=decimal(descanso?.value||'');if(n!==null&&(!Number.isInteger(n)||n<0||n>3600))msg='Informe descanso entre 0 e 3600 segundos (inteiro).';}catch{msg='Informe descanso em segundos (inteiro de 0 a 3600).';}marcar(descanso,msg);
        const desconforto=/** @type {HTMLInputElement|null} */(a.wrap.querySelector('input[name$="-desconforto"]'));marcar(desconforto,desconforto&&desconforto.value.trim().length>300?'Use até 300 caracteres.':'');
      }
      if(invalidos.length!==antes){
        // Uma leitura malformada não oculta as demais pendências do protocolo.
        if(!ausente?.checked&&t.tentativas.some(a=>String(v[prefixo+a.id+'-valor']??'').trim()||v[prefixo+a.id+'-interrompida']!==undefined)){
          for(const nome of requisitosMusculares(instrumento.protocolo)){
            const inp=/** @type {HTMLInputElement|null} */(t.bloco?.querySelector('input[name$="-'+nome+'"]'));
            if(inp&&!inp.value.trim())marcar(inp,({ajuste:'Informe o ajuste do aparelho para este protocolo.',posicao:'Informe a posição de coleta para este protocolo.',movimento:'Informe o movimento realizado.',grupo:'Informe o grupo muscular avaliado.'})[/** @type {'ajuste'|'posicao'|'movimento'|'grupo'} */(nome)]);
          }
        }
        continue;
      }
      const teste=coletarUm(t,v,true);
      for(const p of pendenciasMusculares(teste)){
        const inp=p.campo==='tentativa'?/** @type {HTMLInputElement|null} */(t.tentativas[0]?.wrap.querySelector('input[name$="-valor"]')):/** @type {HTMLInputElement|null} */(t.bloco?.querySelector('input[name$="-'+p.campo+'"]'));
        marcar(inp,p.mensagem);
      }
    }
    // A ordem dos controles no formulário determina o primeiro campo a receber foco.
    return [...form.querySelectorAll('input[aria-invalid="true"]')].filter(x=>invalidos.includes(/** @type {HTMLInputElement} */(x)));
  }
  return {painel,coletar,confirmar,atualizarIndicadores,validarConclusao,quantidade:()=>testes.length,contemSuspensao:()=>testes.some(t=>t.original.tipo==='suspensao')};

}

/** Coleta e revisão. A força é registrada como indicação do visor, sem classificação.
 * @param {string|null} id @param {boolean} [corrigir] @param {boolean} [guiado] */
function editarSessao(id,corrigir=false,guiado=false){
  const origem=id?estadoApp.repositorio.obter(id):null;if(id&&(!origem||origem.tipo!=='sessao')){avisar('Avaliação não encontrada. Volte ao histórico.',true);return;}const registro=corrigir?null:origem;const d=corrigir&&origem?{...origem.dados,estado:'rascunho',testeIds:{},...(origem.dados.muscular?{muscular:origem.dados.muscular.map((/** @type {any} */ t)=>({...t,id:novoId(),tentativas:t.tentativas.map((/** @type {any} */ a)=>({...a,id:novoId()}))}))}:{}),revisaoDe:origem.id,motivoRevisao:''}:registro?.dados||{avaliadoId:estadoApp.pessoaId,data:hoje(),modelo:'funcional',estado:'rascunho',resultados:{}};
  estadoApp.pessoaId=d.avaliadoId;const pendente=estadoApp.provisorioPendente?.id===estadoApp.pessoaId?estadoApp.provisorioPendente:null;const pessoa=estadoApp.repositorio.obter(estadoApp.pessoaId)||(pendente?{id:pendente.id,rev:0,dados:pendente.dados}:null);
  if(!pessoa){ir('avaliados');return;}
  estadoApp.tela='coleta';
  if(pessoa.dados.arquivado&&(!registro||d.estado==='rascunho')){ir('perfil');avisar('Reative este cadastro para iniciar ou editar uma avaliação.',true);return;}
  if(registro&&d.estado!=='rascunho'){
    const superada=superadas(estadoApp.repositorio.listarSessoes(pessoa.id)).has(registro.id);
    const linhas=linhasRelatorio(pessoa,registro,false,profissional(),superada);
    const modelo=modeloRelatorio(linhas.filter(l=>!TESTES.some(t=>l.startsWith(t.nome+': Não informado'))));
    const secoes=modelo.secoes.filter(s=>s.titulo!=='Rastreabilidade').map(s=>card(s.titulo,...s.linhas.map(l=>el('p',{},l)),s.tabela?el('dl',{class:'perfil-resumo'},...s.tabela.linhas.map(([nome,valor,classe])=>el('div',{},el('dt',{},nome),el('dd',{},[valor,classe].filter(Boolean).join(' · '))))):null));
    area('Avaliação',el('div',{class:'pilha'},card(pessoa.dados.nome,el('div',{class:'linha'},botao('PDF completo',()=>baixar(gerarPdf(linhas,undefined,profissionalPdf()),'application/pdf','avaliacao.pdf'),'primario'),botao('PDF executivo',()=>baixar(gerarPdf(linhasRelatorio(pessoa,registro,true,profissional(),superada),undefined,profissionalPdf()),'application/pdf','avaliacao-executiva.pdf')),botao('CSV',()=>baixar(csvSessao(pessoa,registro),'text/csv;charset=utf-8','avaliacao.csv')),botao('Voltar ao perfil',()=>ir('perfil')),!pessoa.dados.arquivado&&d.estado==='concluida'&&!superadas(estadoApp.repositorio.listarSessoes(pessoa.id)).has(registro.id)&&!estadoApp.repositorio.listarSessoes(pessoa.id).some(s=>s.dados.revisaoDe===registro.id&&s.dados.estado!=='descartada')&&botao('Editar avaliação (Criar revisão)',()=>editarSessao(registro.id,true))),
      d.estado==='concluida'&&botao('Anular avaliação',async()=>{if(!(await confirmarAcao('Anular esta avaliação? O registro será mantido no histórico.',{titulo:'Anular avaliação',confirmarTexto:'Anular',perigo:true})))return;try{await estadoApp.repositorio.salvar([{...registro,dados:sessao({...d,estado:'anulada'})}]);ir('perfil');avisar('Avaliação anulada.');}catch(e){avisar(mensagem(e),true);}},'perigo')),...secoes),{registroId:registro.id});
    return;
  }
  const equipamentos=estadoApp.repositorio.listar('equipamento');
  const f=el('form',{class:'pilha coleta-form'});
  let registroAtual=registro,alteracoes=0,tentouConcluir=false;const autosave=criarAutosave();
  const sessaoId=registro?.id||estadoApp.repositorio.gerarId(),testeIds={...Object.fromEntries(TESTES.map(t=>[t.id,novoId()])),...d.testeIds};
  const estadoSalvamento=el('p',{class:'estado-salvamento',role:'status','aria-atomic':'true'},registro?'Rascunho salvo.':'Salvamento automático após dados válidos.');
  const progresso=el('progress',{max:1,value:0,'aria-label':'Preenchimento dos testes funcionais',hidden:true});
  const progressoTexto=el('small',{class:'muted',hidden:true});
  const identificacao=el('p',{class:'muted',id:'coleta-identidade'});
  const proximoPasso=el('p',{class:'coleta-orientacao',id:'coleta-proximo-passo'});
  const contextoColeta=el('section',{class:'coleta-contexto','aria-label':'Dados da coleta'},
    el('strong',{},pessoa.dados.nome),identificacao,estadoSalvamento,progresso,progressoTexto);
  f.setAttribute('aria-describedby','coleta-identidade coleta-proximo-passo');
  const controles=el('div',{class:'formgrade coleta-dados-grade'},campo('data','Data da avaliação',d.data,'date',true),seletor('modelo','Tipo de avaliação',d.modelo,[...MODELOS.map(m=>[...m])]),seletor('equipamentoId','Equipamento (quando usado)',d.equipamentoId||'',[['','Não informado'],...equipamentos.map(e=>[e.id,e.dados.nome])]));
  const dataInput=controles.querySelector('input[name=data]');if(dataInput instanceof HTMLInputElement){dataInput.max=hoje();dataInput.min=pessoa.dados.nascimento;}
  vincular(f,()=>autosave.cancelar());
  const registrosAnteriores=estadoApp.repositorio.listarSessoes(pessoa.id);
  const funcionalidades=el('div',{class:'formgrade coleta-medidas-grade'},TESTES.map(t=>{const c=campo(t.id,t.nome+' ('+t.unidade+')',String(d.resultados[t.id]??''));const input=c.querySelector('input');if(input)input.inputMode='decimal';return el('div',{class:'campo-historico'},c,el('small',{class:'muted'},t.inteiro?'Número inteiro de repetições.':t.negativo?'Valor em cm; sinal negativo permitido.':t.positivo?'Tempo em segundos, maior que zero.':'Distância em metros.'),el('small',{'data-anterior':t.id,class:'muted'}),el('small',{'data-conferencia':t.id,class:'medida-atipica',hidden:true}),el('small',{'data-classificacao':t.id,class:'muted'}),input?temporizadorTeste(t,input):null);}));
  const escolher=el('details',{},el('summary',{},'Escolher testes da avaliação'),el('p',{class:'muted'},'Desmarque testes que não serão aplicados. Valores já preenchidos continuam visíveis.'),...TESTES.map(t=>{const check=el('input',{type:'checkbox',checked:true,'aria-label':t.nome,'data-teste-escolha':t.id});check.addEventListener('change',()=>{const input=/** @type {HTMLInputElement|null} */(funcionalidades.querySelector('[name="'+t.id+'"]'));const bloco=input?.closest('.campo-historico');if(input?.value){check.checked=true;return;}bloco?.toggleAttribute('hidden',!check.checked);revisar();});return el('label',{class:'linha teste-escolha'},check,t.nome);}));
  const resumo=el('div',{class:'pilha'}),preensao=painelPreensao(f,equipamentos,d.muscular??[]);const forcaCard=card('Força',preensao.painel),funcionalCard=card('Funcional',escolher,funcionalidades,!pessoa.dados.provisorio?el('details',{},el('summary',{},'Referência experimental (opcional)'),el('label',{class:'linha'},el('input',{type:'checkbox',name:'sftExperimental',checked:!!d.sftReferencia}),'Simular classificação histórica SFT (somente dados fictícios; não validada)')):null);
  /** Gera a referência experimental congelada por data, sem inventar categoria. 
   * @param {Record<string,FormDataEntryValue>} v */
  function referenciaSft(v){
    if(pessoa.dados.provisorio||!v.sftExperimental||!['funcional','combinada','completa'].includes(String(v.modelo)))return null;
    if(d.sftReferencia?.data===v.data)return d.sftReferencia;
    return {versao:'udesc-pdf-v1-experimental',data:String(v.data),idade:idadeEm(pessoa.dados.nascimento,String(v.data)),categoria:pessoa.dados.categoria};
  }
  // Histórico é imutável nesta coleta; recalcular apenas quando a data mudou.
  let dataHistorico='',anteriores=anterioresFuncionais(registrosAnteriores,pessoa.id,'',d.revisaoDe||null);
  /** Mantém o alerta científico visível sem impedir a conclusão de leituras brutas. */
  function atualizarConclusao(){
    const modelo=String(new FormData(f).get('modelo')||'');
    const motivo=motivoBloqueioConclusao(modelo,preensao.contemSuspensao());
    const aviso=motivo||avisoCientificoConclusao(modelo,preensao.contemSuspensao());
    if(avisoConclusao.textContent!==aviso)avisoConclusao.textContent=aviso;
    avisoConclusao.hidden=!aviso;
    concluir.hidden=Boolean(motivo);
    concluir.disabled=Boolean(motivo)||estadoApp.gravandoColeta;
    return motivo;
  }
  function revisar(){const v=Object.fromEntries(new FormData(f));
    const bloqueio=atualizarConclusao();
    identificacao.textContent=rotuloModelo(String(v.modelo))+' · '+(v.data?dataBr(String(v.data)):'Data a definir');
    if(dataHistorico!==String(v.data||'')){dataHistorico=String(v.data||'');anteriores=anterioresFuncionais(registrosAnteriores,pessoa.id,dataHistorico,d.revisaoDe||null);}
    for(const t of TESTES){const n=funcionalidades.querySelector('[data-anterior="'+t.id+'"]'),a=anteriores.get(t.id);if(n)n.textContent=a?(a.valor===null?'Histórico anterior: múltiplos valores em '+a.data:'Anterior: '+a.valor+' '+t.unidade+' · '+dataBr(a.data)+' (histórico)'):'Sem registro anterior';}
    const etario=modeloEtario(String(v.modelo)),selecionados=testesDoModelo(String(v.modelo)),permitidos=new Set(selecionados.map(t=>t.id));
    for(const t of TESTES){
      const check=escolher.querySelector('[data-teste-escolha="'+t.id+'"]'),input=funcionalidades.querySelector('[name="'+t.id+'"]'),preenchido=v[t.id]!==''&&v[t.id]!==undefined;
      if(check instanceof HTMLInputElement&&input instanceof HTMLInputElement){check.disabled=etario;check.closest('label')?.toggleAttribute('hidden',!permitidos.has(t.id)&&!preenchido);if(etario)check.checked=permitidos.has(t.id)||preenchido;input.closest('.campo-historico')?.toggleAttribute('hidden',!preenchido&&(!permitidos.has(t.id)||!check.checked));}
    }
    const exper=funcionalCard.querySelector('input[name=sftExperimental]');if(exper instanceof HTMLInputElement)exper.closest('details')?.toggleAttribute('hidden',etario);
    forcaCard.hidden=!temMuscular(String(v.modelo))&&!preensao.quantidade();funcionalCard.hidden=!selecionados.length&&!TESTES.some(t=>v[t.id]);resumo.replaceChildren(el('p',{},'Pessoa: '+pessoa.dados.nome+' · Data: '+dataBr(String(v.data||''))),...(selecionados.length?[el('p',{},'Testes funcionais preenchidos: '+selecionados.filter(t=>v[t.id]!==''&&v[t.id]!==undefined).length+' de '+selecionados.length)]:[]));
    let idade=null;try{if(pessoa.dados.nascimento&&v.data)idade=idadeEm(pessoa.dados.nascimento,String(v.data));}catch{}
    if(idade!==null)resumo.append(el('p',{class:'muted'},'Bateria sugerida: '+rotuloModelo(modeloSugerido(idade))));
    for(const t of TESTES){const no=funcionalidades.querySelector('[data-classificacao="'+t.id+'"]');if(!no)continue;let classe=null;try{const val=resultado(t.id,v[t.id]);if(val!==null&&!conferir(t.id,val))classe=classificarResultado(t.id,val,idade,pessoa.dados.categoria);}catch{}no.textContent=classe?'Classificação de referência: '+classe:'';}
    if(etario)resumo.append(el('p',{class:'muted'},String(v.modelo)==='senior-60-mais'?FONTE_SFT:FONTE_COOPER));
    const mostraFuncional=testesDoModelo(String(v.modelo)).length>0;
    const preenchidos=selecionados.filter(t=>v[t.id]!==''&&v[t.id]!==undefined).length;
    progresso.hidden=!mostraFuncional;progressoTexto.hidden=!mostraFuncional;progresso.max=Math.max(1,selecionados.length);progresso.value=preenchidos;progressoTexto.textContent=preenchidos+' de '+selecionados.length+' medições preenchidas (não indica validade).';
    const erros=TESTES.filter(t=>{try{resultado(t.id,v[t.id]);return false;}catch{return true;}});
    for(const t of TESTES){const campo=funcionalidades.querySelector('[name="'+t.id+'"]');if(campo instanceof HTMLInputElement){const msg=erros.includes(t)?t.inteiro?'Use um número inteiro, zero ou maior.':t.positivo?'Informe um número maior que zero.':t.negativo?'Informe um número válido em centímetros.':'Informe um número válido, zero ou maior.':'';erroCampo(campo,msg);}}
    for(const t of TESTES){const no=funcionalidades.querySelector('[data-conferencia="'+t.id+'"]');if(no){let aviso=false;try{aviso=conferir(t.id,resultado(t.id,v[t.id]));}catch{}no.toggleAttribute('hidden',!aviso);no.textContent=aviso?'Confira a digitação: valor fora da faixa de conferência (não normativa).':'';}}
    for(const t of erros)resumo.append(el('p',{class:'alerta erro'},'Medida inválida: '+t.nome));
    try{const testes=preensao.coletar(v,true);for(const t of testes){const r=resumoPreensao(t);resumo.append(el('p',{},(t.tipo==='suspensao'?'Força inferior experimental ':'Preensão ')+t.lado+': '+(t.naoRealizado?'Não realizado':r.pico===null?'Sem leitura válida':r.pico.toFixed(1)+' kg (visor)')+' · n='+r.n));}if(testes.some(t=>t.tipo==='preensao'))resumo.append(el('section',{class:'pilha'},...linhasBilaterais(compararLados(testes)).map(x=>el('p',{},x))));}catch{if(temMuscular(String(v.modelo)))resumo.append(el('p',{class:'muted'},'Confira as leituras nos campos destacados.'));}
    try{const ref=referenciaSft(v);if(ref)resumo.append(el('section',{class:'pilha'},...linhasSft(Object.fromEntries(TESTES.map(t=>[t.id,resultado(t.id,v[t.id])])),ref).map(x=>el('p',{},x))));}catch{}
    try{const estimativa=vo2Cooper(resultado('cooper-12min-v1',v['cooper-12min-v1']));if(estimativa&&!conferir('cooper-12min-v1',resultado('cooper-12min-v1',v['cooper-12min-v1'])))resumo.append(el('p',{},'VO₂máx estimado: '+estimativa.valor.toFixed(2)+' '+estimativa.unidade));}catch{}
    // A orientação usa o mesmo contrato da gravação, sem gravar ou gerar outro registro.
    let instrucao;
    const data=String(v.data||'');
    if(!data)instrucao='Informe a data da avaliação.';
    else if(data>hoje())instrucao='A data da avaliação não pode ser posterior a hoje.';
    else if(data<pessoa.dados.nascimento)instrucao='A data da avaliação não pode ser anterior ao nascimento.';
    else if(!idadeCompativel(String(v.modelo),idade))instrucao='Tipo de avaliação incompatível com a idade na data informada.';
    else if(erros.length)instrucao='Revise a medida destacada: '+erros[0].nome+'.';
    else if(bloqueio)instrucao='Você pode salvar o rascunho. A conclusão está indisponível.';
    else if(d.revisaoDe&&!String(v.motivoRevisao||'').trim())instrucao='Informe o motivo da edição antes de concluir.';
    else try{dadosAtuais(true);instrucao='Dados mínimos preenchidos. Confira a revisão antes de concluir.';}
    catch(e){instrucao=mensagem(e);if(temMuscular(String(v.modelo))){try{if(preensao.coletar(v,true).some(t=>pendenciasMusculares(t).length))instrucao='Confira os campos obrigatórios do protocolo antes de concluir.';}catch{instrucao='Confira as leituras e detalhes das tentativas.';}}}
    if(dataInput instanceof HTMLInputElement)erroCampo(dataInput,!data?'Informe a data da avaliação.':data>hoje()?'A data da avaliação não pode ser posterior a hoje.':data<pessoa.dados.nascimento?'Data anterior ao nascimento.':'');
    if(tentouConcluir&&temMuscular(String(v.modelo)))preensao.validarConclusao();
    if(proximoPasso.textContent!==instrucao)proximoPasso.textContent=instrucao;proximoPasso.hidden=guiado&&passo!==2&&!erros.length;
  }
  const dadosCard=card('Dados',controles,el('p',{class:'muted'},'18–59: Cooper, preensão palmar e força inferior. 60+: seis testes SFT, preensão palmar e força inferior. Equipamento opcional; os modelos anteriores seguem disponíveis.')),obsCard=card('Observações',d.revisaoDe?campo('motivoRevisao','Motivo da revisão',d.motivoRevisao||'','textarea'):null,campo('observacoes','Contexto e condições',d.observacoes||'','textarea'),campo('parecer','Parecer profissional',d.parecer||'','textarea'));
  dadosCard.classList.add('coleta-dados');forcaCard.classList.add('coleta-forca');funcionalCard.classList.add('coleta-funcional');obsCard.classList.add('coleta-observacoes');
  const medidas=el('div',{class:'pilha'},forcaCard,funcionalCard),campos=el('div',{class:'pilha coleta-campos'},dadosCard,medidas,obsCard);
  const avisoConclusao=el('p',{class:'alerta',role:'status',id:'limite-conclusao',hidden:true});
  const concluir=/** @type {HTMLButtonElement} */(el('button',{class:'botao primario',type:'submit',value:'concluir'},'Concluir avaliação'));
  const revisao=card('Revisão',resumo,el('div',{class:'linha'},el('button',{class:'botao',type:'submit',value:'rascunho'},'Salvar rascunho'),concluir,botao('Descartar rascunho',descartar,'perigo')));
  const lateral=el('aside',{class:'coleta-resumo','aria-label':'Resumo da avaliação'},revisao);
  let passo=0;const paginas=[dadosCard,medidas,obsCard],legendas=['Dados','Medidas','Revisão'];
  const etapas=legendas.map((nome,i)=>botao((i+1)+'. '+nome,()=>mudarEtapa(i)));
  const modo=botao('Modo guiado',()=>{guiado=!guiado;mostrarPasso();});
  const anterior=botao('Voltar etapa',()=>mudarEtapa(passo-1)),proxima=botao('Próxima etapa',()=>mudarEtapa(passo+1),'primario');
  const navegacao=el('div',{class:'linha coleta-acoes-etapa'},anterior,proxima,botao('Salvar e sair',()=>gravar(false,false))),trilha=el('div',{class:'passos-coleta','aria-label':'Etapas da avaliação'},...etapas);
  const legenda=el('p',{role:'status',class:'muted'});
  /** Controla somente a visibilidade. Os campos continuam no mesmo formulário e autosave. */
  function mostrarPasso(){f.dataset.guiado=String(guiado);f.dataset.etapa=String(passo);paginas.forEach((p,i)=>p.hidden=guiado&&i!==passo);lateral.hidden=guiado&&passo!==2;trilha.hidden=!guiado;navegacao.hidden=!guiado;modo.textContent=guiado?'Formulário completo':'Modo guiado';legenda.textContent=guiado?'Etapa '+(passo+1)+' de 3 · '+legendas[passo]:'';etapas.forEach((b,i)=>b.setAttribute('aria-current',i===passo?'step':'false'));anterior.disabled=passo===0;proxima.disabled=passo===2;}
  /** @param {number} indice */
  function mudarEtapa(indice){
    passo=Math.max(0,Math.min(2,indice));mostrarPasso();revisar();
    const titulo=[...paginas[passo].querySelectorAll('h2,h3')].find(n=>!n.closest('[hidden]'));
    if(titulo instanceof HTMLElement){titulo.tabIndex=-1;titulo.focus();}
  }
  const voltarColeta=botao(estadoApp.repositorio.obter(pessoa.id)?'Voltar ao perfil':'Voltar ao início',()=>ir(estadoApp.repositorio.obter(pessoa.id)?'perfil':'inicio'));
  f.append(contextoColeta,el('div',{class:'linha'},modo,voltarColeta),trilha,legenda,proximoPasso,avisoConclusao,el('div',{class:'coleta-layout'},campos,lateral),navegacao);
  f.addEventListener('invalid',e=>{if(!guiado)return;const i=paginas.findIndex(p=>e.target instanceof Node&&p.contains(e.target));if(i>=0){passo=i;mostrarPasso();}},true);
  mostrarPasso();
  /** Abandona a edição sem apagar identidades já registradas.
   * Usa o último commit válido, mesmo quando o formulário atual está inválido. */
  async function descartar(){
    if(estadoApp.executando||estadoApp.gravandoColeta)return;
    if(!(await confirmarAcao('Descartar este rascunho? O último registro salvo será mantido como descartado, sem entrar nos resultados.',{titulo:'Descartar rascunho',confirmarTexto:'Descartar',perigo:true})))return;
    autosave.cancelar();
    estadoApp.gravandoColeta=true;estadoApp.executando=true;
    const controlesForm=[...f.querySelectorAll('input,select,textarea,button')].map(c=>/** @type {HTMLInputElement} */(c)),estados=controlesForm.map(c=>c.disabled);controlesForm.forEach(c=>c.disabled=true);
    let ok=false;
    try{
      if(registroAtual)await estadoApp.repositorio.salvar([{...registroAtual,dados:sessao({...registroAtual.dados,estado:'descartada'})}]);
      estadoApp.coletaAlterada=false;ok=true;
    }catch(e){avisar(mensagem(e),true);}
    finally{estadoApp.gravandoColeta=false;estadoApp.executando=false;controlesForm.forEach((c,i)=>c.disabled=estados[i]);}
    if(ok){const salvo=Boolean(estadoApp.repositorio.obter(pessoa.id));if(!salvo)estadoApp.provisorioPendente=null;await ir(salvo?'perfil':'inicio');avisar('Rascunho descartado.');}
  }
  /** Gera o contrato canônico usando IDs estáveis entre salvamentos.
   * @param {boolean} finalizar */
  function dadosAtuais(finalizar){
    const v=Object.fromEntries(new FormData(f)),eq=equipamentos.find(x=>x.id===v.equipamentoId),muscular=preensao.coletar(v,finalizar);
    const anterior=registroAtual?.dados||d;
    const data=String(v.data||'');const idade=pessoa.dados.nascimento?idadeEm(pessoa.dados.nascimento,data):null;
    if(!idadeCompativel(String(v.modelo),idade))throw Error('O tipo selecionado não corresponde à idade na data da avaliação.');
    const classificacaoReferencia=d.classificacaoReferencia?.data===data?d.classificacaoReferencia:{versao:'cooper1982-sft2002-v1',data,idade,categoria:pessoa.dados.categoria};
    const dados=sessao({...v,...(muscular.length||anterior.muscular!==undefined?{muscular}:{}),...(d.revisaoDe?{revisaoDe:d.revisaoDe}:{}),avaliadoId:pessoa.id,classificacaoReferencia,...(v.sftExperimental||anterior.sftReferencia!==undefined?{sftReferencia:referenciaSft(v)}:{}),estado:finalizar?'concluida':'rascunho',resultados:Object.fromEntries(TESTES.map(t=>[t.id,v[t.id]])),testeIds,equipamento:eq?(eq.id===anterior.equipamentoId&&anterior.equipamento?anterior.equipamento:{...eq.dados,rev:eq.rev}):null});
    validarDataColeta(dados.data);
    if(dados.data<pessoa.dados.nascimento)throw new Error('Data anterior ao nascimento.');
    return dados;
  }
  /** Agenda somente um commit após a última alteração. */
  function agendar(){autosave.agendar(()=>{if(f.isConnected&&estadoApp.coletaAlterada){if(estadoApp.executando||estadoApp.gravandoColeta||estadoApp.confirmando){agendar();return;}void gravar(false,true);}});}
  /** Revela a etapa e detalhes antes de focar o campo inválido.
   * @param {Element|undefined|null} invalido */
  function focar(invalido){
    if(!(invalido instanceof HTMLElement))return;
    if(guiado){const i=paginas.findIndex(p=>p.contains(invalido));if(i>=0){passo=i;mostrarPasso();}}
    for(let d=invalido.closest('details');d;d=d.parentElement?.closest('details')??null)d.open=true;
    invalido.scrollIntoView({block:'center'});invalido.focus();
  }
  /** Salva por transação; edição durante o commit permanece pendente.
   * @param {boolean} finalizar @param {boolean} automatico */
  async function gravar(finalizar,automatico){
    if(estadoApp.executando||estadoApp.gravandoColeta||estadoApp.confirmando||!f.isConnected)return;
    const bloqueio=atualizarConclusao();
    if(finalizar&&bloqueio){avisar(bloqueio,true);return;}
    autosave.cancelar();
    const versao=alteracoes;
    if(finalizar){
      tentouConcluir=true;
      const invalidos=preensao.validarConclusao();
      if(invalidos.length){
        proximoPasso.textContent='Revise os campos destacados para concluir. Você pode salvar o rascunho.';
        proximoPasso.hidden=false;focar(invalidos[0]);if(estadoApp.coletaAlterada)agendar();return;
      }
    }
    const motivo=f.querySelector('textarea[name=motivoRevisao]');
    if(motivo instanceof HTMLTextAreaElement&&((finalizar&&!motivo.value.trim())||motivo.value.trim().length>600)){if(!automatico){erroCampo(motivo,!motivo.value.trim()?'Informe o motivo da edição.':'Use até 600 caracteres no motivo.');if(guiado){passo=2;mostrarPasso();}motivo.focus();}return;}
    /** @type {ReturnType<typeof sessao>} */ let dados;
    try{dados=dadosAtuais(finalizar);}catch(e){
      if(finalizar&&temMuscular(String(new FormData(f).get('modelo')))){
        proximoPasso.textContent=mensagem(e);proximoPasso.hidden=false;
        const invalido=f.querySelector('[aria-invalid="true"]');
        const botoes=[...preensao.painel.querySelectorAll('button')],primeiro=botoes.find(b=>b.textContent==='Adicionar preensão direita'),inferior=botoes.find(b=>b.textContent==='Adicionar força inferior — direito');
        focar(invalido||(mensagem(e).includes('força inferior')?inferior:primeiro));if(estadoApp.coletaAlterada)agendar();
      }else{estadoSalvamento.textContent=automatico?(temMuscular(String(new FormData(f).get('modelo')))&&f.querySelector('[aria-invalid="true"]')?'Rascunho não salvo: confira os campos destacados.':'Não salvo: '+mensagem(e)):'Alterações não salvas.';if(!automatico){avisar(mensagem(e),true);focar(f.querySelector('[aria-invalid="true"]'));}}
      return;
    }
    if(!registroAtual&&pendente&&!Object.values(dados.resultados).some(v=>v!==null)&&!dados.muscular?.some(t=>resumoPreensao(t).n>0)&&!( !finalizar&&dados.muscular?.length)&&!dados.observacoes.trim()&&!dados.parecer.trim()){if(!automatico)avisar('Informe uma medida ou observação antes de salvar a avaliação sem cadastro.',true);return;}
    const verificar=atipicos(dados.resultados);
    if(finalizar&&verificar.length&&!(await confirmarAcao('Confira as medidas atípicas (faixas de conferência, não limites fisiológicos): '+verificar.map(id=>{const t=TESTES.find(t=>t.id===id);return (t?.nome||id)+': '+dados.resultados[id]+' '+(t?.unidade||'')+' (conferência '+faixas[id].join(' a ')+')';}).join('; ')+'. Confirmar os valores digitados?',{titulo:'Conferir medidas atípicas',confirmarTexto:'Confirmar valores'}))){if(estadoApp.coletaAlterada)agendar();return;}
    if(finalizar&&!(await confirmarAcao('Confirmar conclusão desta avaliação?\nTestes funcionais preenchidos: '+Object.values(dados.resultados).filter(v=>v!==null).length+' de '+TESTES.length+'; testes musculares realizados: '+(dados.muscular?.filter(t=>!t.naoRealizado).length||0)+'; não realizados: '+(dados.muscular?.filter(t=>t.naoRealizado).length||0)+'.\nConfira as medidas e o parecer antes de concluir. '+avisoCientificoConclusao(dados.modelo,Boolean(dados.muscular?.some(t=>t.tipo==='suspensao'))),{titulo:'Concluir avaliação',confirmarTexto:'Confirmar e concluir'}))){if(estadoApp.coletaAlterada)agendar();return;}
    if(finalizar&&verificar.length)dados=sessao({...dados,atipicosConfirmados:verificar});
    estadoApp.gravandoColeta=true;estadoApp.executando=true;
    const controlesSalvar=[...f.querySelectorAll(automatico?'button':'input,select,textarea,button')].map(c=>/** @type {HTMLInputElement} */(c)),estados=controlesSalvar.map(c=>c.disabled);controlesSalvar.forEach(c=>c.disabled=true);
    estadoSalvamento.textContent='Salvando…';
    let sair=false;
    try{
      const lote=[],provisorio=estadoApp.provisorioPendente;if(provisorio&&provisorio.id===pessoa.id&&!estadoApp.repositorio.obter(pessoa.id))lote.push({id:pessoa.id,tipo:'avaliado',rev:0,dados:provisorio.dados});lote.push({id:sessaoId,tipo:'sessao',rev:registroAtual?.rev||0,dados});await estadoApp.repositorio.salvar(lote);if(estadoApp.provisorioPendente?.id===pessoa.id)estadoApp.provisorioPendente=null;
      registroAtual=estadoApp.repositorio.obter(sessaoId);voltarColeta.textContent='Voltar ao perfil';salvarRota(sessaoId);
      preensao.confirmar(dados.muscular??[]);
      estadoApp.coletaAlterada=alteracoes!==versao;
      estadoSalvamento.textContent=estadoApp.coletaAlterada?'Alterações aguardando salvamento.':'Rascunho salvo automaticamente.';
      sair=!automatico;
    }catch(e){require('../nucleo/eventos.cjs').registrarEvento('GRAVACAO_FALHOU');estadoApp.coletaAlterada=true;estadoSalvamento.textContent=automatico?'Não salvo: '+mensagem(e):'Alterações não salvas.';if(!automatico)avisar(mensagem(e),true);}
    finally{estadoApp.gravandoColeta=false;estadoApp.executando=false;controlesSalvar.forEach((c,i)=>c.disabled=estados[i]);atualizarConclusao();}
    if(sair){estadoApp.coletaAlterada=false;ir('perfil');avisar(finalizar?'Avaliação concluída e salva.':'Rascunho salvo.');if(finalizar)void copiaExternaAposAvaliacao();}
    else if(alteracoes!==versao&&estadoApp.coletaAlterada)agendar();
  }
  /** Registra alterações reais sem gravar dados inválidos. */
  let ultimaEntrada='';
  function mudouColeta(){const entrada=JSON.stringify([...new FormData(f)]);if(entrada===ultimaEntrada)return;ultimaEntrada=entrada;alteracoes++;estadoApp.coletaAlterada=true;estadoSalvamento.textContent='Alterações aguardando salvamento.';revisar();agendar();}
  f.addEventListener('input',e=>{const c=e.target;if(c instanceof HTMLTextAreaElement&&c.name==='motivoRevisao'&&c.value.trim()&&c.value.trim().length<=600)erroCampo(c,'');});
  f.addEventListener('input',mudouColeta);f.addEventListener('change',mudouColeta);
  f.addEventListener('submit',e=>{e.preventDefault();void gravar(/** @type {HTMLButtonElement|null} */(e.submitter)?.value==='concluir',false);});
  ultimaEntrada=JSON.stringify([...new FormData(f)]);revisar();preensao.atualizarIndicadores();area((corrigir||d.revisaoDe?'Editar avaliação · ':'Nova avaliação · ')+(pessoa.dados.provisorio?'Sem cadastro':pessoa.dados.nome),f,{registroId:id,revisao:corrigir,guiado});
}
module.exports={painelCronometro,painelPreensao,editarSessao};

