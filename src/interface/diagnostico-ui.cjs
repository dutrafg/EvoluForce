// @ts-check
'use strict';

const {baixarLocal}=require('./download-local.cjs');
const { exigirElemento } = require('./dom.cjs');

const {executarModo}=require('../diagnostico-modos.cjs');
const { filtrarResultados } = require('./formularios.cjs');
const versao = require('../nucleo/versao.cjs');

/** Solicita ao navegador um download JSON local, sem rede ou persistência. */
/** @param {Document} doc @param {unknown} dados @param {string} nome */
function baixarJson(doc, dados, nome) {
  const arquivo = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
  baixarLocal(doc,arquivo,nome);
}

/** Controla diagnóstico e exportações; o relatório contém exclusivamente casos sintéticos. */
/** @param {Document} doc @param {ReturnType<typeof import('../nucleo/telemetria.cjs').criarTelemetria>} telemetria */
function iniciarDiagnostico(doc, telemetria) {
  /** @type {Awaited<ReturnType<typeof executarModo>>|null} */
  let relatorio = null;
  const sufixo = `${versao.fase}-${versao.revisao}.json`;
  const salvar = exigirElemento(doc, 'save', HTMLButtonElement);

  /** Renderiza cada caso com textContent para não interpretar HTML arbitrário. */
  function renderizar() {
    if (!relatorio) return;
    const lista = exigirElemento(doc, 'resultados', HTMLElement);
    const todos=[...relatorio.resultados,...relatorio.externos];
    const visiveis = filtrarResultados(todos, exigirElemento(doc, 'filtro-resultados', HTMLSelectElement).value);
    exigirElemento(doc, 'contagem-resultados', HTMLElement).textContent = `${visiveis.length} de ${todos.length} verificações`;
    exigirElemento(doc, 'resumo', HTMLElement).textContent = `${relatorio.pass} PASS · ${relatorio.fail} FAIL · ${relatorio.blocked} BLOCKED`;
    const resumoCategorias=exigirElemento(doc,'diagnostico-categorias',HTMLElement);resumoCategorias.replaceChildren();
    for(const [grupo,c] of Object.entries(relatorio.categorias)){const p=doc.createElement('p');p.textContent=grupo+' · '+c.pass+' PASS / '+c.fail+' FAIL / '+c.blocked+' BLOCKED';resumoCategorias.append(p);}
    const recomendacao=exigirElemento(doc,'diagnostico-recomendacao',HTMLElement);recomendacao.textContent=relatorio.fail?'Há falhas executadas: exporte o JSON e corrija os componentes indicados antes de utilizar.':relatorio.blocked?'Há verificações bloqueadas: use uma origem segura e complete os ensaios físicos aplicáveis.':'Verificações executadas aprovadas. Isso não equivale a homologação de produção.';
    lista.replaceChildren();
    for (const item of visiveis) {
      const linha = doc.createElement('li');
      const nome = doc.createElement('span');
      const status = doc.createElement('span');
      nome.textContent = `${item.id} — ${item.nome}`;
      status.textContent = item.status;
      status.className = 'selo-estado '+item.status.toLowerCase();
      linha.append(nome, status);
      lista.append(linha);
    }
  }

  /** Atualiza somente a quantidade de eventos, sem expor entradas de usuários. */
  function atualizarLogs() {
    exigirElemento(doc, 'log-resumo', HTMLElement).textContent = `${telemetria.consultar().length} eventos técnicos nesta sessão.`;
  }

  exigirElemento(doc, 'filtro-resultados', HTMLSelectElement).addEventListener('change', renderizar);
  const executar=exigirElemento(doc,'run',HTMLButtonElement),cancelar=exigirElemento(doc,'diagnostico-cancelar',HTMLButtonElement);
  const modo=exigirElemento(doc,'diagnostico-modo',HTMLSelectElement),progresso=exigirElemento(doc,'diagnostico-progresso',HTMLProgressElement);
  let interromper=false;
  cancelar.onclick=()=>{interromper=true;cancelar.disabled=true;};
  executar.onclick=async()=>{
    interromper=false;executar.disabled=true;cancelar.disabled=false;salvar.disabled=true;modo.disabled=true;
    progresso.value=0;
    relatorio=null;
    const inicio=performance.now();
    try{
      const escolhido=/** @type {'rapido'|'completo'|'auditoria'} */ (modo.value);
      relatorio=await executarModo(escolhido,{cancelado:()=>interromper,progresso:(n,total)=>{
        progresso.max=total;progresso.value=n;
        exigirElemento(doc,'diagnostico-tempo',HTMLElement).textContent=n+' de '+total+' · '+((performance.now()-inicio)/1000).toFixed(1)+' s';
      }});
      renderizar();salvar.disabled=false;
      if(relatorio.cancelado)exigirElemento(doc,'resumo',HTMLElement).textContent+=' · Cancelado';
      telemetria.registrar('configuracoes','diagnostico_executado');atualizarLogs();
    }catch{exigirElemento(doc,'resumo',HTMLElement).textContent='Não foi possível concluir o diagnóstico.';}
    finally{executar.disabled=false;cancelar.disabled=true;modo.disabled=false;}
  };
  salvar.addEventListener('click', () => {
    if (!relatorio) return;
    baixarJson(doc, relatorio, 'DIAGNOSTICO-EVOLUFORCE-' + sufixo);
    telemetria.registrar('configuracoes', 'diagnostico_download_solicitado');
    atualizarLogs();
  });
  exigirElemento(doc, 'logs', HTMLButtonElement).addEventListener('click', () => {
    baixarJson(doc, { ...versao, eventos: telemetria.consultar() }, 'LOG-EVOLUFORCE-' + sufixo);
  });
  return { atualizarLogs };
}

module.exports = { iniciarDiagnostico };
