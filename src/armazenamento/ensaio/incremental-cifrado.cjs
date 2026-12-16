// @ts-check
'use strict';
const {validarCadastro}=require('../../avaliados/estado.cjs');
const {derivar}=require('../../seguranca/cofre.cjs');
const {codificar,decodificar,POLITICA}=require('../../seguranca/envelope.cjs');
const {idValido,revisaoValida}=require('../contrato.cjs');
const {precisaDescartarHistorico}=require('../../avaliados/politica-retencao.cjs');
const GRUPOS=/** @type {const} */(['perfis','avaliacoes','equipamentos','sessoes']);
const MAX=200001, TAMANHO_PARTE=1024, MAX_PARTES=Math.ceil(MAX/TAMANHO_PARTE)+4, MAX_LINHAS=MAX+MAX_PARTES, LIMITE=256*1024*1024, LIMITE_ITEM=24*1024*1024;
/** @typedef {{id:string,iv:string,cifra:string}} Linha */
/** @typedef {{formato:1,cofre:string,sal:string,revisao:number,indice:Linha}} Cabecalho */
/** @typedef {{cabecalho:Cabecalho,linhas:Linha[]}} Geracao */
/** @typedef {{id:string,hash:string,entidade?:string}} Referencia */
/** @typedef {{formato:3|4,fundacao:Referencia,perfis:Referencia[],avaliacoes:Referencia[],equipamentos:Referencia[],sessoes:Referencia[]}} Indice */
/** @typedef {{ref:Referencia,quantidade:number}} Parte */
/** @typedef {{formato:'particionado-v1',esquema:3|4,fundacao:Referencia,grupos:Record<typeof GRUPOS[number],Parte[]>}} Raiz */
/** @typedef {import('../../avaliados/estado.cjs').EstadoCadastro} Cadastro */
/** @typedef {{estado:Cadastro,indice:Indice,chave:CryptoKey,raiz:Raiz|null}} Aberto */
/** @param {unknown} entrada @returns {entrada is Linha} */
function linhaValida(entrada){if(!entrada||typeof entrada!=='object')return false;const r=/** @type {Linha} */(entrada);return Object.keys(r).length===3&&idValido(r.id)&&!!decodificar(r.iv,12,12)&&typeof r.cifra==='string'&&r.cifra.length<=Math.ceil((LIMITE_ITEM+16)/3)*4;}
/** @param {unknown} entrada @returns {entrada is Referencia} */
function referenciaValida(entrada){if(!entrada||typeof entrada!=='object')return false;const r=/** @type {Referencia} */(entrada);const chaves=Object.keys(r);return (chaves.length===2||chaves.length===3&&idValido(r.entidade))&&chaves.every(k=>['id','hash','entidade'].includes(k))&&idValido(r.id)&&typeof r.hash==='string'&&/^[a-f0-9]{64}$/.test(r.hash);}
/** @param {Crypto} crypto @param {Linha} linha */
async function hashLinha(crypto,linha){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([linha.id,linha.iv,linha.cifra])))),n=>n.toString(16).padStart(2,'0')).join('');}
/** Identidade opaca e domínio autenticado; índice também vincula a revisão e o sal.
 * @param {string} cofre @param {string} id @param {string} dominio */
function aad(cofre,id,dominio){return new TextEncoder().encode(JSON.stringify(['EvoluForce-incremental-ensaio-v1',cofre,id,dominio]));}
/** @param {Crypto} crypto @param {CryptoKey} chave @param {string} cofre @param {string} dominio @param {unknown} valor @param {Set<string>} usados */
async function cifrar(crypto,chave,cofre,dominio,valor,usados){
 const id=crypto.randomUUID(),iv=crypto.getRandomValues(new Uint8Array(12)),codigo=codificar(iv);
 if(usados.has(codigo))throw Error('IV_REPETIDO');usados.add(codigo);
 const bytes=new TextEncoder().encode(JSON.stringify(valor));
 try{if(bytes.length>LIMITE_ITEM)throw Error('LIMITE_ITEM_INCREMENTAL');return {id,iv:codigo,cifra:codificar(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(cofre,id,dominio)},chave,bytes)))};}finally{bytes.fill(0);}
}
/** @param {Crypto} crypto @param {CryptoKey} chave @param {string} cofre @param {string} dominio @param {Linha} linha */
async function abrirLinha(crypto,chave,cofre,dominio,linha){
 if(!linhaValida(linha))throw Error('GERACAO_NAO_AUTENTICADA');const iv=decodificar(linha.iv,12,12),cifra=decodificar(linha.cifra,16,LIMITE_ITEM+16);if(!iv||!cifra)throw Error('GERACAO_NAO_AUTENTICADA');
 let bytes;try{bytes=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad(cofre,linha.id,dominio)},chave,cifra));return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw Error('GERACAO_NAO_AUTENTICADA');}finally{bytes?.fill(0);}
}
/** @param {Omit<Cabecalho,'indice'>} c */
function dominioIndice(c){return JSON.stringify(['indice',c.formato,c.sal,c.revisao,POLITICA.iteracoes]);}
/** @param {Geracao} g */
function validarEstrutura(g){
 const c=g?.cabecalho;if(!c||Object.keys(c).length!==5||c.formato!==1||!idValido(c.cofre)||!revisaoValida(c.revisao)||!decodificar(c.sal,16,16)||!linhaValida(c.indice)||!Array.isArray(g.linhas)||g.linhas.length<1||g.linhas.length>MAX_LINHAS)throw Error('GERACAO_INVALIDA');
 const ids=new Set([c.indice.id]),ivs=new Set([c.indice.iv]);let tamanho=c.indice.cifra.length;
 for(const l of g.linhas){if(!linhaValida(l)||ids.has(l.id)||ivs.has(l.iv))throw Error('GERACAO_INVALIDA');ids.add(l.id);ivs.add(l.iv);tamanho+=l.cifra.length;if(tamanho>Math.ceil(LIMITE/3)*4)throw Error('LIMITE_INCREMENTAL');}
}
/** Planeja partes sem copiar referências nem elevar o limite de cifra.
 * @param {number} total */
function intervalosPartes(total){
 if(!Number.isSafeInteger(total)||total<0||total>MAX)throw Error('INDICE_INVALIDO');
 const intervalos=[];for(let inicio=0;inicio<total;inicio+=TAMANHO_PARTE)intervalos.push({inicio,fim:Math.min(inicio+TAMANHO_PARTE,total)});return intervalos;
}
/** A raiz autenticada vincula cada segmento à posição e ao grupo. O limite por
 * item permanece inalterado; segmentos são armazenados como linhas comuns, na
 * mesma transação que os registros. Índices antigos continuam legíveis.
 * Na consulta pontual, verifica todas as referências, mas retém só a desejada.
 * @param {Crypto} crypto @param {CryptoKey} chave @param {Cabecalho} c
 * @param {(id:string)=>Promise<Linha|null>|Linha|null|undefined} obter
 * @param {{grupo:typeof GRUPOS[number],entidade:string}} [consulta] */
async function lerIndice(crypto,chave,c,obter,consulta){
 const bruto=await abrirLinha(crypto,chave,c.cofre,dominioIndice(c),c.indice);
 /** @type {Raiz|null} */let raiz=null;
 /** @type {Indice} */let indice=bruto;
 /** @type {Set<string>} */const partes=new Set(),ids=new Set([c.indice.id]);
 let total=0,chaveAusente=false;
 /** Valida identidades cruzadas e a quantidade antes de reter uma referência.
  * @param {unknown} ref @param {Set<string>} entidades */
 function conferir(ref,entidades){
  if(++total>MAX||!referenciaValida(ref)||ids.has(ref.id)||(ref.entidade!==undefined&&entidades.has(ref.entidade)))throw Error('INDICE_INVALIDO');
  ids.add(ref.id);if(ref.entidade!==undefined)entidades.add(ref.entidade);return ref;
 }
 if(bruto?.formato==='particionado-v1'){
  raiz=/** @type {Raiz} */(bruto);
  if(Object.keys(raiz).length!==4||![3,4].includes(raiz.esquema)||!referenciaValida(raiz.fundacao)||!raiz.grupos||Object.keys(raiz.grupos).length!==4||GRUPOS.some(k=>!Array.isArray(raiz?.grupos[k])))throw Error('INDICE_INVALIDO');
  indice={formato:raiz.esquema,fundacao:conferir(raiz.fundacao,new Set()),perfis:[],avaliacoes:[],equipamentos:[],sessoes:[]};
  for(const grupo of GRUPOS){const lista=raiz.grupos[grupo],entidades=new Set();for(let i=0;i<lista.length;i++){
   const p=lista[i];if(!p||Object.keys(p).length!==2||!referenciaValida(p.ref)||p.ref.entidade!==undefined||!Number.isInteger(p.quantidade)||p.quantidade<1||p.quantidade>TAMANHO_PARTE||(i<lista.length-1&&p.quantidade!==TAMANHO_PARTE)||ids.has(p.ref.id)||partes.size>=MAX_PARTES||total+p.quantidade>MAX)throw Error('INDICE_INVALIDO');
   const linha=await obter(p.ref.id);if(!linha||linha.id!==p.ref.id||await hashLinha(crypto,linha)!==p.ref.hash)throw Error('GERACAO_NAO_AUTENTICADA');
   const refs=await abrirLinha(crypto,chave,c.cofre,dominioParte(grupo,i),linha);
   if(!Array.isArray(refs)||refs.length!==p.quantidade)throw Error('INDICE_INVALIDO');
   partes.add(p.ref.id);ids.add(p.ref.id);
   for(const valor of refs){const ref=conferir(valor,entidades);if(!ref.entidade)throw Error('INDICE_INVALIDO');if(!consulta||consulta.grupo===grupo&&consulta.entidade===ref.entidade)indice[grupo].push(ref);}
  }}
  if(indice.formato===3&&raiz.grupos.sessoes.length)throw Error('INDICE_INVALIDO');
 }else{
  if(!indice||Object.keys(indice).length!==6||![3,4].includes(indice.formato)||!referenciaValida(indice.fundacao)||GRUPOS.some(k=>!Array.isArray(indice[k])))throw Error('INDICE_INVALIDO');
  conferir(indice.fundacao,new Set());
  for(const grupo of GRUPOS){const entidades=new Set();for(const valor of indice[grupo])conferir(valor,entidades);if(consulta?.grupo===grupo)chaveAusente=indice[grupo].some(ref=>!ref.entidade);}
  if(indice.formato===3&&indice.sessoes.length)throw Error('INDICE_INVALIDO');
 }
 return {indice,raiz,partes,chaveAusente};
}
/** O domínio por posição permite reutilizar segmentos inalterados, vinculados
 * novamente pela raiz cifrada da revisão atual.
 * @param {string} grupo @param {number} pos */
function dominioParte(grupo,pos){return JSON.stringify(['parte-indice-v1',grupo,pos]);}
/** Quantidade máxima de cifras mantidas pela leitura por lote.
 * A validação relacional final ainda precisa do estado decifrado completo. */
const LOTE_ABERTURA=32;
/** @param {Crypto} crypto @param {()=>string} hoje @param {Cabecalho} c
 * @param {string[]} ids @param {string} senha
 * @param {(ids:string[])=>Promise<(Linha|null)[]>} buscar
 * @param {(feito:number,total:number)=>void} progresso @param {Cadastro} [esperado] @returns {Promise<Aberto>} */
async function autenticarLotes(crypto,hoje,c,ids,senha,buscar,progresso,esperado){
 if(!c||Object.keys(c).length!==5||c.formato!==1||!idValido(c.cofre)||!revisaoValida(c.revisao)||!linhaValida(c.indice)||!Array.isArray(ids)||ids.length<1||ids.length>MAX_LINHAS)throw Error('GERACAO_INVALIDA');
 const sal=decodificar(c.sal,16,16);if(!sal)throw Error('GERACAO_INVALIDA');
 const pendentes=new Set(ids),ivs=new Set([c.indice.iv]);
 if(pendentes.size!==ids.length||pendentes.has(c.indice.id)||ids.some(id=>!idValido(id)))throw Error('GERACAO_INVALIDA');
 let tamanho=c.indice.cifra.length,verificadas=0;const chave=await derivar(crypto,senha,sal);
 /** Confere o manifesto, limites e unicidade antes de liberar cada lote.
  * @param {string[]} chaves @returns {Promise<Linha[]>} */
 async function lerLote(chaves){
  const dados=await buscar(chaves);if(!Array.isArray(dados)||dados.length!==chaves.length)throw Error('GERACAO_NAO_AUTENTICADA');
  return dados.map((l,i)=>{if(!linhaValida(l)||l.id!==chaves[i]||!pendentes.delete(l.id)||ivs.has(l.iv))throw Error('GERACAO_INVALIDA');ivs.add(l.iv);tamanho+=l.cifra.length;if(tamanho>Math.ceil(LIMITE/3)*4)throw Error('LIMITE_INCREMENTAL');return l;});
 }
 const {indice,raiz}=await lerIndice(crypto,chave,c,async id=>{const [linha]=await lerLote([id]);verificadas++;return linha;});
 /** @param {Referencia[]} refs @param {string} grupo @returns {Promise<any[]>} */
 async function lerRegistros(refs,grupo){
  const resultado=[];
  // Na pré-publicação, a entrada já foi normalizada e validada integralmente.
  // Compara cada plaintext autenticado com essa entrada, sem materializar uma
  // segunda coleção decifrada. A abertura independente continua validando vínculos.
  const alvo=esperado?(grupo==='fundacao'?[esperado.fundacao]:esperado[/** @type {typeof GRUPOS[number]} */(grupo)]??[]):null;
  if(alvo&&alvo.length!==refs.length)throw Error('DIVERGENCIA_PUBLICACAO');
  for(let pos=0;pos<refs.length;pos+=LOTE_ABERTURA){
   const lote=refs.slice(pos,pos+LOTE_ABERTURA),linhas=await lerLote(lote.map(r=>r.id));
   const valores=await Promise.all(lote.map(async(ref,i)=>{const linha=linhas[i];if(await hashLinha(crypto,linha)!==ref.hash)throw Error('GERACAO_NAO_AUTENTICADA');const valor=await abrirLinha(crypto,chave,c.cofre,grupo,linha);if(ref.entidade&&valor?.id!==ref.entidade)throw Error('INDICE_INVALIDO');return valor;}));
   if(alvo){for(let i=0;i<valores.length;i++)if(JSON.stringify(valores[i])!==JSON.stringify(alvo[pos+i]))throw Error('DIVERGENCIA_PUBLICACAO');}
   else resultado.push(...valores);verificadas+=lote.length;progresso(verificadas,ids.length);
  }return resultado;
 }
 const estado={formato:indice.formato,fundacao:(await lerRegistros([indice.fundacao],'fundacao'))[0],perfis:/** @type {any[]} */([]),avaliacoes:/** @type {any[]} */([]),equipamentos:/** @type {any[]} */([]),sessoes:/** @type {any[]} */([])};
 for(const grupo of GRUPOS)estado[grupo]=await lerRegistros(indice[grupo],grupo);
 if(pendentes.size)throw Error('LINHAS_NAO_REFERENCIADAS');const {sessoes,...base}=estado;
 if(indice.formato===3&&sessoes.length)throw Error('INDICE_INVALIDO');
 if(esperado){if(indice.formato!==esperado.formato)throw Error('DIVERGENCIA_PUBLICACAO');return {estado:esperado,indice,chave,raiz};}
 return {estado:validarCadastro(indice.formato===4?estado:base,hoje(),true),indice,chave,raiz};
}
/** @param {Crypto} crypto @param {()=>string} hoje @param {Geracao} g @param {string} senha
 * @param {(feito:number,total:number)=>void} [progresso] */
async function autenticar(crypto,hoje,g,senha,progresso=()=>{}){
 validarEstrutura(g);const mapa=new Map(g.linhas.map(l=>[l.id,l]));
 return autenticarLotes(crypto,hoje,g.cabecalho,g.linhas.map(l=>l.id),senha,async ids=>ids.map(id=>mapa.get(id)??null),progresso);
}
/** Abre uma geração sem carregar previamente todas as cifras. Nunca entrega
 * estado parcial: a validação relacional e a confirmação do manifesto são obrigatórias.
 * @param {Crypto} crypto @param {()=>string} hoje @param {Cabecalho} c @param {string[]} ids @param {string} senha
 * @param {(ids:string[])=>Promise<(Linha|null)[]>} buscar @param {()=>Promise<void>} confirmar */
async function abrirIncrementalPorLotes(crypto,hoje,c,ids,senha,buscar,confirmar){
 const aberto=await autenticarLotes(crypto,hoje,c,ids,senha,buscar,()=>{});await confirmar();return aberto.estado;
}
/** Prepara somente as linhas alteradas. O índice cifrado referencia também as reutilizadas.
 * @param {Crypto} crypto @param {()=>string} hoje @param {unknown} entrada @param {string} senha @param {Geracao|null} anterior
 * @param {(feito:number,total:number)=>void} [progresso] @param {string|null} [senhaAnterior]
 * @param {(feito:number,total:number)=>void} [verificar] */
async function prepararIncremental(crypto,hoje,entrada,senha,anterior=null,progresso=()=>{},senhaAnterior=null,verificar){
 const rotacao=senhaAnterior!==null;
 if(rotacao&&!anterior)throw Error('ROTACAO_SEM_ORIGEM');
 const estado=validarCadastro(entrada,hoje(),true);let old=anterior?await autenticar(crypto,hoje,anterior,senhaAnterior??senha):null;
 if(old&&old.estado.fundacao.linhagem!==estado.fundacao.linhagem)throw Error('CONFLITO_LINHAGEM');
 // Impede ressuscitar perfis eliminados ou perder reservas permanentes.
 if(old){const a=old.estado.fundacao,b=estado.fundacao,excluidos=new Set(b.excluidos);if(b.revisao<a.revisao||a.excluidos.some(id=>!excluidos.has(id))||Object.entries(a.reservas).some(([id,origem])=>b.reservas[id]!==origem))throw Error('REGRESSAO_FUNDACAO');}
 const sal=anterior&&!rotacao?anterior.cabecalho.sal:codificar(crypto.getRandomValues(new Uint8Array(16))),cofre=anterior&&!rotacao?anterior.cabecalho.cofre:crypto.randomUUID(),revisao=(anterior?.cabecalho.revisao??0)+1;
 if(!revisaoValida(revisao))throw Error('LIMITE_REVISAO');const salt=decodificar(sal,16,16);if(!salt)throw Error('GERACAO_INVALIDA');const chave=old&&!rotacao?old.chave:await derivar(crypto,senha,salt);
 const usados=new Set(anterior?[anterior.cabecalho.indice.iv,...anterior.linhas.map(l=>l.iv)]:[]),mapa=new Map((anterior?.linhas??[]).map(l=>[l.id,l]));
 /** @type {Linha[]} */const linhas=[];let gravadas=0;const total=1+GRUPOS.reduce((n,k)=>n+(estado[k]?.length??0),0);
 /** @param {string} grupo @param {unknown} valor @param {unknown} anteriorValor @param {Referencia|undefined} ref */
 async function registrar(grupo,valor,anteriorValor,ref){let referencia;if(!rotacao&&ref&&JSON.stringify(valor)===JSON.stringify(anteriorValor)){const l=mapa.get(ref.id);if(!l)throw Error('LINHA_AUSENTE');linhas.push(l);referencia=ref;}else{const l=await cifrar(crypto,chave,cofre,grupo,valor,usados);linhas.push(l);gravadas++;referencia={id:l.id,hash:await hashLinha(crypto,l)};}if(grupo!=='fundacao')referencia={...referencia,entidade:(/** @type {{id:string}} */(valor)).id};if(linhas.length%128===0||linhas.length===total)progresso(linhas.length,total);return referencia;}
 const indice=/** @type {Indice} */({formato:estado.formato,fundacao:await registrar('fundacao',estado.fundacao,old?.estado.fundacao,old?.indice.fundacao),perfis:[],avaliacoes:[],equipamentos:[],sessoes:[]});
 for(const grupo of GRUPOS){const anteriores=new Map((old?.estado[grupo]??[]).map((v,i)=>[v.id,{v,ref:old?.indice[grupo][i]}]));const valores=estado[grupo]??[];for(let pos=0;pos<valores.length;pos+=LOTE_ABERTURA){const refs=await Promise.all(valores.slice(pos,pos+LOTE_ABERTURA).map(v=>{const a=anteriores.get(v.id);return registrar(grupo,v,a?.v,a?.ref);}));indice[grupo].push(...refs);}}
 // Os índices pequenos preservam o formato anterior. O tamanho do segmento é
 // limitado pelo número de referências, não pelo limite de cifra de 24 MiB.
 /** @type {Indice|Raiz} */let raiz=indice;
 let partesGravadas=0,partesReutilizadas=0;
 if(total>TAMANHO_PARTE){
  /** @type {Raiz} */const r={formato:'particionado-v1',esquema:indice.formato,fundacao:indice.fundacao,grupos:{perfis:[],avaliacoes:[],equipamentos:[],sessoes:[]}};
  for(const grupo of GRUPOS)for(const {inicio:pos,fim} of intervalosPartes(indice[grupo].length)){
   const i=pos/TAMANHO_PARTE,refs=indice[grupo].slice(pos,fim),anteriorParte=old?.raiz?.grupos[grupo][i];
   if(!rotacao&&anteriorParte&&JSON.stringify(refs)===JSON.stringify(old?.indice[grupo].slice(pos,fim))){
    const l=mapa.get(anteriorParte.ref.id);if(!l)throw Error('LINHA_AUSENTE');linhas.push(l);r.grupos[grupo].push(anteriorParte);partesReutilizadas++;
   }else{const l=await cifrar(crypto,chave,cofre,dominioParte(grupo,i),refs,usados);linhas.push(l);r.grupos[grupo].push({ref:{id:l.id,hash:await hashLinha(crypto,l)},quantidade:refs.length});partesGravadas++;}
  }
  raiz=r;
 }
 const meta={formato: /** @type {const} */(1),cofre,sal,revisao};const cabecalho={...meta,indice:await cifrar(crypto,chave,cofre,dominioIndice(meta),raiz,usados)};
 const geracao={cabecalho,linhas};validarEstrutura(geracao);// Calcula a retenção a partir do mesmo estado anterior já autenticado.
 // Evita decifrar e validar a coleção antiga uma segunda vez no repositório.
 const idsAntigos=new Set(old?.estado.perfis.map(p=>p.id)??[]);
 const apagarHistorico=!!old&&estado.fundacao.excluidos.length>old.estado.fundacao.excluidos.length&&precisaDescartarHistorico(estado.fundacao.excluidos,id=>idsAntigos.has(id));
 // A verificação opcional é usada pelo repositório antes de confirmar a transação.
 // A referência esperada é exclusivamente o estado validado nesta função.
 old=null; // Libera o estado anterior antes de verificar a nova geração.
 if(verificar){const mapaNovo=new Map(linhas.map(l=>[l.id,l]));await autenticarLotes(crypto,hoje,cabecalho,linhas.map(l=>l.id),senha,async ids=>ids.map(id=>mapaNovo.get(id)??null),verificar,estado);}
 return {geracao,gravadas,reutilizadas:total-gravadas,partesGravadas,partesReutilizadas,apagarHistorico};
}
/** @param {Crypto} crypto @param {()=>string} hoje @param {Geracao} g @param {string} senha @param {(feito:number,total:number)=>void} [progresso] */
async function abrirIncremental(crypto,hoje,g,senha,progresso=()=>{}){return (await autenticar(crypto,hoje,g,senha,progresso)).estado;}
/** Consulta pontual: autentica índice e linha solicitada sem decifrar os demais
 * registros. A validação relacional integral permanece a cargo de abrirIncremental.
 * Índices antigos sem chave de entidade usam a leitura integral compatível.
 * @param {Crypto} crypto @param {()=>string} hoje @param {Geracao} g @param {string} senha
 * @param {'perfis'|'avaliacoes'|'equipamentos'|'sessoes'} grupo @param {string} entidade
 */
async function abrirRegistroIncremental(crypto,hoje,g,senha,grupo,entidade){
 if(!GRUPOS.includes(grupo)||!idValido(entidade))throw Error('CONSULTA_INVALIDA');
 validarEstrutura(g);const c=g.cabecalho,sal=decodificar(c.sal,16,16);if(!sal)throw Error('GERACAO_INVALIDA');
 const chave=await derivar(crypto,senha,sal);
 const mapa=new Map(g.linhas.map(l=>[l.id,l]));
 const {indice,partes}=await lerIndice(crypto,chave,c,id=>mapa.get(id));
 for(const id of partes)mapa.delete(id);
 for(const ref of [indice.fundacao,...GRUPOS.flatMap(k=>indice[k])])if(!mapa.delete(ref.id))throw Error('INDICE_INVALIDO');
 if(mapa.size)throw Error('INDICE_INVALIDO');
 if(indice[grupo].some(ref=>!ref.entidade)){
   const estado=await abrirIncremental(crypto,hoje,g,senha);return estado[grupo]?.find(r=>r.id===entidade)??null;
 }
 const ref=indice[grupo].find(r=>r.entidade===entidade);if(!ref)return null;
 const linha=g.linhas.find(l=>l.id===ref.id);
 if(!linha||await hashLinha(crypto,linha)!==ref.hash)throw Error('GERACAO_NAO_AUTENTICADA');
 const registro=await abrirLinha(crypto,chave,c.cofre,grupo,linha);
 if(registro?.id!==entidade)throw Error('INDICE_INVALIDO');
 return registro;
}
/** Lê somente cabeçalho e linha alvo via adaptador. A leitura da linha confirma
 * que o cabeçalho não mudou entre as duas transações IndexedDB.
 * @param {Crypto} crypto @param {Cabecalho} c @param {string} senha
 * @param {'perfis'|'avaliacoes'|'equipamentos'|'sessoes'} grupo @param {string} entidade
 * @param {(id:string,cabecalho:Cabecalho)=>Promise<Linha|null>} lerLinha
 */
async function abrirRegistroPorPartes(crypto,c,senha,grupo,entidade,lerLinha){
 if(!GRUPOS.includes(grupo)||!idValido(entidade)||!c||c.formato!==1||!idValido(c.cofre)||!revisaoValida(c.revisao)||!linhaValida(c.indice))throw Error('CONSULTA_INVALIDA');
 const sal=decodificar(c.sal,16,16);if(!sal)throw Error('GERACAO_INVALIDA');
 const chave=await derivar(crypto,senha,sal),{indice,chaveAusente}=await lerIndice(crypto,chave,c,id=>lerLinha(id,c),{grupo,entidade});
 if(chaveAusente)throw Error('INDICE_SEM_CHAVE');
 const chaves=new Set(indice[grupo].map(ref=>ref.entidade));if(chaves.size!==indice[grupo].length)throw Error('INDICE_INVALIDO');
 const ref=indice[grupo].find(r=>r.entidade===entidade);if(!ref)return null;
 const linha=await lerLinha(ref.id,c);
 if(!linha||linha.id!==ref.id||await hashLinha(crypto,linha)!==ref.hash)throw Error('GERACAO_NAO_AUTENTICADA');
 const registro=await abrirLinha(crypto,chave,c.cofre,grupo,linha);
 if(registro?.id!==entidade)throw Error('INDICE_INVALIDO');return registro;
}
module.exports={abrirIncrementalPorLotes,LOTE_ABERTURA,prepararIncremental,abrirIncremental,abrirRegistroIncremental,abrirRegistroPorPartes,validarEstrutura,MAX_LINHAS,intervalosPartes};
