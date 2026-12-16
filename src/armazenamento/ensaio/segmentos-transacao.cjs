// @ts-check
'use strict';
const {idValido}=require('../contrato.cjs');
const {camposProprios}=require('../esquema.cjs');
/** Compara os bytes cifrados já autenticados, sem reabrir texto claro na transação.
 * @param {unknown} atual @param {Arquivo['segmentos'][number]} esperado */
function segmentoIgual(atual,esperado){const s=camposProprios(atual);return !!s&&Object.keys(s).length===3&&s.indice===esperado.indice&&s.iv===esperado.iv&&s.cifra===esperado.cifra;} 
const {cifrarSegmentado,abrirSegmentado}=require('./segmentos-ensaio.cjs');
const PREFIXO='evoluforce-segmentos-p0-ensaio-';
/** @typedef {Awaited<ReturnType<typeof cifrarSegmentado>>} Arquivo */
/** @typedef {Omit<Arquivo,'segmentos'>} Manifesto */
/** Banco isolado: nunca altera o cadastro legado. */
/** @param {IDBFactory} fabrica @param {string} id */
function abrirBancoSegmentado(fabrica,id){
  if(!idValido(id))return Promise.reject(Error('SANDBOX_INVALIDO'));
  return new Promise((resolve,reject)=>{
    const r=fabrica.open(PREFIXO+id,1);let bloqueado=false;
    r.onupgradeneeded=()=>{if(bloqueado){r.transaction?.abort();return;}r.result.createObjectStore('manifestos');r.result.createObjectStore('segmentos');};
    r.onblocked=()=>{bloqueado=true;reject(Error('BANCO_BLOQUEADO'));};
    r.onerror=()=>reject(Error('ABERTURA_FALHOU'));
    r.onsuccess=()=>{if(bloqueado){r.result.close();return;}r.result.onversionchange=()=>r.result.close();resolve(r.result);};
  });
}
/** Publicação e leitura consistentes: manifesto e segmentos compartilham uma transação.
 * O histórico de uma geração é mantido para exportação, não para restauração cega.
 * @param {IDBDatabase} db @param {Crypto} crypto @param {()=>string} hoje
 */
function criarRepositorioSegmentado(db,crypto,hoje){
  if(!db.name.startsWith(PREFIXO)||!idValido(db.name.slice(PREFIXO.length))||db.version!==1)throw Error('SANDBOX_INVALIDO');
  /** @param {'atual'|'anterior'} chave @returns {Promise<Arquivo|null>} */
  function ler(chave){return new Promise((resolve,reject)=>{
    const tx=db.transaction(['manifestos','segmentos'],'readonly'),m=tx.objectStore('manifestos'),s=tx.objectStore('segmentos');
    /** @type {Arquivo|null} */ let arquivo=null;let erro='TRANSACAO_ABORTADA';
    tx.onabort=()=>reject(Error(erro));tx.oncomplete=()=>resolve(arquivo);
    const r=m.get(chave);r.onsuccess=()=>{
      const meta=r.result;
      if(meta===undefined)return;
      if(!meta||Object.keys(meta).length!==6||!idValido(meta.id)||!Number.isSafeInteger(meta.quantidade)||meta.quantidade<1||meta.quantidade>256){erro='MANIFESTO_INVALIDO';tx.abort();return;}
      arquivo={...meta,segmentos:[]};
      for(let i=0;i<meta.quantidade;i++){const p=s.get([meta.id,i]);p.onsuccess=()=>{if(!p.result){erro='SEGMENTO_AUSENTE';tx.abort();return;}if(arquivo)arquivo.segmentos[i]=p.result;};}
    };
  });}
  /** Cifra e autentica a preparação antes da transação. CAS rejeita outra aba.
   * @param {unknown} estado @param {string} senha @param {string|null} esperado @param {boolean} [simularInterrupcao]
   */
  async function publicar(estado,senha,esperado,simularInterrupcao=false){
    // A revisão identifica a geração, mas não prova posse da sua chave.
    // Autentica todos os segmentos existentes antes de preparar uma substituição.
    const anterior=await ler('atual');
    if((anterior?.id??null)!==esperado)throw Error('CONFLITO_REVISAO');
    if(anterior)await abrirSegmentado(crypto,hoje,anterior,senha);
    const arquivo=await cifrarSegmentado(crypto,hoje,estado,senha);
    await abrirSegmentado(crypto,hoje,arquivo,senha);
    const {segmentos,...meta}=arquivo;
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(['manifestos','segmentos'],'readwrite'),m=tx.objectStore('manifestos'),s=tx.objectStore('segmentos');let erro='TRANSACAO_ABORTADA';
      tx.oncomplete=()=>resolve(meta.id);tx.onabort=()=>reject(Error(tx.error?.name==='QuotaExceededError'?'QUOTA_EXCEDIDA':erro));
      const r=m.get('atual');r.onsuccess=()=>{
        // Confere também todos os campos do manifesto previamente autenticado.
        const atual=r.result;
        if((atual?.id??null)!==esperado || (anterior && (!atual ||
          !['formato','id','sal','iteracoes','totalBytes','quantidade'].every(k=>atual[k]===Reflect.get(anterior,k)) || Object.keys(atual).length!==6))){erro='CONFLITO_REVISAO';tx.abort();return;}
        // A geração pode ter sido adulterada sem mudar o manifesto. Compara cada
        // segmento no mesmo CAS, antes de qualquer exclusão ou publicação.
        function efetivar(){
        const antigo=m.get('anterior');antigo.onsuccess=()=>{
          try{
            if(antigo.result){const a=antigo.result;if(!idValido(a.id)||!Number.isSafeInteger(a.quantidade)||a.quantidade<1||a.quantidade>256||a.id===esperado){erro='MANIFESTO_INVALIDO';tx.abort();return;}for(let i=0;i<a.quantidade;i++)s.delete([a.id,i]);}
            for(const segmento of segmentos)s.add(segmento,[meta.id,segmento.indice]);
            if(r.result)m.put(r.result,'anterior');m.put(meta,'atual');
            if(simularInterrupcao){erro='INTERRUPCAO_SIMULADA';tx.abort();}
          }catch{tx.abort();}
        };
        }
        if(!anterior){efetivar();return;}
        let restantes=anterior.segmentos.length;
        for(const segmento of anterior.segmentos){
          const p=s.get([anterior.id,segmento.indice]);p.onsuccess=()=>{
            if(!segmentoIgual(p.result,segmento)){erro='CONFLITO_SEGMENTO';tx.abort();return;}
            if(--restantes===0)efetivar();
          };
        }
      };
    });
  }
  /** @param {string} senha @param {'atual'|'anterior'} [chave] */
  async function abrir(senha,chave='atual'){const arquivo=await ler(chave);return arquivo?{id:arquivo.id,estado:await abrirSegmentado(crypto,hoje,arquivo,senha)}:null;}
  return Object.freeze({publicar,ler,abrir});
}
module.exports={abrirBancoSegmentado,criarRepositorioSegmentado,segmentoIgual};
