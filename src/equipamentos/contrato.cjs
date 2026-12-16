// @ts-check
'use strict';
const { camposProprios, equipamentoValido } = require('../armazenamento/esquema.cjs');
const { idValido } = require('../armazenamento/contrato.cjs');
const { formatarData } = require('../datas.cjs');
const { numero } = require('../numeros.cjs');
/** @typedef {import('../armazenamento/esquema.cjs').TipoEquipamento} Tipo */
/** @typedef {{tipo:Tipo,nome:string,modelo:string,serie:string,unidade:string,capacidade:number|null,resolucao:number|null,verificacao:string,validade:string,evidencia:string,manual:string,pico:'sim'|'nao'|'desconhecido',ancoragem:string,arquivado:boolean}} Entrada */
/** @typedef {Entrada & {id:string,anteriorId:string|null,registradoEm:string}} Equipamento */
const TIPOS = Object.freeze({bioimpedancia:'Balança de bioimpedância',adipometro:'Adipômetro',fita:'Fita métrica',suspensao:'Balança de suspensão',preensao:'Dinamômetro de preensão',cronometro:'Cronômetro'});
const UNIDADES = Object.freeze({bioimpedancia:Object.freeze(['kg']),adipometro:Object.freeze(['mm']),fita:Object.freeze(['cm']),suspensao:Object.freeze(['kgf','N','kg indicado']),preensao:Object.freeze(['kgf','N','kg indicado']),cronometro:Object.freeze(['s'])});
const LIMITE = 2000;
/** Limita metadados a texto simples; nenhuma marca ou modelo é presumido. @param {unknown} v @param {number} max */
function texto(v,max) { return typeof v==='string' && v.length<=max && !/[\u0000-\u001f\u007f]/.test(v) ? v.trim() : null; }
/** Contrato estrito. Capacidade e resolução desconhecidas são null, não zero. @param {unknown} entrada @param {string} hoje @returns {Entrada|null} */
function normalizarEquipamento(entrada,hoje) {
  const e=camposProprios(entrada);
  const chaves=['tipo','nome','modelo','serie','unidade','capacidade','resolucao','verificacao','validade','evidencia','manual','pico','ancoragem','arquivado'];
  if(!e || Object.keys(e).length!==chaves.length || !chaves.every(k=>Object.hasOwn(e,k)) || !equipamentoValido(e.tipo) || !formatarData(hoje)) return null;
  const nome=texto(e.nome,80),modelo=texto(e.modelo,120),serie=texto(e.serie,80),evidencia=texto(e.evidencia,200),manual=texto(e.manual,200),ancoragem=texto(e.ancoragem,200);
  if(!nome || modelo===null || serie===null || evidencia===null || manual===null || ancoragem===null || typeof e.unidade!=='string' || !UNIDADES[e.tipo].includes(e.unidade) || typeof e.arquivado!=='boolean' || (e.pico!=='sim' && e.pico!=='nao' && e.pico!=='desconhecido')) return null;
  const capacidade=e.capacidade===null||e.capacidade===''?null:numero(e.capacidade),resolucao=e.resolucao===null||e.resolucao===''?null:numero(e.resolucao);
  if((e.capacidade!==null&&e.capacidade!==''&&capacidade===null)||(e.resolucao!==null&&e.resolucao!==''&&resolucao===null)||(capacidade!==null&&(capacidade<=0||capacidade>1e6))||(resolucao!==null&&(resolucao<=0||resolucao>1e6))||(capacidade!==null&&resolucao!==null&&resolucao>capacidade))return null;
  if(typeof e.verificacao!=='string'||typeof e.validade!=='string')return null;
  if(e.verificacao||e.validade||evidencia){if(!formatarData(e.verificacao)||!formatarData(e.validade)||!evidencia||e.verificacao>hoje||e.validade<e.verificacao)return null;}
  return {tipo:e.tipo,nome,modelo,serie,unidade:e.unidade,capacidade,resolucao,verificacao:e.verificacao,validade:e.validade,evidencia,manual,pico:e.pico,ancoragem,arquivado:e.arquivado};
}
/** Cada revisão recebe UUID próprio. Não permite ramificações, mudança de tipo ou datas retroativas. @param {unknown} entrada @param {string} hoje @returns {Equipamento[]} */
function validarEquipamentos(entrada,hoje){
  if(!Array.isArray(entrada)||entrada.length>LIMITE)throw Error('CATALOGO_INVALIDO');
  /** @type {Map<string,Equipamento>} */ const vistos=new Map();const superados=new Set();
  return Array.from(entrada,r=>{
    const e=camposProprios(r);if(!e||!idValido(e.id)||vistos.has(e.id)||typeof e.registradoEm!=='string'||!formatarData(e.registradoEm)||e.registradoEm>hoje)throw Error('EQUIPAMENTO_INVALIDO');
    const {id,anteriorId,registradoEm,...dados}=e;const normal=normalizarEquipamento(dados,registradoEm);if(!normal)throw Error('EQUIPAMENTO_INVALIDO');
    if(anteriorId!==null){if(!idValido(anteriorId))throw Error('REVISAO_EQUIPAMENTO');const a=vistos.get(anteriorId);if(!a||superados.has(anteriorId)||a.tipo!==normal.tipo||a.registradoEm>registradoEm)throw Error('REVISAO_EQUIPAMENTO');superados.add(anteriorId);}
    else if(normal.arquivado)throw Error('EQUIPAMENTO_INVALIDO');
    const novo={...normal,id,anteriorId,registradoEm};vistos.set(id,novo);return novo;
  });
}
/** Retorna somente últimas edições, inclusive arquivadas para consulta. @param {Equipamento[]} registros */
function atuais(registros){const superados=new Set(registros.map(r=>r.anteriorId));return registros.filter(r=>!superados.has(r.id)).map(r=>({...r}));}
/** Status documental na data de referência, não certificação metrológica ou autorização clínica. @param {Equipamento} e @param {string} data */
function situacao(e,data){
  if(e.arquivado)return 'Arquivado';
  if(!formatarData(data)||!e.modelo||!e.manual||e.capacidade===null||e.resolucao===null||!e.verificacao||!e.evidencia)return 'Documentação incompleta';
  if(data<e.verificacao||data>e.validade)return 'Verificação fora da validade';
  if(e.tipo==='suspensao')return 'Bloqueado para força — validação física necessária';
  if(e.tipo==='preensao' && e.unidade==='kg indicado')return 'Unidade de força não confirmada';
  return 'Documentação registrada — não homologado';
}
/** Referência reservada dentro do campo histórico de equipamento. Texto legado permanece intacto.
 * @param {string} valor @returns {string[]|null} null indica descrição livre, erro indica referência malformada. */
function referencias(valor){if(!valor.startsWith('eq:'))return null;const ids=valor.slice(3).split(',');if(ids.length>3||ids.some(id=>!idValido(id))||new Set(ids).size!==ids.length)throw Error('REFERENCIA_EQUIPAMENTO');return ids;}
/** Valida vínculo e capacidade de cada medição primária, sem interpretar kg como kgf.
 * @param {import('../fisica/contrato.cjs').Entrada} a @param {Equipamento[]} catalogo @param {boolean} novo */
function validarVinculos(a,catalogo,novo=false){
  const ids=referencias(a.equipamento);if(!ids)return;
  const mapa=new Map(catalogo.map(r=>[r.id,r])), ativos=new Set(atuais(catalogo).map(r=>r.id));
  const tipos=new Map();
  for(const id of ids){const e=mapa.get(id);if(!e||tipos.has(e.tipo)||e.arquivado||situacao(e,a.data)!=='Documentação registrada — não homologado'||(novo&&!ativos.has(id)))throw Error('REFERENCIA_EQUIPAMENTO');tipos.set(e.tipo,e);}
  const {DOBRAS,CIRC}=require('../fisica/contrato.cjs');
  const necessarios=new Set();
  if(a.metodo==='bia')necessarios.add('bioimpedancia');
  else {if(DOBRAS.some(k=>Object.hasOwn(a.medidas,k)))necessarios.add('adipometro');if(CIRC.some(k=>Object.hasOwn(a.medidas,k)))necessarios.add('fita');if(Object.hasOwn(a.medidas,'peso'))necessarios.add('bioimpedancia');}
  if(!necessarios.size || tipos.size!==necessarios.size||[...necessarios].some(t=>!tipos.has(t)))throw Error('EQUIPAMENTO_INCOMPATIVEL');
  for(const [tipo,e] of tipos){const valores=tipo==='bioimpedancia'?[a.medidas.peso]:tipo==='adipometro'?DOBRAS.map(k=>a.medidas[k]):CIRC.map(k=>a.medidas[k]);if(e.capacidade===null||valores.some(v=>v!==undefined&&v>e.capacidade))throw Error('CAPACIDADE_EQUIPAMENTO');}
}
module.exports={TIPOS,UNIDADES,LIMITE,normalizarEquipamento,validarEquipamentos,atuais,situacao,referencias,validarVinculos};
