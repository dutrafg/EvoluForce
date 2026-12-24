// @ts-check
'use strict';
const {exigir, ErroDominio} = require('../nucleo/contratos.cjs');
const BANCO='evoluforce-2-independente';
const ESQUEMA=2;

/** Promove uma requisição IndexedDB a Promise, sem esconder erros.
 * @template T @param {IDBRequest<T>} req @returns {Promise<T>} */
function pedido(req) { return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);}); }
/** Aguarda confirmação real da transação, inclusive falhas de quota.
 * @param {IDBTransaction} tx */
function confirmado(tx) { return new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve(undefined);tx.onabort=()=>reject(erroPersistencia(tx.error||new ErroDominio('ABORTADO','Alteração não salva.')));tx.onerror=()=>{};}); }
/** Traduz a recusa de espaço real do navegador sem mascarar outros erros. @param {unknown} e */
function erroPersistencia(e){return e&&typeof e==='object'&&'name' in e&&e.name==='QuotaExceededError'?new ErroDominio('QUOTA','O armazenamento recusou a gravação por falta de espaço. Seus dados anteriores foram preservados.'):e;}

/** Cria o banco da nova geração sem acessar bancos anteriores.
 * @param {string} [nome] */
async function abrirBanco(nome=BANCO) {
  exigir(typeof indexedDB!=='undefined','ARMAZENAMENTO','Armazenamento local indisponível.');
  const req=indexedDB.open(nome,ESQUEMA);
  req.onupgradeneeded=(evento)=>{
    const db=req.result;
    if(evento.oldVersion===0){db.createObjectStore('meta');db.createObjectStore('registros',{keyPath:'id'});}
    if(evento.oldVersion<2)db.createObjectStore('snapshots',{keyPath:'dia'});
  };
  /** @type {IDBDatabase} */ const db=await new Promise((resolve,reject)=>{
    let bloqueado=false;
    // Uma abertura recusada pode concluir depois: não deixe uma conexão órfã.
    req.onsuccess=()=>{if(bloqueado)req.result.close();else resolve(req.result);};req.onerror=()=>reject(req.error);req.onblocked=()=>{bloqueado=true;reject(new ErroDominio('BLOQUEADO','Feche outras abas para atualizar o armazenamento.'));};
  });
  db.onversionchange=()=>db.close();
  return db;
}
/** Lê metadados e segmentos em uma única visão consistente.
 * @param {IDBDatabase} db */
async function ler(db) {
  const tx=db.transaction(['meta','registros'],'readonly'), fim=confirmado(tx);
  const [meta,registros]=await Promise.all([pedido(tx.objectStore('meta').get('cofre')),pedido(tx.objectStore('registros').getAll()),fim]);
  return {meta,registros};
}
/** Consulta somente o cabeçalho para a tela de entrada, sem carregar segmentos cifrados. @param {IDBDatabase} db */
async function lerMeta(db){const tx=db.transaction('meta','readonly');const [meta]=await Promise.all([pedido(tx.objectStore('meta').get('cofre')),confirmado(tx)]);return meta;}
/** Obtém chaves de snapshots sem materializar envelopes volumosos. @param {IDBDatabase} db */
async function chavesSnapshots(db){const tx=db.transaction('snapshots','readonly');const [chaves]=await Promise.all([pedido(tx.objectStore('snapshots').getAllKeys()),confirmado(tx)]);return chaves.filter(k=>typeof k==='string').map(String);}
/** Lê apenas o snapshot selecionado. @param {IDBDatabase} db @param {string} dia */
async function lerSnapshot(db,dia){const tx=db.transaction('snapshots','readonly');const [item]=await Promise.all([pedido(tx.objectStore('snapshots').get(dia)),confirmado(tx)]);return item;}
/** Verifica estimativa da capacidade antes de abrir transação.
 * É uma proteção conservadora; o navegador continua sendo a autoridade de persistência.
 * @param {unknown[]} registros @param {unknown} meta @param {unknown} preservado */
async function verificarCapacidade(registros,meta,preservado){
  if(typeof navigator==='undefined'||!navigator.storage?.estimate)return;
  const estimativa=await navigator.storage.estimate().catch(()=>null);
  if(!estimativa||typeof estimativa.quota!=='number'||typeof estimativa.usage!=='number')return;
  // Envelopes contêm Base64 e metadados; contabiliza UTF-8 e margem para índices.
  const enc=new TextEncoder();
  let bytes=meta?enc.encode(JSON.stringify(meta)).byteLength:0;
  for(const item of registros)bytes+=enc.encode(JSON.stringify(item)).byteLength+128;
  if(preservado)bytes+=enc.encode(JSON.stringify(preservado)).byteLength+128;
  exigir(estimativa.usage+bytes<=estimativa.quota,'QUOTA','Espaço local insuficiente. Exporte um backup antes de tentar novamente.');
}
/** Compara revisão e aplica alterações numa única transação. Nenhuma espera
 * criptográfica ocorre enquanto a transação está aberta.
 * @param {IDBDatabase} db @param {number|null} esperada @param {unknown} meta @param {unknown[]} registros @param {boolean} [substituir] @param {{dia:string,envelope:unknown}|null} [preservado]
 */
async function gravar(db,esperada,meta,registros,substituir=false,preservado=null) {
  await verificarCapacidade(registros,meta,preservado);
  const tx=db.transaction(preservado?['meta','registros','snapshots']:['meta','registros'],'readwrite'), fim=confirmado(tx);
  const m=tx.objectStore('meta'), r=tx.objectStore('registros');
  try {
    const anterior=await pedido(m.get('cofre'));
    exigir((anterior?.revisao??null)===esperada,'CONFLITO','Outra aba alterou os dados. Atualize a leitura antes de continuar.');
    if(preservado){
      const snapshots=tx.objectStore('snapshots'),chaves=await pedido(snapshots.getAllKeys());
      snapshots.add(preservado);
      const anteriores=[...chaves.filter(k=>typeof k==='string'&&k.includes('-pre-restauro-')),preservado.dia].sort();
      for(const k of anteriores.slice(0,-3))snapshots.delete(k);
    }
    if(substituir) r.clear();
    for(const item of registros) r.put(item);
    m.put(meta,'cofre');
    await fim;
  } catch(err) {try{tx.abort();}catch{} await fim.catch(()=>{});throw erroPersistencia(err);}
}
/** Lista snapshots cifrados locais; nenhuma informação pessoal em metadados.
 * @param {IDBDatabase} db */
async function snapshots(db){
  const tx=db.transaction('snapshots','readonly'),fim=confirmado(tx);
  const [itens]=await Promise.all([pedido(tx.objectStore('snapshots').getAll()),fim]);
  return /** @type {{dia:string,envelope:{v:number,iv:string,cifra:string}}[]} */(itens);
}
/** Mantém três snapshots diários; transação separada da operação principal.
 * @param {IDBDatabase} db @param {{dia:string,envelope:unknown}} snapshot */
async function gravarSnapshot(db,snapshot){
  await verificarCapacidade([],null,snapshot);
  const tx=db.transaction('snapshots','readwrite'),fim=confirmado(tx),store=tx.objectStore('snapshots');
  try{
    const atuais=await pedido(store.getAllKeys());
    if(!atuais.includes(snapshot.dia))store.add(snapshot);
    const dias=[...new Set([...atuais.filter(k=>typeof k==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(k)),snapshot.dia])].sort();
    for(const dia of dias.slice(0,-3))store.delete(dia);
    await fim;
  }catch(e){try{tx.abort();}catch{} await fim.catch(()=>{});throw erroPersistencia(e);}
}
/** Copia privada da Estatística: guarda cinco snapshots cifrados separados dos globais.
 * @param {IDBDatabase} db @param {{dia:string,envelope:unknown}} snapshot */
async function gravarSnapshotTreino(db,snapshot){
  await verificarCapacidade([],null,snapshot);
  const tx=db.transaction('snapshots','readwrite'),fim=confirmado(tx),store=tx.objectStore('snapshots');
  try{const atuais=await pedido(store.getAllKeys());if(!atuais.includes(snapshot.dia))store.add(snapshot);
    const chaves=[...new Set([...atuais.filter(k=>typeof k==='string'&&k.startsWith('treino-')),snapshot.dia])].sort();
    for(const k of chaves.slice(0,-5))store.delete(k);await fim;
  }catch(e){try{tx.abort();}catch{}await fim.catch(()=>{});throw erroPersistencia(e);}
}
module.exports={BANCO,ESQUEMA,abrirBanco,ler,lerMeta,chavesSnapshots,lerSnapshot,gravar,snapshots,gravarSnapshot,gravarSnapshotTreino,erroPersistencia};
