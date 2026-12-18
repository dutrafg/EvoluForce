// @ts-check
'use strict';
const {area,ir,renderizar,login}=require('./shell.cjs');
const {formulario,avisar,seletor,campo,card,vazio,paginado,el,botao,mensagem}=require('./componentes.cjs');
const {estadoApp,inspecao,notificacoesInstalacao,profissional}=require('./contexto.cjs');
const {equipamento}=require('../equipamentos/contrato.cjs');

const {historicoEquipamento}=require('../armazenamento/repositorio.cjs');

const {baixar,painelPastas}=require('./arquivos.cjs');
const backup=require('../backup/arquivo.cjs');

const {TESTES}=require('../funcional/protocolos.cjs');

const {painelDiagnostico}=require('./diagnostico.cjs');

/** Editor de equipamento separado; uma alteração cria nova revisão, não altera sessões antigas.
 * @param {any} registro */
function editarEquipamento(registro){
  const d=registro?.dados||{};
  area(registro?'Editar equipamento':'Cadastrar equipamento',formulario(async v=>{
    await estadoApp.repositorio.salvar([{id:registro?.id||estadoApp.repositorio.gerarId(),tipo:'equipamento',rev:registro?.rev||0,dados:equipamento(v)}]);
    ir('ajustes');avisar('Equipamento salvo. O cadastro não valida o instrumento.');
  },'Salvar equipamento',seletor('tipo','Tipo',d.tipo||'cronometro',[['cronometro','Cronômetro'],['dinamometro','Dinamômetro de preensão'],['suspensao','Balança de suspensão'],['outro','Outro']]),campo('nome','Nome',d.nome||'','text',true),campo('modelo','Modelo',d.modelo||''),campo('edicao','Edição / identificação',d.edicao||'','text',true),campo('observacoes','Observações',d.observacoes||'','textarea')));
}

 /** Exibe edições cifradas preservadas e sinaliza lacunas legadas sem fabricar dados.
 * @param {any} e */
function verHistoricoEquipamento(e){
  const h=historicoEquipamento(e);
  area('Histórico de equipamento',card(e.dados.nome,h[0].rev>1?vazio('Revisões anteriores a '+h[0].rev+' não estão disponíveis no catálogo legado.'):null,paginado([...h].reverse(),r=>el('div',{class:'pilha'},el('strong',{},'Revisão '+r.rev+' · '+r.dados.edicao),el('p',{},r.dados.nome+' · '+r.dados.modelo),vazio(r.dados.observacoes||'Sem observações')),20),botao('Voltar aos ajustes',()=>ir('ajustes'))));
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
  notificacoesInstalacao.addEventListener('mudou',()=>{if(painel.isConnected)atualizarInstalacao();},{once:true});
  atualizarInstalacao();void capacidade();painel.append(modo,instalar,estado,pedir,vazio('A disponibilidade técnica não substitui testes de instalação e funcionamento em Android e Windows reais.'));
  return painel;
}

/** Ajustes locais, biblioteca, exportação e diagnóstico. */
function ajustes(){
  const eqs=estadoApp.repositorio.listar('equipamento'),reg=estadoApp.repositorio.listar('preferencias')[0];
  const historico=el('div',{class:'pilha'});
  estadoApp.repositorio.diasSnapshot().then(dias=>historico.replaceChildren(el('p',{class:'muted'},dias.length?'Snapshots locais (não são cópias externas)':'Nenhum snapshot automático ainda.'),...dias.map(dia=>formulario(async d=>{const dados=await estadoApp.repositorio.abrirSnapshot(dia);await baixar(await backup.exportar(dados,d.senha),'application/json','evoluforce-snapshot-'+dia+'.json');},'Exportar snapshot '+dia,campo('senha','Senha própria do arquivo','','password',true))))).catch(()=>historico.append(vazio('Histórico de snapshots indisponível.')));
  const backupForm=formulario(async d=>{const conteudo=await backup.exportar(estadoApp.repositorio.exportar(),d.senha);await baixar(conteudo,'application/json','evoluforce-backup.json');},'Exportar backup',campo('senha','Senha própria do backup','','password',true));
  const restauracao=formulario(async d=>{const arquivo=/** @type {HTMLInputElement|null} */(restauracao.querySelector('input[type=file]'))?.files?.[0];if(!arquivo)throw new Error('Selecione o backup.');if(arquivo.size>50000000)throw new Error('Arquivo grande demais.');const dados=await backup.importar(await arquivo.text(),d.senha);const plano=estadoApp.repositorio.simularRestauracao(dados);if(plano.conflitos)throw new Error(plano.conflitos+' identidades divergentes. Nada foi alterado.');if(!confirm('Importar '+plano.novos+' novos registros e manter '+plano.iguais+' idênticos? Nenhum registro será sobrescrito.'))return;const r=await estadoApp.repositorio.restaurar(dados);renderizar();avisar('Restauração conferida: '+r.novos+' novos registros.');},'Verificar e restaurar backup',campo('senha','Senha do backup','','password',true),el('label',{class:'campo'},'Arquivo de backup',el('input',{type:'file',name:'arquivo',accept:'.json',required:true})));
  return el('div',{class:'pilha'},card('Preferências',seletor('tema','Tema',document.documentElement.dataset.tema||'sistema',[['sistema','Sistema'],['claro','Claro'],['escuro','Escuro']]),seletor('paleta','Paleta',document.documentElement.dataset.paleta||'original',[['original','Original'],['oceano','Oceano'],['esmeralda','Esmeralda'],['grafite','Grafite'],['ameixa','Ameixa']]),seletor('modo','Modo de apresentação',document.documentElement.dataset.modo||'essencial',[['essencial','Essencial'],['avancado','Avançado']]),formulario(async d=>{await estadoApp.repositorio.salvar([{id:reg?.id||estadoApp.repositorio.gerarId(),tipo:'preferencias',rev:reg?.rev||0,dados:{profissional:d.profissional.slice(0,160)}}]);renderizar();avisar('Preferência salva.');},'Salvar profissional',campo('profissional','Nome e registro profissional',profissional()))),
    card('Equipamentos',eqs.length?eqs.map(e=>el('div',{class:'linha'},el('strong',{},e.dados.nome),el('span',{class:'muted'},e.dados.edicao+' · revisão '+e.rev),botao('Editar equipamento',()=>editarEquipamento(e)),botao('Histórico de edições',()=>verHistoricoEquipamento(e)))):vazio('Nenhum equipamento cadastrado.'),botao('Cadastrar equipamento',()=>editarEquipamento(null),'primario')),
    card('Biblioteca',el('p',{},'Protocolos funcionais versionados'),TESTES.map(t=>el('p',{},t.nome+' · '+t.id)),el('p',{class:'muted'},'SFT: simulação histórica optativa, sem validação científica. VO₂máx Cooper é estimativa indireta, não medição laboratorial.')),
    card('Pastas de arquivos',painelPastas()),card('Backup e restauração',vazio('Guarde cópias externas. Restauração preserva registros atuais; divergências bloqueiam a operação.'),backupForm,historico,restauracao),
    painelDiagnostico(),
    card('Segurança e distribuição',el('p',{class:'muted'},'Versão 2.0.0-beta.1-r12 · Candidata de inspeção com dados fictícios, não homologada para uso real.'),painelDispositivo(),estadoApp.atualizar?botao('Aplicar atualização',()=>{if(!estadoApp.gravandoColeta&&!estadoApp.coletaAlterada&&confirm('Confirme que seus rascunhos estão salvos antes de atualizar.')){estadoApp.atualizacaoSolicitada=true;estadoApp.atualizar?.postMessage('ATIVAR');}}):null,botao('Bloquear cofre',()=>{try{if(estadoApp.gravandoColeta){avisar('Aguarde a gravação da avaliação.');return;}if(estadoApp.coletaAlterada&&!confirm('Alterações não salvas. Bloquear mesmo assim?'))return;estadoApp.repositorio.bloquear();estadoApp.coletaAlterada=false;login(true);}catch(e){avisar(mensagem(e),true);}},'perigo')));
}
module.exports={editarEquipamento,verHistoricoEquipamento,painelDispositivo,ajustes};
