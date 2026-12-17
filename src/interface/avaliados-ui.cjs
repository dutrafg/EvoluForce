// @ts-check
'use strict';
const {criarPerfil}=require('./avaliados/perfil-ui.cjs');
const {criarRelatorioSessao}=require('./avaliados/relatorio-ui.cjs');
const {criarEditor}=require('./avaliados/editor-ui.cjs');
const {criarCsv}=require('./avaliados/csv-ui.cjs');
const {criarArquivoTrabalho}=require('./avaliados/arquivo-trabalho-ui.cjs');
const {criarBackup}=require('./avaliados/backup-ui.cjs');
const {criarListagem}=require('./avaliados/listagem-ui.cjs');
const { exigirElemento } = require('./dom.cjs');
const { confirmarAcao } = require('./dialogos.cjs');
const { criarCadastro } = require('../avaliados/cadastro.cjs');
const { abrirBanco, criarPersistenciaCadastro } = require('../avaliados/persistencia.cjs');
const { abrirLocal, migrarLocal, geradorTemporario, resgatarLocal, abrirProtegido, protegerLocal } = require('../avaliados/acesso-local.cjs');
const { abrirServico } = require('../avaliados/servico.cjs');
const distribuicao=require('../nucleo/distribuicao.cjs');
const {senhaValida}=require('../seguranca/envelope.cjs');
const { hojeCivil } = require('../avaliados/contrato.cjs');
/** @typedef {import('../avaliados/cadastro.cjs').Avaliado} Avaliado */
/** @typedef {ReturnType<typeof criarCadastro>} Cadastro */
/** @typedef {Awaited<ReturnType<typeof abrirServico>>|Awaited<ReturnType<import('../avaliados/ensaio/servico-incremental.cjs').abrirServicoIncremental>>} Servico */

/** Conecta o cadastro de ensaio ao cofre, com confirmação de gravação antes de atualizar a UI. @param {Document} doc @param {()=>void} [mudou] @param {(id:string,historico:boolean)=>void} [abrirFisica] @param {(id:string,sessao:import('../sessoes/contrato.cjs').Sessao,motivo:string)=>void} [abrirRevisao] @param {(id:string,destino:string,raiz:HTMLElement)=>void} [abrirAnalise] @param {(id:string,rascunhoId:string)=>void} [abrirRascunho] @param {(modulo:string,event:string)=>void} [registrar] @param {()=>boolean} [podeGerenciarArquivo] */
function iniciarAvaliados(doc, mudou = () => {}, abrirFisica = () => {}, abrirRevisao = () => {}, abrirAnalise = () => {}, abrirRascunho = () => {}, registrar = () => {}, podeGerenciarArquivo=()=>true) {
  const el = (/** @type {string} */ id) => exigirElemento(doc,'av-'+id,HTMLElement);
  const bot = (/** @type {string} */ id) => exigirElemento(doc,'av-'+id,HTMLButtonElement);
  const inp = (/** @type {string} */ id) => exigirElemento(doc,'av-'+id,HTMLInputElement);
  const novo = bot('novo'), busca = inp('busca'), senha = inp('senha');
  const filtro = exigirElemento(doc,'av-filtro',HTMLSelectElement), turmaFiltro=exigirElemento(doc,'av-turma-filtro',HTMLSelectElement);
  const lista = el('lista'), status = el('status'), resumo = el('resumo');
  const hoje = () => hojeCivil(new Date());
  /** @type {Cadastro|null} */ let memoria = null;
  /** @type {Servico|null} */ let servico = null;
  /** @type {IDBDatabase|null} */ let banco = null;
  let ocupado = false, geracao = 0, protegido=false, ensaioIncremental=false;
  let trabalhoSujo=false, ultimaConferencia='';
  const arquivoSuportado=!!globalThis.crypto?.subtle&&typeof globalThis.crypto?.randomUUID==='function';
  const trabalho=exigirElemento(doc,'av-trabalho',HTMLDetailsElement);
  window.addEventListener('beforeunload',evento=>{if(memoria&&trabalhoSujo){evento.preventDefault();evento.returnValue='';}});
  /** @type {HTMLElement|null} */ let focoPendente = null;
  /** Solicita foco depois que os controles voltarem a ficar disponíveis. @param {HTMLElement} elemento */
  function focar(elemento) { if (ocupado) focoPendente=elemento; else elemento.focus(); }
  const seguro = window.isSecureContext && ['https:','http:'].includes(location.protocol) && !!globalThis.indexedDB && !!globalThis.crypto?.subtle && !!globalThis.crypto?.randomUUID;
  const uuidDisponivel = typeof globalThis.crypto?.getRandomValues === 'function';
  /** Publica o mesmo estado na tela e na seção de backup. @param {string} texto */
  function informar(texto) { status.textContent=texto; el('backup-status').textContent=texto; }
  /** Reflete o estado da sessão e elimina conteúdo quando bloqueado. */
  function mostrarCapacidade(){
    const uso=servico?.capacidade();
    el('capacidade').textContent=ensaioIncremental?'Ensaio incremental: capacidade física não homologada.':uso?'Snapshot confirmado: '+(uso.bytes/1048576).toFixed(2)+' de '+(uso.limite/1048576)+' MiB. '+(uso.percentual>=80?'Próximo do limite. Exporte backup externo e evite novas coletas extensas até ampliar a arquitetura.':'O espaço físico disponível depende do navegador.'):'Armazenamento persistente indisponível.';
  }
  function renderSessao() {
    mostrarCapacidade();
    doc.documentElement.dataset.pilotoAtivo=String(ensaioIncremental);el('ensaio-banner').hidden=!ensaioIncremental;bot('ensaio-sair').hidden=!ensaioIncremental;
    for(const id of ['ensaio-criar','ensaio-abrir','ensaio-migrar'])bot(id).hidden=!distribuicao.piloto||ensaioIncremental||!seguro;
    const aberta = !!(servico || memoria);
    el('acesso').hidden = aberta; el('acoes').hidden = !aberta; el('listagem').hidden = !aberta; el('backup').hidden = !servico;
    bot('atualizar').hidden = !servico; bot('bloquear').hidden = !memoria && !protegido&&!ensaioIncremental; bot('bloquear').textContent=ensaioIncremental?'Encerrar ensaio incremental':protegido?'Bloquear cadastro':'Encerrar cadastro temporário'; el('protecao').hidden=!servico||protegido;
    trabalho.hidden=!memoria;exigirElemento(doc,'inicio-arquivo-trabalho',HTMLElement).hidden=!memoria;estadoTrabalho();bot('trabalho-salvar').disabled=!arquivoSuportado;bot('trabalho-abrir').disabled=!arquivoSuportado;bot('trabalho-verificar').disabled=!arquivoSuportado;
    if (!aberta) { fechar(); fecharPerfil(); busca.value=''; listagem.reiniciar(); lista.replaceChildren(); resumo.textContent=''; }
    else { renderizar(); }
    if (!aberta) mudou();
  }
  /** Executa uma operação por vez e mantém mensagens sem dados pessoais. @param {()=>Promise<void>} fn */
  async function operar(fn) {
    if (ocupado) return;
    ocupado = true;
    const controles = [...el('acesso').querySelectorAll('button'),...el('acoes').querySelectorAll('button'),...el('backup').querySelectorAll('button'),...el('protecao').querySelectorAll('button'),...el('ensaio-incremental').querySelectorAll('button'),...trabalho.querySelectorAll('button'),...form.querySelectorAll('button'),...lista.querySelectorAll('button')].filter(b=>b instanceof HTMLButtonElement && !b.disabled);
    controles.forEach(b=>{ if(b instanceof HTMLButtonElement) b.disabled=true; });
    try { await fn(); registrar('avaliados','operacao_confirmada'); }
    catch(e) {
      registrar('avaliados','operacao_recusada');
      const codigo = e instanceof Error ? e.message : '';
      if (codigo === 'COFRE_CHAVE_ALTERADA') { const eraEnsaio=ensaioIncremental; encerrarSessao(); if(eraEnsaio)el('ensaio-status').textContent='Ensaio bloqueado. Reabra com a senha vigente.'; informar('O armazenamento mudou em outra aba. Tente abrir novamente.'); bot('tentar').hidden=false; return; }
      informar(codigo === 'AVALIACOES_EXISTENTES' ? 'Cadastro com avaliações: mantenha arquivado para preservar o histórico.' : codigo === 'QUOTA_EXCEDIDA' ? 'Armazenamento cheio. Nenhuma alteração foi confirmada. Exporte um backup e libere espaço antes de tentar novamente.' : codigo === 'CONFLITO_REVISAO' ? 'Alteração não salva: outra aba modificou os dados. Atualize a lista e tente novamente.' : codigo === 'CONFLITO_IDENTIDADE' || codigo === 'CONFLITO_LINHAGEM' ? 'Importação recusada: conflito de identidade ou de origem. Nenhum cadastro foi alterado.' : 'Operação não concluída. Confira os campos, a compatibilidade do arquivo e o armazenamento. Para arquivos cifrados, confira a senha.');
    } finally { ocupado=false; controles.forEach(b=>{ if(b instanceof HTMLButtonElement) b.disabled=false; }); listagem.sincronizarPaginacao(); focoPendente?.focus(); focoPendente=null; }
  }
  /** Aplica somente a ação de negócio, com ou sem armazenamento persistente. @param {(c:Cadastro)=>unknown} fn */
  async function alterar(fn) { if (servico) {const r=await servico.alterar(fn);ultimaConferencia='';mostrarCapacidade();return r;} if (memoria) {const r=fn(memoria);trabalhoSujo=true;limparArquivoPreparado();estadoTrabalho();return r;} throw new Error('COFRE_BLOQUEADO'); }
  /** Gera botão com texto seguro e ação vinculada ao UUID. @param {string} texto @param {()=>void} acao */
  function botao(texto, acao) { const b=doc.createElement('button'); b.type='button'; b.className='secundario'; b.textContent=texto; b.addEventListener('click',acao); return b; }
  const {form,editor,campos,abrir,fechar}=criarEditor(doc,()=>!ocupado&&!!(servico||memoria),()=>fecharPerfil(),(entrada,alvo)=>{
    void operar(async()=>{ let salvoId=''; await alterar(c=>{ const r=alvo ? c.editar(alvo.id,alvo.revisao,entrada) : c.incluir(entrada); salvoId=r.id; return r; }); status.textContent=alvo?'Cadastro atualizado.':'Cadastro criado.'; fechar(); busca.value=''; filtro.value='ativos'; listagem.reiniciar(); renderizar(); abrirPerfilPorId(salvoId); });
  });
  const {limparRelatorio,pdfSessao}=criarRelatorioSessao(doc,()=>servico||memoria,informar,botao);
  const perfil=criarPerfil(doc,{base:()=>servico||memoria,ocupado:()=>ocupado,geracao:()=>geracao,campos,botao,fechar,limparRelatorio,pdfSessao,focar,informar,mudou,abrir,abrirFisica,abrirRevisao,abrirAnalise,abrirRascunho,operar,alterar});
  const {fecharPerfil,abrirPerfilPorId}=perfil;
  const listagem=criarListagem(doc,{base:()=>servico||memoria,geracao:()=>geracao,mostrarCapacidade,limparCsv:()=>limparCsv(),mudou,operar,alterar,abrir,fechar,fecharPerfil,abrirPerfilPorId,focar,botao});
  const {renderizar}=listagem;
  function abrirCadastroLocal() { void operar(async () => {
    const ciclo=geracao;
    /** @type {IDBDatabase|null} */ let db=null;
    try {
      db=await abrirBanco(indexedDB);
      const aberto=await abrirLocal(criarPersistenciaCadastro(db),crypto,hoje);
      if(ciclo!==geracao){aberto.bloquear();db.close();return;}
      servico=aberto; banco=db; protegido=false; el('legado').hidden=true; bot('tentar').hidden=true;
      renderSessao(); informar('Cadastro local disponível. Alterações serão salvas neste navegador.');
    } catch(e) {
      db?.close(); bot('tentar').hidden=false;
      if(e instanceof Error && ['COFRE_NAO_AUTENTICADO','COFRE_INVALIDO','CREDENCIAL_INDISPONIVEL'].includes(e.message)) {
        el('legado').hidden=false; exigirElemento(doc,'av-legado',HTMLDetailsElement).open=true;
        informar('Se o cadastro está protegido, informe a senha para abrir. Nenhum registro foi apagado.');
      } else informar('Não foi possível abrir o armazenamento local. Nenhum registro foi apagado.');
    }
  }); }
  bot('abrir-protegido').onclick=()=>{void operar(async()=>{
    const segredo=senha.value,ciclo=geracao;senha.value='';
    if(!seguro||!senhaValida(segredo))throw Error('SENHA_INVALIDA');
    const db=await abrirBanco(indexedDB);
    try{
      const disco=criarPersistenciaCadastro(db);
      if(await disco.lerCredencialLocal())throw Error('ACESSO_AUTOMATICO_ATIVO');
      const aberto=await abrirProtegido(disco,crypto,hoje,segredo);
      if(ciclo!==geracao){aberto.bloquear();db.close();return;}
      servico=aberto;banco=db;protegido=true;el('legado').hidden=true;bot('tentar').hidden=true;
      renderSessao();informar('Cadastro protegido aberto.');
    }catch(e){db.close();throw e;}
  });};
  bot('proteger').onclick=()=>{void operar(async()=>{
    if(!servico||!banco||protegido||ensaioIncremental||!podeGerenciarArquivo())return;
    const nova=inp('nova-senha').value,confirmacao=inp('confirma-senha').value,ciclo=geracao;
    inp('nova-senha').value='';inp('confirma-senha').value='';
    if(nova!==confirmacao||!senhaValida(nova)){informar('As senhas precisam ser iguais e válidas, com pelo menos 12 caracteres.');return;}
    if(!await confirmarAcao(doc,'Ativar a senha e descartar o histórico anterior local? Guarde a senha e mantenha um backup externo.','Ativar proteção')||ciclo!==geracao||!banco||!servico)return;
    await protegerLocal(criarPersistenciaCadastro(banco),/** @type {Awaited<ReturnType<typeof abrirServico>>} */(servico),nova);
    encerrarSessao();el('legado').hidden=false;exigirElemento(doc,'av-legado',HTMLDetailsElement).open=true;bot('tentar').hidden=false;
    informar('Proteção ativada. Informe a nova senha para abrir.');focar(senha);
  });};
  /** Migra somente uma base antiga autenticada; a chave automática não é exibida. */
  bot('migrar').addEventListener('click',()=>{ void operar(async()=>{
    const ciclo=geracao, segredo=senha.value; senha.value='';
    if(!seguro || !await confirmarAcao(doc,'Migrar o cadastro antigo para acesso sem senha? A cópia anterior local será descartada.','Migrar cadastro')) return;
    const db=await abrirBanco(indexedDB);
    try {
      const aberto=await migrarLocal(criarPersistenciaCadastro(db),crypto,hoje,segredo);
      if(ciclo!==geracao){aberto.bloquear();db.close();return;}
      servico=aberto; banco=db; protegido=false; el('legado').hidden=true; bot('tentar').hidden=true;
      renderSessao(); informar('Cadastro migrado. Próximas aberturas não exigirão senha.');
    } catch(e){db.close();throw e;}
  }); });
  /** Limpa dados transitórios sem modificar os registros persistidos. */
  function encerrarSessao() {
    limparCsv();limparBackup();geracao++; servico?.bloquear(); servico=null; memoria=null;protegido=false;ensaioIncremental=false;trabalhoSujo=false;ultimaConferencia='';limparArquivoPreparado();inp('trabalho-senha').value='';inp('trabalho-arquivo').value=''; banco?.close(); banco=null;
    for(const campo of ['senha','nova-senha','confirma-senha','senha-backup','senha-exportar','senha-resgate','arquivo','ensaio-senha','ensaio-origem','ensaio-arquivo']) inp(campo).value='';
    renderSessao();
  }
  const {sairEnsaio}=distribuicao.piloto?require('./avaliados/ensaio-ui.cjs').criarEnsaio(doc,{seguro,ativo:()=>ensaioIncremental,ocupado:()=>ocupado,geracao:()=>geracao,podeGerenciarArquivo,editorAberto:()=>editor.open,trabalhoSujo:()=>trabalhoSujo,hoje,operar,
    selecionar(novo){encerrarSessao();servico=novo.servico;banco=novo.banco;ensaioIncremental=true;protegido=true;},
    encerrarSessao,abrirCadastroLocal,renderSessao,informar}):{sairEnsaio:()=>{}};
  function iniciarTemporario() {
    if(ocupado || seguro || !uuidDisponivel || memoria) return;
    memoria=criarCadastro(geradorTemporario(crypto),hoje); bot('temporario').hidden=true; renderSessao();
    informar('Modo HTML: use Arquivo de trabalho para salvar os dados em arquivo cifrado e reabrir em outra versão. Sem arquivo salvo, os dados são temporários.');
  }
  bot('temporario').addEventListener('click',()=>{iniciarTemporario();focar(novo);});
  bot('bloquear').addEventListener('click',async()=>{
    if(ensaioIncremental){sairEnsaio();return;}
    if(ocupado || (!memoria&&!protegido)) return;
    if(!podeGerenciarArquivo()){informar('Retorne à avaliação aberta. Conclua ou salve o rascunho e volte ao perfil antes de encerrar.');return;}
    if(protegido){encerrarSessao();el('legado').hidden=false;exigirElemento(doc,'av-legado',HTMLDetailsElement).open=true;bot('tentar').hidden=false;informar('Cadastro bloqueado. Informe a senha para abrir.');focar(senha);return;}
    if(trabalhoSujo&&!await confirmarAcao(doc,'Há alterações não confirmadas em arquivo. Encerrar descarta os dados da memória. Salve antes de sair se quiser preservá-los.','Descartar e encerrar'))return;
    if(ocupado||!memoria)return;encerrarSessao(); bot('temporario').hidden=false; informar('Teste encerrado. Dados temporários descartados.'); focar(bot('temporario'));
  });
  const {estadoTrabalho,limparArquivoPreparado}=criarArquivoTrabalho(doc,{
    get memoria(){return memoria;},set memoria(valor){memoria=valor;},
    get geracao(){return geracao;},
    get trabalhoSujo(){return trabalhoSujo;},set trabalhoSujo(valor){trabalhoSujo=valor;},
    get ultimaConferencia(){return ultimaConferencia;},set ultimaConferencia(valor){ultimaConferencia=valor;},
    arquivoSuportado,trabalho,hoje,podeGerenciarArquivo,operar,mudou,fechar,fecharPerfil,renderSessao
  });
  bot('tentar').addEventListener('click',abrirCadastroLocal);
  window.addEventListener('pagehide',encerrarSessao);
  window.addEventListener('pageshow',e=>{if(e.persisted && seguro && !servico) abrirCadastroLocal();});
  bot('atualizar').addEventListener('click',()=>{ void operar(async()=>{ if(!servico) return; await servico.atualizar(); fechar(); fecharPerfil(); renderizar(); status.textContent='Lista atualizada.'; }); });
  novo.addEventListener('click',()=>abrir(null)); bot('cancelar').addEventListener('click',()=>{ fechar(); focar(novo); });
  bot('perfil-fechar').addEventListener('click',()=>{ fecharPerfil(); focar(novo); });
  const {limparCsv}=criarCsv(doc,{base:()=>servico||memoria,hoje,podeGerenciarArquivo,operar,alterar,renderizar,mudou,informar,busca,filtro,turmaFiltro});
  /** Exporta somente conteúdo cifrado. @param {string} texto @param {string} arquivo */
  const {limparBackup}=criarBackup(doc,{base:()=>servico,geracao:()=>geracao,seguro,hoje,operar,informar,fechar,fecharPerfil,renderizar,botao,
    async resgatar(segredo,senhaArquivo){
      const db=await abrirBanco(indexedDB);
      try{return await resgatarLocal(criarPersistenciaCadastro(db),crypto,hoje,segredo,senhaArquivo);}
      finally{db.close();}
    }});
  inp('nascimento').max=hoje(); renderSessao();
  if(seguro) { bot('tentar').hidden=false; abrirCadastroLocal(); }
  else if(uuidDisponivel) iniciarTemporario();
  else informar('Contexto seguro necessário para gerar identificadores. Use a PWA em HTTPS.');
  // Ponte única para o módulo físico: nenhuma segunda sessão ou banco paralelo.
  return Object.freeze({
    abrirPerfilPorId,
    /** @param {string} nome */
    abrirAbaPerfil: perfil.abrirAbaPerfil,
    atualizarPerfilAberto: perfil.atualizarPerfilAberto,
    pdfSessao,
    abrirPainelArquivo(){const b=doc.querySelector('.config-navegacao button[aria-controls="config-secao-2"]');if(b instanceof HTMLButtonElement)b.click();if(memoria)trabalho.open=true;},
    /** Cópia conferida nesta abertura, sem alterações pendentes. Não equivale a backup persistente. */
    copiaConferida:()=>!!(memoria&&!trabalhoSujo&&ultimaConferencia),
    abrirNovo(){abrir(null);},
    estadoArquivo(){
      if(ensaioIncremental)return 'Ensaio incremental isolado; somente dados fictícios.';
      if(servico){const uso=servico.capacidade();return uso&&uso.percentual>=80?'Armazenamento próximo do limite. Exporte e confira uma cópia externa.':'';}
      if(!memoria)return '';
      if(!arquivoSuportado)return 'Este visualizador não permite cifrar o arquivo. Abra o HTML no navegador completo ou use a PWA.';
      if(trabalhoSujo)return 'Há alterações sem cópia confirmada. Salve o arquivo antes de fechar.';
      return ultimaConferencia?'Última cópia conferida nesta abertura: '+ultimaConferencia:'Abra um arquivo existente ou prepare sua primeira cópia de trabalho.';
    },
    /** Informa o estado real da sessão, sem confundir memória de inspeção com persistência. */
    confirmarConclusao(){const caixa=el('confirmacao-sessao');caixa.hidden=false;caixa.textContent=ensaioIncremental?'Avaliação salva no ensaio incremental. Consulte o histórico.':servico?'Avaliação concluída e salva neste navegador. Consulte o histórico.':'Avaliação concluída no histórico desta sessão. Salve o arquivo de trabalho para manter os dados após fechar o HTML.';bot('trabalho-atalho').hidden=!memoria;informar(caixa.textContent);},
    preferenciasRelatorio:()=> (servico||memoria)?.preferenciasRelatorio()||null,
    /** @param {unknown} entrada */
    async salvarPreferenciasRelatorio(entrada){
      if(ocupado||!(servico||memoria))throw Error('COFRE_INDISPONIVEL');
      ocupado=true;try{const r=await alterar(c=>c.salvarPreferenciasRelatorio(entrada));registrar('configuracoes','relatorio_configurado');return r;}catch(e){registrar('configuracoes','relatorio_recusado');throw e;}finally{ocupado=false;}
    },
    persistente: () => !!servico,
    // Atualização manual da PWA não pode interromper escrita nem descartar cópia pendente.
    bloqueiaRecarga: () => ocupado||!!(memoria&&trabalhoSujo)||!form.hidden,
    /** @param {string} id */
    sessoes: id => (servico || memoria)?.listarSessoes(id) || [],
    /** Executa a operação no mesmo CAS do cadastro e do backup.
     * @param {string} id @param {number} revisao @param {string} data @param {unknown} valores
     * @param {'rascunho'|'concluida'|'cancelada'} destino
     * @param {{id:string,revisao:number}|null} referencia @param {unknown} [testes] @param {unknown} [funcionais] @param {import('../sessoes/contrato.cjs').AuditoriaSessao|null} [auditoria] @param {import('../contexto.cjs').Contexto} [contexto]
     * @returns {Promise<import('../sessoes/contrato.cjs').Sessao>}
     */
    async salvarSessao(id,revisao,data,valores,destino,referencia,testes,funcionais,auditoria,contexto=undefined) {
      if (ocupado || !(servico || memoria)) throw Error('COFRE_INDISPONIVEL');
      ocupado = true;
      const ciclo = geracao;
      try {
        const resultado = await alterar(c => c.salvarSessao(id,revisao,data,valores,destino,referencia,testes,funcionais,auditoria,contexto));
        if (ciclo !== geracao) throw Error('COFRE_BLOQUEADO');
        registrar('avaliacoes','sessao_gravada');
        return /** @type {import('../sessoes/contrato.cjs').Sessao} */ (resultado);
      } catch(e){registrar('avaliacoes','sessao_recusada');throw e;} finally { ocupado = false; }
    },
    /** @param {boolean} [historico] */
    equipamentos: (historico=false) => (servico||memoria)?.listarEquipamentos(historico)||[],
    /** @param {unknown} entrada @param {string|null} anteriorId */
    async salvarEquipamento(entrada,anteriorId){
      if(ocupado||!(servico||memoria))throw Error('COFRE_INDISPONIVEL');
      ocupado=true;const ciclo=geracao;
      try{const r=await alterar(c=>c.salvarEquipamento(entrada,anteriorId));if(ciclo!==geracao)throw Error('COFRE_BLOQUEADO');mudou();registrar('laboratorio','equipamento_gravado');return /** @type {import('../equipamentos/contrato.cjs').Equipamento} */ (r);}
      catch(e){registrar('laboratorio','equipamento_recusado');throw e;} finally{ocupado=false;}
    },
    aberta: () => !!(servico || memoria),
    listar: () => { const c=servico || memoria; return c ? [...c.listar('',false),...c.listar('',true)] : []; },
    /** @param {string} id */
    historico: id => (servico || memoria)?.listarAvaliacoes(id) || [],
    /** @param {string} id @param {number} revisao @param {unknown} entrada */
    async registrar(id,revisao,entrada) {
      if (ocupado || !(servico || memoria)) throw new Error('COFRE_INDISPONIVEL');
      ocupado = true;
      const ciclo = geracao;
      try {
        await alterar(c => c.registrarAvaliacao(id,revisao,entrada));
        if (ciclo !== geracao) throw new Error('COFRE_BLOQUEADO');
        
      } finally { ocupado = false; }
    },
    /** @param {string} id @param {number} revisao @param {string} alvoId @param {'correcao'|'anulacao'} acao @param {string} motivo @param {unknown} [entrada] */
    async revisar(id,revisao,alvoId,acao,motivo,entrada) {
      if (ocupado || !(servico || memoria)) throw new Error('COFRE_INDISPONIVEL');
      ocupado = true;
      const ciclo = geracao;
      try {
        await alterar(c => c.revisarAvaliacao(id,revisao,alvoId,acao,motivo,entrada));
        if (ciclo !== geracao) throw new Error('COFRE_BLOQUEADO');
        
      } finally { ocupado = false; }
    },
  });
}
module.exports={ iniciarAvaliados };
