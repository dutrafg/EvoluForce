// @ts-check
'use strict';
const idb=require('../armazenamento/indexeddb.cjs');
const {Repositorio}=require('../armazenamento/repositorio.cjs');
const {novoId}=require('../nucleo/contratos.cjs');
const SENHA='senha-sintetica-diagnostico-123';
/** Cria um banco imprevisível e isolado. Encerra todas as conexões e confirma remoção.
 * @param {(repo:Repositorio,abrir:()=>Promise<Repositorio>)=>Promise<any>} verificar @param {boolean} [local] */
async function sandbox(verificar,local=false){
  if(typeof window==='undefined'||typeof indexedDB==='undefined')return {estado:'BLOQUEADO',detalhe:'IndexedDB nativo indisponível neste ambiente.'};
  const nome='evoluforce-diag-beta2-'+novoId();
  /** @type {Repositorio[]} */ const repos=[];
  async function abrir(){const db=await idb.abrirBanco(nome),repo=new Repositorio(db);repos.push(repo);if(local)await repo.abrirLocal();else await repo.desbloquear(SENHA);return repo;}
  try{return await verificar(await abrir(),abrir);}
  finally{
    for(const repo of repos){try{repo.bloquear();}finally{repo.db.close();}}
    await new Promise((resolve,reject)=>{const req=indexedDB.deleteDatabase(nome);req.onsuccess=()=>resolve(undefined);req.onerror=()=>reject(Error('Limpeza do sandbox falhou.'));req.onblocked=()=>reject(Error('Limpeza do sandbox bloqueada.'));});
  }
}
module.exports={sandbox,SENHA};
