// @ts-check
'use strict';
const { normalizarEnvelope, envelopesIguais, decodificar } = require('../seguranca/envelope.cjs');
/** @typedef {import('../seguranca/envelope.cjs').Envelope} Envelope */
const NOME = require('../nucleo/distribuicao.cjs').bancoCadastro;
const {idValido}=require('../armazenamento/contrato.cjs');
const PREFIXO_ENSAIO=NOME+'-diagnostico-';
/** Abre somente o banco de cadastro fictício estável. @param {IDBFactory} fabrica @param {string} [idEnsaio] @returns {Promise<IDBDatabase>} */
function abrirBanco(fabrica,idEnsaio) {
  if(idEnsaio!==undefined&&!idValido(idEnsaio))return Promise.reject(Error('SANDBOX_INVALIDO'));
  const nome=idEnsaio===undefined?NOME:PREFIXO_ENSAIO+idEnsaio;
  return new Promise((resolve,reject)=>{
    const pedido = fabrica.open(nome,1); let bloqueado = false;
    pedido.onblocked = () => { bloqueado = true; reject(new Error('BANCO_BLOQUEADO')); };
    pedido.onerror = () => reject(new Error('ABERTURA_FALHOU'));
    pedido.onupgradeneeded = () => { if (bloqueado) { pedido.transaction?.abort(); return; } pedido.result.createObjectStore('cifrado'); };
    pedido.onsuccess = () => { if (bloqueado) { pedido.result.close(); return; } const db = pedido.result; db.onversionchange = () => db.close(); resolve(db); };
  });
}
/** Leitura e CAS em uma única transação; snapshot anterior e novo são publicados juntos. @param {IDBDatabase} banco */
function criarPersistenciaCadastro(banco) {
  if ((banco.name !== NOME && !(banco.name.startsWith(PREFIXO_ENSAIO)&&idValido(banco.name.slice(PREFIXO_ENSAIO.length)))) || banco.version !== 1) throw new Error('BANCO_INVALIDO');
  /** @template T @param {IDBTransactionMode} modo @param {string} chave @param {(loja:IDBObjectStore,atual:Envelope|null,abortar:(codigo:string)=>void)=>T} executar @returns {Promise<T>} */
  function transacao(modo,chave,executar) {
    return new Promise((resolve,reject)=>{
      const tx = banco.transaction('cifrado',modo), loja = tx.objectStore('cifrado');
      let resultado = /** @type {T} */ (undefined), codigo = 'TRANSACAO_ABORTADA';
      tx.oncomplete = () => resolve(resultado); tx.onabort = () => reject(new Error(tx.error?.name === 'QuotaExceededError' ? 'QUOTA_EXCEDIDA' : codigo));
      const req = loja.get(chave);
      req.onsuccess = () => { try { const atual = req.result === undefined ? null : normalizarEnvelope(req.result); if (req.result !== undefined && !atual) throw new Error('COFRE_INVALIDO'); resultado = executar(loja,atual,(motivo)=>{codigo=motivo;tx.abort();}); } catch(e) { codigo = e instanceof Error ? e.message : codigo; tx.abort(); } };
    });
  }
  return Object.freeze({
    /** Obtém ou reserva uma credencial local em transação exclusiva, inclusive entre abas.
     * Nunca substitui uma credencial existente. @param {string} candidata @returns {Promise<string>}
     */
    credencialLocal(candidata) {
      const valida = (/** @type {unknown} */ v) => typeof v === 'string' && !!decodificar(v,32,32);
      if (!valida(candidata)) return Promise.reject(new Error('CREDENCIAL_INVALIDA'));
      return new Promise((resolve, reject) => {
        const tx = banco.transaction('cifrado', 'readwrite'), loja = tx.objectStore('cifrado');
        let segredo = '', codigo = 'TRANSACAO_ABORTADA';
        tx.oncomplete = () => resolve(segredo);
        tx.onabort = () => reject(new Error(tx.error?.name === 'QuotaExceededError' ? 'QUOTA_EXCEDIDA' : codigo));
        const req = loja.get('credencial-local');
        req.onsuccess = () => {
          if (req.result === undefined) { segredo = candidata; loja.add(candidata, 'credencial-local'); }
          else if (valida(req.result)) segredo = req.result;
          else { codigo = 'CREDENCIAL_INVALIDA'; tx.abort(); }
        };
      });
    },
    /** Lê a credencial existente para resgate, sem criar ou alterar dados. @returns {Promise<string|null>} */
    lerCredencialLocal() {
      return new Promise((resolve,reject)=>{
        const tx=banco.transaction('cifrado','readonly'), req=tx.objectStore('cifrado').get('credencial-local');
        tx.onabort=()=>reject(Error('TRANSACAO_ABORTADA'));
        tx.oncomplete=()=>{
          if(req.result===undefined) resolve(null);
          else if(typeof req.result==='string' && !!decodificar(req.result,32,32)) resolve(req.result);
          else reject(Error('CREDENCIAL_INVALIDA'));
        };
      });
    },
    ler() { return transacao('readonly','atual',(_,a)=>a); },
    anterior() { return transacao('readonly','anterior',(_,a)=>a); },
    /** Lê até três versões anteriores cifradas, em ordem decrescente. @returns {Promise<Envelope[]>} */
    historico(){
      return new Promise((resolve,reject)=>{
        const tx=banco.transaction('cifrado','readonly'),r=tx.objectStore('cifrado').get('historico');
        /** @type {Envelope[]} */ let lista=[];
        r.onsuccess=()=>{const v=r.result;if(v===undefined)return;
          if(!Array.isArray(v)||v.length>3||v.some(x=>!normalizarEnvelope(x))){tx.abort();return;}
          lista=/** @type {Envelope[]} */ (v.map(normalizarEnvelope));
        };
        tx.oncomplete=()=>resolve(/** @type {Envelope[]} */(lista));
        tx.onabort=()=>reject(Error('HISTORICO_INVALIDO'));
      });
    },
    /** Compare-and-swap impede sobrescrita entre abas e preserva último envelope confirmado. @param {Envelope} novo @param {Envelope|null} esperado @param {string} [credencialInicial] @param {boolean} [descartarHistorico] */
    gravar(novo,esperado,credencialInicial,descartarHistorico=false) {
      const n = normalizarEnvelope(novo), e = esperado === null ? null : normalizarEnvelope(esperado);
      if (typeof descartarHistorico !== 'boolean' || (descartarHistorico && esperado === null) || (credencialInicial!==undefined&&(esperado!==null||!decodificar(credencialInicial,32,32))) || !n || (esperado !== null && !e) || n.revisao !== (e?.revisao ?? 0)+1 || (e && (n.cofreId !== e.cofreId || n.sal !== e.sal || n.iv === e.iv))) return Promise.reject(new Error('ENVELOPE_INVALIDO'));
      return transacao('readwrite','atual',(loja,atual,abortar)=>{
        if (!envelopesIguais(atual, e)) throw new Error('CONFLITO_REVISAO');
        if (atual && descartarHistorico) {
          // Descarte lógico das gerações antigas no mesmo commit da exclusão.
          // Não promete apagar fisicamente blocos do dispositivo ou arquivos externos.
          loja.delete('anterior');
          loja.delete('historico');
        } else if (atual) {
          loja.put(atual,'anterior');
          const pedido=loja.get('historico');
          pedido.onsuccess=()=>{
            const lista=pedido.result===undefined?[]:pedido.result;
            if(!Array.isArray(lista)||lista.length>3||lista.some(x=>!normalizarEnvelope(x))){loja.transaction.abort();return;}
            loja.put([atual,...lista.filter(x=>x.revisao!==atual.revisao)].slice(0,3),'historico');
          };
        }
        if (atual) loja.put(n,'atual');
        else if(credencialInicial===undefined)loja.add(n,'atual');
        else {
          const pedido=loja.get('credencial-local');
          pedido.onsuccess=()=>{
            // Preserva credencial legada compatível; nunca sobrescreve outra chave.
            try{
              if(pedido.result!==undefined&&pedido.result!==credencialInicial){abortar('CONFLITO_CREDENCIAL');return;}
              if(pedido.result===undefined)loja.add(credencialInicial,'credencial-local');
              loja.add(n,'atual');
            }catch{abortar('TRANSACAO_ABORTADA');}
          };
        }
        return n.revisao;
      });
    },
    /** Troca a chave em CAS atômico e remove a cópia cifrada com a chave antiga.
     * @param {Envelope} novo @param {Envelope} esperado @param {string} [credencialLocal]
     */
    rotacionar(novo, esperado, credencialLocal) {
      const n = normalizarEnvelope(novo), e = normalizarEnvelope(esperado);
      if (!n || !e || n.revisao !== e.revisao + 1 || n.cofreId === e.cofreId || n.sal === e.sal || (credencialLocal !== undefined && !decodificar(credencialLocal,32,32))) {
        return Promise.reject(new Error('ENVELOPE_INVALIDO'));
      }
      return transacao('readwrite', 'atual', (loja, atual) => {
        if (!envelopesIguais(atual, e)) throw new Error('CONFLITO_REVISAO');
        loja.put(n, 'atual');
        loja.delete('anterior');
        loja.delete('historico');
        // A credencial e o envelope são publicados juntos. Falha ou quota aborta ambos.
        if (credencialLocal !== undefined) loja.put(credencialLocal,'credencial-local');
        else loja.delete('credencial-local');
        return n.revisao;
      });
    },
    /** Remove apenas o snapshot anterior, sem alterar o atual. @param {Envelope} esperado */
    descartarAnterior(esperado) {
      const e = normalizarEnvelope(esperado);
      if (!e) return Promise.reject(new Error('ENVELOPE_INVALIDO'));
      return transacao('readwrite', 'atual', (loja, atual) => {
        if (!envelopesIguais(atual, e)) throw new Error('CONFLITO_REVISAO');
        loja.delete('anterior');
        loja.delete('historico');
      });
    },
    fechar() { banco.close(); },
  });
}
/** Remove exclusivamente um banco de ensaio identificado, nunca o banco da aplicação.
 * @param {IDBFactory} fabrica @param {string} id
 */
function removerBancoEnsaio(fabrica,id){
  if(!idValido(id))return Promise.reject(Error('SANDBOX_INVALIDO'));
  return new Promise((resolve,reject)=>{const r=fabrica.deleteDatabase(PREFIXO_ENSAIO+id);r.onsuccess=()=>resolve(true);r.onerror=()=>reject(Error('LIMPEZA_ENSAIO'));r.onblocked=()=>reject(Error('LIMPEZA_ENSAIO'));});
}
module.exports = { abrirBanco, criarPersistenciaCadastro, removerBancoEnsaio, NOME };
