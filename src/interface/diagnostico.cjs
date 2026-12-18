// @ts-check
'use strict';
const {el,card,botao,vazio}=require('./componentes.cjs');
const {estadoApp}=require('./contexto.cjs');
const {baixar}=require('./arquivos.cjs');
const diagnostico=require('../diagnostico/central.cjs');
/** Central independente do cofre real; exporta resultados agregados e cancelamento explícito. */
function painelDiagnostico(){
  const painel=el('div',{class:'pilha'}),lista=el('div',{class:'pilha diag-resultados'}),status=el('p',{class:'estado-salvamento',role:'status'},'Escolha o modo de verificação.');
  const barra=/** @type {HTMLProgressElement} */(el('progress',{class:'diag-progresso',max:'1',value:'0','aria-label':'Progresso do diagnóstico'}));barra.hidden=true;
  const cancelar=botao('Cancelar',()=>{estadoApp.cancelarAuditoria=true;cancelar.disabled=true;status.textContent='Cancelando: aguardando encerramento seguro…';});cancelar.disabled=true;
  const modos=/** @type {const} */(['rapido','completo','auditoria']);
  const botoes=modos.map((m,i)=>botao(['Rápido','Completo','Auditoria'][i],()=>void rodar(m)));
  /** @param {import('../diagnostico/central.cjs').ResultadoDiagnostico} r */
  function linha(r){return el('div',{class:'diag-item'},el('strong',{'data-estado':r.estado},r.estado),el('div',{class:'pilha'},el('span',{},r.nome),el('small',{class:'muted'},[r.modulo,r.natureza,r.ms!==undefined?r.ms+' ms':'',r.detalhe].filter(Boolean).join(' · '))));}
  /** @param {typeof modos[number]} modo */
  async function rodar(modo){
    if(estadoApp.executando)return;
    estadoApp.executando=true;estadoApp.auditoriaAtiva=true;estadoApp.cancelarAuditoria=false;
    botoes.forEach(b=>b.disabled=true);cancelar.disabled=false;lista.replaceChildren();barra.hidden=false;barra.value=0;
    const inicio=new Date().toISOString();status.textContent='Verificação '+modo+' em execução…';
    const parou=()=>estadoApp.cancelarAuditoria||!painel.isConnected;
    try{
      const itens=await diagnostico.executar(modo,parou,(r,i,total)=>{
        if(painel.isConnected){barra.max=total;barra.value=i;lista.append(linha(r));if(!parou())status.textContent='Verificação '+i+' de '+total+' · '+modo;}
      });
      const contagem=diagnostico.contar(itens),cancelado=parou();
      const relatorio={esquema:2,versao:'2.0.0-beta.1',revisao:'r30',modo,data:new Date().toISOString(),inicio,cancelado,sandbox:'dados sintéticos',contagem,porModulo:diagnostico.porModulo(itens),porNatureza:diagnostico.porNatureza(itens),resultados:itens};
      status.textContent=(cancelado?'Cancelado · ':'')+contagem.PASS+' aprovados · '+contagem.FAIL+' falhas · '+contagem.WARN+' avisos · '+contagem.BLOQUEADO+' bloqueados · '+contagem.NAO_EXECUTADO+' não executados';
      lista.replaceChildren(...itens.map(linha),botao('Exportar diagnóstico JSON',()=>baixar(JSON.stringify(relatorio,null,2),'application/json','evoluforce-diagnostico.json')));
    }catch{status.textContent='Diagnóstico interrompido por falha de execução.';}
    finally{estadoApp.executando=false;estadoApp.auditoriaAtiva=false;botoes.forEach(b=>b.disabled=false);cancelar.disabled=true;}
  }
  painel.append(vazio('Dados fictícios em armazenamento temporário. Nenhum cadastro ou arquivo pessoal é lido. Rápido: contratos e ambiente; Completo: fluxos nativos e PDFs; Auditoria: inclui 100, 1.000, 10.000 e 50.000 registros.'),el('div',{class:'linha'},...botoes,cancelar),status,barra,lista);
  return card('Central de diagnóstico',painel);
}
module.exports={painelDiagnostico};
