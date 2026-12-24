// @ts-check
'use strict';
const {exigir,idValido,dataCivil,texto,objetoDados}=require('../nucleo/contratos.cjs');
const {TESTES,resultado}=require('../funcional/protocolos.cjs');
const {equipamento}=require('../equipamentos/contrato.cjs');
const {muscular,resumo,pendenciasMusculares}=require('../muscular/preensao.cjs');
const {atipicos}=require('../funcional/conferencia.cjs');
const {motivoBloqueioConclusao}=require('./liberacao.cjs');
const {MODELOS,testesDoModelo,modeloEtario,temMuscular}=require('./modelos.cjs');
/** Normaliza sessão de avaliação e valida campos antes da persistência.
 * Registra leituras de visor experimentais sem conversões.
 * @param {any} entrada */
function sessao(entrada){
  exigir(Boolean(objetoDados(entrada)),'REGISTRO','Sessão inválida.');
  exigir(Boolean(entrada.resultados===undefined||objetoDados(entrada.resultados)),'REGISTRO','Resultados inválidos.');
  exigir(Boolean(entrada.testeIds===undefined||objetoDados(entrada.testeIds)),'REGISTRO','Identidades de teste inválidas.');
  exigir(idValido(entrada.avaliadoId),'IDENTIDADE','Selecione um avaliado.');
  const data=dataCivil(entrada.data);
  exigir(MODELOS.some(m=>m[0]===entrada.modelo),'MODELO','Modelo desconhecido.');
  exigir(['rascunho','concluida','anulada','descartada'].includes(entrada.estado),'ESTADO','Estado desconhecido.');
  /** @type {Record<string,number|null>} */ const valores={};
  for(const id of Object.keys(entrada.resultados??{})){
    exigir(TESTES.some(t=>t.id===id),'PROTOCOLO','Protocolo inválido.');
    valores[id]=resultado(id,entrada.resultados[id]);
  }
  /** @type {Record<string,string>} */ const testeIds={};
  for(const [id,uuid] of Object.entries(entrada.testeIds??{})){
    exigir(TESTES.some(t=>t.id===id)&&idValido(uuid),'IDENTIDADE','Identidade de teste inválida.');
    testeIds[id]=String(uuid);
  }
  exigir(new Set(Object.values(testeIds)).size===Object.keys(testeIds).length,'IDENTIDADE','Identidade de teste duplicada.');
  for(const [id,valor] of Object.entries(valores))if(valor!==null)exigir(testeIds[id],'IDENTIDADE','Teste sem identidade.');
  const observacoes=texto(entrada.observacoes??'',4000),parecer=texto(entrada.parecer??'',4000);
  const equipamentoId=entrada.equipamentoId||null;
  exigir(equipamentoId===null||idValido(equipamentoId),'EQUIPAMENTO','Equipamento inválido.');
  const testesMusculares=entrada.muscular===undefined?undefined:muscular(entrada.muscular);
  exigir(temMuscular(entrada.modelo)||!testesMusculares?.length,'MODELO','Este modelo não recebe testes musculares.');
  if(entrada.estado==='concluida'){
    if(temMuscular(entrada.modelo)){
      exigir(testesMusculares?.length,'PENDENCIA','Adicione um teste muscular. Registre uma leitura válida ou identifique o teste não realizado.');
      const pendencias=(testesMusculares??[]).flatMap(t=>pendenciasMusculares(t).map(p=>(t.tipo==='suspensao'?'Força inferior':'Preensão palmar')+' '+t.lado+': '+p.mensagem));
      exigir(!pendencias.length,'PENDENCIA',pendencias.join(' '));
      if(entrada.modelo==='muscular')exigir(testesMusculares?.some(t=>resumo(t).n>0),'PENDENCIA','Registre ao menos uma tentativa muscular válida para concluir. Se nenhum teste foi realizado, salve como rascunho.');
    }
    if(entrada.modelo==='combinada')exigir(testesMusculares?.some(t=>t.tipo==='preensao')&&Object.values(valores).some(v=>v!==null),'PENDENCIA','Adicione preensão palmar (ou marque Não realizado) e registre ao menos um teste funcional.');
    if(entrada.modelo==='completa'||modeloEtario(entrada.modelo))exigir(testesMusculares?.some(t=>t.tipo==='preensao')&&testesMusculares?.some(t=>t.tipo==='suspensao')&&Object.values(valores).some(v=>v!==null),'PENDENCIA','Adicione preensão palmar e força inferior (marque Não realizado quando aplicável) e registre ao menos um teste funcional.');
    const bloqueio=motivoBloqueioConclusao(entrada.modelo,Boolean(testesMusculares?.some(t=>t.tipo==='suspensao')));
    exigir(!bloqueio,'MODELO',bloqueio);
    if(entrada.modelo==='funcional') exigir(Object.values(valores).some(v=>v!==null),'PENDENCIA','Registre ao menos um teste funcional.');
    if(entrada.modelo==='observacional') exigir(observacoes.length>0,'PENDENCIA','Informe uma observação.');
  }
  const permitidos=new Set(testesDoModelo(entrada.modelo).map(t=>t.id));
  exigir(Object.entries(valores).every(([id,v])=>v===null||permitidos.has(id)),'MODELO','Há medidas de outro tipo de avaliação; limpe-as ou mantenha o modelo anterior.');
  if(entrada.estado==='concluida'&&modeloEtario(entrada.modelo)){exigir(testesMusculares?.some(t=>t.tipo==='preensao')&&testesMusculares?.some(t=>t.tipo==='suspensao'),'PENDENCIA','Adicione preensão palmar e força inferior; identifique os testes não realizados.');exigir(testesDoModelo(entrada.modelo).every(t=>valores[t.id]!==null&&valores[t.id]!==undefined),'PENDENCIA','Preencha todos os testes funcionais da bateria selecionada.');}
  let snapshot=null;
  if(entrada.equipamento!==null&&entrada.equipamento!==undefined){
    exigir(equipamentoId&&Number.isSafeInteger(entrada.equipamento.rev)&&entrada.equipamento.rev>=1,'EQUIPAMENTO','Edição de equipamento inválida.');
    snapshot={...equipamento(entrada.equipamento),rev:entrada.equipamento.rev};
  }
  exigir(Boolean(equipamentoId)===Boolean(snapshot),'EQUIPAMENTO','Equipamento sem edição histórica.');
  let sftReferencia;
  if(entrada.sftReferencia!==undefined){
    if(entrada.sftReferencia===null)sftReferencia=null;
    else{
      const r=entrada.sftReferencia;
      exigir(['funcional','combinada','completa'].includes(entrada.modelo)&&r.versao==='udesc-pdf-v1-experimental'&&r.data===data&&Number.isInteger(r.idade)&&r.idade>=0&&r.idade<=150&&['feminina','masculina','nao-informada'].includes(r.categoria),'PROTOCOLO','Referência SFT experimental inválida.');
      sftReferencia={versao:r.versao,data:r.data,idade:r.idade,categoria:r.categoria};
    }
  }
  let classificacaoReferencia;
  if(entrada.classificacaoReferencia!==undefined){
    const r=entrada.classificacaoReferencia;
    exigir(r&&r.versao==='cooper1982-sft2002-v1'&&r.data===data&&(r.idade===null||(Number.isInteger(r.idade)&&r.idade>=0&&r.idade<=150))&&['feminina','masculina','nao-informada'].includes(r.categoria),'PROTOCOLO','Referência de classificação inválida.');
    classificacaoReferencia={versao:r.versao,data:r.data,idade:r.idade,categoria:r.categoria};
  }
  const revisao=entrada.revisaoDe===undefined?{}:{
    revisaoDe:entrada.revisaoDe,motivoRevisao:texto(entrada.motivoRevisao??'',600,entrada.estado==='concluida'||entrada.estado==='anulada')
  };
  exigir(entrada.revisaoDe===undefined||idValido(entrada.revisaoDe),'IDENTIDADE','Sessão de origem inválida.');
  // Campos opcionais mantém compatibilidade com backups anteriores; só confirma o conjunto calculado.
  const confirmados=entrada.atipicosConfirmados;
  exigir(confirmados===undefined||(Array.isArray(confirmados)&&JSON.stringify(confirmados)===JSON.stringify(atipicos(valores))&&entrada.estado!=='rascunho'),'MEDIDA','Confirmação de medidas atípicas inválida.');
  return {avaliadoId:entrada.avaliadoId,data,modelo:entrada.modelo,estado:entrada.estado,resultados:valores,testeIds,observacoes,parecer,equipamentoId,equipamento:snapshot,...(testesMusculares===undefined?{}:{muscular:testesMusculares}),...revisao,...(confirmados===undefined?{}:{atipicosConfirmados:confirmados}),...(sftReferencia===undefined?{}:{sftReferencia}),...(classificacaoReferencia===undefined?{}:{classificacaoReferencia})};
}
module.exports={sessao};

