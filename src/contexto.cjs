// @ts-check
'use strict';
const { clonar } = require('./nucleo/clonar.cjs');

const {idValido}=require('./armazenamento/contrato.cjs');
const {camposProprios}=require('./armazenamento/esquema.cjs');

// Catálogo anatômico descritivo. As regiões não representam diagnósticos.
const REGIOES=Object.freeze(['cabeça e pescoço','ombros','tronco','coluna','pelve','braços','antebraços','mãos','coxas','joelhos','pernas','tornozelos','pés']);
const VISTAS=Object.freeze(['anterior','posterior','lateral']);
const LADOS=Object.freeze(['central','direito','esquerdo','bilateral']);
const TIPOS=Object.freeze(['desconforto','dor relatada','limitação','lesão relatada','região avaliada','observação']);
const POSTURA=Object.freeze(['cabeça e pescoço','ombros','tronco','coluna','pelve','joelhos','tornozelos','pés']);
const TIPOS_RESPOSTA=Object.freeze(['texto','numero','sim-nao','escala','escolha']);
/** @typedef {{regiao:string,vista:string,lado:string,tipo:string,intensidade:string,observacao:string}} Marca */
/** @typedef {{regiao:string,vista:string,lado:string,posicao:string,observacao:string,limitacao:string}} Postura */
/** @typedef {{pergunta:string,tipo:string,opcoes:string,valor:string}} Resposta */
/** @typedef {{id:string,versao:'personalizado-v1',titulo:string,respostas:Resposta[]}} Questionario */
/** @typedef {{versao:'v1',mapaId:string,marcas:Marca[],posturaId:string,postura:Postura[],questionarios:Questionario[]}} Contexto */

/** Limita textos sem executar propriedades de objetos recebidos de arquivos. */
/** @param {Record<string,unknown>} o @param {string[]} nomes */
function textos(o,nomes) {
  return nomes.every(k=>typeof o[k]==='string'&&o[k].length<=500);
}
/** Valida registros opcionais e reserva os identificadores na mesma transação.
 * @param {unknown} entrada @param {Set<string>} ids @returns {Contexto}
 */
function validarContexto(entrada,ids) {
  const c=camposProprios(entrada);
  if(!c||Object.keys(c).length!==6||c.versao!=='v1'||!Array.isArray(c.marcas)||c.marcas.length>100||
    !Array.isArray(c.postura)||c.postura.length>100||!Array.isArray(c.questionarios)||c.questionarios.length>30)throw Error('CONTEXTO_INVALIDO');
  /** @param {unknown} id */
  function reservar(id) {
    if(!idValido(id)||ids.has(id))throw Error('CONTEXTO_IDENTIDADE');
    ids.add(id);
  }
  if(c.marcas.length)reservar(c.mapaId);
  else if(c.mapaId!=='')throw Error('CONTEXTO_INVALIDO');
  if(c.postura.length)reservar(c.posturaId);
  else if(c.posturaId!=='')throw Error('CONTEXTO_INVALIDO');
  const marcas=c.marcas.map(v=>{
    const m=camposProprios(v);
    if(!m||Object.keys(m).length!==6||!textos(m,['regiao','vista','lado','tipo','intensidade','observacao'])||
      !REGIOES.includes(String(m.regiao))||!VISTAS.includes(String(m.vista))||!LADOS.includes(String(m.lado))||
      !TIPOS.includes(String(m.tipo))||(m.intensidade!==''&&!/^(?:[0-9]|10)$/.test(String(m.intensidade))))throw Error('MAPA_INVALIDO');
    return /** @type {Marca} */({...m});
  });
  const postura=c.postura.map(v=>{
    const p=camposProprios(v);
    if(!p||Object.keys(p).length!==6||!textos(p,['regiao','vista','lado','posicao','observacao','limitacao'])||
      !POSTURA.includes(String(p.regiao))||!VISTAS.includes(String(p.vista))||!LADOS.includes(String(p.lado)))throw Error('POSTURA_INVALIDA');
    return /** @type {Postura} */({...p});
  });
  const questionarios=c.questionarios.map(v=>{
    const q=camposProprios(v);
    if(!q||Object.keys(q).length!==4||q.versao!=='personalizado-v1'||!textos(q,['titulo'])||
      !Array.isArray(q.respostas)||q.respostas.length>100)throw Error('QUESTIONARIO_INVALIDO');
    reservar(q.id);
    const respostas=q.respostas.map(v=>{
      const r=camposProprios(v);
      if(!r||Object.keys(r).length!==4||!textos(r,['pergunta','tipo','opcoes','valor'])||!TIPOS_RESPOSTA.includes(String(r.tipo)))throw Error('RESPOSTA_INVALIDA');
      if(r.valor!==''&&((r.tipo==='numero'&&!Number.isFinite(Number(r.valor)))||
        (r.tipo==='sim-nao'&&!['sim','não'].includes(String(r.valor)))||
        (r.tipo==='escala'&&!/^(?:[0-9]|10)$/.test(String(r.valor)))||
        (r.tipo==='escolha'&&!String(r.opcoes).split('|').map(s=>s.trim()).includes(String(r.valor)))))throw Error('RESPOSTA_INVALIDA');
      return /** @type {Resposta} */({...r});
    });
    return /** @type {Questionario} */({...q,respostas});
  });
  return /** @type {Contexto} */({...c,marcas,postura,questionarios});
}

/** Cria um contexto vazio sem inventar observações. @returns {Contexto} */
function vazio(){return {versao:'v1',mapaId:'',marcas:[],posturaId:'',postura:[],questionarios:[]};}

/** Copia uma revisão atribuindo identidades próprias aos registros preenchidos.
 * @param {Contexto} c @param {()=>string} novoId
 */
function copiarContexto(c,novoId){
  const copia=clonar(c);
  if(copia.mapaId)copia.mapaId=novoId();
  if(copia.posturaId)copia.posturaId=novoId();
  for(const q of copia.questionarios)q.id=novoId();
  return copia;
}
module.exports={REGIOES,VISTAS,LADOS,TIPOS,POSTURA,TIPOS_RESPOSTA,validarContexto,vazio,copiarContexto};
