// @ts-check
'use strict';

const { exigirElemento } = require('./dom.cjs');

const { iniciarAparencia } = require('./aparencia.cjs');
const { criarIcone } = require('./icones.cjs');
const { iniciarPreferencias, iniciarSeletor, iniciarLateral, criarAcaoNovaAvaliacao } = require('./experiencia-ui.cjs');
const { iniciarMenuCompacto } = require('./menu-compacto.cjs');
const { montarDashboard } = require('./dashboard-ui.cjs');
const versao = require('../nucleo/versao.cjs');
const { DESTINOS, destinoAtivo, obterModulo, resolverRota } = require('../nucleo/modulos.cjs');
const { criarEstado } = require('../nucleo/estado.cjs');
const { criarTelemetria } = require('../nucleo/telemetria.cjs');
const { iniciarCalculadoras } = require('./calculadoras-ui.cjs');
const { iniciarBiblioteca } = require('./biblioteca-ui.cjs');
const { iniciarEquipamentos } = require('./equipamentos-ui.cjs');
const { iniciarSessao } = require('./sessao-ui.cjs');
const { iniciarFisica } = require('./fisica-ui.cjs');
const { iniciarAvaliados } = require('./avaliados-ui.cjs');
const distribuicao = require('../nucleo/distribuicao.cjs');
const { iniciarPwa } = require('./pwa-ui.cjs');
const {iniciarAnalise}=require('./analise-ui.cjs');
const {iniciarProfissional}=require('./profissional-ui.cjs');
const { iniciarDiagnostico } = require('./diagnostico-ui.cjs');

/** Inicializa o shell e conecta os serviços; nenhum módulo escreve no banco. */
function iniciarInterface() {
  const doc = document;
  const telemetria = criarTelemetria();
  const estado = criarEstado(location.hash, (codigo) => telemetria.registrar('inicio', codigo));
  const diagnostico = iniciarDiagnostico(doc, telemetria);
  iniciarCalculadoras(doc);
  let atualizarFisica = () => {}, atualizarEquipamentos = () => {}, atualizarSessao = () => {}, atualizarConsulta = () => {};
  /** @type {(id:string,historico?:boolean)=>boolean} */ let selecionarFisica=()=>false;
  const cadastro = iniciarAvaliados(doc, () => {atualizarFisica();atualizarEquipamentos();atualizarSessao();atualizarConsulta();}, async (id,historico)=>{
    if (historico ? selecionarFisica(id, true) : await sessao.abrir(id)) location.hash = historico ? 'fisica' : 'avaliar';
  }, async (id,original,motivo)=>{
    if(await sessao.abrirRevisao(id,original,motivo))location.hash='avaliar';
  }, (id,destino,raiz)=>analise.exibirNoPerfil(id,destino,raiz), async (id,rascunhoId)=>{if(await sessao.abrir(id,rascunhoId))location.hash="avaliar";},(modulo,evento)=>{telemetria.registrar(modulo,evento);diagnostico.atualizarLogs();},()=>!sessao.aberta());
  const analise=iniciarAnalise(doc,cadastro);
  const profissional=iniciarProfissional(doc,cadastro);
  let baseAberta=cadastro.aberta();
  atualizarConsulta=()=>{
    const aberta=cadastro.aberta();
    if(!aberta){analise.limpar();profissional.atualizar();}
    else if(!baseAberta)profissional.atualizar();
    baseAberta=aberta;
    const rota=estado.consultar().rota;
    if(rota==='inicio')atualizarDashboard();
    if(rota==='avaliacoes')atualizarCentral();
    atualizarAcesso();
    if(['evolucao','estatistica'].includes(rota))analise.navegar(rota);
  };
  const fisica=iniciarFisica(doc,cadastro,id=>{
    if(cadastro.abrirPerfilPorId(id)) location.hash='avaliados';
  });
  const sessao = iniciarSessao(doc, cadastro, id => {
    if (cadastro.abrirPerfilPorId(id)) location.hash = 'avaliados';
  });
  exigirElemento(doc,'fis-unificada',HTMLButtonElement).addEventListener('click',async()=>{
    const aluno = exigirElemento(doc,'fis-aluno',HTMLSelectElement);
    if (await sessao.abrir(aluno.value)) location.hash='avaliar';
  });
  atualizarSessao = sessao.atualizar;
  atualizarFisica=fisica.atualizar; selecionarFisica=fisica.selecionar;
  atualizarEquipamentos = iniciarEquipamentos(doc,cadastro);
  iniciarBiblioteca(doc);
  if (distribuicao.piloto) require('./armazenamento-ui.cjs').iniciarArmazenamento(doc);
  iniciarPwa(doc,window,()=>sessao.aberta()||cadastro.bloqueiaRecarga());
  if (distribuicao.piloto) require('./backup-ui.cjs').iniciarBackup(doc);
  iniciarAparencia(doc, window);
  iniciarPreferencias(doc);
  iniciarLateral(doc);
  const abrirSeletor = iniciarSeletor(doc,cadastro,async id=>{if(await sessao.abrir(id))location.hash="avaliar";});
  /** Ação única, compartilhada pelo menu e pelos atalhos. */
  const iniciarNovaAvaliacao=criarAcaoNovaAvaliacao(()=>sessao.aberta(),()=>{location.hash="avaliar";},abrirSeletor);
  const retomar=doc.createElement('button');retomar.type='button';retomar.className='secundario';
  retomar.textContent='Retomar avaliação em andamento';retomar.hidden=true;
  retomar.onclick=()=>{location.hash='avaliar';};
  exigirElemento(doc,'erro-navegacao',HTMLElement).after(retomar);
  // Nova avaliação não substitui inadvertidamente uma sessão que continua aberta.
  for(const id of ['inicio-nova','avaliacoes-nova']) exigirElemento(doc,id,HTMLButtonElement).onclick=iniciarNovaAvaliacao;
  const menu = exigirElemento(doc, 'menu', HTMLElement);
  const links = new Map();
  const fecharMenu = iniciarMenuCompacto(doc, window);

  for (const modulo of DESTINOS) {
    const link = doc.createElement('a');link.href='#'+modulo.id;
    link.setAttribute('aria-label',modulo.nome);link.title=modulo.nome;
    const icone=criarIcone(doc,modulo.id);if(icone)link.append(icone);
    const texto=doc.createElement('span');texto.textContent=modulo.nome;link.append(texto);
    menu.append(link);links.set(modulo.id,link);
  }
  // O menu móvel e a lateral apresentam exatamente os mesmos destinos.
  const acao=doc.createElement('button');acao.type='button';acao.className='destaque-acao menu-nova';
  const iconeNova=criarIcone(doc,'avaliar');if(iconeNova)acao.append(iconeNova);
  const textoNova=doc.createElement('span');textoNova.textContent='Nova avaliação';acao.append(textoNova);
  acao.setAttribute('aria-label','Nova avaliação');acao.title='Nova avaliação';
  acao.onclick=()=>{fecharMenu();iniciarNovaAvaliacao();};menu.append(acao);
  const seletor=exigirElemento(doc,'avaliacoes-aluno',HTMLSelectElement);
  const resumo=exigirElemento(doc,'avaliacoes-resumo',HTMLElement);
  const abrirHistorico=exigirElemento(doc,'avaliacoes-perfil',HTMLButtonElement);
  const abrirMedidas=exigirElemento(doc,'avaliacoes-medidas',HTMLButtonElement);
  /** Consulta o serviço atual, sem criar outra coleção ou duplicar avaliações. */
  function atualizarCentral(){
    const anterior=seletor.value,pessoas=cadastro.listar();
    seletor.replaceChildren(new Option('Selecione um avaliado',''));
    const nomes=new Map();for(const p of pessoas)nomes.set(p.perfil.nome,(nomes.get(p.perfil.nome)||0)+1);
    for(const p of pessoas)seletor.append(new Option(p.perfil.nome+(nomes.get(p.perfil.nome)>1?' · Ficha '+p.id.slice(-6):'')+(p.arquivado?' · Arquivado':''),p.id));
    seletor.value=pessoas.some(p=>p.id===anterior)?anterior:'';
    resumoCentral();
  }
  function resumoCentral(){
    const id=seletor.value,existe=!!id&&cadastro.listar().some(p=>p.id===id);
    abrirHistorico.disabled=!existe;abrirMedidas.disabled=!existe;
    if(!cadastro.aberta()){resumo.textContent='Abra o cadastro em Configurações › Dados e segurança.';return;}
    if(!existe){resumo.textContent='Escolha um avaliado para abrir o histórico.';return;}
    const sessoes=cadastro.sessoes(id),superadas=new Set(sessoes.flatMap(s=>s.auditoria?[s.auditoria.anteriorId]:[]));
    resumo.textContent=sessoes.filter(s=>s.estado==='concluida'&&!superadas.has(s.id)).length+' sessões concluídas · '+sessoes.filter(s=>s.estado==='rascunho').length+' rascunhos';
  }
  seletor.addEventListener('change',resumoCentral);
  abrirHistorico.onclick=()=>{if(cadastro.abrirPerfilPorId(seletor.value)){cadastro.abrirAbaPerfil('avaliacoes');location.hash='avaliados';}};
  abrirMedidas.onclick=()=>{if(selecionarFisica(seletor.value,true))location.hash='fisica';};
  function atualizarAcesso(){exigirElemento(doc,'av-acesso-atalho',HTMLElement).hidden=cadastro.aberta();}
  for(const link of doc.querySelectorAll('[data-dados-seguranca],#inicio-arquivo-trabalho')){
    link.addEventListener('click',()=>{const b=doc.querySelector('.config-navegacao [aria-controls="config-secao-2"]');if(b instanceof HTMLButtonElement)b.click();});
  }

  /** Atualiza o painel com os registros vigentes do serviço já aberto. */
  function atualizarDashboard() {
    montarDashboard(doc, cadastro, id => {
      if (cadastro.abrirPerfilPorId(id)) location.hash = 'avaliados';
    }, async (id,rascunhoId)=>{if(await sessao.abrir(id,rascunhoId))location.hash='avaliar';},iniciarNovaAvaliacao,()=>{location.hash='avaliados';cadastro.abrirNovo();});
  }

  /** Exibe uma única seção; os atalhos antigos já foram resolvidos pelo catálogo. */
  /** @param {Readonly<{rota:string}>} snapshot @param {boolean} moverFoco */
  function renderizar({ rota }, moverFoco = false) {
    retomar.hidden=!sessao.aberta()||rota==='avaliar';
    fecharMenu();
    const erro=exigirElemento(doc,'erro-navegacao',HTMLElement);erro.hidden=true;
    doc.body.dataset.rota=rota;
    // No fluxo de avaliação, a saída explícita usa a mesma proteção de rascunho das rotas.
    exigirElemento(doc,'ses-sair',HTMLAnchorElement).hidden=rota!=='avaliar';
    exigirElemento(doc,'menu-compacto',HTMLButtonElement).hidden=rota==='avaliar';
    const modulo = obterModulo(rota);
    if (rota === 'avaliar') {
      exigirElemento(doc, 'titulo', HTMLElement).textContent = 'Nova Avaliação';
      exigirElemento(doc, 'descricao', HTMLElement).textContent = '';
      doc.title = 'Nova Avaliação · EvoluForce';
      for (const elemento of doc.querySelectorAll('section.painel')) {
        if (elemento instanceof HTMLElement) elemento.hidden = elemento.id !== 'painel-avaliar';
      }
      for (const [id, link] of links) {
        if(id===destinoAtivo(rota))link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
      }
      exigirElemento(doc, 'ses-perfil', HTMLElement).hidden = sessao.aberta();
      try{sessao.renderizar();}catch{erro.hidden=false;erro.textContent="Não foi possível carregar esta avaliação. Reabra a seção sem descartar os dados.";}
      if (moverFoco) exigirElemento(doc, 'titulo', HTMLElement).focus();
      return;
    }
    sessao.limparEtapa();
    if (!modulo) throw new Error('Rota não registrada');
    const painel = rota;
    exigirElemento(doc, 'titulo', HTMLElement).textContent = modulo.nome;
    doc.title = `${modulo.nome} · ${versao.aplicativo}`;
    exigirElemento(doc, 'descricao', HTMLElement).textContent = modulo.descricao;
    for (const elemento of doc.querySelectorAll('section.painel')) {
      if (elemento instanceof HTMLElement) elemento.hidden = elemento.id !== 'painel-' + painel;
    }
    for (const [id, link] of links) {
      if (id === destinoAtivo(rota)) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    try {
      analise.navegar(rota);
      if(rota==='configuracoes')profissional.atualizar();
      if(rota==='inicio')atualizarDashboard();
      if(rota==='avaliacoes')atualizarCentral();
      if(rota==='avaliados')cadastro.atualizarPerfilAberto();
      atualizarAcesso();
    } catch {erro.hidden=false;erro.textContent='Não foi possível carregar esta seção. Tente abrir novamente ou recarregue após salvar suas atividades.';telemetria.registrar('inicio','assinante_falhou');}
    telemetria.registrar(rota, 'navegacao');
    diagnostico.atualizarLogs();
    if (moverFoco) exigirElemento(doc, 'titulo', HTMLElement).focus();
  }

  // O atalho move o foco sem alterar o histórico das rotas.
  exigirElemento(doc, 'pular', HTMLElement).addEventListener('click', (evento) => {
    evento.preventDefault();
    exigirElemento(doc, 'titulo', HTMLElement).focus();
  });
  estado.assinar((novo) => renderizar(novo, true));
  window.addEventListener('hashchange', async () => {
    // A âncora de acessibilidade não é uma rota de módulo.
    if (location.hash === '#conteudo') return;
    const destino=resolverRota(location.hash);
    if(estado.consultar().rota==='avaliar'&&destino!=='avaliar'){
      const confirmado=await sessao.protegerSaida();
      if(!confirmado){history.replaceState(null,'','#avaliar');return;}
    }
    if(resolverRota(location.hash)!==destino)return;
    estado.navegar(location.hash);
  });
  exigirElemento(doc, 'versao', HTMLElement).textContent = `${versao.fase}-${versao.revisao} · ${versao.versao}${distribuicao.piloto?'':' · candidato'}`;
  exigirElemento(doc, 'versao-rodape', HTMLElement).textContent = versao.versao;
  doc.title = `${versao.aplicativo} · ${versao.fase}`;
  renderizar(estado.consultar());
}

iniciarInterface();
