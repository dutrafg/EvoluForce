// @ts-check
'use strict';
const {criarAbas}=require('../abas.cjs');
const {iniciais}=require('./lista.cjs');
const {definirPerfilVisivel}=require('../layout.cjs');
const {normalizarMotivo}=require('../../fisica/contrato.cjs');
const {mostrarFuncionais}=require('../funcional-ui.cjs');
const {mostrarMuscular}=require('../muscular-ui.cjs');
const {exigirElemento}=require('../dom.cjs');
const {confirmarAcao}=require('../dialogos.cjs');
const {resumoPerfil}=require('../../avaliados/perfil-resumo.cjs');
const {formatarData}=require('../../datas.cjs');
const {mostrarPerfilSft}=require('../sft-perfil-ui.cjs');
const {SFT_ATUAIS}=require('../../funcional/contrato.cjs');
/** @typedef {ReturnType<import('../../avaliados/cadastro.cjs').criarCadastro>} Cadastro */
/** @typedef {Awaited<ReturnType<import('../../avaliados/servico.cjs').abrirServico>>|Awaited<ReturnType<import('../../avaliados/servico-incremental.cjs').abrirServicoIncremental>>} Servico */
/** @typedef {import('../../avaliados/cadastro.cjs').Avaliado} Avaliado */
/** @typedef {{base:()=>Cadastro|Servico|null,ocupado:()=>boolean,geracao:()=>number,
 * campos:Array<{chave:string,el:HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement}>,
 * botao:(texto:string,acao:()=>void)=>HTMLButtonElement,fechar:()=>void,limparRelatorio:()=>void,
 * pdfSessao:(id:string,sessao:string,resumido?:boolean)=>boolean,
 * focar:(elemento:HTMLElement)=>void,informar:(texto:string)=>void,mudou:()=>void,
 * abrir:(registro:Avaliado|null)=>void,abrirFisica:(id:string,historico:boolean)=>void,
 * abrirRevisao:(id:string,sessao:import('../../sessoes/contrato.cjs').Sessao,motivo:string)=>void,
 * abrirAnalise:(id:string,destino:string,raiz:HTMLElement)=>void,abrirRascunho:(id:string,rascunho:string)=>void,
 * operar:(fn:()=>Promise<void>)=>Promise<void>,alterar:(fn:(c:Cadastro)=>unknown)=>Promise<unknown>}} Contexto */
/** Constrói a ficha com a mesma base autenticada e sem criar repositório próprio.
 * @param {Document} doc @param {Contexto} contexto
 */
function criarPerfil(doc,contexto){
  const {base,ocupado,geracao,campos,botao,fechar,limparRelatorio,pdfSessao,focar,informar,mudou,abrir,abrirFisica,abrirRevisao,abrirAnalise,abrirRascunho,operar,alterar}=contexto;
  const el=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLElement);
  const bot=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLButtonElement);
  const painel=el('perfil'),painelDados=el('perfil-dados'),raiz=exigirElemento(doc,'painel-avaliados',HTMLElement);
  definirPerfilVisivel(painel,raiz,false);
  /** @type {((nome:string)=>boolean)|null} */ let navegarPerfil=null;
  /** @type {(()=>void)|null} */ let atualizarPerfilAberto=null;
  function fecharPerfil() { navegarPerfil=null;atualizarPerfilAberto=null;bot('trabalho-atalho').hidden=true;el('confirmacao-sessao').hidden=true;limparRelatorio();definirPerfilVisivel(painel,raiz,false); painelDados.replaceChildren(); }
  /** Exibe perfil integral sem interpretar textos como HTML ou inferir diagnóstico. @param {Avaliado} registro */
  function mostrarPerfil(registro) {
    el('confirmacao-sessao').hidden=true;limparRelatorio();fechar(); painelDados.replaceChildren();
    const h=doc.createElement('h3'); h.textContent=registro.perfil.nome; const avatar=doc.createElement('span');avatar.className='perfil-avatar';avatar.setAttribute('aria-hidden','true');avatar.textContent=iniciais(registro.perfil.nome);const cab=doc.createElement('div');cab.className='perfil-identidade';cab.append(avatar,h);painelDados.append(cab);
    const id=doc.createElement('p'); id.className='muted av-id'; id.textContent=[registro.arquivado?'Arquivado':'Ativo',registro.perfil.turma,registro.perfil.nascimento&&'Nascimento: '+formatarData(registro.perfil.nascimento)].filter(Boolean).join(' · '); painelDados.append(id);
    // Os atalhos recebem somente o UUID da ficha que está aberta.
    const resumo = resumoPerfil(registro, base()?.listarAvaliacoes(registro.id) || []);
    const sessoes = base()?.listarSessoes(registro.id) || [];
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
      const nova = botao('Nova avaliação', () => { if (!ocupado()) abrirFisica(registro.id, false); });
      nova.className = '';
      const mais=doc.createElement('details'),sum=doc.createElement('summary');mais.className='lista-mais';sum.textContent='Mais ações do perfil';mais.append(sum,botao('Editar cadastro', () => abrir(registro)));principais.append(nova,mais);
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
          ficha.append(botao('Retomar rascunho',()=>{if(!ocupado())abrirRascunho(registro.id,r.id);}),botao('Descartar rascunho',async()=>{
            const ciclo=geracao();
            if(!await confirmarAcao(doc,'Descartar definitivamente este rascunho?','Descartar rascunho')||ciclo!==geracao())return;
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
              if(ocupado())return;
              const texto=justificativa();
              if(texto)abrirRevisao(registro.id,sessao,texto);
            }),botao('Anular sessão',async()=>{
              if(ocupado())return;
              const texto=justificativa();
              const ciclo=geracao();
              if(!texto||!await confirmarAcao(doc,'Anular esta sessão completa e retirar os registros físicos dos resultados vigentes?','Anular sessão')||ciclo!==geracao())return;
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
    if(resumo.total)acoes.append(botao('Histórico de medidas anteriores',()=>{if(!ocupado()) abrirFisica(registro.id,true);}));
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
    selecionarAba(0);definirPerfilVisivel(painel,raiz,true); focar(el('perfil-titulo'));
  }
  /** Abre a ficha confirmada mais recente, por UUID. @param {string} id */
  function abrirPerfilPorId(id) {
    const registro=base()?.consultar(id);
    if (!registro) { fecharPerfil(); return false; }
    mostrarPerfil(registro); return true;
  }
  return Object.freeze({fecharPerfil,abrirPerfilPorId,
    /** @param {string} nome */
    abrirAbaPerfil(nome){return !painel.hidden&&!!navegarPerfil?.(nome);},
    atualizarPerfilAberto(){if(!painel.hidden)atualizarPerfilAberto?.();}
  });
}
module.exports={criarPerfil};
