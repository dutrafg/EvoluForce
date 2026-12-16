// @ts-check
'use strict';
const {gravarEmPares}=require('../../armazenamento/ensaio/gravacao-pares.cjs');
/** Exercita somente o protocolo de filas com pedidos sintéticos, nunca o banco real. */
function verificar(falha=false){
  /** @type {IDBRequest[]} */ const pedidos=[];
  let concluiu=false,abortou=false;
  gravarEmPares([1,2,3],()=>{const p=/** @type {IDBRequest} */({});pedidos.push(p);return p;},()=>{concluiu=true;},()=>{abortou=true;});
  if(pedidos.length!==2||concluiu||abortou)return false;
  const evento=new Event('success');
  if(falha){pedidos[0].onerror?.call(pedidos[0],new Event('error'));pedidos[1].onsuccess?.call(pedidos[1],evento);return abortou&&!concluiu&&pedidos.length===2;}
  pedidos[0].onsuccess?.call(pedidos[0],evento);if(pedidos.length!==2)return false;
  pedidos[1].onsuccess?.call(pedidos[1],evento);if(Number(pedidos.length)!==3||concluiu)return false;
  pedidos[2].onsuccess?.call(pedidos[2],evento);return concluiu&&!abortou;
}
/** @type {[string,string,()=>boolean][]} */
const casos=[['MIGPARES01','Migração: fila de dois registros e publicação após último lote (protocolo simulado)',()=>verificar()],['MIGPARES02','Migração: falha de escrita bloqueia publicação (protocolo simulado)',()=>verificar(true)]];
const {planejarLeituras}=require('../../armazenamento/ensaio/incremental-transacao.cjs');
casos.push(['MIGPARES03','Armazenamento: plano de leitura ativa exclui cifras históricas não solicitadas',()=>JSON.stringify(planejarLeituras(['a','b','c'],['a'],[],false,['b','novo']))==='["a","b"]']);
casos.push(['MIGPARES04','Armazenamento: plano de leitura rejeita referência ativa ausente',()=>{try{planejarLeituras(['a'],['ausente'],[],false,[]);return false;}catch(e){return e instanceof Error&&e.message==='INDICE_AUSENTE';}}]);
const {intervalosPartes}=require('../../armazenamento/ensaio/incremental-cifrado.cjs');
casos.push(['MIGPARES05','Armazenamento: divisão do índice em intervalos contíguos e limitados',()=>{const p=intervalosPartes(150002);return p.length===147&&p[0].inicio===0&&p.at(-1)?.fim===150002&&p.every((r,i)=>r.fim-r.inicio<=1024&&(i===0||r.inicio===p[i-1].fim));}]);
casos.push(['MIGPARES06','Armazenamento: índice vazio e rejeição de capacidade acima do limite',()=>{try{intervalosPartes(200002);return false;}catch(e){return e instanceof Error&&e.message==='INDICE_INVALIDO'&&intervalosPartes(0).length===0;}}]);
module.exports=casos;
