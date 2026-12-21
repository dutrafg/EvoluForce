// @ts-check
'use strict';
const {dataCivil,idValido,exigir,objetoDados,decimal,texto}=require('../nucleo/contratos.cjs');
const {TESTES}=require('../funcional/protocolos.cjs');
const {INDICADORES}=require('../muscular/preensao.cjs');
/** Catálogo de indicadores existentes; não cria classificações ou normas. */
const indicadores=[...TESTES,...INDICADORES];
/** Valida compromisso administrativo separado de uma avaliação clínica. @param {unknown} entrada */
function compromisso(entrada){
  exigir(objetoDados(entrada)&&idValido(entrada.avaliadoId),'VINCULO','Selecione um avaliado válido.');
  const data=dataCivil(entrada.data),hora=entrada.hora??'',estado=entrada.estado??'agendada';
  exigir(typeof hora==='string'&&(hora===''||/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(hora)),'DATA','Horário inválido.');
  exigir(typeof estado==='string'&&['agendada','realizada','cancelada'].includes(estado),'ESTADO','Situação inválida.');
  return {avaliadoId:entrada.avaliadoId,data,hora,estado,titulo:texto(entrada.titulo,120,true)};
}
/** Meta informada pelo profissional, sem recomendação automática. @param {unknown} entrada */
function meta(entrada){
  exigir(objetoDados(entrada)&&idValido(entrada.avaliadoId),'VINCULO','Selecione um avaliado válido.');
  const indicador=indicadores.find(t=>t.id===entrada.indicador);
  exigir(indicador,'INDICADOR','Indicador inválido.');
  const alvo=decimal(entrada.alvo),sentido=entrada.sentido;
  exigir(alvo!==null&&Math.abs(alvo)<=1000000,'NUMERO','Informe um valor válido.');
  exigir(sentido==='maior'||sentido==='menor','META','Escolha a direção da meta.');
  exigir(typeof entrada.arquivada==='boolean','META','Situação inválida.');
  return {avaliadoId:entrada.avaliadoId,indicador:indicador.id,alvo,sentido,ate:entrada.ate?dataCivil(entrada.ate):'',arquivada:entrada.arquivada};
}
/** Soma dias civis em UTC, sem deslocamento por horário de verão. @param {string} data @param {number} dias */
function somarDias(data,dias){const d=new Date(dataCivil(data)+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+dias);return dataCivil(d.toISOString().slice(0,10));}
/** Gera série finita, explícita e sem duplicatas; todas as ocorrências são gravadas atomicamente. @param {ReturnType<typeof compromisso>} base @param {number} intervalo @param {number} total */
function recorrencia(base,intervalo,total){
  exigir(Number.isInteger(total)&&total>=1&&total<=12&&[0,30,60,90,120].includes(intervalo)&&(intervalo>0||total===1),'AGENDA','Escolha repetição válida (até 12 ocorrências).');
  return Array.from({length:total},(_,i)=>compromisso({...base,data:somarDias(base.data,i*intervalo)}));
}
/** Situação calculada para a agenda, sem alterar o registro nem o prontuário. @param {ReturnType<typeof compromisso>} item @param {string} hoje */
function situacao(item,hoje){return item.estado==='agendada'&&item.data<hoje?'atrasada':item.estado;}
/** Avalia objetivo apenas diante de série compatível e última data inequívoca. @param {ReturnType<typeof meta>} m @param {{data:string,valor:number,origem:string}[]} pontos */
function progresso(m,pontos){
  if(!pontos.length||!pontos.every(p=>p.origem===pontos[0].origem&&Number.isFinite(p.valor)))return {estado:'indisponível',valor:null};
  const data=pontos.reduce((d,p)=>p.data>d?p.data:d,'');
  const ultimos=pontos.filter(p=>p.data===data);
  if(!ultimos.every(p=>p.valor===ultimos[0].valor))return {estado:'indisponível',valor:null};
  const valor=ultimos[0].valor;
  return {estado:(m.sentido==='maior'?valor>=m.alvo:valor<=m.alvo)?'atingida':'em acompanhamento',valor};
}
module.exports={compromisso,meta,somarDias,recorrencia,situacao,progresso,indicadores};
