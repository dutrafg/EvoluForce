// @ts-check
'use strict';
const {vincular}=require('./ciclo.cjs');
const {el,card,botao,vazio}=require('./componentes.cjs');
const {estadoApp}=require('./contexto.cjs');
const {baixar}=require('./arquivos.cjs');
const diagnostico=require('../diagnostico/central.cjs');
/** Último diagnóstico em memória, sem persistir conteúdo no cofre. */
let ultimo=/** @type {ReturnType<typeof diagnostico.relatorioDiagnostico>|null} */(null);
/** Receptor único para a tela atual; não mantém uma coleção de telas descartadas. */
let receptor=/** @type {(()=>void)|null} */(null);
/** Central independente do cofre real; exporta resultados agregados e cancelamento explícito. */
function painelDiagnostico(){
  const painel=el('div',{class:'pilha'}),lista=el('div',{class:'pilha diag-resultados'}),status=el('p',{class:'estado-salvamento',role:'status'},'Escolha o modo de verificação.');
  const barra=/** @type {HTMLProgressElement} */(el('progress',{class:'diag-progresso',max:'1',value:'0','aria-label':'Progresso do diagnóstico'}));barra.hidden=true;
  const cancelar=botao('Cancelar',()=>{estadoApp.cancelarAuditoria=true;cancelar.disabled=true;status.textContent='Cancelando: aguardando encerramento seguro…';});cancelar.disabled=true;cancelar.hidden=true;
  const modos=/** @type {const} */(['rapido','completo','auditoria']);
  const botoes=modos.map((m,i)=>botao(['Rápido','Completo','Auditoria'][i],()=>void rodar(m)));
  /** @param {typeof modos[number]} modo */
  async function rodar(modo){
    if(estadoApp.executando)return;
    estadoApp.executando=true;estadoApp.auditoriaAtiva=true;estadoApp.cancelarAuditoria=false;
    botoes.forEach(b=>b.disabled=true);cancelar.disabled=false;cancelar.hidden=false;lista.replaceChildren();barra.hidden=false;barra.removeAttribute('value');
    const inicio=new Date().toISOString();status.textContent='Verificação '+modo+' em execução…';
    const parou=()=>estadoApp.cancelarAuditoria||!painel.isConnected;
    try{
      const itens=await diagnostico.executar(modo,parou,(_r,i,total)=>{
        if(painel.isConnected){barra.max=total;barra.value=i;if(!parou())status.textContent='Verificação em andamento · '+Math.floor(i/total*100)+'%';}
      });
      ultimo=diagnostico.relatorioDiagnostico(modo,inicio,parou(),itens);
      mostrar(ultimo);
    }catch{status.textContent='Diagnóstico interrompido por falha de execução.';}
    finally{estadoApp.executando=false;estadoApp.auditoriaAtiva=false;botoes.forEach(b=>b.disabled=false);cancelar.disabled=true;cancelar.hidden=true;barra.hidden=true;if(!painel.isConnected)receptor?.();}
  }
  /** Exibe resumo e exportação do resultado mais recente, inclusive após voltar à tela.
   * @param {ReturnType<typeof diagnostico.relatorioDiagnostico>} relatorio */
  function mostrar(relatorio){
    const {contagem,cancelado}=relatorio;
    // A interface mostra somente totais; o JSON conserva cada evidência original.
    barra.hidden=true;
    status.textContent=cancelado?'Diagnóstico cancelado':contagem.FAIL?'Diagnóstico concluído com falhas':'Diagnóstico concluído';
    const resumo=el('div',{class:'diag-resumo','aria-label':'Resumo do resultado'},...[
      ['Aprovados',contagem.PASS],['Falhas',contagem.FAIL],['Avisos',contagem.WARN],['Bloqueados',contagem.BLOQUEADO],['Não executados',contagem.NAO_EXECUTADO]
    ].map(([rotulo,valor])=>el('div',{},el('small',{},rotulo),el('strong',{},valor))));
    lista.replaceChildren(botao('Exportar diagnóstico JSON',()=>baixar(JSON.stringify(relatorio,null,2),'application/json','evoluforce-diagnostico.json'),'primario'),resumo,el('p',{class:contagem.FAIL?'alerta erro':'muted'},cancelado?'Verificação incompleta. Execute novamente.':contagem.FAIL?'Foram detectadas falhas. Envie o JSON para análise.':contagem.BLOQUEADO||contagem.WARN?'Nenhuma falha detectada nos testes executados. Há verificações que exigem atenção ou validação externa.':'Nenhuma falha detectada.'),vazio('O arquivo JSON contém os testes completos e as evidências; a interface exibe somente o resumo.'),el('p',{class:'muted'},relatorio.resultados.length+' verificações · '+relatorio.modo+' · '+((Date.parse(relatorio.data)-Date.parse(relatorio.inicio))/1000).toLocaleString('pt-BR',{maximumFractionDigits:1})+' s'));
  }
  receptor=()=>{if(!painel.isConnected){receptor=null;return;}botoes.forEach(b=>b.disabled=false);if(ultimo)mostrar(ultimo);};
  const receptorLocal=receptor;vincular(painel,()=>{if(receptor===receptorLocal)receptor=null;});
  if(estadoApp.auditoriaAtiva){botoes.forEach(b=>b.disabled=true);status.textContent='Aguardando o encerramento seguro da verificação anterior…';}
  else if(ultimo)mostrar(ultimo);
  painel.append(vazio('Dados fictícios em armazenamento temporário. Nenhum cadastro ou arquivo pessoal é lido. Rápido: contratos e ambiente; Completo: fluxos nativos e PDFs; Auditoria: inclui 100, 1.000, 10.000 e 50.000 registros.'),el('div',{class:'linha'},...botoes,cancelar),status,barra,lista);
  return card('Central de diagnóstico',painel);
}
module.exports={painelDiagnostico};
