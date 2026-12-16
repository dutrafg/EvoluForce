// @ts-check
'use strict';
const {criarAbas}=require('./abas.cjs');
const {normalizarMotivo}=require('../fisica/contrato.cjs');
const { mostrarFuncionais } = require('./funcional-ui.cjs');
const { mostrarMuscular } = require('./muscular-ui.cjs');
const { exigirElemento } = require('./dom.cjs');
const { confirmarAcao } = require('./dialogos.cjs');
const { criarCadastro } = require('../avaliados/cadastro.cjs');
const { abrirBanco, criarPersistenciaCadastro } = require('../avaliados/persistencia.cjs');
const { abrirLocal, migrarLocal, geradorTemporario, resgatarLocal, abrirProtegido, protegerLocal } = require('../avaliados/acesso-local.cjs');
const { abrirServico } = require('../avaliados/servico.cjs');
const {abrirEnsaioInterface}=require('../avaliados/acesso-incremental-ensaio.cjs');
const {salvarArquivo,abrirArquivo,LIMITE_ARQUIVO}=require('../avaliados/arquivo-trabalho.cjs');
const {senhaValida}=require('../seguranca/envelope.cjs');
const { CAMPOS, hojeCivil } = require('../avaliados/contrato.cjs');
const { resumoPerfil } = require('../avaliados/perfil-resumo.cjs');
const { formatarData } = require('../datas.cjs');
const { POLITICA } = require('../seguranca/envelope.cjs');
const {csvAvaliados,csvResultados}=require('../relatorios/csv.cjs');
const {prepararImportacao,LIMITE_CSV}=require('../relatorios/csv-importacao.cjs');
const {linhas}=require('../longitudinal/motor.cjs');
const {baixarLocal}=require('./download-local.cjs');
const {montarCompleto,montarResumo}=require('../relatorios/sessao-completa.cjs');
const {mostrarPerfilSft}=require('./sft-perfil-ui.cjs');
const {SFT_ATUAIS}=require('../funcional/contrato.cjs');
const {gerar}=require('../relatorios/pdf.cjs');
const {padrao}=require('../relatorios/preferencias.cjs');
/** @typedef {import('../avaliados/cadastro.cjs').Avaliado} Avaliado */
/** @typedef {ReturnType<typeof criarCadastro>} Cadastro */
/** @typedef {Awaited<ReturnType<typeof abrirServico>>|Awaited<ReturnType<import('../avaliados/servico-incremental.cjs').abrirServicoIncremental>>} Servico */

/** Conecta o cadastro de ensaio ao cofre, com confirmação de gravação antes de atualizar a UI. @param {Document} doc @param {()=>void} [mudou] @param {(id:string,historico:boolean)=>void} [abrirFisica] @param {(id:string,sessao:import('../sessoes/contrato.cjs').Sessao,motivo:string)=>void} [abrirRevisao] @param {(id:string,destino:string,raiz:HTMLElement)=>void} [abrirAnalise] @param {(id:string,rascunhoId:string)=>void} [abrirRascunho] @param {(modulo:string,event:string)=>void} [registrar] @param {()=>boolean} [podeGerenciarArquivo] */
function iniciarAvaliados(doc, mudou = () => {}, abrirFisica = () => {}, abrirRevisao = () => {}, abrirAnalise = () => {}, abrirRascunho = () => {}, registrar = () => {}, podeGerenciarArquivo=()=>true) {
  const el = (/** @type {string} */ id) => exigirElemento(doc,'av-'+id,HTMLElement);
  const bot = (/** @type {string} */ id) => exigirElemento(doc,'av-'+id,HTMLButtonElement);
  const inp = (/** @type {string} */ id) => exigirElemento(doc,'av-'+id,HTMLInputElement);
  const form = exigirElemento(doc,'av-form',HTMLFormElement);
  const novo = bot('novo'), busca = inp('busca'), senha = inp('senha');
  const filtro = exigirElemento(doc,'av-filtro',HTMLSelectElement), turmaFiltro=exigirElemento(doc,'av-turma-filtro',HTMLSelectElement);let urlCsv='';
  function limparCsv(){if(urlCsv)URL.revokeObjectURL(urlCsv);urlCsv='';el('csv-download').replaceChildren();el('csv-download').hidden=true;}
  const lista = el('lista'), status = el('status'), titulo = el('form-titulo'), resumo = el('resumo');
  const painel = el('perfil'), painelDados = el('perfil-dados');
  // O editor usa um diálogo dedicado; os mesmos campos e ouvintes permanecem ativos.
  const editor=doc.createElement('dialog');editor.className='av-editor';
  form.before(editor);editor.append(form);
  editor.addEventListener('cancel',evento=>{evento.preventDefault();fechar();});
  const campos = CAMPOS.map(chave => {
    const campo = doc.getElementById('av-'+chave);
    if (!(campo instanceof HTMLInputElement || campo instanceof HTMLSelectElement || campo instanceof HTMLTextAreaElement)) throw new Error('CONTRATO_CADASTRO');
    return {chave,el:campo};
  });
  const nome = inp('nome'), hoje = () => hojeCivil(new Date());
  /** @type {Cadastro|null} */ let memoria = null;
  /** @type {Servico|null} */ let servico = null;
  /** @type {IDBDatabase|null} */ let banco = null;
  /** @type {Avaliado|null} */ let selecionado = null;
  let ocupado = false, geracao = 0, pagina = 0, protegido=false, ensaioIncremental=false;
  let trabalhoSujo=false, urlTrabalho='', ultimaConferencia='', urlBackup='';
  const arquivoSuportado=!!globalThis.crypto?.subtle&&typeof globalThis.crypto?.randomUUID==='function';
  const trabalho=exigirElemento(doc,'av-trabalho',HTMLDetailsElement);
  /** Exibe somente o estado confirmado; preparar download não comprova gravação. */
  function estadoTrabalho(){el('trabalho-estado').textContent=!arquivoSuportado?'Este navegador não oferece criptografia necessária. Abra o HTML no navegador completo ou use a PWA.':trabalhoSujo?'Há alterações na memória ainda não confirmadas em arquivo. Salve uma cópia antes de fechar.':'Nenhuma alteração pendente desde a última abertura ou gravação direta confirmada.';}
  function limparArquivoPreparado(){if(urlTrabalho)URL.revokeObjectURL(urlTrabalho);urlTrabalho='';el('trabalho-download').replaceChildren();el('trabalho-download').hidden=true;}
  window.addEventListener('beforeunload',evento=>{if(memoria&&trabalhoSujo){evento.preventDefault();evento.returnValue='';}});
  const porPagina = 50;
  /** @type {HTMLElement|null} */ let focoPendente = null;
  /** Solicita foco depois que os controles voltarem a ficar disponíveis. @param {HTMLElement} elemento */
  function focar(elemento) { if (ocupado) focoPendente=elemento; else elemento.focus(); }
  const seguro = window.isSecureContext && ['https:','http:'].includes(location.protocol) && !!globalThis.indexedDB && !!globalThis.crypto?.subtle && !!globalThis.crypto?.randomUUID;
  const uuidDisponivel = typeof globalThis.crypto?.getRandomValues === 'function';
  /** Publica o mesmo estado na tela e na seção de backup. @param {string} texto */
  function informar(texto) { status.textContent=texto; el('backup-status').textContent=texto; }
  function limparErroNome() { nome.removeAttribute('aria-invalid'); el('nome-erro').textContent=''; }
  nome.addEventListener('input',limparErroNome);
  /** Fecha o editor e remove dados transitórios dos campos. */
  function fechar() { if(editor.open)editor.close();form.reset(); form.hidden = true; selecionado = null; limparErroNome(); el('identidade').textContent = ''; }
  /** Libera o relatório temporário antes de abrir outra ficha ou bloquear o cadastro. */
  let urlRelatorio='';
  function limparRelatorio(){
    if(urlRelatorio){URL.revokeObjectURL(urlRelatorio);urlRelatorio='';}
    el('pdf-acoes').replaceChildren();el('pdf-status').textContent='';el('pdf-pronto').hidden=true;
  }
  /** @type {((nome:string)=>boolean)|null} */ let navegarPerfil=null;
  /** @type {(()=>void)|null} */ let atualizarPerfilAberto=null;
  function fecharPerfil() { navegarPerfil=null;atualizarPerfilAberto=null;bot('trabalho-atalho').hidden=true;el('confirmacao-sessao').hidden=true;limparRelatorio();painel.hidden = true; painelDados.replaceChildren(); }
  /** Reflete o estado da sessão e elimina conteúdo quando bloqueado. */
  function mostrarCapacidade(){
    const uso=servico?.capacidade();
    el('capacidade').textContent=ensaioIncremental?'Ensaio incremental: capacidade física não homologada.':uso?'Snapshot confirmado: '+(uso.bytes/1048576).toFixed(2)+' de '+(uso.limite/1048576)+' MiB. '+(uso.percentual>=80?'Próximo do limite. Exporte backup externo e evite novas coletas extensas até ampliar a arquitetura.':'O espaço físico disponível depende do navegador.'):'Armazenamento persistente indisponível.';
  }
  function renderSessao() {
    mostrarCapacidade();
    el('ensaio-banner').hidden=!ensaioIncremental;bot('ensaio-sair').hidden=!ensaioIncremental;
    for(const id of ['ensaio-criar','ensaio-abrir','ensaio-migrar'])bot(id).hidden=ensaioIncremental||!seguro;
    const aberta = !!(servico || memoria);
    el('acesso').hidden = aberta; el('acoes').hidden = !aberta; el('listagem').hidden = !aberta; el('backup').hidden = !servico;
    bot('atualizar').hidden = !servico; bot('bloquear').hidden = !memoria && !protegido&&!ensaioIncremental; bot('bloquear').textContent=ensaioIncremental?'Encerrar ensaio incremental':protegido?'Bloquear cadastro':'Encerrar teste temporário'; el('protecao').hidden=!servico||protegido;
    trabalho.hidden=!memoria;exigirElemento(doc,'inicio-arquivo-trabalho',HTMLElement).hidden=!memoria;estadoTrabalho();bot('trabalho-salvar').disabled=!arquivoSuportado;bot('trabalho-abrir').disabled=!arquivoSuportado;bot('trabalho-verificar').disabled=!arquivoSuportado;
    if (!aberta) { fechar(); fecharPerfil(); busca.value=''; pagina=0; lista.replaceChildren(); resumo.textContent=''; }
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
    } finally { ocupado=false; controles.forEach(b=>{ if(b instanceof HTMLButtonElement) b.disabled=false; }); focoPendente?.focus(); focoPendente=null; }
  }
  /** Aplica somente a ação de negócio, com ou sem armazenamento persistente. @param {(c:Cadastro)=>unknown} fn */
  async function alterar(fn) { if (servico) {const r=await servico.alterar(fn);ultimaConferencia='';mostrarCapacidade();return r;} if (memoria) {const r=fn(memoria);trabalhoSujo=true;limparArquivoPreparado();estadoTrabalho();return r;} throw new Error('COFRE_BLOQUEADO'); }
  /** Abre uma inclusão ou edição identificada pela revisão selecionada. @param {Avaliado|null} registro */
  function abrir(registro) {
    if (ocupado || !(servico || memoria)) return;
    fechar(); fecharPerfil(); selecionado = registro;
    titulo.textContent = registro ? 'Editar cadastro' : 'Novo avaliado';
    for (const {chave,el:c} of campos) c.value = registro ? (registro.perfil[/** @type {keyof typeof registro.perfil} */ (chave)] || '') : '';
    el('identidade').textContent = registro ? 'Editando cadastro' : 'Novo cadastro';
    form.querySelectorAll('details.cadastro-secao').forEach((secao,i)=>{if(secao instanceof HTMLDetailsElement)secao.open=i===0;});
    form.hidden = false;editor.showModal();nome.focus();
  }
  /** Gera botão com texto seguro e ação vinculada ao UUID. @param {string} texto @param {()=>void} acao */
  function botao(texto, acao) { const b=doc.createElement('button'); b.type='button'; b.className='secundario'; b.textContent=texto; b.addEventListener('click',acao); return b; }
  /** Prepara o PDF da sessão confirmada e oferece ações explícitas de download.
   * Alguns navegadores bloqueiam downloads após a gravação assíncrona; o link
   * permanece disponível até fechar/trocar o perfil, sem revogação prematura.
   * @param {string} id @param {string} sessaoId
   */
  function pdfSessao(id,sessaoId,resumido=false){
    limparRelatorio();
    const caixa=el('pdf-pronto'),mensagem=el('pdf-status'),acoes=el('pdf-acoes');
    caixa.hidden=false;
    try{
      const c=servico||memoria;
      if(!c)throw Error('COFRE_INDISPONIVEL');
      const aluno=c.consultar(id);
      const sessoes=c.listarSessoes(id),s=sessoes.find(x=>x.id===sessaoId);
      if(!aluno||!s||s.estado!=='concluida'||sessoes.some(x=>x.auditoria?.anteriorId===s.id))throw Error('RELATORIO_SESSAO_INVALIDA');
      const bytes=gerar((resumido?montarResumo:montarCompleto)(s,aluno,c.listarEquipamentos(true)),c.preferenciasRelatorio()||padrao());
      const arquivo=new Blob([new Uint8Array(bytes)],{type:'application/pdf'});
      const nome=(resumido?'EvoluForce-resumo-':'EvoluForce-avaliacao-')+s.data+'-'+s.id.slice(-6)+'.pdf';
      urlRelatorio=URL.createObjectURL(arquivo);
      const baixar=doc.createElement('a');baixar.href=urlRelatorio;baixar.download=nome;baixar.className='botao';baixar.textContent='Baixar PDF';
      const abrir=doc.createElement('a');abrir.href=urlRelatorio;abrir.target='_blank';abrir.rel='noopener noreferrer';abrir.className='botao secundario';abrir.textContent='Abrir PDF';
      acoes.append(baixar,abrir);
      if(typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&typeof File==='function'){
        const ficheiro=new File([arquivo],nome,{type:'application/pdf'});
        try{if(navigator.canShare({files:[ficheiro]}))acoes.append(botao('Compartilhar PDF',()=>{void navigator.share({files:[ficheiro]}).catch(()=>{mensagem.textContent='Compartilhamento cancelado ou indisponível. Use Baixar PDF.';});}));}catch{/* compartilhamento opcional */}
      }
      acoes.append(botao('Fechar relatório',limparRelatorio));
      mensagem.textContent='Avaliação concluída. PDF preparado: '+nome+' · '+Math.ceil(arquivo.size/1024)+' KiB. Se o download automático não iniciar, toque em Baixar PDF ou Abrir PDF.';
      informar('Relatório disponível no perfil.');
      // O navegador pode recusar a tentativa automática sem lançar exceção.
      try{baixar.click();}catch{/* As ações manuais continuam disponíveis. */}
      baixar.focus();
      return true;
    }catch{
      mensagem.textContent='Não foi possível preparar o PDF. A avaliação concluída permanece no histórico. Tente gerar novamente.';
      acoes.append(botao('Tentar novamente',()=>{pdfSessao(id,sessaoId);}),botao('Fechar relatório',limparRelatorio));
      informar('Não foi possível preparar o PDF.');return false;
    }
  }
  /** Exibe perfil integral sem interpretar textos como HTML ou inferir diagnóstico. @param {Avaliado} registro */
  function mostrarPerfil(registro) {
    el('confirmacao-sessao').hidden=true;limparRelatorio();fechar(); painelDados.replaceChildren();
    const h=doc.createElement('h3'); h.textContent=registro.perfil.nome; const avatar=doc.createElement('span');avatar.className='perfil-avatar';avatar.setAttribute('aria-hidden','true');avatar.textContent=registro.perfil.nome.split(/\s+/).slice(0,2).map(n=>Array.from(n)[0]||'').join('').toLocaleUpperCase('pt-BR');const cab=doc.createElement('div');cab.className='perfil-identidade';cab.append(avatar,h);painelDados.append(cab);
    const id=doc.createElement('p'); id.className='muted av-id'; id.textContent=registro.arquivado?'Arquivado':'Ativo'; painelDados.append(id);
    // Os atalhos recebem somente o UUID da ficha que está aberta.
    const resumo = resumoPerfil(registro, (servico || memoria)?.listarAvaliacoes(registro.id) || []);
    const sessoes = (servico || memoria)?.listarSessoes(registro.id) || [];
    const antigas=new Set(sessoes.flatMap(s=>s.auditoria?[s.auditoria.anteriorId]:[]));
    const vigentes=sessoes.filter(s=>s.estado==='concluida'&&!antigas.has(s.id));
    const ultima=[resumo.ultimaData||'',...vigentes.map(s=>s.data)].sort().at(-1)||'';
    const indicadores = doc.createElement('div'); indicadores.className = 'perfil-indicadores';
    for (const [rotulo, valor] of [['Sessões concluídas vigentes',vigentes.length],['Rascunhos',sessoes.filter(s=>s.estado==='rascunho').length],['Última avaliação',ultima?formatarData(ultima):'Sem avaliação']]) {
      const card=doc.createElement('div'), label=doc.createElement('small'), numero=doc.createElement('strong');
      label.textContent=String(rotulo); numero.textContent=String(valor); card.append(label,numero); indicadores.append(card);
    }
    const acoes=doc.createElement('div'); acoes.className='actions';
    const principais=doc.createElement('div');principais.className='actions perfil-acoes-principais';
    if (!registro.arquivado) {
      const nova = botao('Nova avaliação', () => { if (!ocupado) abrirFisica(registro.id, false); });
      nova.className = '';
      principais.append(nova, botao('Editar cadastro', () => abrir(registro)));
    }
    const rascunhos=sessoes.filter(s=>s.estado==='rascunho').sort((a,b)=>b.alteradaEm.localeCompare(a.alteradaEm));
    if(rascunhos.length&&!registro.arquivado){
      const painelR=doc.createElement('details'),tituloR=doc.createElement('summary');tituloR.textContent='Rascunhos · '+rascunhos.length;painelR.append(tituloR);
      let pos=0;
      const maisR=botao('Mostrar mais rascunhos',listarR);
      function listarR(){
        maisR.remove();
        for(const r of rascunhos.slice(pos,pos+10)){
          const ficha=doc.createElement('article'),texto=doc.createElement('p');texto.textContent=r.data+' · '+'Avaliação em andamento';ficha.append(texto);
          ficha.append(botao('Retomar rascunho',()=>{if(!ocupado)abrirRascunho(registro.id,r.id);}),botao('Descartar rascunho',async()=>{
            const ciclo=geracao;
            if(!await confirmarAcao(doc,'Descartar definitivamente este rascunho?','Descartar rascunho')||ciclo!==geracao)return;
            void operar(async()=>{await alterar(c=>c.salvarSessao(registro.id,registro.revisao,r.data,{},'cancelada',r));mudou();abrirPerfilPorId(registro.id);informar('Rascunho descartado.');});
          }));painelR.append(ficha);
        }
        pos+=10;if(pos<rascunhos.length)painelR.append(maisR);
      }
      listarR();acoes.append(painelR);
    }
    const superadas = new Set(sessoes.flatMap(s=>s.auditoria?[s.auditoria.anteriorId]:[]));
    const concluidas = sessoes.filter(s => s.estado === 'concluida'||s.estado==='anulada');
    if (concluidas.length) {
      const grupo = doc.createElement('details');
      const titulo = doc.createElement('summary');
      titulo.textContent = 'Sessões concluídas · ' + concluidas.length;
      grupo.append(titulo);
      const ordenadas = concluidas.sort((a,b)=>b.data.localeCompare(a.data)||b.alteradaEm.localeCompare(a.alteradaEm));
      let posicao = 0;
      const mais=botao('Mostrar mais sessões',listar);
      function listar() {
        mais.remove();
        for (const sessao of ordenadas.slice(posicao,posicao+10)) {
          const ficha=doc.createElement('article');
          const item=doc.createElement('p');
          const superada=superadas.has(sessao.id);
          item.textContent=[sessao.data, sessao.estado==='anulada'?'Anulada':superada?'Versão anterior':'Vigente',
            sessao.auditoria?.motivo].filter(Boolean).join(' · ');
          ficha.append(item);
          mostrarMuscular(ficha,sessao.musculares||[],sessao.campos.peso);
          mostrarFuncionais(ficha,sessao.funcionais||[],sessao.campos.sftNorma==='pdf-v1'?Number(sessao.campos.idade||NaN):null,sessao.campos.sexoSft||'');
          if(!superada&&sessao.estado==='concluida'&&(sessao.funcionais||[]).some(t=>t.protocolo.startsWith('sft-'))&&(!sessao.campos.idade||!sessao.campos.sexoSft)){
            const aviso=doc.createElement('p');aviso.className='muted';aviso.textContent='Referência SFT incompleta na data da sessão. Confira o nascimento e o sexo de referência no cadastro; use Revisar sessão com justificativa para atualizar a classificação sem apagar o original.';ficha.append(aviso);
          }
          if(sessao.campos.relatoProfissional){const relato=doc.createElement('p');relato.className='relato-profissional';relato.textContent='Observações do profissional: '+sessao.campos.relatoProfissional;ficha.append(relato);}
          if(!superada&&sessao.estado==='concluida')ficha.append(botao('PDF completo da avaliação',()=>{void pdfSessao(registro.id,sessao.id);selecionarAba(4); }),botao('PDF resumido',()=>{void pdfSessao(registro.id,sessao.id,true);selecionarAba(4);}));
          if (!registro.arquivado && !superada && sessao.estado==='concluida') {
            const motivo=doc.createElement('input'), rotulo=doc.createElement('label');
            motivo.maxLength=300;
            rotulo.append('Motivo da alteração',motivo);
            ficha.append(rotulo);
            function justificativa(){
              const texto=normalizarMotivo(motivo.value);
              if(!texto){informar('Informe o motivo da alteração com pelo menos 3 caracteres.');motivo.focus();}
              return texto;
            }
            ficha.append(botao('Revisar sessão',()=>{
              if(ocupado)return;
              const texto=justificativa();
              if(texto)abrirRevisao(registro.id,sessao,texto);
            }),botao('Anular sessão',async()=>{
              if(ocupado)return;
              const texto=justificativa();
              const ciclo=geracao;
              if(!texto||!await confirmarAcao(doc,'Anular esta sessão completa e retirar os registros físicos dos resultados vigentes?','Anular sessão')||ciclo!==geracao)return;
              void operar(async()=>{
                await alterar(c=>c.salvarSessao(registro.id,registro.revisao,sessao.data,{},'anulada',null,[],[],{anteriorId:sessao.id,motivo:texto}));
                mudou();
                abrirPerfilPorId(registro.id);
                informar('Sessão anulada. O registro original foi preservado no histórico.');
              });
            }));
          }
          grupo.append(ficha);
        }
        posicao+=10;
        if(posicao<ordenadas.length)grupo.append(mais);
      }
      listar();
      acoes.append(grupo);
    }
    if(resumo.total)acoes.append(botao('Histórico de medidas anteriores',()=>{if(!ocupado) abrirFisica(registro.id,true);}));
    // Um perfil sem histórico deve explicar o estado vazio, sem repetir as abas.
    if(!acoes.childElementCount){
      const vazio=doc.createElement('p');vazio.className='muted';
      vazio.textContent=registro.arquivado?'Nenhuma avaliação registrada neste perfil.':'Nenhuma avaliação registrada. Use Nova avaliação para começar.';
      acoes.append(vazio);
    }
    const registros=doc.createElement('p'); registros.className='muted'; registros.textContent=`${resumo.total} registros de medidas anteriores.`;
    painelDados.append(principais,indicadores,acoes);
    const ultimaSft=[...vigentes].filter(s=>s.funcionais?.some(t=>(/** @type {readonly string[]} */(SFT_ATUAIS)).includes(t.protocolo))).sort((a,b)=>b.data.localeCompare(a.data)||b.alteradaEm.localeCompare(a.alteradaEm))[0];
    if(ultimaSft){const bloco=doc.createElement('section');bloco.className='card';const data=doc.createElement('p');data.className='muted';data.textContent='Última sessão com SFT · '+formatarData(ultimaSft.data);bloco.append(data);mostrarPerfilSft(bloco,ultimaSft.funcionais||[],ultimaSft.campos.sftNorma==='pdf-v1'?Number(ultimaSft.campos.idade||NaN):null,ultimaSft.campos.sexoSft||'');painelDados.append(bloco);}
    if(resumo.total)painelDados.append(registros);
    const anamnese = doc.createElement('details'); anamnese.className = 'perfil-anamnese';
    const secao = doc.createElement('summary'); secao.textContent = 'Cadastro e anamnese';
    anamnese.append(secao); painelDados.append(anamnese);
    for (const {chave,el:c} of campos) {
      if (chave==='nome'||chave==='objetivo') continue;
      const p=doc.createElement('p'), b=doc.createElement('strong');
      b.textContent=c.closest('label')?.childNodes[0]?.textContent?.trim() || chave;
      const valor=registro.perfil[/** @type {keyof typeof registro.perfil} */ (chave)];
      p.append(b,doc.createTextNode(': '+(chave==='nascimento' ? formatarData(valor)||'Não informado' : valor||'Não informado'))); anamnese.append(p);
    }
    const nav=doc.createElement('nav');nav.className='perfil-abas';nav.setAttribute('aria-label','Áreas do perfil');
    const nomes=['Resumo','Avaliações','Evolução','Estatísticas','Relatórios'];
    const areas=nomes.map((nome,i)=>{const s=doc.createElement('section');s.className='perfil-area';s.id='perfil-area-'+i;s.setAttribute('aria-label',nome);painelDados.append(s);return s;});
    let abaAtual=0;
    // A renderização clínica continua independente do componente de navegação.
    const abas=criarAbas(doc,nav,nomes.map((nome,i)=>({nome,painel:areas[i]})),{aoSelecionar(i){
      abaAtual=i;
      if(i>=2)abrirAnalise(registro.id,i===2?'evolucao':i===3?'estatistica':'relatorios',raizesAnalise[i-2]);
    }});
    /** @param {number} i */
    function selecionarAba(i){abas.selecionar(i);}
    navegarPerfil=nome=>{const indice=new Map([['resumo',0],['avaliacoes',1],['evolucao',2],['estatistica',3],['relatorios',4]]).get(nome);if(indice===undefined)return false;selecionarAba(indice);return true;};
    atualizarPerfilAberto=()=>selecionarAba(abaAtual);
    painelDados.insertBefore(nav,areas[0]);
    // Reaproveita os elementos já ligados ao serviço; nenhum dado ou ouvinte é copiado.
    areas[0].append(indicadores,anamnese);
    if(ultimaSft){const sft=Array.from(painelDados.children).find(e=>e instanceof HTMLElement&&e.classList.contains('card'));if(sft)areas[0].append(sft);}
    areas[1].append(acoes);if(resumo.total)areas[1].append(registros);
    // Contêineres próprios da ficha: nunca deslocam a análise de outro módulo.
    const raizesAnalise=['evolucao','estatistica','relatorios'].map((tipo,j)=>{
      const raiz=doc.createElement('div');raiz.id='perfil-analise-'+tipo;
      raiz.dataset.analisePerfil=tipo;areas[j+2].append(raiz);return raiz;
    });
    areas[4].append(botao('Abrir avaliações para emitir PDF',()=>selecionarAba(1)));
    selecionarAba(0);painel.hidden=false; focar(el('perfil-titulo'));
  }
  /** Abre a ficha confirmada mais recente, por UUID. @param {string} id */
  function abrirPerfilPorId(id) {
    const registro=(servico||memoria)?.consultar(id);
    if (!registro) { fecharPerfil(); return false; }
    mostrarPerfil(registro); return true;
  }
  /** Atualiza a listagem a partir do serviço confirmado. */
  function renderizar() {
    mostrarCapacidade();
    const c = servico || memoria; if (!c) return;
    const r=c.resumo(); resumo.textContent=`${r.ativos} ativos · ${r.arquivados} arquivados`;
    limparCsv();lista.replaceChildren();const todas=c.listar('',filtro.value==='arquivados'), escolhida=turmaFiltro.value;turmaFiltro.replaceChildren(new Option('Todas',''),...Array.from(new Set(todas.map(r=>r.perfil.turma||'').filter(Boolean))).sort((a,b)=>a.localeCompare(b,'pt-BR')).map(t=>new Option(t,t)));turmaFiltro.value=Array.from(turmaFiltro.options).some(o=>o.value===escolhida)?escolhida:'';const registros=c.listar(busca.value,filtro.value==='arquivados').filter(r=>!turmaFiltro.value||r.perfil.turma===turmaFiltro.value);
    if (!registros.length) { const p=doc.createElement('p'); p.className='muted'; p.textContent='Nenhum avaliado encontrado.'; lista.append(p); }
    const totalPaginas = Math.max(1, Math.ceil(registros.length/porPagina));
    pagina = Math.min(pagina,totalPaginas-1);
    el('paginacao').hidden=totalPaginas===1; el('pagina').textContent=`Página ${pagina+1} de ${totalPaginas}`;
    bot('prev').disabled=pagina===0; bot('next').disabled=pagina+1>=totalPaginas;
    for (const registro of registros.slice(pagina*porPagina,(pagina+1)*porPagina)) {
      const item=doc.createElement('article'); item.className='av-item';
      const h=doc.createElement('h3'); h.textContent=registro.perfil.nome;
      const meta=doc.createElement('p'); meta.className='muted av-id'; meta.textContent=(registro.arquivado?'Arquivado':'Ativo')+(registros.filter(r=>r.perfil.nome===registro.perfil.nome).length>1?' · Ficha '+registro.id.slice(-6).toUpperCase():'');
      const detalhe=doc.createElement('p'); detalhe.className='muted'; detalhe.textContent=`Nascimento: ${formatarData(registro.perfil.nascimento)||'Não informado'}`+(registro.perfil.turma?' · '+registro.perfil.turma:'');
      const acoes=doc.createElement('div'); acoes.className='actions';
      acoes.append(botao('Ver perfil',()=>abrirPerfilPorId(registro.id)));
      const mudar=()=>{ void operar(async()=>{ await alterar(c=>c.arquivar(registro.id,registro.revisao,!registro.arquivado)); fechar(); fecharPerfil(); renderizar(); focar(novo); status.textContent=registro.arquivado?'Cadastro reativado.':'Cadastro arquivado.'; }); };
      if (!registro.arquivado) acoes.append(botao('Editar',()=>abrir(registro)),botao('Arquivar',mudar));
      else acoes.append(botao('Reativar',mudar),botao('Excluir definitivamente',async()=>{
        const ciclo=geracao;
        if (!await confirmarAcao(doc,'Excluir definitivamente este cadastro? No armazenamento local, todas as cópias anteriores de recuperação também serão descartadas para não preservar seus dados. Arquivos externos não serão apagados. No modo arquivo, salve a nova versão e gerencie as cópias antigas separadamente.','Excluir cadastro')||ciclo!==geracao) return;
        void operar(async()=>{ await alterar(c=>c.excluir(registro.id,registro.revisao)); fecharPerfil(); renderizar(); focar(novo); status.textContent='Cadastro excluído.'; });
      }));
      item.append(h,meta,detalhe,acoes); lista.append(item);
    }
    mudou();
  }
  /** Abre automaticamente a base local. Não cria sessão vazia em caso de erro de disco. */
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
  /** Seleção explícita, sem copiar ou apagar o cadastro legado. Só troca a sessão
   * depois da confirmação da nova base. A senha nunca é persistida na interface.
   * @param {'criar'|'abrir'|'migrar'} modo */
  function iniciarEnsaio(modo){void operar(async()=>{
    if(!seguro||ensaioIncremental||!podeGerenciarArquivo()||editor.open||trabalhoSujo)throw Error('COFRE_INDISPONIVEL');
    const segredo=inp('ensaio-senha').value,senhaOrigem=inp('ensaio-origem').value,arquivo=inp('ensaio-arquivo').files?.[0],ciclo=geracao;
    for(const id of ['ensaio-senha','ensaio-origem','ensaio-arquivo'])inp(id).value='';
    const msg=el('ensaio-status');msg.textContent='';
    if(!senhaValida(segredo)){msg.textContent='Informe uma senha válida de pelo menos 12 caracteres.';return;}
    if(modo==='migrar'&&(!arquivo||arquivo.size>LIMITE_ARQUIVO||!senhaValida(senhaOrigem))){msg.textContent='Selecione o backup fictício e informe sua senha.';return;}
    if(!await confirmarAcao(doc,'Abrir o ensaio isolado? Use somente dados fictícios. O cadastro original não será copiado nem modificado.','Abrir ensaio')||ciclo!==geracao||!podeGerenciarArquivo())return;
    msg.textContent='Autenticando armazenamento de ensaio…';
    try{
      const origem=modo==='migrar'&&arquivo?{texto:await arquivo.text(),senha:senhaOrigem}:undefined;
      const novo=await abrirEnsaioInterface(indexedDB,crypto,hoje,segredo,modo,origem);
      if(ciclo!==geracao||!podeGerenciarArquivo()||editor.open){novo.servico.bloquear();novo.banco.close();msg.textContent='Sessão não selecionada. O ensaio pode ser reaberto com a senha.';return;}
      encerrarSessao();servico=novo.servico;banco=novo.banco;ensaioIncremental=true;protegido=true;
      el('legado').hidden=true;bot('tentar').hidden=true;renderSessao();msg.textContent='Ensaio incremental aberto. Cadastros e avaliações serão gravados somente nesta base isolada.';informar(msg.textContent);
    }catch(e){msg.textContent='Não foi possível abrir o ensaio. Confira senha, existência da base e arquivo. A sessão original não foi substituída.';throw e;}
  });}
  for(const [id,modo] of /** @type {const} */([['ensaio-criar','criar'],['ensaio-abrir','abrir'],['ensaio-migrar','migrar']]))bot(id).onclick=()=>iniciarEnsaio(modo);
  function sairEnsaio(){if(ocupado||!ensaioIncremental||!podeGerenciarArquivo()||editor.open)return;encerrarSessao();el('ensaio-status').textContent='Ensaio encerrado. Os dados fictícios cifrados permanecem disponíveis para reabertura.';abrirCadastroLocal();}
  bot('ensaio-sair').onclick=sairEnsaio;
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
  /** A escolha do destino deve ocorrer durante o toque, antes de cifrar assincronamente. */
  bot('trabalho-salvar').addEventListener('click',()=>{void operar(async()=>{
    if(!memoria||!arquivoSuportado)return;
    if(!podeGerenciarArquivo()){el('trabalho-estado').textContent='Conclua a avaliação ou salve o rascunho e volte ao perfil antes de exportar.';return;}
    const senhaArquivo=inp('trabalho-senha').value;
    if(!senhaValida(senhaArquivo)){el('trabalho-estado').textContent='Informe uma senha válida com pelo menos 12 caracteres.';return;}
    const ciclo=geracao, base=memoria.snapshot();
    const nomeArquivo='EvoluForce-trabalho-'+hoje()+'.json';
    /** @type {{createWritable:()=>Promise<{write:(v:Blob)=>Promise<void>,close:()=>Promise<void>,abort:()=>Promise<void> }>,getFile:()=>Promise<File>}|null} */ let destino=null;
    const escolher=/** @type {Window & {showSaveFilePicker?:(opcoes:unknown)=>Promise<NonNullable<typeof destino>>}} */(window).showSaveFilePicker;
    if(typeof escolher==='function'){
      try{destino=await escolher.call(window,{suggestedName:nomeArquivo,types:[{description:'Arquivo de trabalho EvoluForce',accept:{'application/json':['.json']}}]});}
      catch(e){if(e instanceof DOMException&&e.name==='AbortError'){el('trabalho-estado').textContent='Escolha cancelada. Nenhum arquivo foi gravado.';return;}}
    }
    const texto=await salvarArquivo(crypto,hoje,base,senhaArquivo);
    if(ciclo!==geracao||!memoria)throw Error('COFRE_BLOQUEADO');
    const blob=new Blob([texto],{type:'application/json'});limparArquivoPreparado();
    if(destino){
      try{const escritor=await destino.createWritable();try{await escritor.write(blob);await escritor.close();}catch(e){try{await escritor.abort();}catch{}throw e;}
        if(await (await destino.getFile()).text()!==texto)throw Error('ARQUIVO_NAO_CONFIRMADO');
        if(ciclo!==geracao||!memoria)return;
        // Uma cópia de uma revisão anterior não confirma o estado atual.
        if(!podeGerenciarArquivo()||JSON.stringify(base)!==JSON.stringify(memoria.snapshot())){el('trabalho-estado').textContent='A cópia foi gravada, mas a base mudou. Salve novamente antes de fechar.';return;}
        trabalhoSujo=false;ultimaConferencia=new Date().toLocaleString('pt-BR');mudou();inp('trabalho-senha').value='';el('trabalho-estado').textContent='Arquivo cifrado gravado e conferido. Abra este arquivo na próxima versão.';return;
      }catch{el('trabalho-estado').textContent='Não foi possível confirmar a gravação direta. Use o download abaixo.';}
    }
    // Download é uma segunda ação explícita, compatível com Android e webviews que bloqueiam o seletor.
    urlTrabalho=URL.createObjectURL(blob);const link=doc.createElement('a');link.href=urlTrabalho;link.download=nomeArquivo;link.className='botao';link.textContent='Baixar arquivo de trabalho (.json)';el('trabalho-download').append(link);el('trabalho-download').hidden=false;
    inp('trabalho-senha').value='';el('trabalho-estado').textContent='Arquivo cifrado preparado. Toque em Baixar e confirme que ele aparece em Downloads ou na pasta escolhida. Não feche antes de conferir.';
  });});
  bot('trabalho-ver-senha').onclick=()=>{const campo=inp('trabalho-senha');campo.type=campo.type==='password'?'text':'password';bot('trabalho-ver-senha').textContent=campo.type==='password'?'Mostrar senha':'Ocultar senha';bot('trabalho-ver-senha').setAttribute('aria-pressed',String(campo.type==='text'));};
  bot('trabalho-abrir').addEventListener('click',()=>{void operar(async()=>{
    if(!memoria||!arquivoSuportado)return;
    if(!podeGerenciarArquivo()){el('trabalho-estado').textContent='Conclua a avaliação ou salve o rascunho e volte ao perfil antes de abrir outra base.';return;}
    const arquivo=inp('trabalho-arquivo').files?.[0],senhaArquivo=inp('trabalho-senha').value,ciclo=geracao;
    if(!arquivo||arquivo.size>LIMITE_ARQUIVO||!senhaValida(senhaArquivo)){el('trabalho-estado').textContent='Selecione o arquivo cifrado e informe sua senha.';return;}
    let estado;try{estado=await abrirArquivo(crypto,hoje,await arquivo.text(),senhaArquivo);}catch{el('trabalho-estado').textContent='Não foi possível autenticar o arquivo. Confira a senha e o arquivo; a base aberta permanece intacta.';return;}
    if(ciclo!==geracao||!memoria)throw Error('COFRE_BLOQUEADO');
    // Não mesclar nem substituir silenciosamente outra base, mesmo da mesma linhagem.
    if(trabalhoSujo||memoria.snapshot().fundacao.revisao>0||memoria.listarEquipamentos(true).length||memoria.snapshot().sessoes?.length){
      if(!await confirmarAcao(doc,'Abrir este arquivo substitui a base em memória, não os arquivos no dispositivo. Salve a base atual antes se precisar preservá-la.','Substituir base aberta'))return;
    }
    if(ciclo!==geracao||!memoria||!podeGerenciarArquivo())return;
    const novo=criarCadastro(geradorTemporario(crypto),hoje,estado);
    memoria=novo;trabalhoSujo=false;ultimaConferencia=new Date().toLocaleString('pt-BR');limparArquivoPreparado();inp('trabalho-senha').value='';inp('trabalho-arquivo').value='';fechar();fecharPerfil();renderSessao();el('trabalho-estado').textContent='Arquivo autenticado e aberto. Cadastros, avaliações e revisões foram preservados.';
  });});
  /** Confirma que uma cópia baixada contém exatamente o estado atual, sem importar ou sobrescrever. */
  bot('trabalho-verificar').onclick=()=>{void operar(async()=>{
    if(!memoria||!arquivoSuportado||!podeGerenciarArquivo())return;
    const arquivo=inp('trabalho-arquivo').files?.[0],segredo=inp('trabalho-senha').value,ciclo=geracao;
    if(!arquivo||arquivo.size>LIMITE_ARQUIVO||!senhaValida(segredo)){el('trabalho-estado').textContent='Selecione o arquivo que baixou e informe a senha para verificar.';return;}
    try{
      const estado=await abrirArquivo(crypto,hoje,await arquivo.text(),segredo);
      if(ciclo!==geracao||!memoria)return;
      if(JSON.stringify(estado)!==JSON.stringify(memoria.snapshot())){el('trabalho-estado').textContent='O arquivo é autêntico, mas não corresponde à base atual. Salve uma nova cópia.';return;}
      trabalhoSujo=false;ultimaConferencia=new Date().toLocaleString('pt-BR');mudou();inp('trabalho-senha').value='';el('trabalho-estado').textContent='Arquivo autenticado e conferido: contém a base atual. Pode fechar o HTML.';
    }catch{el('trabalho-estado').textContent='Não foi possível verificar. Confira o arquivo e a senha. Nenhum dado foi alterado.';}
  });};
  bot('trabalho-atalho').onclick=()=>{trabalho.open=true;trabalho.scrollIntoView({block:'start'});inp('trabalho-senha').focus();};
  exigirElemento(doc,'inicio-arquivo-trabalho',HTMLElement).onclick=()=>{trabalho.open=true;};
  bot('tentar').addEventListener('click',abrirCadastroLocal);
  window.addEventListener('pagehide',encerrarSessao);
  window.addEventListener('pageshow',e=>{if(e.persisted && seguro && !servico) abrirCadastroLocal();});
  bot('atualizar').addEventListener('click',()=>{ void operar(async()=>{ if(!servico) return; await servico.atualizar(); fechar(); fecharPerfil(); renderizar(); status.textContent='Lista atualizada.'; }); });
  novo.addEventListener('click',()=>abrir(null)); bot('cancelar').addEventListener('click',()=>{ fechar(); focar(novo); });
  bot('perfil-fechar').addEventListener('click',()=>{ fecharPerfil(); focar(novo); });
  turmaFiltro.addEventListener('change',()=>{pagina=0;renderizar();});
  // Importação exclusivamente de novos cadastros: prévia e confirmação antes de uma única transação.
  bot('csv-importar').onclick=()=>void operar(async()=>{
    const c=servico||memoria, entrada=inp('csv-entrada'), arquivo=entrada.files?.[0];entrada.value='';
    if(!c||!arquivo||arquivo.size>LIMITE_CSV||!podeGerenciarArquivo())throw Error('CSV_INDISPONIVEL');
    const lote=prepararImportacao(new TextDecoder('utf-8',{fatal:true}).decode(await arquivo.arrayBuffer()),hoje());
    const amostra=lote.slice(0,5).map(p=>p.nome+' · '+(p.nascimento||'Sem nascimento')+' · '+(p.turma||'Sem turma')).join('\n');
    if(!await confirmarAcao(doc,'Importar '+lote.length+' novos cadastros? Nomes iguais não serão mesclados. Prévia (até 5):\n'+amostra,'Importar lote',false))return;
    if(c!==(servico||memoria)||!podeGerenciarArquivo())throw Error('CSV_INDISPONIVEL');
    await alterar(base=>base.incluirLote(lote));renderizar();mudou();informar(lote.length+' cadastros importados em lote.');
  });
  bot('csv-resultados').onclick=()=>void operar(async()=>{
    const c=servico||memoria;if(!c||!await confirmarAcao(doc,'Exportar resultados numéricos vigentes da lista filtrada? O CSV não é cifrado.','Exportar resultados'))return;
    if(c!==(servico||memoria))return;
    const registros=c.listar(busca.value,filtro.value==='arquivados').filter(r=>!turmaFiltro.value||r.perfil.turma===turmaFiltro.value);
    const texto=csvResultados(registros.map(r=>({id:r.id,turma:r.perfil.turma||'',linhas:linhas(r.id,c.listarSessoes(r.id),c.listarAvaliacoes(r.id),'','',r.perfil.nascimento)})));
    baixarLocal(doc,new Blob([texto],{type:'text/csv;charset=utf-8'}),'EvoluForce-resultados.csv');
  });
  bot('csv').onclick=()=>void operar(async()=>{const c=servico||memoria;if(!c||!await confirmarAcao(doc,'Exportar a lista filtrada em CSV sem criptografia? Use apenas dados fictícios neste ambiente.','Preparar CSV'))return;if(c!==(servico||memoria))return;limparCsv();const registros=c.listar(busca.value,filtro.value==='arquivados').filter(r=>!turmaFiltro.value||r.perfil.turma===turmaFiltro.value);urlCsv=URL.createObjectURL(new Blob([csvAvaliados(registros)],{type:'text/csv;charset=utf-8'}));const link=doc.createElement('a');link.href=urlCsv;link.download='EvoluForce-lista.csv';link.className='botao';link.textContent='Baixar CSV';el('csv-download').append(link);el('csv-download').hidden=false;});
  busca.addEventListener('input',()=>{pagina=0;renderizar();}); filtro.addEventListener('change',()=>{pagina=0;renderizar();});
  bot('prev').addEventListener('click',()=>{if(pagina>0){pagina--;renderizar();}}); bot('next').addEventListener('click',()=>{pagina++;renderizar();});
  form.addEventListener('submit',evento=>{
    evento.preventDefault();
    if (nome.value.trim().length<2) { nome.setAttribute('aria-invalid','true'); el('nome-erro').textContent='Informe pelo menos dois caracteres.'; status.textContent='Informe um nome com pelo menos dois caracteres.'; nome.focus(); return; }
    const entrada=Object.fromEntries(campos.map(({chave,el:c})=>[chave,c.value])), alvo=selecionado;
    void operar(async()=>{ let salvoId=''; await alterar(c=>{ const r=alvo ? c.editar(alvo.id,alvo.revisao,entrada) : c.incluir(entrada); salvoId=r.id; return r; }); status.textContent=alvo?'Cadastro atualizado.':'Cadastro criado.'; fechar(); busca.value=''; filtro.value='ativos'; pagina=0; renderizar(); abrirPerfilPorId(salvoId); });
  });
  /** Exporta somente conteúdo cifrado. @param {string} texto @param {string} arquivo */
  function baixarBackup(texto, arquivo) {
    limparBackup();urlBackup=URL.createObjectURL(new Blob([texto],{type:'application/json'}));
    const painel=el(arquivo.includes('RESGATE')?'resgate-download':'backup-download');
    const link=doc.createElement('a');link.href=urlBackup;link.download=arquivo;link.className='botao';link.textContent='Baixar arquivo cifrado';painel.append(link);painel.hidden=false;
    try{link.click();}catch{/* Link manual permanece disponível. */}
  }
  /** Libera a URL somente ao substituir o arquivo ou encerrar a sessão. */
  function limparBackup(){if(urlBackup)URL.revokeObjectURL(urlBackup);urlBackup='';for(const id of ['backup-download','resgate-download']){el(id).replaceChildren();el(id).hidden=true;}}
  /** Exporta envelope autenticado, sem conteúdo aberto no arquivo. @param {boolean} anterior */
  function exportar(anterior,indice=0) { void operar(async()=>{
    if(!servico) return;
    const ciclo=geracao, segredo=inp('senha-exportar').value; inp('senha-exportar').value=''; const texto=await servico.exportarPortatil(segredo,anterior,indice);
    if(ciclo!==geracao) throw new Error('COFRE_BLOQUEADO');
    baixarBackup(texto, anterior?'EVOLUFORCE-CADASTRO-ANTERIOR.json':'EVOLUFORCE-CADASTRO-BACKUP.json');
    informar('Backup cifrado preparado. Use Baixar arquivo cifrado e confirme a cópia pelo verificador.');
  }); }
  bot('resgatar').addEventListener('click', () => { void operar(async () => {
    if (!seguro) return;
    const ciclo=geracao, segredo=senha.value, senhaArquivo=inp('senha-resgate').value; senha.value=''; inp('senha-resgate').value='';
    const db=await abrirBanco(indexedDB);
    try {
      const texto=await resgatarLocal(criarPersistenciaCadastro(db),crypto,hoje,segredo,senhaArquivo);
      if(ciclo!==geracao) throw new Error('COFRE_BLOQUEADO');
      baixarBackup(texto,'EVOLUFORCE-CADASTRO-RESGATE.json');
      informar('Cópia anterior autenticada e preparada para download. O armazenamento local não foi modificado.');
    } finally { db.close(); }
  }); });
  bot('listar-historico').onclick=()=>{void operar(async()=>{
    if(!servico)return;
    const versoes=await servico.historicoLocal(),lista=exigirElemento(doc,'av-versao-anterior',HTMLSelectElement);
    lista.replaceChildren();
    versoes.forEach((v,i)=>lista.append(new Option('Revisão '+v,String(i))));
    if(!versoes.length)informar('Nenhuma versão histórica disponível.');
  });};
  bot('exportar-historico').onclick=()=>exportar(true,Number(exigirElemento(doc,'av-versao-anterior',HTMLSelectElement).value));
  bot('exportar').addEventListener('click',()=>exportar(false)); bot('anterior').addEventListener('click',()=>exportar(true));
  bot('verificar-backup').onclick=()=>{void operar(async()=>{if(!servico)return;const arquivo=inp('arquivo').files?.[0],segredo=inp('senha-backup').value;inp('senha-backup').value='';if(!arquivo||arquivo.size>LIMITE_ARQUIVO)throw Error('BACKUP_INVALIDO');await abrirArquivo(crypto,hoje,await arquivo.text(),segredo);informar('Arquivo autenticado e estruturalmente válido. Nenhum dado foi importado. A atualidade da cópia não foi comprovada.');});};
  bot('importar').addEventListener('click',()=>{ void operar(async()=>{ if(!servico) return; const arquivo=inp('arquivo').files?.[0], segredo=inp('senha-backup').value; inp('senha-backup').value=''; inp('arquivo').value=''; if(!arquivo || arquivo.size>Math.ceil((POLITICA.limiteBytes+16)*4/3)+2048) throw new Error('BACKUP_INVALIDO'); if(!await confirmarAcao(doc,'Validar e importar o arquivo sem sobrescrever identidades existentes?','Importar backup')) return; await servico.importar(await arquivo.text(),segredo); fechar(); fecharPerfil(); renderizar(); informar('Backup autenticado e importado.'); }); });
  bot('descartar-anterior').addEventListener('click', () => { void operar(async () => {
    if (!servico || !await confirmarAcao(doc,'Descartar todas as cópias anteriores locais? A versão atual e os arquivos externos serão preservados.','Descartar histórico')) return;
    await servico.descartarAnterior(); informar('Histórico local descartado. A versão atual foi preservada.');
  }); });
  for(const id of ['senha-exportar','senha-backup','senha-resgate']){const campo=inp(id),alternar=botao('Mostrar senha',()=>{const mostrar=campo.type==='password';campo.type=mostrar?'text':'password';alternar.textContent=mostrar?'Ocultar senha':'Mostrar senha';alternar.setAttribute('aria-pressed',String(mostrar));});alternar.setAttribute('aria-pressed','false');campo.parentElement?.after(alternar);campo.addEventListener('blur',()=>{if(campo.value===''){campo.type='password';alternar.textContent='Mostrar senha';alternar.setAttribute('aria-pressed','false');}});}
  inp('nascimento').max=hoje(); renderSessao();
  if(seguro) { bot('tentar').hidden=false; abrirCadastroLocal(); }
  else if(uuidDisponivel) iniciarTemporario();
  else informar('Contexto seguro necessário para gerar identificadores. Use a PWA em HTTPS.');
  // Ponte única para o módulo físico: nenhuma segunda sessão ou banco paralelo.
  return Object.freeze({
    abrirPerfilPorId,
    /** @param {string} nome */
    abrirAbaPerfil(nome){return !painel.hidden&&!!navegarPerfil?.(nome);},
    atualizarPerfilAberto(){if(!painel.hidden)atualizarPerfilAberto?.();},
    pdfSessao,
    abrirPainelArquivo(){const b=doc.querySelector('.config-navegacao button[aria-controls="config-secao-2"]');if(b instanceof HTMLButtonElement)b.click();if(memoria)trabalho.open=true;},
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
