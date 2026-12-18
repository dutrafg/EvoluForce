// @ts-check
'use strict';
const {decimal,exigir}=require('../nucleo/contratos.cjs');
/** Catálogo único e versionado. Nenhuma norma de cinco classes foi inferida. */
const TESTES=Object.freeze([
  {id:'sft-cadeira-30s-v1',nome:'Sentar e levantar em 30 s',unidade:'repetições',inteiro:true,negativo:false},
  {id:'sft-flexao-30s-v1',nome:'Flexão de antebraço em 30 s',unidade:'repetições',inteiro:true,negativo:false},
  {id:'sft-alcance-sentado-v1',nome:'Sentado e alcançar',unidade:'cm',inteiro:false,negativo:true},
  {id:'sft-costas-v1',nome:'Alcançar atrás das costas',unidade:'cm',inteiro:false,negativo:true},
  {id:'sft-244-v1',nome:'Levantar, caminhar 2,44 m e sentar',unidade:'s',inteiro:false,negativo:false,positivo:true},
  {id:'sft-6min-v1',nome:'Andar seis minutos',unidade:'m',inteiro:false,negativo:false},
  {id:'cooper-12min-v1',nome:'Teste de Cooper — 12 min',unidade:'m',inteiro:false,negativo:false}
].map(x=>Object.freeze(x)));
/** Valida medida funcional sem confundir zero e ausência.
 * @param {string} id @param {unknown} entrada */
function resultado(id,entrada){
  const t=TESTES.find(x=>x.id===id);exigir(t,'PROTOCOLO','Protocolo desconhecido.');
  const v=decimal(entrada);
  if(v===null)return null;
  exigir(Math.abs(v)<=100000 && (t.negativo||v>=0) && (!t.inteiro||Number.isInteger(v)) && (!t.positivo||v>0),'MEDIDA','Medida incompatível com o protocolo.');
  return v;
}
/** Não fabrica classificação sem as tabelas originais e sua validação. */
function classificacaoSft(){return {estado:'indisponivel',texto:'Sem classificação normativa disponível — referência histórica experimental ainda não validada.'};}
module.exports={TESTES,resultado,classificacaoSft};
