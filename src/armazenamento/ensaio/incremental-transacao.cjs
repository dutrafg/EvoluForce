// @ts-check
'use strict';
const {idValido}=require('../contrato.cjs');
const {prepararIncremental,abrirIncremental,abrirIncrementalPorLotes,LOTE_ABERTURA,abrirRegistroPorPartes,validarEstrutura,MAX_LINHAS}=require('./incremental-cifrado.cjs');
const {abrirArquivo}=require('../../avaliados/arquivo-trabalho.cjs');
const {gravarEmPares}=require('./gravacao-pares.cjs');
const PREFIXO='evoluforce-incremental-ensaio-';
const BANCO_PRINCIPAL='evoluforce-incremental-v1';
/** @typedef {Parameters<typeof abrirIncremental>[2]} Geracao */
/** @typedef {Geracao['linhas'][number]} Linha */
/** @typedef {{cabecalho:Geracao['cabecalho'],ids:string[]}} ManifestoLeitura */
/** @typedef {{manifesto?:()=>Promise<ManifestoLeitura|null>,lote?:(ids:string[],esperado:Geracao['cabecalho'])=>Promise<(Linha|null)[]>,ler:()=>Promise<Geracao|null>,commit:(anterior:Geracao|null,novo:Geracao,interromper?:boolean,limparHistorico?:boolean)=>Promise<void>,historico?:()=>Promise<Geracao[]>,limparHistorico?:(esperada:Geracao)=>Promise<void>,descartar?:(esperada:Geracao)=>Promise<void>,cabecalho?:()=>Promise<Geracao['cabecalho']|null>,linha?:(id:string,esperado:Geracao['cabecalho'])=>Promise<Linha|null>}} Adaptador */
/** @typedef {{revisao:number,cabecalho:Geracao['cabecalho'],ids:string[]}} Copia */
/** Comparação exata da geração autenticada, incluindo adulterações sem revisão nova.
 * @param {Geracao|null} a @param {Geracao|null} b */
function iguais(a,b){if(!a||!b)return a===b;if(JSON.stringify(a.cabecalho)!==JSON.stringify(b.cabecalho)||a.linhas.length!==b.linhas.length)return false;const mapa=new Map(a.linhas.map(l=>[l.id,l]));return mapa.size===a.linhas.length&&b.linhas.every(l=>{const anterior=mapa.get(l.id);if(!linhasIguais(anterior,l))return false;mapa.delete(l.id);return true;})&&mapa.size===0;}
/** Compara os três campos exatos sem serializar novamente cifras volumosas.
 * @param {Linha|undefined} a @param {Linha} b */
function linhasIguais(a,b){return !!a&&a.id===b.id&&a.iv===b.iv&&a.cifra===b.cifra&&Object.keys(a).length===3&&Object.keys(b).length===3;}

/** Planeja somente as leituras de valores necessárias; as demais chaves servem
 * à coleta de lixo. Não substitui a autenticação criptográfica da geração.
 * @param {string[]} chaves @param {string[]} ativos @param {Copia[]} copias
 * @param {boolean} incluirHistorico @param {string[]} extras */
function planejarLeituras(chaves,ativos,copias,incluirHistorico,extras){
 const existentes=new Set(chaves);
 if(!Array.isArray(ativos)||new Set(ativos).size!==ativos.length||ativos.some(k=>!existentes.has(k)))throw Error('INDICE_AUSENTE');
 const conjunto=new Set(ativos);
 if(incluirHistorico)for(const copia of copias){if(!Array.isArray(copia.ids)||copia.ids.some(k=>!existentes.has(k)))throw Error('COPIA_INCOMPLETA');for(const k of copia.ids)conjunto.add(k);}
 for(const k of extras)if(existentes.has(k))conjunto.add(k);
 return [...conjunto];
}

/** @param {IDBFactory} fabrica @param {string} id @returns {Promise<IDBDatabase>} */
function abrirBancoIncremental(fabrica,id){if(id!==undefined&&!idValido(id))return Promise.reject(Error('SANDBOX_INVALIDO'));return new Promise((resolve,reject)=>{let bloqueado=false;const r=fabrica.open(id===undefined?BANCO_PRINCIPAL:PREFIXO+id,2);r.onupgradeneeded=(evento)=>{if(bloqueado){r.transaction?.abort();return;}if(evento.oldVersion<1){r.result.createObjectStore('indice');r.result.createObjectStore('linhas',{keyPath:'id'});}if(evento.oldVersion<2)r.result.createObjectStore('copias',{keyPath:'revisao'});};r.onblocked=()=>{bloqueado=true;reject(Error('BANCO_BLOQUEADO'));};r.onerror=()=>reject(Error('ABERTURA_FALHOU'));r.onsuccess=()=>{if(bloqueado){r.result.close();return;}r.result.onversionchange=()=>r.result.close();resolve(r.result);};});}
/** Exclui somente um banco de diagnóstico de nome gerado e fechado.
 * @param {IDBFactory} fabrica @param {string} id @returns {Promise<void>} */
function removerBancoIncremental(fabrica,id){if(!idValido(id))return Promise.reject(Error('SANDBOX_INVALIDO'));return new Promise((resolve,reject)=>{const r=fabrica.deleteDatabase(PREFIXO+id);r.onsuccess=()=>resolve();r.onerror=()=>reject(Error('LIMPEZA_ENSAIO'));r.onblocked=()=>reject(Error('LIMPEZA_BLOQUEADA'));});}
/** Adaptador IDB isolado: valida CAS no mesmo commit que modifica linhas e índice.
 * @param {IDBDatabase} db @returns {Adaptador} */
function adaptarBanco(db){if((db.name!==BANCO_PRINCIPAL&&(!db.name.startsWith(PREFIXO)||!idValido(db.name.slice(PREFIXO.length))))||db.version!==2)throw Error('BANCO_INVALIDO');
 /** Carrega apenas valores necessários à operação. Chaves de cópias antigas
  * permanecem disponíveis para a coleta de lixo, sem carregar suas cifras.
  * O CAS continua comparando integralmente a geração ativa dentro da transação.
  * @template T @param {IDBTransactionMode} modo
  * @param {'ativo'|'historico'} escopo @param {string[]} extras
  * @param {(atual:Geracao|null,indice:IDBObjectStore,linhas:IDBObjectStore,tx:IDBTransaction,copias:Copia[],todas:Linha[],lojaCopias:IDBObjectStore,chaves:string[])=>T} operar @returns {Promise<T>} */
 function executar(modo,escopo,extras,operar){return new Promise((resolve,reject)=>{
  const tx=db.transaction(['indice','linhas','copias'],modo),indice=tx.objectStore('indice'),linhas=tx.objectStore('linhas'),lojaCopias=tx.objectStore('copias');let erro='TRANSACAO_ABORTADA';
  /** @type {T} */ let resultado;
  tx.oncomplete=()=>resolve(resultado);tx.onabort=()=>reject(Error(tx.error?.name==='QuotaExceededError'?'QUOTA_EXCEDIDA':erro));
  /** @param {unknown} e */ function falhar(e){erro=e instanceof Error?e.message:'TRANSACAO_ABORTADA';try{tx.abort();}catch{/* Já abortada. */}}
  const c=linhas.count();c.onsuccess=()=>{if(c.result>4*MAX_LINHAS){falhar(Error('LIMITE_INCREMENTAL'));return;}
   const i=indice.get('atual'),ids=indice.get('ids-atual'),historico=lojaCopias.getAll(),keys=linhas.getAllKeys();
   keys.onsuccess=()=>{try{
    const chaves=/** @type {string[]} */(keys.result),copias=/** @type {Copia[]} */(historico.result);
    if(chaves.length!==c.result||chaves.some(k=>!idValido(k))||copias.length>3)throw Error('INDICE_INVALIDO');
    if(i.result===undefined&&(chaves.length||ids.result!==undefined||copias.length))throw Error('INDICE_AUSENTE');
    /** @type {string[]} */
    const ativos=ids.result===undefined?chaves:ids.result;
    // Inclui colisões de IDs com linhas históricas antes de qualquer escrita.
    const buscar=planejarLeituras(chaves,ativos,copias,escopo==='historico',extras);
    /** @type {Linha[]} */
    const todas=[];
    let pos=0;
    function lote(){try{
     if(pos===buscar.length){const mapa=new Map(todas.map(l=>[l.id,l]));const selecionados=ativos.map(k=>mapa.get(k));if(selecionados.some(l=>!l))throw Error('INDICE_AUSENTE');const atual=i.result===undefined?null:{cabecalho:i.result,linhas:selecionados};resultado=operar(/** @type {Geracao|null} */(atual),indice,linhas,tx,copias,todas,lojaCopias,chaves);return;}
     // Requisições limitadas, sempre agendadas dentro de eventos da transação.
     let faltam=Math.min(32,buscar.length-pos);const fim=pos+faltam;
     while(pos<fim){const k=buscar[pos++],r=linhas.get(k);r.onsuccess=()=>{try{if(!r.result||r.result.id!==k)throw Error('INDICE_AUSENTE');todas.push(r.result);if(--faltam===0)lote();}catch(e){falhar(e);}};}
    }catch(e){falhar(e);}}
    lote();
   }catch(e){falhar(e);}};
  };
 });}
 /** Obtém somente metadados da geração. Bases antigas sem manifesto usam o
  * catálogo de chaves, tal como o leitor legado. Não carrega cifras históricas.
  * @returns {Promise<ManifestoLeitura|null>} */
 function manifesto(){return new Promise((resolve,reject)=>{
  const tx=db.transaction(['indice','linhas','copias'],'readonly'),loja=tx.objectStore('indice');
  const c=loja.get('atual'),a=loja.get('ids-atual'),k=tx.objectStore('linhas').getAllKeys(),h=tx.objectStore('copias').count();
  tx.onabort=()=>reject(Error('LEITURA_FALHOU'));tx.oncomplete=()=>{try{
   const chaves=/** @type {string[]} */(k.result);if(chaves.length>4*MAX_LINHAS||h.result>3||chaves.some(id=>!idValido(id)))throw Error('INDICE_INVALIDO');
   if(c.result===undefined){if(chaves.length||a.result!==undefined||h.result)throw Error('INDICE_AUSENTE');resolve(null);return;}
   const ids=a.result===undefined?chaves:a.result;if(!Array.isArray(ids)||ids.length>MAX_LINHAS)throw Error('INDICE_INVALIDO');
   planejarLeituras(chaves,ids,[],false,[]);resolve({cabecalho:c.result,ids});
  }catch(e){reject(e);}};
 });}
 /** Lotes limitados em transações curtas; qualquer publicação concorrente muda
  * o cabeçalho e invalida a abertura. A confirmação final verifica o manifesto.
  * @param {string[]} ids @param {Geracao['cabecalho']} esperado @returns {Promise<(Linha|null)[]>} */
 function lote(ids,esperado){if(!Array.isArray(ids)||ids.length>LOTE_ABERTURA||ids.some(id=>!idValido(id)))return Promise.reject(Error('CONSULTA_INVALIDA'));
  return new Promise((resolve,reject)=>{const tx=db.transaction(['indice','linhas'],'readonly'),c=tx.objectStore('indice').get('atual'),loja=tx.objectStore('linhas');let codigo='LEITURA_FALHOU';
   /** @type {(Linha|null)[]} */const valores=[];tx.onabort=()=>reject(Error(codigo));tx.oncomplete=()=>resolve(valores);
   c.onsuccess=()=>{if(JSON.stringify(c.result)!==JSON.stringify(esperado)){codigo='CONFLITO_REVISAO';tx.abort();return;}
    ids.forEach((id,i)=>{const r=loja.get(id);r.onsuccess=()=>{valores[i]=r.result??null;};});};
  });}
 return {manifesto,lote,ler:()=>executar('readonly','ativo',[],atual=>atual),
  cabecalho:()=>new Promise((resolve,reject)=>{const tx=db.transaction('indice','readonly'),r=tx.objectStore('indice').get('atual');tx.oncomplete=()=>resolve(r.result??null);tx.onabort=()=>reject(Error('LEITURA_FALHOU'));}),
  linha:(id,esperado)=>{if(!idValido(id))return Promise.reject(Error('CONSULTA_INVALIDA'));return new Promise((resolve,reject)=>{const tx=db.transaction(['indice','linhas'],'readonly');let valor=/** @type {Linha|null} */(null),codigo='LEITURA_FALHOU';tx.oncomplete=()=>resolve(valor);tx.onabort=()=>reject(Error(codigo));const indice=tx.objectStore('indice'),r=indice.get('atual');r.onsuccess=()=>{if(JSON.stringify(r.result)!==JSON.stringify(esperado)){codigo='CONFLITO_REVISAO';tx.abort();return;}const ativos=indice.get('ids-atual');ativos.onsuccess=()=>{if(ativos.result!==undefined&&(!Array.isArray(ativos.result)||!ativos.result.includes(id)))return;const item=tx.objectStore('linhas').get(id);item.onsuccess=()=>{valor=item.result??null;};};};});},
  historico:()=>executar('readonly','historico',[],(_,__,___,____,copias,todas)=>{
    const mapa=new Map(todas.map(l=>[l.id,l]));
    return copias.sort((a,b)=>b.revisao-a.revisao).map(c=>{
      const geracao={cabecalho:c.cabecalho,linhas:c.ids.map(id=>mapa.get(id))};
      if(geracao.linhas.some(l=>!l))throw Error('COPIA_INCOMPLETA');
      validarEstrutura(/** @type {Geracao} */(geracao));return /** @type {Geracao} */(geracao);
    });
  }),
  commit:(anterior,novo,interromper=false,limparHistorico=false)=>executar('readwrite','ativo',novo.linhas.map(l=>l.id),(atual,indice,linhas,_,copias,todas,loja,chaves)=>{
    validarEstrutura(novo);if(!iguais(atual,anterior))throw Error('CONFLITO_REVISAO');
    const antes=new Map(todas.map(l=>[l.id,l])),depois=new Set(novo.linhas.map(l=>l.id));
    const historico=limparHistorico?[]:[...copias,...(anterior?[{revisao:anterior.cabecalho.revisao,cabecalho:anterior.cabecalho,ids:anterior.linhas.map(l=>l.id)}]:[])].sort((a,b)=>b.revisao-a.revisao).slice(0,3);
    const conservar=new Set([...depois,...historico.flatMap(c=>c.ids)]);
    for(const id of chaves)if(!conservar.has(id))linhas.delete(id);
    const novas=[];
    for(const l of novo.linhas){const a=antes.get(l.id);if(!a)novas.push(l);else if(!linhasIguais(a,l))throw Error('IDENTIDADE_CIFRADA_REUTILIZADA');}
    // O índice só é enfileirado após todos os pares de linhas terem sido aceitos.
    // As exclusões, linhas, cópias e o índice continuam na mesma transação IDB.
    if(interromper)throw Error('INTERRUPCAO_SIMULADA');
    gravarEmPares(novas,l=>linhas.add(l),()=>{
      loja.clear();for(const copia of historico)loja.put(copia);
      indice.put(novo.cabecalho,'atual');indice.put([...depois],'ids-atual');
    },()=>{try{_.abort();}catch{/* A transação já pode estar abortada. */}});
  }),
  limparHistorico:esperada=>executar('readwrite','ativo',[],(atual,_,linhas,__,___,todas,loja,chaves)=>{if(!iguais(atual,esperada))throw Error('CONFLITO_REVISAO');const ids=new Set(esperada.linhas.map(l=>l.id));for(const id of chaves)if(!ids.has(id))linhas.delete(id);loja.clear();}),
  // Remove apenas uma geração ainda idêntica à cópia candidata, em uma transação.
  descartar:esperada=>executar('readwrite','ativo',[],(atual,indice,linhas,_,copias,__,___,chaves)=>{if(!iguais(atual,esperada)||copias.length||chaves.length!==esperada.linhas.length)throw Error('CONFLITO_REVISAO');indice.delete('atual');indice.delete('ids-atual');for(const linha of esperada.linhas)linhas.delete(linha.id);})};
}
/** Serviço experimental. O cofre legado permanece intacto. A recuperação cria banco vazio,
 * jamais substitui uma geração atual. Sem ponte para a interface de produção.
 * @param {Adaptador} adaptador @param {Crypto} crypto @param {()=>string} hoje */
function criarRepositorioIncremental(adaptador,crypto,hoje){
 /** @param {string} senha */
 async function abrir(senha){
  if(adaptador.manifesto&&adaptador.lote){const m=await adaptador.manifesto();if(!m)return null;const buscar=adaptador.lote,lerManifesto=adaptador.manifesto;
   const estado=await abrirIncrementalPorLotes(crypto,hoje,m.cabecalho,m.ids,senha,ids=>buscar(ids,m.cabecalho),async()=>{const fim=await lerManifesto();if(!fim||JSON.stringify(fim)!==JSON.stringify(m))throw Error('CONFLITO_REVISAO');});
   return {revisao:m.cabecalho.revisao,cabecalho:m.cabecalho,estado};}
  const g=await adaptador.ler();return g?{revisao:g.cabecalho.revisao,cabecalho:g.cabecalho,estado:await abrirIncremental(crypto,hoje,g,senha)}:null;
 }
 /** Consulta pontual diretamente no IndexedDB quando o adaptador suporta leitura
  * por chave; gerações antigas recorrem à abertura integral compatível.
  * @param {'perfis'|'avaliacoes'|'equipamentos'|'sessoes'} grupo @param {string} id @param {string} senha */
 async function consultar(grupo,id,senha){
  if(adaptador.cabecalho&&adaptador.linha){const c=await adaptador.cabecalho();if(!c)return null;try{return await abrirRegistroPorPartes(crypto,c,senha,grupo,id,adaptador.linha);}catch(e){if(!(e instanceof Error)||e.message!=='INDICE_SEM_CHAVE')throw e;}}
  const g=await adaptador.ler();if(!g)return null;const aberto=await abrirIncremental(crypto,hoje,g,senha);return aberto[grupo]?.find(r=>r.id===id)??null;
 }
 /** @param {unknown} estado @param {string} senha @param {number|null} esperado @param {boolean} [interromper]
  * @param {(fase:'preparacao'|'verificacao',feito:number,total:number)=>void} [progresso]
  * @param {Geracao['cabecalho']} [cabecalhoEsperado] */
 async function publicar(estado,senha,esperado,interromper=false,progresso=()=>{},cabecalhoEsperado=undefined){const atual=await adaptador.ler();if((atual?.cabecalho.revisao??null)!==esperado||cabecalhoEsperado!==undefined&&JSON.stringify(atual?.cabecalho)!==JSON.stringify(cabecalhoEsperado))throw Error('CONFLITO_REVISAO');const p=await prepararIncremental(crypto,hoje,estado,senha,atual,(feito,total)=>progresso('preparacao',feito,total),null,(feito,total)=>progresso('verificacao',feito,total));await adaptador.commit(atual,p.geracao,interromper,p.apagarHistorico);return {revisao:p.geracao.cabecalho.revisao,cabecalho:p.geracao.cabecalho,gravadas:p.gravadas,reutilizadas:p.reutilizadas,partesGravadas:p.partesGravadas,partesReutilizadas:p.partesReutilizadas};}
 /** @param {Geracao} copia @param {string} senha */
 async function recuperar(copia,senha){if(await adaptador.ler())throw Error('DESTINO_NAO_VAZIO');const estado=await abrirIncremental(crypto,hoje,copia,senha);return publicar(estado,senha,null);}
 /** @param {string} senha */
 async function exportar(senha){const g=await adaptador.ler();if(g)await abrirIncremental(crypto,hoje,g,senha);return g;}
 /** @param {string} senha */
 async function historico(senha){const copias=await adaptador.historico?.()??[];for(const copia of copias)await abrirIncremental(crypto,hoje,copia,senha);return copias;}
 /** @param {string} senha @param {Geracao['cabecalho']} [esperado] */
 async function descartarHistorico(senha,esperado=undefined){const atual=await adaptador.ler();if(!atual)throw Error('COFRE_INEXISTENTE');if(esperado!==undefined&&JSON.stringify(atual.cabecalho)!==JSON.stringify(esperado))throw Error('CONFLITO_REVISAO');await abrirIncremental(crypto,hoje,atual,senha);if(!adaptador.limparHistorico)throw Error('HISTORICO_INDISPONIVEL');await adaptador.limparHistorico(atual);}
 /** Abre uma cópia histórica por posição, autenticando-a e conferindo a geração ativa
  * antes e depois da leitura. O chamador só recebe estado de uma cópia confirmada.
  * @param {string} senha @param {Geracao['cabecalho']} esperado @param {number} indice */
 async function abrirAnterior(senha,esperado,indice){
  if(!Number.isInteger(indice)||indice<0||indice>2)throw Error('BACKUP_INEXISTENTE');
  const atual=await adaptador.ler();
  if(!atual||JSON.stringify(atual.cabecalho)!==JSON.stringify(esperado))throw Error('CONFLITO_REVISAO');
  await abrirIncremental(crypto,hoje,atual,senha);
  const copias=await adaptador.historico?.()??[];
  const copia=copias[indice];if(!copia)throw Error('BACKUP_INEXISTENTE');
  if(copia.cabecalho.cofre!==atual.cabecalho.cofre||copia.cabecalho.sal!==atual.cabecalho.sal||copia.cabecalho.revisao>=atual.cabecalho.revisao)throw Error('COPIA_INCOMPATIVEL');
  const estado=await abrirIncremental(crypto,hoje,copia,senha);
  const fim=await adaptador.ler();if(!iguais(atual,fim))throw Error('CONFLITO_REVISAO');
  return estado;
 }
 /** Migra somente um backup portátil autenticado para um destino vazio. Não modifica a origem.
  * @param {string} texto @param {string} senhaOrigem @param {string} senhaDestino */
 async function migrarArquivo(texto,senhaOrigem,senhaDestino){if(await adaptador.ler())throw Error('DESTINO_NAO_VAZIO');const estado=await abrirArquivo(crypto,hoje,texto,senhaOrigem);return publicar(estado,senhaDestino,null);}
 /** Cifra novamente todas as linhas com sal e cofre novos no mesmo CAS da revisão.
  * @param {string} senhaAtual @param {string} senhaNova @param {number} esperado @param {Geracao['cabecalho']} [cabecalhoEsperado] */
 async function rotacionar(senhaAtual,senhaNova,esperado,cabecalhoEsperado=undefined){
  if(senhaAtual===senhaNova)throw Error('SENHA_NOVA_IGUAL');
  const atual=await adaptador.ler();if(!atual||atual.cabecalho.revisao!==esperado||cabecalhoEsperado!==undefined&&JSON.stringify(atual.cabecalho)!==JSON.stringify(cabecalhoEsperado))throw Error('CONFLITO_REVISAO');
  const estado=await abrirIncremental(crypto,hoje,atual,senhaAtual);
  const proxima=await prepararIncremental(crypto,hoje,estado,senhaNova,atual,()=>{},senhaAtual,()=>{});
  await adaptador.commit(atual,proxima.geracao,false,true);
  return proxima.geracao.cabecalho.revisao;
 }
 /** Reverte exclusivamente uma geração candidata ainda inalterada. Nunca remove uma revisão posterior.
  * @param {number} revisao @param {string} senha @param {Geracao['cabecalho']} cabecalhoEsperado */
 async function descartarCopia(revisao,senha,cabecalhoEsperado){const atual=await adaptador.ler();if(!atual||atual.cabecalho.revisao!==revisao||(!cabecalhoEsperado||JSON.stringify(atual.cabecalho)!==JSON.stringify(cabecalhoEsperado)))throw Error('CONFLITO_REVISAO');await abrirIncremental(crypto,hoje,atual,senha);if(!adaptador.descartar)throw Error('REVERSAO_INDISPONIVEL');await adaptador.descartar(atual);}
 return Object.freeze({abrir,consultar,publicar,recuperar,exportar,historico,abrirAnterior,descartarHistorico,migrarArquivo,rotacionar,descartarCopia});
}
module.exports={abrirBancoIncremental,removerBancoIncremental,adaptarBanco,criarRepositorioIncremental,iguais,planejarLeituras};
