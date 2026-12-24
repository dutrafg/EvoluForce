// @ts-check
'use strict';
const {vincular}=require('./ciclo.cjs');
const {VERSAO,REVISAO}=require('../nucleo/versao.cjs');
const {area,ir,renderizar,reiniciarSessao}=require('./shell.cjs');
const {formulario,avisar,seletor,campo,card,vazio,paginado,el,botao,mensagem,confirmarAcao}=require('./componentes.cjs');
const {estadoApp,inspecao,demonstracao,notificacoesInstalacao,profissional,hoje,prefixoPreferencias}=require('./contexto.cjs');
const {disponibilidade}=require('../muscular/preensao.cjs');
const {equipamento,estadoCalibracao}=require('../equipamentos/contrato.cjs');

const {historicoEquipamento}=require('../armazenamento/repositorio.cjs');

const {baixar,painelPastas}=require('./arquivos.cjs');
const backup=require('../backup/arquivo.cjs');

const {TESTES}=require('../funcional/protocolos.cjs');
const {REFERENCIAS}=require('../cientifico/referencias.cjs');

const {painelDiagnostico}=require('./diagnostico.cjs');
/** Referência única do ouvinte de instalação para impedir acúmulo de nós desconectados. */
/** @type {EventListener|null} */ let ouvinteInstalacao=null;

/** Editor de equipamento separado; uma alteração cria nova revisão, não altera sessões antigas.
 * @param {any} registro */
function editarEquipamento(registro){
  const d=registro?.dados||{};
  estadoApp.tela='equipamento';
  const form=formulario(async v=>{
    await estadoApp.repositorio.salvar([{id:registro?.id||estadoApp.repositorio.gerarId(),tipo:'equipamento',rev:registro?.rev||0,dados:equipamento(v)}]);
    estadoApp.coletaAlterada=false;ir('ajustes');avisar('Equipamento salvo. O cadastro não valida o instrumento. '+disponibilidade(v));
  },'Salvar equipamento',seletor('tipo','Tipo',d.tipo||'cronometro',[['cronometro','Cronômetro'],['dinamometro','Dinamômetro de preensão'],['suspensao','Balança de suspensão'],['outro','Outro']]),campo('nome','Nome',d.nome||'','text',true),campo('modelo','Modelo',d.modelo||''),campo('edicao','Edição / identificação',d.edicao||'','text',true),campo('observacoes','Observações',d.observacoes||'','textarea'),campo('calibracao','Calibração informada (opcional)',d.calibracao||'','date'),campo('validadeCalibracao','Validade informada (opcional)',d.validadeCalibracao||'','date'),campo('certificado','Referência do certificado (opcional)',d.certificado||''));form.prepend(el('p',{class:'muted'},'Informe o tipo e modelo reais. Qualquer dinamômetro cadastrado pode ser selecionado na preensão; a balança de suspensão na força inferior. É possível registrar manualmente sem equipamento.'));form.addEventListener('input',()=>{estadoApp.coletaAlterada=true;});area(registro?'Editar equipamento':'Cadastrar equipamento',form,{registroId:registro?.id||null});
}

 /** Exibe edições cifradas preservadas e sinaliza lacunas legadas sem fabricar dados.
 * @param {any} e */
function verHistoricoEquipamento(e){
  const h=historicoEquipamento(e);estadoApp.tela='historico-equipamento';
  area('Histórico de equipamento',card(e.dados.nome,h[0].rev>1?vazio('Revisões anteriores a '+h[0].rev+' não estão disponíveis no catálogo legado.'):null,paginado([...h].reverse(),r=>el('div',{class:'pilha'},el('strong',{},'Revisão '+r.rev+' · '+r.dados.edicao),el('p',{},r.dados.nome+' · '+r.dados.modelo),vazio(r.dados.observacoes||'Sem observações'),vazio('Calibração: '+(r.dados.calibracao||'Não informada')+' · Validade: '+(r.dados.validadeCalibracao||'Não informada')+' · Certificado: '+(r.dados.certificado||'Não informado'))),20),botao('Voltar aos ajustes',()=>ir('ajustes'))),{registroId:e.id});
}

 /** Mostra capacidade local sem confundir instalação, persistência e validação física. */
function painelDispositivo(){
  const painel=el('div',{class:'pilha'}),estado=el('p',{role:'status',class:'estado-salvamento'},'Consultando armazenamento…');
  const modo=el('p',{}),instalar=botao('Instalar aplicativo',async()=>{
    const evento=estadoApp.eventoInstalacao;if(!evento)return;estadoApp.eventoInstalacao=null;atualizarInstalacao();
    try{await evento.prompt();const escolha=await evento.userChoice;avisar(escolha.outcome==='accepted'?'Solicitação de instalação aceita pelo navegador. Confirme o ícone no dispositivo.':'Instalação não realizada.');}catch(e){avisar(mensagem(e),true);}
  },'primario');
  /** Renderiza somente controles disponíveis no dispositivo. */
  function atualizarInstalacao(){
    const standalone=window.matchMedia('(display-mode: standalone)').matches;
    modo.textContent=inspecao?'HTML de inspeção: instalação e atualização PWA desativadas.':standalone?'Modo de exibição independente detectado.':'Modo navegador. Para instalar, use a opção do navegador se estiver disponível.';
    instalar.hidden=inspecao||standalone||!estadoApp.eventoInstalacao;
  }
  /** Consulta status, sem solicitar permissão automaticamente. */
  async function capacidade(){
    try{const persistente=await navigator.storage?.persisted?.(),e=await navigator.storage?.estimate?.();
      estado.textContent=(persistente===true?'Armazenamento persistente concedido.':persistente===false?'Armazenamento persistente não concedido.':'Persistência não informada.')+(e?.quota!==undefined&&e?.usage!==undefined?' Ocupação aproximada: '+(e.usage/1048576).toFixed(1)+' / '+(e.quota/1048576).toFixed(1)+' MiB.':'');
    }catch{estado.textContent='Não foi possível consultar a capacidade. Guarde cópias externas.';}
  }
  const pedir=botao('Solicitar armazenamento persistente',async()=>{try{const concedido=await navigator.storage.persist();avisar(concedido?'Persistência concedida. Ainda é necessário manter backup.':'Solicitação de persistência não concedida.');}catch(e){avisar(mensagem(e),true);}await capacidade();});
  pedir.hidden=inspecao||typeof navigator.storage?.persist!=='function';
  if(ouvinteInstalacao)notificacoesInstalacao.removeEventListener('mudou',ouvinteInstalacao);
  ouvinteInstalacao=()=>{if(painel.isConnected)atualizarInstalacao();else if(ouvinteInstalacao){notificacoesInstalacao.removeEventListener('mudou',ouvinteInstalacao);ouvinteInstalacao=null;}};
  notificacoesInstalacao.addEventListener('mudou',ouvinteInstalacao);
  const ouvinteLocal=ouvinteInstalacao;vincular(painel,()=>{notificacoesInstalacao.removeEventListener('mudou',ouvinteLocal);if(ouvinteInstalacao===ouvinteLocal)ouvinteInstalacao=null;});
  atualizarInstalacao();void capacidade();painel.append(modo,instalar,estado,pedir,vazio('A disponibilidade técnica não substitui testes de instalação e funcionamento em Android e Windows reais.'));
  return painel;
}

/** Mantém a atualização manual acessível sem reiniciar automaticamente uma coleta. */
function painelAtualizacao(){
  const painel=el('div',{class:'pilha'});
  const estado=el('p',{class:'muted',role:'status','aria-live':'polite'},inspecao?'A atualização está desativada no HTML de inspeção.':'Verifique se existe uma versão mais recente do aplicativo.');
  /** @type {ServiceWorkerRegistration|null} */ let registro=null;
  const abortador=new AbortController();let timer=0;
  vincular(painel,()=>{abortador.abort();window.clearTimeout(timer);});
  /** Habilita a aplicação apenas quando há uma nova versão aguardando. */
  function sincronizar(){
    const pendente=registro?.waiting||null;
    const disponivel=Boolean(pendente&&navigator.serviceWorker?.controller&&!estadoApp.atualizacaoSolicitada);
    aplicar.disabled=inspecao||!disponivel;
    if(disponivel){estadoApp.atualizar=pendente;estado.textContent='Nova atualização disponível. Salve o trabalho e escolha Aplicar atualização.';}
    return disponivel;
  }
  /** Observa a conclusão da instalação sem pressionar a atualização durante a coleta. */
  function observar(){
    const instalando=registro?.installing;
    if(!instalando)return;
    estado.textContent='Preparando a nova versão…';
    instalando.addEventListener('statechange',()=>{
      if(!painel.isConnected)return;
      if(instalando.state==='installed'){
        if(!sincronizar())estado.textContent='Aplicativo preparado. Nenhuma nova atualização pendente.';
      }else if(instalando.state==='redundant')estado.textContent='A atualização não foi instalada. Tente verificar novamente.';
    },{signal:abortador.signal});
  }
  const verificar=botao('Verificar atualizações',async()=>{
    if(inspecao)return;
    if(!('serviceWorker'in navigator)){estado.textContent='Este navegador não oferece suporte à atualização PWA.';return;}
    verificar.disabled=true;
    estado.textContent='Procurando atualizações…';
    try{
      registro=await navigator.serviceWorker.getRegistration()||await navigator.serviceWorker.register('./sw.js');
      if(abortador.signal.aborted||sincronizar())return;
      registro.removeEventListener('updatefound',observar);
      registro.addEventListener('updatefound',observar,{once:true,signal:abortador.signal});
      await registro.update();
      if(abortador.signal.aborted||sincronizar())return;
      if(registro.installing)observar();
      else estado.textContent='Nenhuma atualização disponível no momento. Você já está na versão publicada.';
    }catch(e){estado.textContent='Não foi possível verificar as atualizações: '+mensagem(e);}
    finally{verificar.disabled=false;}
  },'primario');
  const aplicar=botao('Aplicar atualização',async()=>{
    const pendente=registro?.waiting||null;
    if(!pendente){sincronizar();estado.textContent='Nenhuma atualização pronta. Use Verificar atualizações.';return;}
    if(estadoApp.coletaAlterada||estadoApp.gravandoColeta||estadoApp.executando||estadoApp.exportando){
      estado.textContent='Salve e conclua a operação atual antes de aplicar a atualização.';
      return;
    }
    if(!(await confirmarAcao('Aplicar a nova versão agora? Confirme que suas avaliações e alterações estão salvas.',{titulo:'Aplicar atualização',confirmarTexto:'Aplicar agora'})))return;
    estadoApp.atualizacaoSolicitada=true;
    estado.textContent='Aplicando atualização. A página será recarregada após a ativação segura.';
    aplicar.disabled=true;
    pendente.postMessage('ATIVAR');
  });
  aplicar.disabled=true;
  verificar.disabled=inspecao;
  painel.append(el('div',{class:'linha'},verificar,aplicar),estado);
  if(!inspecao&&'serviceWorker'in navigator){
    // A instalação pode terminar entre a abertura do painel e o evento statechange.
    // Consulta o registro da página enquanto o painel existe, mesmo se perdeu o evento.
    async function consultarPendente(){
      if(!painel.isConnected)return;
      try{registro=await navigator.serviceWorker.getRegistration()||null;if(painel.isConnected)sincronizar();}catch{}
      if(!abortador.signal.aborted&&painel.isConnected)timer=window.setTimeout(consultarPendente,1000);
    }
    timer=window.setTimeout(consultarPendente,0);
  }
  return painel;
}

/** Ajustes locais, biblioteca, exportação e diagnóstico. */
function ajustes(){
  const eqs=estadoApp.repositorio.listar('equipamento'),reg=estadoApp.repositorio.listar('preferencias')[0];
  const historico=el('div',{class:'pilha'});
  estadoApp.repositorio.diasSnapshot().then(dias=>historico.replaceChildren(el('p',{class:'muted'},dias.length?'Snapshots locais (não são cópias externas)':'Nenhum snapshot automático ainda.'),...dias.map(dia=>formulario(async d=>{const dados=await estadoApp.repositorio.abrirSnapshot(dia);await baixar(await backup.exportar(dados,d.senha),'application/json','evoluforce-snapshot-'+dia+'.json');},'Exportar snapshot '+dia,campo('senha','Senha própria do arquivo','','password',true))))).catch(()=>historico.append(vazio('Histórico de snapshots indisponível.')));
  const backupForm=formulario(async d=>{const conteudo=await backup.exportar(estadoApp.repositorio.exportar(),d.senha);if(await baixar(conteudo,'application/json','evoluforce-backup-'+hoje()+'-'+new Date().toTimeString().slice(0,8).replaceAll(':','')+'.json'))try{localStorage.setItem(prefixoPreferencias+'ultima-exportacao-backup',new Date().toISOString());}catch{}},'Exportar backup',campo('senha','Senha própria do backup','','password',true));
  const restauracao=formulario(async d=>{const arquivo=/** @type {HTMLInputElement|null} */(restauracao.querySelector('input[type=file]'))?.files?.[0];if(!arquivo)throw new Error('Selecione o backup.');if(arquivo.size>50000000)throw new Error('Arquivo grande demais.');const dados=await backup.importar(await arquivo.text(),d.senha);const origemDemo=require('../demonstracao/amostra.cjs').contemDemonstracao(dados);if(!demonstracao&&origemDemo)throw Error('Este backup contém exemplos de demonstração. Restaure no HTML DEMO, não em um banco de uso real.');if(demonstracao&&!origemDemo)throw Error('O HTML DEMO não importa backups de uso normal. Abra a inspeção sem exemplos.');const plano=estadoApp.repositorio.simularRestauracao(dados);if(plano.conflitos)throw new Error(plano.conflitos+' identidades divergentes. Nada foi alterado.');if(!(await confirmarAcao('Importar '+plano.novos+' novos registros e manter '+plano.iguais+' idênticos? Nenhum registro será sobrescrito.',{titulo:'Confirmar restauração',confirmarTexto:'Importar registros'})))return;const r=await estadoApp.repositorio.restaurar(dados);renderizar();avisar('Restauração conferida: '+r.novos+' novos registros.');},'Verificar e restaurar backup',campo('senha','Senha do backup','','password',true),el('label',{class:'campo'},'Arquivo de backup',el('input',{type:'file',name:'arquivo',accept:'.json',required:true})));
  const verificacao=formulario(async d=>{
    const arquivo=/** @type {HTMLInputElement|null} */(verificacao.querySelector('input[type=file]'))?.files?.[0];
    if(!arquivo||arquivo.size>50000000)throw new Error('Selecione um arquivo de backup válido, de até 50 MB.');
    const resultado=await backup.verificar(await arquivo.text(),d.senha);estadoApp.ultimoBackupVerificado=new Date().toISOString();
    renderizar();avisar('Cópia autenticada: '+resultado.registros+' registros. Nenhum dado foi restaurado.');
  },'Verificar cópia sem restaurar',campo('senha','Senha da cópia a verificar','','password',true),el('label',{class:'campo'},'Arquivo para conferência',el('input',{type:'file',name:'arquivo-verificacao',accept:'.json',required:true})));
  // A exportação é o único botão primário deste grupo. Senhas independentes não são reaproveitadas entre arquivos.
  for(const f of [restauracao,verificacao])f.querySelector('button[type=submit]')?.classList.remove('primario');
  const conferirCofre=botao('Conferir integridade do armazenamento',async()=>{if(estadoApp.executando||estadoApp.repositorio.ocupado)return;conferirCofre.disabled=true;estadoApp.executando=true;try{await estadoApp.repositorio.verificarIntegridade();avisar('Cofre local autenticado: integridade conferida, sem alteração dos registros.');}catch(e){require('../nucleo/eventos.cjs').registrarEvento('INTEGRIDADE_FALHOU');avisar('Não foi possível confirmar a integridade. '+mensagem(e)+' Preserve os dados e confira uma cópia externa.',true);}finally{estadoApp.executando=false;conferirCofre.disabled=false;}});
  const recuperacao=card('Conferência e recuperação',conferirCofre,vazio(estadoApp.ultimaCopiaExterna?'Última gravação externa completa confirmada nesta sessão: '+new Date(estadoApp.ultimaCopiaExterna).toLocaleString('pt-BR'):'Nenhuma gravação externa completa confirmada nesta sessão. Downloads não são confirmação de arquivo gravado.'),vazio(estadoApp.ultimoBackupVerificado?'Última cópia autenticada nesta sessão: '+new Date(estadoApp.ultimoBackupVerificado).toLocaleString('pt-BR'):'Verifique periodicamente a cópia externa e a senha.'),verificacao,vazio('Não existe recuperação remota de senhas de backups ou de cofres antigos. Para recuperar dados de um backup independente, use um perfil separado do navegador e restaure sem apagar o cofre original.'));
  const conta=card('Preferências',seletor('tema','Tema',document.documentElement.dataset.tema||'sistema',[['sistema','Sistema'],['claro','Claro'],['escuro','Escuro']]),seletor('paleta','Paleta',document.documentElement.dataset.paleta||'original',[['original','Original'],['oceano','Oceano'],['esmeralda','Esmeralda'],['grafite','Grafite'],['ameixa','Ameixa']]),seletor('modo','Modo de apresentação',document.documentElement.dataset.modo||'essencial',[['essencial','Essencial'],['avancado','Avançado']]),formulario(async d=>{await estadoApp.repositorio.salvar([{id:reg?.id||estadoApp.repositorio.gerarId(),tipo:'preferencias',rev:reg?.rev||0,dados:{profissional:d.profissional.slice(0,160),cref:d.cref.slice(0,40),estabelecimento:d.estabelecimento.slice(0,120),contato:d.contato.slice(0,120)}}]);renderizar();avisar('Preferência salva.');},'Salvar profissional',campo('profissional','Nome profissional (ou nome e registro legado)',profissional()),campo('cref','Registro profissional / CREF',reg?.dados.cref||''),campo('estabelecimento','Estabelecimento',reg?.dados.estabelecimento||''),campo('contato','Contato profissional (opcional)',reg?.dados.contato||'')));
  const equipamentosCard=card('Equipamentos',eqs.length?eqs.map(e=>el('article',{class:'registro-equipamento'},el('div',{class:'pilha registro-equipamento-info'},el('strong',{},e.dados.nome),el('span',{class:'muted'},e.dados.edicao+' · revisão '+e.rev),vazio(estadoCalibracao(e.dados,hoje())),vazio(disponibilidade(e.dados))),el('div',{class:'linha'},botao('Editar equipamento',()=>editarEquipamento(e)),botao('Histórico de edições',()=>verHistoricoEquipamento(e))))):vazio('Nenhum equipamento cadastrado.'),botao('Cadastrar equipamento',()=>editarEquipamento(null),'primario'));
  const biblioteca=card('Biblioteca',el('p',{},'Protocolos funcionais versionados'),TESTES.map(t=>el('p',{},t.nome+' · '+t.id)),el('p',{class:'muted'},'SFT: comparação com faixas de Jones e Rikli (2002), 60–94 anos. Cooper: classificação de referência por idade e sexo e VO₂máx estimado, não medição laboratorial.'),el('details',{},el('summary',{},'Referências e situação de validação'),...REFERENCIAS.map(r=>el('div',{class:'pilha referencia'},el('strong',{},r.nome),vazio(r.fonte),vazio(r.estado)))));
  const pastas=card('Pastas de arquivos',painelPastas()),copias=card('Backup e restauração',vazio('Guarde cópias externas. Restauração preserva registros atuais; divergências bloqueiam a operação.'),backupForm,el('details',{},el('summary',{},'Snapshots locais'),historico),el('details',{open:true},el('summary',{},'Restaurar backup'),restauracao));
  const diagnostico=painelDiagnostico();
  const sistema=card('Segurança e distribuição',el('p',{class:'muted'},'Versão '+VERSAO+' · '+REVISAO+' · Candidata de inspeção com dados fictícios, não homologada para uso real.'),painelDispositivo(),painelAtualizacao(),vazio('Entrada direta: a chave local não exige senha. Proteja o acesso ao seu computador ou celular.'),botao('Reiniciar sessão',reiniciarSessao));
  const privacidade=card('Privacidade local',vazio('Os registros são cifrados localmente, mas a chave é mantida no navegador para entrada direta. Isso não impede o acesso por outras pessoas que utilizem o mesmo perfil. PDFs compartilhados não são cifrados pelo aplicativo. Não inclua informações desnecessárias nas observações.'),vazio('Consulte o perfil para exportar uma cópia individual cifrada. A versão candidata não substitui política de privacidade, análise de base legal, retenção ou atendimento de solicitações de titulares.'));
  const homologacao=card('Antes de usar com dados reais',
    el('ul',{},...[
      'PWA: instalar, reabrir sem internet, testar atualização e confirmar que o cadastro e o rascunho continuam salvos.',
      'Recuperação: exportar uma cópia e restaurar em um perfil isolado, só com dados fictícios.',
      'Protocolos: validar instrumento e método de força inferior, preensão e referências de classificação; não tratar a simulação SFT ou o Cooper como medidas clínicas.',
      'Privacidade e acessibilidade: aprovar a política de acesso, compartilhamento e retenção e testar teclado, zoom e leitor de tela.',
      'Distribuição: confirmar os direitos de uso das referências antes de divulgar o aplicativo ou as tabelas.'
    ].map(item=>el('li',{},item))),
    vazio('Testes automatizados não substituem essas verificações. Esta versão continua em homologação.'));
  const grupos=[{id:'conta',nome:'Conta',paineis:[conta]},{id:'equipamentos',nome:'Equipamentos',paineis:[equipamentosCard,biblioteca]},{id:'dados',nome:'Dados e backup',paineis:[copias,pastas,recuperacao,privacidade]},{id:'sistema',nome:'Sistema',paineis:[sistema,require('./operacao.cjs').historicoEventos(),homologacao,diagnostico]}];
  const opcoes=[...grupos.map(({id,nome})=>({id,nome})),{id:'todos',nome:'Todos os ajustes'}];
  const navegacao=el('div',{class:'filtro-ajustes',role:'group','aria-label':'Exibir seção de ajustes'});
  const paineis=el('div',{class:'pilha'},...grupos.flatMap(g=>g.paineis));
  const botoes=opcoes.map(g=>botao(g.nome,()=>{estadoApp.ajustesGrupo=g.id;atualizarGrupos();}));
  /** Mostra o grupo sem destruir campos preenchidos ou cancelar uma auditoria em execução. */
  function atualizarGrupos(){for(const g of grupos)for(const p of g.paineis)p.hidden=estadoApp.ajustesGrupo!=='todos'&&estadoApp.ajustesGrupo!==g.id;botoes.forEach((b,i)=>{const ativo=opcoes[i].id===estadoApp.ajustesGrupo;b.setAttribute('aria-pressed',String(ativo));b.classList.toggle('primario',ativo);});}
  navegacao.append(...botoes);atualizarGrupos();return el('div',{class:'pilha ajustes-layout'},navegacao,paineis);
}
module.exports={editarEquipamento,verHistoricoEquipamento,painelDispositivo,ajustes};

