(()=>{"use strict";const mods={"armazenamento/arquivos-externos.cjs":function(module,exports,require){
// @ts-check
'use strict';
/** @typedef {{name:string,removeEntry?:(nome:string)=>Promise<void>,getFileHandle:(nome:string,opcoes:{create:boolean})=>Promise<{createWritable:()=>Promise<{write:(dados:Blob)=>Promise<void>,close:()=>Promise<void>,abort:()=>Promise<void>}>,getFile:()=>Promise<File>}>}} Pasta */
/** @typedef {'pdf'|'backup'} Categoria */
/** Seleção de diretório somente por gesto explícito. Injeção restrita a testes isolados.
 * @param {()=>(((opcoes:{mode:"readwrite"})=>Promise<Pasta>)|undefined)} [seletorPadrao] */
function criarDestinoExterno(seletorPadrao){
  /** @type {Partial<Record<Categoria,Pasta>>} */ const pastas={};
  const selecoes={pdf:0,backup:0};
  /** @returns {((opcoes:{mode:'readwrite'})=>Promise<Pasta>)|undefined} */
  const seletor=seletorPadrao||(()=>/** @type {Window & {showDirectoryPicker?: (opcoes:{mode:'readwrite'})=>Promise<Pasta>}} */(window).showDirectoryPicker);
  /** @param {Categoria} categoria */
  async function escolher(categoria){
    const selecionar=seletor();if(!selecionar)throw Error('Este navegador não permite escolher pasta. Use o download e mova o arquivo pelo gerenciador.');
    const versao=++selecoes[categoria];
    const pasta=await selecionar.call(typeof window==="undefined"?undefined:window,{mode:'readwrite'});
    if(versao!==selecoes[categoria])throw Error('Seleção de pasta cancelada ou substituída.');
    pastas[categoria]=pasta;return pasta.name;
  }
  /** @param {Categoria} categoria */
  function nome(categoria){return pastas[categoria]?.name||'';}
  /** @param {Categoria} categoria */
  function esquecer(categoria){selecoes[categoria]++;delete pastas[categoria];}
  /** Descarta permissões mantidas na sessão da aplicação ao bloquear o cofre. */
  function limpar(){esquecer('pdf');esquecer('backup');}
  /** Salva em arquivo exclusivo, sem sobrescrever versões; confirma o tamanho após fechar.
   * @param {Categoria} categoria @param {Blob} blob @param {string} original */
  async function salvar(categoria,blob,original){
    const pasta=pastas[categoria];if(!pasta)return null;
    const seguro=original.replace(/[^a-zA-Z0-9_.-]/g,'-'),ponto=seguro.lastIndexOf('.'),nomeArquivo=(ponto<0?seguro:seguro.slice(0,ponto))+'-'+crypto.randomUUID()+(ponto<0?'':seguro.slice(ponto));
    const arquivo=await pasta.getFileHandle(nomeArquivo,{create:true});
    try{
      const escrita=await arquivo.createWritable();
      try{await escrita.write(blob);await escrita.close();}catch(e){try{await escrita.abort();}catch{}throw e;}
      const lido=await arquivo.getFile();
      if(lido.size!==blob.size)throw Error('O tamanho do arquivo salvo não confere.');
      const [esperado,real]=await Promise.all([blob.arrayBuffer(),lido.arrayBuffer()].map(async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',await b))));
      if(!esperado.every((v,i)=>v===real[i]))throw Error('A integridade do arquivo salvo não confere.');
    }catch(e){
      // Remove somente o arquivo recém-criado com UUID exclusivo, quando a API permitir.
      try{await pasta.removeEntry?.(nomeArquivo);}catch{}
      throw e;
    }
    return {pasta:pasta.name,arquivo:nomeArquivo};
  }
  return {escolher,nome,esquecer,limpar,salvar,disponivel:()=>typeof seletor()==='function'};
}
module.exports={criarDestinoExterno};

},
"armazenamento/indexeddb.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {exigir, ErroDominio} = require("nucleo/contratos.cjs");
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

},
"armazenamento/repositorio.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {temForcaInferiorExperimental}=require("sessoes/liberacao.cjs");
const {exigir,idValido,novoId,copiar,objetoDados,idadeEm}=require("nucleo/contratos.cjs");
const {validarDataColeta}=require("nucleo/data-coleta.cjs");
const cofre=require("seguranca/cofre.cjs");
const idb=require("armazenamento/indexeddb.cjs");
const {cadastro}=require("avaliados/cadastro.cjs");
const {sessao}=require("sessoes/contrato.cjs");
const {idadeCompativel,modeloEtario}=require("sessoes/modelos.cjs");
const {equipamento}=require("equipamentos/contrato.cjs");

const {validarProfissional}=require("preferencias/profissional.cjs");
const {compromisso,meta:validarMeta}=require("planejamento/contrato.cjs");
const {treino,reciboImportacao}=require("estatistica/motor.cjs");
const TIPOS=['avaliado','sessao','equipamento','preferencias','compromisso','meta','treino','treino-importacao'];
/** Compara estruturas JSON por valor sem gerar cópias canônicas ou strings gigantes.
 * A ordem de campos de objetos é irrelevante; a ordem de arrays é preservada.
 * @param {any} a @param {any} b @returns {boolean} */
function iguais(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
  if(Array.isArray(a)!==Array.isArray(b))return false;
  if(Array.isArray(a))return a.length===b.length&&a.every((x,i)=>iguais(x,b[i]));
  const chaves=Object.keys(a);
  return chaves.length===Object.keys(b).length&&chaves.every(k=>Object.hasOwn(b,k)&&iguais(a[k],b[k]));
}

/** Compara duas coleções autenticadas por identidade, sem exportar ou ordenar cópias.
 * @param {Map<string,any>} a @param {Map<string,any>} b */
function mapasIguais(a,b){if(a.size!==b.size)return false;for(const [id,item] of a)if(!b.has(id)||!iguais(item,b.get(id)))return false;return true;}
 /** Valida um histórico de edições contínuo a partir da primeira revisão conhecida.
 * Registros legados podem não possuir edições anteriores recuperáveis.
 * @param {any} item */
function historicoEquipamento(item){
  if(item.historico===undefined)return [{rev:item.rev,dados:item.dados}];
  exigir(Array.isArray(item.historico)&&item.historico.length>0&&item.historico.length<=10000,'EQUIPAMENTO','Histórico de instrumento inválido.');
  const h=item.historico;
  for(let i=0;i<h.length;i++){const e=h[i];exigir(e&&Number.isSafeInteger(e.rev)&&e.rev>=1&&(!i||e.rev===h[i-1].rev+1)&&iguais(e.dados,equipamento(e.dados))&&Object.keys(e).length===2,'EQUIPAMENTO','Edição histórica inválida.');}
  exigir(h.at(-1).rev===item.rev&&iguais(h.at(-1).dados,item.dados),'EQUIPAMENTO','Última edição histórica divergente.');
  return h;
}
/** Confere forma, identidades, revisões, referências e reservas permanentes.
 * @param {any[]} itens */
function validarRegistros(itens) {
  exigir(Array.isArray(itens)&&itens.length<=50000,'LIMITE','Quantidade de registros inválida.');
  const mapa=new Map(),identidades=new Set();let preferencias=0;
  for(const item of itens){
    exigir(item&&idValido(item.id)&&TIPOS.includes(item.tipo)&&Number.isSafeInteger(item.rev)&&item.rev>=1&&typeof item.excluido==='boolean','REGISTRO','Registro inválido.');
    exigir(Object.keys(item).every(k=>['id','tipo','rev','excluido','dados','historico'].includes(k)),'REGISTRO','Campo de registro desconhecido.');
    exigir(!item.excluido||(!['sessao','equipamento'].includes(item.tipo)&&item.historico===undefined),'RETENCAO','Reserva de identidade incompatível com o tipo.');
    exigir(!identidades.has(item.id),'IDENTIDADE','Identificador duplicado.');identidades.add(item.id);
    exigir(item.excluido?item.dados===null:objetoDados(item.dados),'REGISTRO','Conteúdo inválido.');
    if(!item.excluido){
      if(item.tipo==='avaliado') exigir(iguais(cadastro(item.dados),item.dados),'REGISTRO','Cadastro não canônico.');
      if(item.tipo==='sessao'){const s=sessao(item.dados);exigir(iguais(s,item.dados),'REGISTRO','Sessão não canônica.');for(const id of [...Object.values(s.testeIds),...(s.muscular??[]).flatMap(t=>[t.id,...t.tentativas.map(a=>a.id)])]){exigir(!identidades.has(id),'IDENTIDADE','Identidade de teste duplicada.');identidades.add(id);}}
      if(item.tipo==='equipamento'){exigir(iguais(equipamento(item.dados),item.dados),'REGISTRO','Equipamento não canônico.');historicoEquipamento(item);}else exigir(item.historico===undefined,'REGISTRO','Histórico em tipo incompatível.');
      if(item.tipo==='compromisso')exigir(iguais(compromisso(item.dados),item.dados),'REGISTRO','Compromisso não canônico.');
      if(item.tipo==='treino')exigir(iguais(treino(item.dados),item.dados),'REGISTRO','Treino não canônico.');
      if(item.tipo==='treino-importacao')exigir(iguais(reciboImportacao(item.dados),item.dados),'REGISTRO','Recibo não canônico.');
      if(item.tipo==='meta')exigir(iguais(validarMeta(item.dados),item.dados),'REGISTRO','Meta não canônica.');
      if(item.tipo==='preferencias'){preferencias++;validarProfissional(item.dados);exigir(preferencias===1,'CONFLITO','Há mais de uma configuração profissional.');}
    }
    mapa.set(item.id,item);
  }
  // Indexa edições uma vez, incluindo evidências de snapshots anteriores à migração.
  const edicoes=new Map(),instrumentos=new Map();
  for(const item of itens)if(item.tipo==='equipamento'&&!item.excluido){
    instrumentos.set(item.id,item);
    for(const e of historicoEquipamento(item))edicoes.set(item.id+':'+e.rev,e.dados);
  }
  /** Confere cada snapshot, inclusive consistência das revisões legadas entre sessões.
   * @param {string} id @param {any} snapshot */
  function conferirEquipamento(id,snapshot){
    const eq=instrumentos.get(id);
    exigir(eq&&snapshot&&Number.isSafeInteger(snapshot.rev)&&snapshot.rev>=1&&snapshot.rev<=eq.rev,'VINCULO','Equipamento inexistente ou revisão inválida.');
    const {rev,...dados}=snapshot,k=id+':'+rev,referencia=edicoes.get(k);
    if(referencia)exigir(iguais(dados,referencia),'VINCULO','Edição de equipamento divergente.');
    else edicoes.set(k,dados); // evidência histórica, não cria edição inexistente.
  }
  for(const item of itens){
    if(item.excluido||item.tipo!=='sessao')continue;
    const pessoa=mapa.get(item.dados.avaliadoId);
    exigir(pessoa&&pessoa.tipo==='avaliado'&&!pessoa.excluido,'VINCULO','Sessão com avaliado inexistente.');
    exigir(item.dados.data>=pessoa.dados.nascimento,'VINCULO','Avaliação anterior ao nascimento.');
    if(item.dados.equipamentoId)conferirEquipamento(item.dados.equipamentoId,item.dados.equipamento);
    for(const t of item.dados.muscular??[])if(t.equipamentoId)conferirEquipamento(t.equipamentoId,t.equipamento);
  }
  // Planejamento tem seu próprio UUID e não modifica sessões concluídas.
  for(const item of itens)if(!item.excluido&&['compromisso','meta','treino','treino-importacao'].includes(item.tipo)){
    const p=mapa.get(item.dados.avaliadoId);exigir(p&&p.tipo==='avaliado'&&!p.excluido,'VINCULO','Registro com avaliado inexistente.');
    if(item.tipo==='treino-importacao')for(const x of item.dados.itens){const t=mapa.get(x.id);exigir(t&&t.tipo==='treino'&&t.rev>=x.rev&&(t.excluido||t.dados.avaliadoId===p.id),'VINCULO','Recibo de importação incoerente.');}
    if(item.tipo==='treino')exigir(!p.dados.nascimento||item.dados.data>=p.dados.nascimento,'DATA','Treino anterior ao nascimento.');
  }
  const filhos=new Map(),visitados=new Set();
  for(const item of itens){
    if(item.excluido||item.tipo!=='sessao'||!item.dados.revisaoDe)continue;
    const pai=mapa.get(item.dados.revisaoDe);
    exigir(pai&&pai.tipo==='sessao'&&!pai.excluido&&pai.id!==item.id&&pai.dados.avaliadoId===item.dados.avaliadoId&&['concluida','anulada'].includes(pai.dados.estado),'REVISAO','Sessão de origem incompatível.');
    // Descartes preservam a identidade histórica sem ocupar a vaga de revisão ativa.
    if(item.dados.estado==='descartada')continue;
    exigir(!filhos.has(pai.id),'REVISAO','A sessão já possui uma revisão.');
    filhos.set(pai.id,item.id);
  }
  // Percorre cada cadeia uma única vez e rejeita ciclos de revisão.
  for(const id of filhos.keys()){
    if(visitados.has(id))continue;
    const caminho=new Set();let atual=id;
    while(filhos.has(atual)&&!visitados.has(atual)){
      exigir(!caminho.has(atual),'REVISAO','Ciclo de revisões inválido.');caminho.add(atual);atual=filhos.get(atual);
    }
    for(const x of caminho)visitados.add(x);
  }
  return mapa;
}
/** Simula uma restauração sem sobrescrever qualquer identidade existente.
 * Registros idênticos são ignorados; divergências, inclusive tombstones, bloqueiam a operação.
 * @param {unknown[]} atuais @param {unknown[]} recebidos */
function simularRestauracao(atuais,recebidos){
  const base=validarRegistros(atuais),entrada=validarRegistros(recebidos),novos=[],conflitos=[];
  let iguaisTotal=0;
  for(const [id,item] of entrada){
    const anterior=base.get(id);
    if(!anterior){novos.push(item);base.set(id,item);}
    else if(iguais(anterior,item))iguaisTotal++;
    else conflitos.push(id);
  }
  if(!conflitos.length)validarRegistros([...base.values()]);
  return {novos:copiar(novos),conflitos,iguais:iguaisTotal,total:base.size};
}
/** Verifica segmentos cifrados e autentica manifesto de IDs exatos.
 * @param {CryptoKey} chave @param {any[]} segmentos @param {any} meta */
async function decodificar(chave,segmentos,meta){
  exigir(meta&&Number.isSafeInteger(meta.revisao)&&meta.revisao>=0&&meta.revisao<Number.MAX_SAFE_INTEGER,'INTEGRIDADE','Revisão do cofre inválida.');
  exigir(Array.isArray(segmentos)&&segmentos.length<=50000,'LIMITE','Quantidade de segmentos inválida.');
  const manifesto=await cofre.abrir(chave,meta.manifesto,'manifesto:'+meta.revisao);
  exigir(manifesto&&Array.isArray(manifesto.ids)&&manifesto.ids.length===segmentos.length,'INTEGRIDADE','Registro ausente.');
  exigir(Array.isArray(manifesto.revisoes)&&manifesto.revisoes.length===segmentos.length,'INTEGRIDADE','Manifesto incompleto.');
  const ids=new Set(segmentos.map(x=>x.id));
  exigir(ids.size===segmentos.length&&manifesto.ids.every((/** @type {string} */ id,/** @type {number} */ i)=>idValido(id)&&ids.has(id)&&(i===0||manifesto.ids[i-1]<id)),'INTEGRIDADE','Segmentos divergentes.');
  const itens=[];
  for(let i=0;i<segmentos.length;i+=64){
    const lote=await Promise.all(segmentos.slice(i,i+64).map(async s=>{
      const registro=await cofre.abrir(chave,s.envelope,'registro:'+s.id);
      exigir(registro.id===s.id,'INTEGRIDADE','Identidade divergente.');
      return registro;
    }));
    itens.push(...lote);
  }
  const mapa=validarRegistros(itens);
  exigir(manifesto.revisoes.every((/** @type {any} */ par,/** @type {number} */ i)=>Array.isArray(par)&&par.length===2&&par[0]===manifesto.ids[i]&&mapa.get(par[0])?.rev===par[1]),'INTEGRIDADE','Versão de segmento divergente.');return mapa;
}

/** Repositório com cofre, revisão global, reserva de IDs e escrita atômica. */
class Repositorio {
  /** @param {IDBDatabase} db */
  constructor(db,io=idb){
    this.db=db;this.io=io;
    /** @type {CryptoKey|null} */ this.chave=null;
    /** @type {any} */ this.meta=null;
    /** @type {Map<string,any>} */ this.itens=new Map();
    this.ocupado=false;
    /** @type {string|null} */ this.avisoBackup=null;
  }
  /** Indica se a instalação possui cofre. */
  async existe(){return Boolean(this.io.lerMeta?await this.io.lerMeta(this.db):(await this.io.ler(this.db)).meta);}
  /** Inicializa ou desbloqueia um cofre, sem persistir senha.
   * @param {string} senha */
  async desbloquear(senha){
    exigir(!this.ocupado&&!this.chave,'OCUPADO','Aguarde ou bloqueie o cofre antes de reabrir.');this.ocupado=true;
    try{
    const {meta,registros}=await this.io.ler(this.db);
    const sal=meta?.sal??cofre.novoSal(), chave=await cofre.derivar(senha,sal);
    if(meta){
      this.itens=await decodificar(chave,registros,meta);this.meta=meta;
    }else{
      exigir(registros.length===0,'INTEGRIDADE','Armazenamento inconsistente.');
      const novo={sal,revisao:0,manifesto:await cofre.cifrar(chave,{ids:[],revisoes:[]},'manifesto:0')};
      await this.io.gravar(this.db,null,novo,[]);this.itens=new Map();this.meta=novo;
    }
    this.chave=chave;
    }finally{this.ocupado=false;}
  }
  /** Abre diretamente com chave AES local não exportável. Em cofres antigos, exige
   * a senha uma única vez para autenticar todos os registros e preservar snapshots.
   * A chave gravada no IndexedDB não protege contra quem já acessa o perfil do navegador.
   * @param {string} [senhaLegada] @returns {Promise<'aberto'|'senha-legada'>} */
  async abrirLocal(senhaLegada){
    exigir(!this.ocupado&&!this.chave,'OCUPADO','Aguarde a abertura do armazenamento.');this.ocupado=true;
    try{
      const {meta,registros}=await this.io.ler(this.db);
      if(!meta){
        exigir(registros.length===0,'INTEGRIDADE','Armazenamento inconsistente.');
        const chave=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
        const novo={sal:cofre.novoSal(),revisao:0,modoEntrada:'local',chaveLocal:chave,manifesto:await cofre.cifrar(chave,{ids:[],revisoes:[]},'manifesto:0')};
        try{await this.io.gravar(this.db,null,novo,[]);}
        catch(e){
          // Duas abas podem inicializar simultaneamente. Somente a vencedora grava;
          // a perdedora reabre o cofre persistido, sem sobrescrevê-lo.
          if(!(e&&typeof e==='object'&&'codigo' in e&&e.codigo==='CONFLITO'))throw e;
          this.ocupado=false;return await this.abrirLocal(senhaLegada);
        }
        this.chave=chave;this.meta=novo;this.itens=new Map();return 'aberto';
      }
      if(meta.modoEntrada==='local'){
        const chave=meta.chaveLocal;
        exigir(chave&&chave.type==='secret'&&chave.algorithm?.name==='AES-GCM'&&chave.algorithm?.length===256&&!chave.extractable&&chave.usages.includes('encrypt')&&chave.usages.includes('decrypt'),'INTEGRIDADE','Chave local indisponível. Não apague o banco; recupere uma cópia externa.');
        const itens=await decodificar(chave,registros,meta);
        this.itens=itens;this.meta=meta;this.chave=chave;return 'aberto';
      }
      exigir(meta.modoEntrada===undefined&&meta.chaveLocal===undefined,'INTEGRIDADE','Formato de entrada desconhecido.');
      if(senhaLegada===undefined)return 'senha-legada';
      const chave=await cofre.derivar(senhaLegada,meta.sal),itens=await decodificar(chave,registros,meta),revisao=meta.revisao+1;
      const novo={...meta,modoEntrada:'local',chaveLocal:chave,revisao,manifesto:await cofre.cifrar(chave,{ids:[...itens.keys()].sort(),revisoes:[...itens.values()].map(x=>[x.id,x.rev]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)},'manifesto:'+revisao)};
      // CAS impede migração sobre alterações de uma aba antiga. Os envelopes e snapshots
      // mantêm a chave que já os autenticava; somente o manifesto recebe a nova revisão.
      await this.io.gravar(this.db,meta.revisao,novo,[]);
      this.itens=itens;this.meta=novo;this.chave=chave;return 'aberto';
    }finally{this.ocupado=false;}
  }
  /** Reduz a exposição em memória; não promete eliminação física pelo JS. */
  bloquear(){exigir(!this.ocupado,'OCUPADO','Aguarde a gravação antes de bloquear.');this.chave=null;this.meta=null;this.avisoBackup=null;this.itens.clear();}
  /** @returns {CryptoKey} */
  chaveAtiva(){exigir(this.chave,'BLOQUEADO','Desbloqueie o cofre.');return this.chave;}
  /** Lista cópias dos registros, nunca referências mutáveis.
   * @param {string} [tipo] */
  listar(tipo){this.chaveAtiva();return [...this.itens.values()].filter(x=>!x.excluido&&(!tipo||x.tipo===tipo)).map(copiar);}
  /** Copia somente avaliações do UUID solicitado; não expõe objetos internos.
   * @param {string|null} avaliadoId */
  listarSessoes(avaliadoId){this.chaveAtiva();return [...this.itens.values()].filter(x=>!x.excluido&&x.tipo==='sessao'&&x.dados.avaliadoId===avaliadoId).map(copiar);}
  /** Projeção leve para contagens e datas; não copia resultados, notas ou medições. */
  resumoSessoes(){this.chaveAtiva();return [...this.itens.values()].filter(x=>!x.excluido&&x.tipo==='sessao').map(x=>({id:x.id,excluido:false,dados:{avaliadoId:x.dados.avaliadoId,data:x.dados.data,estado:x.dados.estado,revisaoDe:x.dados.revisaoDe,modelo:x.dados.modelo,forcaInferiorExperimental:temForcaInferiorExperimental(x.dados)}}));}
  /** @param {string|null} id */
  obter(id){this.chaveAtiva();const r=id?this.itens.get(id):null;return r&&!r.excluido?copiar(r):null;}
  /** Gera identidade sem colidir nem reutilizar tombstones. */
  gerarId(){for(let i=0;i<16;i++){const id=novoId();if(!this.itens.has(id))return id;}throw new Error('Falha na geração de identidade.');}
  /** Aplica inclusão, alteração ou exclusão com revisão de registro.
   * @param {{id:string,tipo:string,rev:number,dados:any,excluido?:boolean}[]} mudancas */
  async salvar(mudancas){
    const chave=this.chaveAtiva();exigir(!this.ocupado,'OCUPADO','Aguarde a gravação anterior.');this.ocupado=true;
    try{
      // Congela a entrada antes da primeira espera criptográfica, evitando mutação concorrente do chamador.
      mudancas=copiar(mudancas);
      exigir(Array.isArray(mudancas)&&mudancas.length>0,'REGISTRO','Nenhuma alteração informada.');
      const candidato=new Map(this.itens), segmentos=[], revisao=this.meta.revisao+1, usados=new Set();
      for(const m of mudancas){
        const anterior=candidato.get(m.id);
        exigir(!usados.has(m.id),'IDENTIDADE','Mudança repetida.');usados.add(m.id);
        exigir((!anterior&&m.rev===0&&!m.excluido)||(anterior&&!anterior.excluido&&anterior.rev===m.rev&&anterior.tipo===m.tipo),'CONFLITO','Registro alterado ou identidade reservada.');
        // Novas gravações não podem criar avaliações futuras; anulação/descartes legados continuam possíveis.
        if(m.tipo==='treino-importacao')exigir(anterior&&m.excluido,'RETENCAO','Recibo imutável.');
        if(m.tipo==='sessao'&&['rascunho','concluida'].includes(m.dados?.estado))validarDataColeta(m.dados.data);
        if(!anterior&&m.tipo==='sessao')exigir(m.dados.estado!=='descartada','RETENCAO','Descartar exige um rascunho registrado.');
        if(anterior?.tipo==='avaliado'&&m.excluido)exigir(anterior.dados.arquivado===true,'RETENCAO','Arquive o cadastro antes da exclusão.');
        if(['compromisso','meta','treino'].includes(m.tipo)&&!m.excluido){
          if(anterior)exigir(m.dados.avaliadoId===anterior.dados.avaliadoId,'IDENTIDADE','O avaliado do planejamento não pode ser trocado.');
          const p=candidato.get(m.dados.avaliadoId);exigir(p&&p.tipo==='avaliado'&&!p.excluido&&(anterior||!p.dados.arquivado),'VINCULO','Selecione um avaliado ativo.');
          if(m.tipo==='treino'){validarDataColeta(m.dados.data);exigir(!p.dados.nascimento||m.dados.data>=p.dados.nascimento,'DATA','Treino anterior ao nascimento.');}
        }
        if(anterior?.tipo==='sessao'){
          exigir(!m.excluido,'RETENCAO','Sessões devem ser anuladas, não excluídas.');
          exigir(m.dados.avaliadoId===anterior.dados.avaliadoId,'IDENTIDADE','A pessoa da sessão não pode ser trocada.');
          exigir(m.dados.revisaoDe===anterior.dados.revisaoDe,'REVISAO','A revisão de origem não pode mudar.');
          for(const [id,uuid] of Object.entries(anterior.dados.testeIds||{}))exigir(m.dados.testeIds?.[id]===uuid,'IDENTIDADE','Identidade de teste não pode ser alterada.');
          for(const teste of anterior.dados.muscular??[]){
            const atual=(m.dados.muscular??[]).find((/** @type {any} */ t)=>t.id===teste.id);
            exigir(atual&&atual.lado===teste.lado&&atual.tipo===teste.tipo&&(anterior.dados.estado==='rascunho'||atual.protocolo===teste.protocolo),'IDENTIDADE','Teste muscular não pode ser removido nem trocar de lado.');
            for(const tentativa of teste.tentativas)exigir(atual.tentativas.some((/** @type {any} */ a)=>a.id===tentativa.id),'IDENTIDADE','Tentativa existente não pode ser removida.');
          }
          exigir((anterior.dados.estado==='rascunho'&&(['rascunho','concluida'].includes(m.dados.estado)||(m.dados.estado==='descartada'&&iguais({...m.dados,estado:'rascunho'},anterior.dados))))||(anterior.dados.estado==='concluida'&&m.dados.estado==='anulada'&&iguais({...m.dados,estado:'concluida'},anterior.dados)),'RETENCAO','Avaliação concluída é imutável, salvo anulação.');
        }
        exigir(m.tipo!=='equipamento'||!m.excluido,'RETENCAO','Equipamentos não podem ser apagados; preserve as edições.');
        const item={id:m.id,tipo:m.tipo,rev:m.rev+1,excluido:!!m.excluido,dados:m.excluido?null:copiar(m.dados),...(m.tipo==='equipamento'?{historico:[...(anterior?historicoEquipamento(anterior):[]),{rev:m.rev+1,dados:copiar(m.dados)}]}:{})};
        candidato.set(item.id,item);
        segmentos.push({id:item.id,envelope:await cofre.cifrar(chave,item,'registro:'+item.id)});
      }
      // O arquivamento conserva rascunhos e histórico, mas impede novas gravações de coleta.
      // Confere o estado final do lote para não depender da ordem das alterações.
      for(const m of mudancas)if(m.tipo==='sessao'&&['rascunho','concluida'].includes(m.dados?.estado)){
        const p=candidato.get(m.dados.avaliadoId);
        exigir(p&&p.tipo==='avaliado'&&!p.excluido&&!p.dados.arquivado,'VINCULO','Reative o avaliado antes de salvar ou concluir a avaliação.');
        if(p.dados.nascimento&&modeloEtario(m.dados.modelo))exigir(idadeCompativel(m.dados.modelo,idadeEm(p.dados.nascimento,m.dados.data)),'MODELO','Tipo de avaliação incompatível com a idade.');
      }
      validarRegistros([...candidato.values()]);
      // Comparador explícito evita alocação de strings intermediárias ao ordenar lotes extensos.
      /** @type {any} */ const meta={...this.meta,revisao,manifesto:await cofre.cifrar(chave,{ids:[...candidato.keys()].sort(),revisoes:[...candidato.values()].map(x=>[x.id,x.rev]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)},'manifesto:'+revisao)};
      await this.io.gravar(this.db,this.meta.revisao,meta,segmentos);
      this.itens=candidato;this.meta=meta;
      await this.snapshotAutomatico().catch(()=>{this.avisoBackup='Não foi possível criar o snapshot automático. Exporte uma cópia externa.';});
    }finally{this.ocupado=false;}
  }
  /** Atualiza o mapa autenticado sem recarregar a página ou perder o formulário em edição.
   * Não altera as revisões capturadas pelo formulário: uma edição concorrente do mesmo registro continua bloqueada. */
  async atualizarLeitura(){
    const chave=this.chaveAtiva();exigir(!this.ocupado,'OCUPADO','Aguarde a operação atual.');this.ocupado=true;
    try{const {meta,registros}=await this.io.ler(this.db);const itens=await decodificar(chave,registros,meta);this.itens=itens;this.meta=meta;}finally{this.ocupado=false;}
  }
  /** Cria uma cópia local cifrada diária, sem comprometer a gravação principal. */
  async snapshotAutomatico(){
    if(!this.io.snapshots||!this.io.gravarSnapshot)return;
    const dia=new Date().toISOString().slice(0,10),lista=this.io.chavesSnapshots?await this.io.chavesSnapshots(this.db):(await this.io.snapshots(this.db)).map(x=>x.dia);
    if(lista.includes(dia))return;
    const registro={dia,envelope:await cofre.cifrar(this.chaveAtiva(),{registros:this.exportar()},'snapshot:'+dia)};
    await this.io.gravarSnapshot(this.db,registro);this.avisoBackup=null;
  }
  /** Cópia cifrada apenas dos registros de treinamento e respectivos vínculos. */
  async snapshotTreino(){
    const chave=this.chaveAtiva();exigir(!this.ocupado,'OCUPADO','Aguarde a gravação anterior.');
    exigir(this.io.gravarSnapshotTreino,'BACKUP','Cópias de treinamento indisponíveis.');
    const dia='treino-'+new Date().toISOString()+'-'+novoId(),todos=this.exportar(),ids=new Set(todos.filter(x=>x.tipo==='treino'&&!x.excluido).map(x=>x.dados.avaliadoId)),registros=todos.filter(x=>x.tipo==='treino'&&!x.excluido||x.tipo==='avaliado'&&ids.has(x.id));
    validarRegistros(registros);
    await this.io.gravarSnapshotTreino(this.db,{dia,envelope:await cofre.cifrar(chave,{registros},'snapshot:'+dia)});
    return dia;
  }
  /** @returns {Promise<string[]>} */
  async diasSnapshot(){this.chaveAtiva();return (this.io.chavesSnapshots?await this.io.chavesSnapshots(this.db):(await this.io.snapshots(this.db)).map(x=>x.dia)).sort().reverse();}
  /** Autentica e valida snapshot antes de permitir exportação externa.
   * @param {string} dia */
  async abrirSnapshot(dia){
    const chave=this.chaveAtiva(),item=this.io.lerSnapshot?await this.io.lerSnapshot(this.db,dia):(await this.io.snapshots(this.db)).find(x=>x.dia===dia);
    exigir(item,'BACKUP','Snapshot não localizado.');
    const dados=await cofre.abrir(chave,item.envelope,'snapshot:'+dia);validarRegistros(dados.registros);return dados.registros;
  }
  /** Confere cofre físico, manifesto e conteúdo sem expor registros ao diagnóstico. */
  async verificarIntegridade(){
    exigir(!this.ocupado,'OCUPADO','Aguarde a gravação em curso.');
    const chave=this.chaveAtiva();this.ocupado=true;
    try{
    const leitura=await this.io.ler(this.db);
    exigir(leitura.meta?.revisao===this.meta.revisao,'CONFLITO','Outra aba alterou o cofre. Reabra antes de verificar.');
    const itens=await decodificar(chave,leitura.registros,leitura.meta);
    exigir(mapasIguais(itens,this.itens),'INTEGRIDADE','Conteúdo armazenado diverge da memória.');
    return {estado:'PASS',nome:'Integridade do cofre e manifesto autenticados'};
    }finally{this.ocupado=false;}
  }
  /** Exporta uma visão consistente de todos os segmentos, inclusive reservas. */
  exportar(){this.chaveAtiva();return [...this.itens.values()].map(copiar);}
  /** Apresenta a simulação antes de gravar, sem expor conteúdo do cofre.
   * @param {unknown[]} itens */
  simularRestauracao(itens){
    const r=simularRestauracao(this.exportar(),itens);
    return {novos:r.novos.length,iguais:r.iguais,conflitos:r.conflitos.length,total:r.total};
  }
  /** Mescla somente identidades ausentes, preservando uma cópia cifrada anterior.
   * Revalida o plano dentro da operação e usa CAS para impedir concorrência.
   * @param {unknown[]} itens @param {()=>boolean} [cancelar] */
  async restaurar(itens,cancelar=()=>false){
    const chave=this.chaveAtiva();exigir(!this.ocupado,'OCUPADO','Aguarde a gravação anterior.');this.ocupado=true;
    try{
      const anteriores=this.exportar(), plano=simularRestauracao(anteriores,itens);
      exigir(plano.conflitos.length===0,'CONFLITO','Há registros divergentes. Nenhum dado foi alterado.');
      if(!plano.novos.length)return {novos:0,iguais:plano.iguais};
      const novosIds=new Set(plano.novos.map(x=>x.id));
      for(const x of plano.novos)if(x.tipo==='treino-importacao'&&!x.excluido)exigir(x.dados.itens.every((/** @type {any} */ t)=>novosIds.has(t.id)),'CONFLITO','Recibo não pode atribuir registros preexistentes a uma importação.');
      const mapa=validarRegistros([...anteriores,...plano.novos]),segmentos=[];
      for(let i=0;i<plano.novos.length;i+=64){
        exigir(!cancelar(),'CANCELADO','Restauração cancelada antes do commit.');
        segmentos.push(...await Promise.all(plano.novos.slice(i,i+64).map(async item=>({id:item.id,envelope:await cofre.cifrar(chave,item,'registro:'+item.id)}))));
      }
      const revisao=this.meta.revisao+1;
      /** @type {any} */ const meta={...this.meta,revisao,manifesto:await cofre.cifrar(chave,{ids:[...mapa.keys()].sort(),revisoes:[...mapa.values()].map(x=>[x.id,x.rev]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)},'manifesto:'+revisao)};
      const dia=new Date().toISOString()+'-pre-restauro-'+novoId();
      const preservado=anteriores.length?{dia,envelope:await cofre.cifrar(chave,{registros:anteriores},'snapshot:'+dia)}:null;
      exigir(!cancelar(),'CANCELADO','Restauração cancelada antes do commit.');
      await this.io.gravar(this.db,this.meta.revisao,meta,segmentos,false,preservado);
      // Confere o que realmente foi gravado; falha posterior não é anunciada como sucesso.
      try{
      const leitura=await this.io.ler(this.db);
      exigir(leitura.meta?.revisao===revisao,'CONFLITO','O banco mudou após a restauração. Reabra o cofre e confira.');
      const conferidos=await decodificar(chave,leitura.registros,leitura.meta);
      exigir(mapasIguais(conferidos,mapa),'INTEGRIDADE','A restauração exige conferência.');
      this.itens=conferidos;this.meta=leitura.meta;
      }catch(e){this.chave=null;this.meta=null;this.avisoBackup=null;this.itens.clear();throw e;}
      return {novos:plano.novos.length,iguais:plano.iguais};
    }finally{this.ocupado=false;}
  }
}
module.exports={Repositorio,validarRegistros,simularRestauracao,historicoEquipamento};

},
"avaliados/cadastro.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {texto,dataCivil,exigir,objetoDados}=require("nucleo/contratos.cjs");

/** Normaliza os dados mínimos do cadastro; nomes não são chaves.
 * @param {unknown} entrada */
function cadastro(entrada){
  exigir(objetoDados(entrada),'REGISTRO','Dados inválidos.');
  exigir(typeof entrada.nome==='string'&&entrada.nome.trim().length>0,'TEXTO','Informe o nome do avaliado.');
  exigir(entrada.nome.trim().length<=140,'TEXTO','Use até 140 caracteres no nome.');
  const nome=texto(entrada.nome,140,true), provisorio=entrada.provisorio===true;
  exigir(!provisorio||entrada.nascimento==='' ,'DATA','Cadastro provisório não registra nascimento fictício.');
  const nascimento=provisorio?'':dataCivil(entrada.nascimento);
  exigir(nascimento<=new Date().toISOString().slice(0,10),'DATA','Nascimento não pode ser futuro.');
  const categoria=entrada.categoria||'nao-informada';
  exigir(typeof categoria==='string'&&['feminina','masculina','nao-informada'].includes(categoria),'CATEGORIA','Categoria inválida.');
  return {nome,nascimento,categoria,observacoes:texto(entrada.observacoes??'',2000),arquivado:entrada.arquivado===true,...(provisorio?{provisorio:true}:{})};
}
module.exports={cadastro};

},
"avaliados/resumo-perfil.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {sessoesAtivas}=require("longitudinal/motor.cjs");

/**
 * Resume apenas as sessões da pessoa selecionada, sem modificar a lista original.
 * Sessões anuladas, descartadas e substituídas não contam como última avaliação.
 * @template {{id:string,excluido:boolean,dados:{avaliadoId:string,data:string,estado:string,revisaoDe?:string|null}}} T
 * @param {T[]} sessoes @param {string} avaliadoId
 */
function resumirPerfil(sessoes,avaliadoId){
  const historico=sessoes.filter(s=>!s.excluido&&s.dados.avaliadoId===avaliadoId)
    .sort((a,b)=>b.dados.data.localeCompare(a.dados.data)||a.id.localeCompare(b.id));
  const rascunhos=historico.filter(s=>s.dados.estado==='rascunho');
  const concluidas=sessoesAtivas(historico);
  const ultima=concluidas[0]||null;
  // UUID não representa hora da coleta. Preserva a data mais recente sem
  // afirmar qual foi a última das sessões concluídas no mesmo dia.
  const naUltimaData=ultima?concluidas.filter(s=>s.dados.data===ultima.dados.data):[];
  return {historico,rascunhos,ultima,naUltimaData};
}

/** Mantém o nome apresentado dos tipos de avaliação em uma única tabela. @param {string} tipo */
const {rotuloModelo}=require("sessoes/modelos.cjs");
module.exports={resumirPerfil,rotuloModelo};


},
"backup/arquivo.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {exigir,objetoDados}=require("nucleo/contratos.cjs");
const {novoSal,derivar,cifrar,abrir}=require("seguranca/cofre.cjs");
const {validarRegistros}=require("armazenamento/repositorio.cjs");
const FORMATO='evoluforce-2-backup',VERSAO=1,LIMITE=50000000;
/** Exporta pacote autenticado com sal e senha próprios do backup.
 * @param {unknown[]} registros @param {string} senha */
async function exportar(registros,senha){
  const copia=structuredClone(registros);validarRegistros(copia);const sal=novoSal(),chave=await derivar(senha,sal);
  const conteudo=JSON.stringify({formato:FORMATO,versao:VERSAO,sal,envelope:await cifrar(chave,{registros:copia},FORMATO+':'+VERSAO)});
  exigir(conteudo.length<=LIMITE,'LIMITE','O backup completo excede o limite de restauração. Nenhum arquivo foi gerado.');
  return conteudo;
}
/** Verifica formato, tamanho, autenticação e esquema antes de restaurar.
 * @param {string} conteudo @param {string} senha */
async function importar(conteudo,senha){
  exigir(typeof conteudo==='string'&&conteudo.length<=LIMITE,'LIMITE','Arquivo de backup excede o limite.');
  let arquivo;try{arquivo=JSON.parse(conteudo);}catch{throw new Error('Arquivo de backup inválido.');}
  exigir(objetoDados(arquivo)&&arquivo.formato===FORMATO&&arquivo.versao===VERSAO&&Object.keys(arquivo).length===4&&Object.hasOwn(arquivo,'sal')&&Object.hasOwn(arquivo,'envelope'),'FORMATO','Formato ou versão de backup incompatível.');
  exigir(typeof arquivo.sal==='string'&&objetoDados(arquivo.envelope),'FORMATO','Envelope de backup inválido.');
  const chave=await derivar(senha,arquivo.sal),dados=await abrir(chave,/** @type {{v:number,iv:string,cifra:string}} */(arquivo.envelope),FORMATO+':'+VERSAO);
  exigir(dados&&Object.keys(dados).length===1&&Object.hasOwn(dados,'registros'),'FORMATO','Conteúdo de backup incompatível.');
  validarRegistros(dados.registros);return dados.registros;
}
/** Autentica e valida a cópia sem gravar ou entregar os dados pessoais ao chamador.
 * @param {string} conteudo @param {string} senha */
async function verificar(conteudo,senha){const registros=await importar(conteudo,senha);return {registros:registros.length};}
module.exports={exportar,importar,verificar};

},
"cientifico/motor.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {exigir}=require("nucleo/contratos.cjs");
/** Calcula estimativa de VO₂máx para Cooper 12 min, não medição direta.
 * Equação publicada em https://pmc.ncbi.nlm.nih.gov/articles/PMC9515446/
 * Não extrapola para valor não positivo e não classifica aptidão.
 * @param {number|null} metros */
function vo2Cooper(metros){
  if(metros===null||!Number.isFinite(metros)||metros<0)return null;
  const v=22.351*(metros/1000)-11.288;
  return v>0?{valor:v,unidade:'mL/kg/min',metodo:'Cooper-22.351-v1',estimativa:true}:null;
}
/** Média somente de valores presentes e finitos.
 * @param {(number|null)[]} valores */
function media(valores){const v=valores.filter(/** @returns {x is number} */ x=>typeof x==='number'&&Number.isFinite(x));return v.length?v.reduce((s,x)=>s+Number(x),0)/v.length:null;}
/** Velocidade média sem divisão por zero.
 * @param {number} distancia @param {number} tempo */
function velocidade(distancia,tempo){exigir(Number.isFinite(distancia)&&distancia>=0&&Number.isFinite(tempo)&&tempo>0,'MEDIDA','Distância ou tempo inválido.');return distancia/tempo;}
module.exports={vo2Cooper,media,velocidade};

},
"cientifico/referencias.cjs":function(module,exports,require){
// @ts-check
'use strict';
/** Referências bibliográficas, sem redistribuir tabelas adicionais nem anunciar validação clínica. */
const REFERENCIAS=Object.freeze([
 {id:'sft',nome:'Senior Fitness Test',fonte:'Jones e Rikli (2002), The Journal on Active Aging, tabelas 1 e 2; https://professor.ufop.br/sites/default/files/lenice/files/senior_fitness_test_rikli02.pdf; histórico UDESC preservado',estado:'Faixas de referência publicadas; homologação do protocolo local e direitos da tabela histórica pendentes',protocolos:['sft-cadeira-30s-v1','sft-flexao-30s-v1','sft-alcance-sentado-v1','sft-costas-v1','sft-244-v1','sft-6min-v1']},
 {id:'cooper',nome:'Cooper 12 minutos',fonte:'Cooper (1982), tabela 1.1 reproduzida CEV/UECE Comunicado 14/2023; https://www.cev.uece.br/wp-content/uploads/2023/02/comunicado142023cev.pdf; equação: PMC9515446',estado:'Classificação referencial por idade/sexo; equação indireta, adequação populacional pendente',protocolos:['cooper-12min-v1']},
 {id:'preensao',nome:'Preensão EH101',fonte:'Identificação do instrumento fornecida pelo usuário; manual, verificação metrológica e protocolo independente pendentes',estado:'Somente leitura de visor; sem classificação',protocolos:['preensao-eh101-visor-v1']},
 {id:'suspensao',nome:'Força inferior por balança de suspensão',fonte:'Instrumento declarado 200 kg; validação física e metodologia pendentes',estado:'Leitura experimental do visor; sem classificação normativa',protocolos:[]}
].map(r=>Object.freeze({...r,protocolos:Object.freeze(r.protocolos)})));
module.exports={REFERENCIAS};

},
"demonstracao/amostra.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {cadastro}=require("avaliados/cadastro.cjs");
const {sessao}=require("sessoes/contrato.cjs");
const {equipamento}=require("equipamentos/contrato.cjs");
const {PROTOCOLO,SUSPENSAO,testePreensao}=require("muscular/preensao.cjs");
const {compromisso,meta,somarDias}=require("planejamento/contrato.cjs");
const {hojeCivil}=require("nucleo/data-coleta.cjs");
/** UUIDs reservados exclusivamente para a demonstração, consistentes em qualquer abertura. @param {number} n */
function id(n){return 'de760000-0000-4000-8000-'+String(n).padStart(12,'0');}
/** Identifica origem de exemplo sem depender de nome ou observações editáveis. @param {unknown} registros */
function contemDemonstracao(registros){return Array.isArray(registros)&&registros.some(r=>typeof r?.id==='string'&&/^de760000-0000-4000-8000-\d{12}$/.test(r.id));}
/** Cria exemplos sintéticos de todos os fluxos principais. Nenhum resultado é orientação clínica. @param {string} [data] */
function amostra(data=hojeCivil()){
  let contador=100;
  const ref=()=>id(contador++);
  const dinamometro=equipamento({tipo:'dinamometro',nome:'Camry EH101 — DEMO',modelo:'Camry EH101',edicao:'FICTÍCIO A',observacoes:'Instrumento fictício para inspeção, sem certificado.'});
  const balanca=equipamento({tipo:'suspensao',nome:'Balança — DEMO',modelo:'Modelo fictício 200 kg',edicao:'FICTÍCIO B',observacoes:'Leitura experimental do visor.'});
  /** @type {{id:string,tipo:string,rev:number,excluido:boolean,dados:any}[]} */
  const itens=[{id:id(10),tipo:'equipamento',rev:1,excluido:false,dados:dinamometro},{id:id(11),tipo:'equipamento',rev:1,excluido:false,dados:balanca}];
  const pessoas=[{nome:'Ana — Exemplo 01',nascimento:'1958-04-12',categoria:'feminina',base:13,forca:24},{nome:'Bruno — Exemplo 02',nascimento:'1986-09-23',categoria:'masculina',base:18,forca:39},{nome:'Clara — Exemplo 03',nascimento:'1965-11-08',categoria:'feminina',base:10,forca:19}];
  /** Adiciona um registro canônico da demonstração. @param {string} tipo @param {any} dados @param {string} [uuid] */
  function adicionar(tipo,dados,uuid=ref()){itens.push({id:uuid,tipo,rev:1,excluido:false,dados});}
  for(const [i,p] of pessoas.entries()){
    const avaliadoId=id(i+1);
    adicionar('avaliado',cadastro({...p,observacoes:'DADOS FICTÍCIOS — demonstração. Não representam pessoa real.'}),avaliadoId);
    for(let j=0;j<3;j++){
      const resultados={'sft-cadeira-30s-v1':p.base+j*2,'sft-flexao-30s-v1':p.base+2+j,'sft-alcance-sentado-v1':-4+i+j,'sft-costas-v1':-8+i+j,'sft-244-v1':8+i-j*.5,'sft-6min-v1':400+i*35+j*20};
      const muscular=['direito','esquerdo'].map((lado,k)=>testePreensao({id:ref(),tipo:'preensao',protocolo:PROTOCOLO,unidade:'kg',lado,dominancia:'direita',ajuste:'A',posicao:'Sentado — fictício',equipamentoId:id(10),equipamento:{...dinamometro,rev:1},tentativas:[{id:ref(),valor:p.forca+j-k,descanso:60,desconforto:'',interrompida:false},{id:ref(),valor:p.forca+j-k+.5,descanso:60,desconforto:'',interrompida:false}]}));
      adicionar('sessao',sessao({avaliadoId,data:somarDias(data,-(2-j)*30-1),modelo:'combinada',estado:'concluida',resultados,testeIds:Object.fromEntries(Object.keys(resultados).map(k=>[k,ref()])),muscular,observacoes:'Avaliação fictícia para testar evolução e PDF.',parecer:'Exemplo de texto; não é parecer profissional.'}));
    }
    adicionar('compromisso',compromisso({avaliadoId,data:somarDias(data,i+2),hora:'09:00',titulo:'Reavaliação fictícia',estado:'agendada'}));
    adicionar('meta',meta({avaliadoId,indicador:'sft-cadeira-30s-v1',alvo:p.base+6,sentido:'maior',ate:somarDias(data,30),arquivada:false}));
  }
  // A força inferior não pode ser concluída; o exemplo demonstra a preservação do rascunho.
  adicionar('sessao',sessao({avaliadoId:id(3),data,modelo:'muscular',estado:'rascunho',muscular:[testePreensao({id:ref(),tipo:'suspensao',protocolo:SUSPENSAO,unidade:'kg',lado:'direito',dominancia:'direita',perfil200:true,movimento:'Exemplo fictício',grupo:'Exemplo fictício',ajuste:'A',posicao:'Exemplo fictício',equipamentoId:id(11),equipamento:{...balanca,rev:1},tentativas:[{id:ref(),valor:25,descanso:60,desconforto:'',interrompida:false}]})],observacoes:'Rascunho experimental fictício.'}));
  return itens;
}
/** Somente banco vazio de demonstração; não sobrescreve registros, inclusive reservas. @param {import('../armazenamento/repositorio.cjs').Repositorio} repo */
async function prepararAmostra(repo){if(repo.exportar().length)return false;try{await repo.restaurar(amostra());return true;}catch(e){if(e&&typeof e==='object'&&'codigo' in e&&e.codigo==='CONFLITO')throw Error('Outra aba abriu a demonstração. Recarregue para consultar os exemplos.',{cause:e});throw e;}}
module.exports={amostra,contemDemonstracao,prepararAmostra};

},
"diagnostico/cenarios.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {sandbox,SENHA}=require("diagnostico/sandbox.cjs");
const {sinteticos}=require("diagnostico/dados.cjs");
const {novoId}=require("nucleo/contratos.cjs");
const {equipamento}=require("equipamentos/contrato.cjs");
const {sessao}=require("sessoes/contrato.cjs");
const {historicoEquipamento}=require("armazenamento/repositorio.cjs");
const idb=require("armazenamento/indexeddb.cjs");
const backup=require("backup/arquivo.cjs");
const {criarDestinoExterno}=require("armazenamento/arquivos-externos.cjs");
const {criarAutosave}=require("sessoes/autosave.cjs");
const {linhasRelatorio,gerarPdf}=require("relatorios/pdf.cjs");
const {planoPeriodo,exportarPeriodo}=require("relatorios/periodo.cjs");
const {serie,sessoesAtivas,analisar}=require("longitudinal/motor.cjs");
const {TESTES}=require("funcional/protocolos.cjs");
/** Compara códigos de rejeição sem exportar mensagens ou conteúdo privado. @param {()=>Promise<any>} fn @param {string} [codigo] */
async function rejeita(fn,codigo){try{await fn();return false;}catch(e){return !codigo||!!e&&typeof e==='object'&&'codigo' in e&&e.codigo===codigo;}}
/** Insere pessoa e avaliação fictícias, mantendo IDs canônicos. @param {string} pessoa @param {number} valor @param {string} data */
function avaliacao(pessoa,valor,data){return {id:novoId(),tipo:'sessao',rev:1,excluido:false,dados:sessao({avaliadoId:pessoa,data,modelo:'funcional',estado:'concluida',resultados:{'sft-cadeira-30s-v1':valor},testeIds:{'sft-cadeira-30s-v1':novoId()}})};}
/** Verifica persistência cifrada, manifesto e reabertura após restauração nativa. @param {number} n @param {()=>boolean} cancelar */
function lote(n,cancelar){return sandbox(async(repo,abrir)=>{
  const t=performance.now(),antes=memoria().metricas?.heapUsadoBytes,p=sinteticos(n);
  if(cancelar())return null;
  const r=await repo.restaurar(p,cancelar);
  const gravacaoMs=Math.round(performance.now()-t);
  if(cancelar())return null;
  repo.bloquear();repo.db.close();
  const inicio=performance.now(),outro=await abrir(),reaberturaMs=Math.round(performance.now()-inicio),dados=outro.exportar();
  const ids=new Set(p.map(x=>x.id));
  const ok=r.novos===n&&dados.length===n&&dados.every(x=>ids.delete(x.id)&&x.dados.nome==='Pessoa fictícia')&&ids.size===0;
  if(cancelar())return null;
  const inicioIntegridade=performance.now(),integridade=await outro.verificarIntegridade();
  const integridadeMs=Math.round(performance.now()-inicioIntegridade),fimHeap=memoria().metricas?.heapUsadoBytes;
  return {estado:ok&&integridade.estado==='PASS'?'PASS':'FAIL',metricas:{registros:n,gravacaoMs,reaberturaMs,integridadeMs,reaberturaEIntegridadeMs:Math.round(performance.now()-inicio),...(antes!==undefined&&fimHeap!==undefined?{heapInicioBytes:antes,heapFimBytes:fimHeap}:{})},detalhe:antes!==undefined&&antes===fimHeap?'Heap sem variação observada; amostragem não conclusiva.':undefined};
});}
/** Testa concorrência entre duas conexões reais e rollback de escrita inválida. */
function concorrencia(){return sandbox(async(a,abrir)=>{
  const b=await abrir(),[p]=sinteticos(1);await a.salvar([{...p,rev:0}]);
  const conflito=await rejeita(()=>b.salvar(sinteticos(1).map(x=>({...x,rev:0}))),'CONFLITO');
  const antes=await idb.ler(a.db);
  const rollback=await rejeita(()=>idb.gravar(a.db,antes.meta.revisao,antes.meta,[{id:novoId()},{}]));
  const depois=await idb.ler(a.db);
  return conflito&&rollback&&JSON.stringify(antes)===JSON.stringify(depois)&&(await a.verificarIntegridade()).estado==='PASS';
});}
/** Testa debounce compartilhado, persistência, retomada e conclusão imutável. */
function autosave(){return sandbox(async(a,abrir)=>{
  const [p]=sinteticos(1);await a.restaurar([p]);const s=avaliacao(p.id,0,'2025-01-01'),d=sessao({...s.dados,estado:'rascunho'});
  const timer=criarAutosave(15);let chamadas=0;
  let erro=false;
  try{await new Promise((ok,fail)=>{timer.agendar(()=>{chamadas++;});timer.agendar(()=>{chamadas++;a.salvar([{...s,rev:0,dados:d}]).then(ok,fail);});});}finally{timer.cancelar();}
  timer.agendar(()=>{erro=true;});timer.cancelar();await new Promise(ok=>setTimeout(ok,25));
  a.bloquear();a.db.close();const b=await abrir(),r=b.obter(s.id);
  if(!r||r.dados.estado!=='rascunho'||r.dados.resultados['sft-cadeira-30s-v1']!==0)return false;
  await b.salvar([{...r,dados:s.dados}]);const final=b.obter(s.id);
  return chamadas===1&&!erro&&final.rev===2&&final.dados.estado==='concluida'&&await rejeita(()=>b.salvar([{...final,dados:{...final.dados,parecer:'alteração'}}]),'RETENCAO');
});}
/** Confere histórico de equipamentos e snapshot de restauração anterior. */
function historico(){return sandbox(async(a,abrir)=>{
  const d=equipamento({tipo:'cronometro',nome:'Instrumento fictício',edicao:'A'}),id=novoId();
  await a.salvar([{id,tipo:'equipamento',rev:0,dados:d}]);
  await a.salvar([{id,tipo:'equipamento',rev:1,dados:{...d,edicao:'B'}}]);
  const [p]=sinteticos(1);await a.restaurar([p]);const dias=await a.diasSnapshot(),pre=dias.find(x=>x.includes('-pre-restauro-'));
  if(!pre)return false;
  const snapshot=await a.abrirSnapshot(pre);const b=await abrir(),h=historicoEquipamento(b.obter(id));
  return h.length===2&&h[0].dados.edicao==='A'&&h[1].dados.edicao==='B'&&snapshot.length===1&&snapshot[0].id===id&&dias.some(x=>/^\d{4}-\d{2}-\d{2}$/.test(x));
});}
/** Verifica reservas, alterações de nome e configuração profissional cifrada. */
function cadastroPreferencias(){return sandbox(async(a,abrir)=>{
  const [p,q]=sinteticos(2),pref={id:novoId(),tipo:'preferencias',rev:0,dados:{profissional:'Profissional fictício'}};
  await a.restaurar([p,q]);await a.salvar([pref]);
  await a.salvar([{...p,dados:{...p.dados,nome:'Nome alterado',arquivado:true}}]);
  const rev=a.obter(p.id);await a.salvar([{...rev,excluido:true}]);
  const b=await abrir(),reserva=b.exportar().find(x=>x.id===p.id);
  return b.listar('avaliado').length===1&&b.obter(q.id).dados.nome===q.dados.nome&&reserva.excluido&&b.listar('preferencias')[0].dados.profissional===pref.dados.profissional&&await rejeita(()=>b.salvar([{...p,rev:0}]),'CONFLITO');
});}
/** Cancela uma restauração após iniciar a cifragem e verifica rollback/reabertura e senha errada. */
function recuperacao(){return sandbox(async(a,abrir)=>{
  const [p]=sinteticos(1);await a.restaurar([p]);let chamadas=0;
  const antes=JSON.stringify(await idb.ler(a.db));
  const cancelou=await rejeita(()=>a.restaurar(sinteticos(200),()=>++chamadas>=2),'CANCELADO');
  if(!cancelou||antes!==JSON.stringify(await idb.ler(a.db)))return false;
  a.bloquear();const senhaErrada=await rejeita(()=>a.desbloquear('senha-incorreta-ficticia'));
  const b=await abrir();
  return senhaErrada&&b.exportar().length===1&&b.obter(p.id).id===p.id&&(await b.verificarIntegridade()).estado==='PASS';
});}
/** Adultera envelopes no banco fictício e verifica recusa, recuperação e bloqueio concorrente. */
function integridadeCifrada(){return sandbox(async(a,abrir)=>{
  const p=sinteticos(2);await a.restaurar(p);const original=await idb.ler(a.db);
  const verificacao=a.verificarIntegridade();
  const bloqueio=await rejeita(async()=>a.bloquear(),'OCUPADO');
  if(!bloqueio||(await verificacao).estado!=='PASS')return false;
  await idb.gravar(a.db,original.meta.revisao,original.meta,[{...original.registros[0],envelope:original.registros[1].envelope}]);
  const recusado=await rejeita(abrir,'COFRE');
  await idb.gravar(a.db,original.meta.revisao,original.meta,original.registros);
  const b=await abrir();
  return recusado&&b.exportar().length===2&&(await b.verificarIntegridade()).estado==='PASS';
});}
/** Verifica revisão efetivada, limites inclusivos de período e estatística descritiva. */
function estatistica(){
  const [p]=sinteticos(1),a=avaliacao(p.id,2,'2025-01-01'),b=avaliacao(p.id,4,'2025-01-01'),c=avaliacao(p.id,8,'2025-02-01');
  b.dados.revisaoDe=a.id;
  const pontos=serie([a,b,c],p.id,'sft-cadeira-30s-v1','2025-01-01','2025-02-01'),r=analisar(pontos);
  return pontos.length===2&&pontos[0].id===b.id&&r.comparavel&&r.media===6&&r.min===4&&r.max===8&&r.diferenca===4&&r.percentual===100;
}
/** Inspeciona somente recursos disponíveis, sem registrar instalação ou pedir permissão. */
function ambientePwa(){
  if(typeof window==='undefined')return {estado:'BLOQUEADO',detalhe:'Ambiente de navegador indisponível.'};
  return window.isSecureContext&&!!crypto.subtle?{estado:'PASS',detalhe:'Contexto seguro e WebCrypto; instalação e offline físico não verificados.'}:{estado:'BLOQUEADO',detalhe:'Contexto seguro ou WebCrypto indisponível.'};
}
/** Confere recuperação criptográfica e rejeição de senha/arquivo adulterado. */
async function backupCifrado(){const p=sinteticos(3),a=await backup.exportar(p,SENHA);return JSON.stringify(await backup.importar(a,SENHA))===JSON.stringify(p)&&await rejeita(()=>backup.importar(a,'senha-errada-teste'))&&await rejeita(()=>backup.importar(a.slice(0,-2),SENHA));}
/** Valida os três modelos sem alterar o renderizador HOM35. @param {'completo'|'executivo'|'periodo'} modo */
function pdf(modo){
  const [p]=sinteticos(1),a=avaliacao(p.id,4,'2025-01-01'),b=avaliacao(p.id,8,'2025-02-01');
  const pontos=serie(sessoesAtivas([a,b]),p.id,'sft-cadeira-30s-v1'),t=TESTES.find(t=>t.id==='sft-cadeira-30s-v1');
  if(!t)return false;
  const linhas=linhasRelatorio(p,a,modo==='executivo','Profissional fictício');
  const plano=planoPeriodo(p.dados.nome,'','',[{...t,pontos,semMedida:0,total:2}],false,'Profissional fictício');
  const perfil={nome:'Profissional fictício',cref:'',estabelecimento:'',contato:'',cor:'#176b60',logo:''};
  const buf=modo==='periodo'?exportarPeriodo(plano,perfil):gerarPdf(linhas),raw=new TextDecoder().decode(buf);
  return raw.startsWith('%PDF-1.4')&&raw.includes('/Type /Page')&&raw.includes('startxref')&&raw.trimEnd().endsWith('%%EOF')&&
    linhas.some(x=>x.includes('Pessoa fictícia'))&&(modo!=='periodo'||pontos.length===2&&!!plano.secoes[1]?.serieTemporal&&plano.secoes[1].tabela?.linhas.length===2);
}
/** Verifica isolamento de séries e exclusão de rascunhos/anulados. */
function longitudinal(){const [p,q]=sinteticos(2),a=avaliacao(p.id,0,'2025-01-01'),b=avaliacao(p.id,8,'2025-02-01'),c=avaliacao(q.id,99,'2025-02-01'),d=avaliacao(p.id,30,'2025-03-01');d.dados.estado='rascunho';const s=serie(sessoesAtivas([a,b,c,d]),p.id,'sft-cadeira-30s-v1','2025-01-01','2025-02-28');return s.length===2&&s[0].valor===0&&s[1].valor===8;}
/** Simula recusa/revogação sem solicitar permissão ao usuário nem alterar destino real. */
async function permissoes(){const d=criarDestinoExterno(()=>async()=>{throw new DOMException('Recusa simulada','NotAllowedError');});return await rejeita(()=>d.escolher('backup'))&&d.nome('backup')===''&&await d.salvar('backup',new Blob(['sintético']),'teste.json')===null;}
/** Grava backup cifrado e PDF em OPFS nativo, não na pasta escolhida pelo usuário. */
async function arquivos(){
  if(typeof navigator==='undefined'||!navigator.storage?.getDirectory)return {estado:'BLOQUEADO',detalhe:'OPFS nativo indisponível.'};
  const raiz=await navigator.storage.getDirectory(),nome='ef-diag-'+novoId(),pasta=await raiz.getDirectoryHandle(nome,{create:true});
  try{
    const d=criarDestinoExterno(()=>async()=>pasta),dados=sinteticos(1),conteudo=await backup.exportar(dados,SENHA),blob=new Blob([conteudo],{type:'application/json'}),pdfBlob=new Blob([new Uint8Array(gerarPdf(['Sintético']))],{type:'application/pdf'});
    await d.escolher('backup');await d.escolher('pdf');
    const a=await d.salvar('backup',blob,'backup.json'),b=await d.salvar('backup',blob,'backup.json'),c=await d.salvar('pdf',pdfBlob,'avaliacao.pdf');
    if(!a||!b||!c||a.arquivo===b.arquivo)return false;
    const arq=await (await pasta.getFileHandle(a.arquivo)).getFile(),rel=await (await pasta.getFileHandle(c.arquivo)).getFile();
    d.limpar();
    return JSON.stringify(await backup.importar(await arq.text(),SENHA))===JSON.stringify(dados)&&rel.size===pdfBlob.size&&await d.salvar('pdf',pdfBlob,'teste.pdf')===null;
  }finally{await raiz.removeEntry(nome,{recursive:true});}
}
/** Consulta capacidade de armazenamento sem pedir nova autorização. */
async function capacidade(){if(typeof navigator==='undefined'||!navigator.storage?.estimate)return {estado:'WARN',detalhe:'Estimativa de armazenamento indisponível.'};const r=await navigator.storage.estimate();return typeof r.quota==='number'&&typeof r.usage==='number'?{estado:'PASS',metricas:{quotaBytes:r.quota,usoBytes:r.usage}}:{estado:'WARN',detalhe:'Navegador não informou quota e uso.'};}
/** Mede somente a estimativa do heap fornecida pelo navegador; não equivale à memória do aparelho. */
function memoria(){const p=/** @type {Performance & {memory?:{usedJSHeapSize:number,jsHeapSizeLimit:number}}} */(performance),m=p.memory;return m&&Number.isFinite(m.usedJSHeapSize)?{estado:'WARN',metricas:{heapUsadoBytes:m.usedJSHeapSize,limiteHeapBytes:m.jsHeapSizeLimit},detalhe:'API não padronizada; a estimativa pode ser quantizada ou constante. Não mede memória total nem vazamento.'}:{estado:'WARN',detalhe:'API de heap não disponível; não houve medição.'};}
module.exports={integridadeCifrada,estatistica,cadastroPreferencias,recuperacao,ambientePwa,lote,concorrencia,autosave,historico,backupCifrado,pdf,longitudinal,permissoes,arquivos,capacidade,memoria};

},
"diagnostico/central.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {novoId,idValido,decimal,idadeEm}=require("nucleo/contratos.cjs");
const {validarRegistros,simularRestauracao}=require("armazenamento/repositorio.cjs");
const {vo2Cooper,media,velocidade}=require("cientifico/motor.cjs");
const {resultado}=require("funcional/protocolos.cjs");
const {analisar}=require("longitudinal/motor.cjs");
const {novoSal,derivar,cifrar,abrir}=require("seguranca/cofre.cjs");
const {gerarPdf}=require("relatorios/pdf.cjs");
const {leitura,resumo,testePreensao,PROTOCOLO,SUSPENSAO}=require("muscular/preensao.cjs");
const {compararLados}=require("muscular/bilateral.cjs");
const {auditarNormas,simular}=require("funcional/sft-normas.cjs");
const {sessao}=require("sessoes/contrato.cjs");
const {sinteticos}=require("diagnostico/dados.cjs");
const cenarios=require("diagnostico/cenarios.cjs");
const novos=require("diagnostico/novos-cenarios.cjs");
const regressoes=require("diagnostico/regressoes-r03.cjs");
const ux=require("diagnostico/regressoes-r20.cjs");
const consolidacao=require("diagnostico/regressoes-r30.cjs");
const r45=require("diagnostico/regressoes-r45.cjs");
const r60=require("diagnostico/regressoes-r60.cjs");
const r75=require("diagnostico/regressoes-r75.cjs");
const r91=require("diagnostico/regressoes-r91.cjs");
const r94=require("diagnostico/regressoes-r94.cjs");
const {sandbox,SENHA}=require("diagnostico/sandbox.cjs");
const {VERSAO,REVISAO}=require("nucleo/versao.cjs");
 /** Cria medidas inteiramente fictícias para o diagnóstico, nunca a partir de um avaliado.
 * @param {boolean} [inferior] */
function testeMuscular(inferior=false){
  return testePreensao({id:novoId(),tipo:inferior?'suspensao':'preensao',protocolo:inferior?SUSPENSAO:PROTOCOLO,unidade:'kg',lado:'direito',dominancia:'direita',equipamentoId:novoId(),equipamento:{tipo:inferior?'suspensao':'dinamometro',modelo:inferior?'Sintético 200':'EH101',nome:'Instrumento fictício',edicao:'1',rev:1},ajuste:'A',posicao:'B',perfil200:inferior,movimento:'M',grupo:'G',tentativas:[{id:novoId(),valor:10,descanso:60,desconforto:'',interrompida:false},{id:novoId(),valor:20,descanso:60,desconforto:'',interrompida:true}]});
}
/** Permite que o navegador processe cliques entre lotes. */
function ceder(){return new Promise(resolve=>setTimeout(resolve,0));}
/** Registros em lotes de 512; cancelamento não converte um teste interrompido em falha.
 * @param {number} total @param {()=>boolean} cancelar */
async function volume(total,cancelar){
  const itens=[];
  for(let i=0;i<total;i+=512){
    if(cancelar())return null;
    itens.push(...sinteticos(Math.min(512,total-i)));
    await ceder();
  }
  if(cancelar())return null;
  return validarRegistros(itens).size===total;
}
/** Verifica rejeição de entrada sem divulgar conteúdo.
 * @param {()=>unknown} fn */
function rejeita(fn){try{fn();return false;}catch{return true;}}
/** @typedef {{nome:string,estado:string,ms?:number,id?:string,modulo?:string,objetivo?:string,natureza?:string,detalhe?:string,evidencia?:string,erro?:string,limitacoes?:string,metricas?:Record<string,number>}} ResultadoDiagnostico */
/** @typedef {boolean|null|{estado:string,detalhe?:string,metricas?:Record<string,number>}} Veredito */
/** Executa verificações em lotes; nunca consulta o cofre real.
 * @param {'rapido'|'completo'|'auditoria'} modo @param {()=>boolean} cancelar @param {(r:ResultadoDiagnostico,i:number,total:number)=>void} progresso */
async function executar(modo,cancelar=()=>false,progresso=()=>{}){
  /** @type {[string,()=>Veredito|Promise<Veredito>,string?,string?,string?][]} */
  const testes=[
    ['UUID v4',()=>idValido(novoId())],['Zero preservado',()=>decimal('0')===0],['Idade na avaliação',()=>idadeEm('1980-12-31','2020-12-30')===39],
    ['Cooper rotulado',()=>vo2Cooper(2400)?.estimativa===true],['Ausência distinta de zero',()=>decimal('')===null],['Decimal ambíguo rejeitado',()=>rejeita(()=>decimal('1.234,56'))],
    ['Teste funcional: zero válido',()=>resultado('sft-cadeira-30s-v1',0)===0],['Tempo zero recusado',()=>rejeita(()=>resultado('sft-244-v1',0))],
    ['Preensão: limites do visor',()=>leitura(90)===90&&rejeita(()=>leitura(90.1))],
    ['Balança experimental: limite do visor',()=>leitura(200,true)===200&&rejeita(()=>leitura(200.1,true))],
  ];
  if(modo!=='rapido')testes.push(
    ['Homônimos distintos',()=>validarRegistros(sinteticos(2)).size===2],
    ['UUID duplicado rejeitado',()=>{const [p]=sinteticos(1);return rejeita(()=>validarRegistros([p,p]));}],
    ['Média preserva zero',()=>media([0,null,4])===2],['Divisão por zero rejeitada',()=>rejeita(()=>velocidade(1,0))],
    ['Comparação incompatível bloqueada',()=>!analisar([{data:'2025-01-01',valor:1,origem:'a'},{data:'2025-02-01',valor:2,origem:'b'}]).comparavel],
    ['Percentual com zero inicial indisponível',()=>analisar([{data:'2025-01-01',valor:0,origem:'a'},{data:'2025-02-01',valor:2,origem:'a'}]).percentual===null],
    ['Percentual com base negativa indisponível',()=>{const r=analisar([{data:'2025-01-01',valor:-10,origem:'a'},{data:'2025-02-01',valor:-5,origem:'a'}]);return r.diferenca===5&&r.percentual===null;}],
    ['Espaços em branco tratados como ausência',()=>decimal('   ')===null],
    ['Restauração idempotente',()=>{const p=sinteticos(2);return simularRestauracao(p,p).novos.length===0;}],
    ['Restauração preserva conflito',()=>{const [p]=sinteticos(1);return simularRestauracao([p],[{...p,rev:2}]).conflitos.length===1;}],
    ['Tentativa interrompida excluída',()=>{const r=resumo(testeMuscular());return r.n===1&&r.pico===10;}],
    ['Comparação bilateral compatível',()=>{const a=testeMuscular(),b={...a,id:novoId(),lado:'esquerdo',tentativas:a.tentativas.map(t=>({...t,id:novoId()}))};return compararLados([a,b]).comparavel&&!compararLados([a,{...b,ajuste:'C'}]).comparavel;}],
    ['Conclusão de força inferior experimental e completa com dados mínimos',()=>{const b={avaliadoId:novoId(),modelo:'completa',data:'2025-01-01',estado:'concluida',resultados:{'sft-cadeira-30s-v1':12},testeIds:{'sft-cadeira-30s-v1':novoId()},muscular:[testeMuscular(),testeMuscular(true)]};return sessao(b).estado==='concluida'&&rejeita(()=>sessao({...b,muscular:[b.muscular[0]]}))&&rejeita(()=>sessao({...b,resultados:{}}));}],
    ['SFT: oito exceções históricas preservadas',()=>{const a=auditarNormas();return a.integridade&&a.encontrados.length===8;}],
    ['SFT: unidades não verificadas bloqueadas',()=>simular('sft-6min-v1',500,70,'masculina').classe===null],
    ['PDF: assinatura e paginação',()=>new TextDecoder().decode(gerarPdf(['Sintético'])).startsWith('%PDF-1.4')],
    ['Cofre autentica contexto',async()=>{const k=await derivar('senha-ficticia-123',novoSal()),e=await cifrar(k,{n:0},'teste');try{await abrir(k,e,'outro');return false;}catch{return (await abrir(k,e,'teste')).n===0&&!k.extractable;}}]
  );
  // Os modos compartilham as verificações rápidas; os adicionais cobrem os fluxos persistentes.
  testes.push(['Isolamento de séries e estados de avaliação',cenarios.longitudinal,'Evolução e estatística','SINTETICO'],
    ['Referência anterior por pessoa e data',novos.anterior,'Avaliações','SINTETICO'],
    ['Catálogo de referências e limites',novos.referencias,'Laboratório e contratos','SINTETICO'],
    ['Permissão negada e fallback sem pasta',cenarios.permissoes,'Arquivos e permissões','SIMULADO'],
    ['Contexto seguro e recursos PWA',cenarios.ambientePwa,'Dispositivo e PWA','AMBIENTAL'],
    ['Capacidade de armazenamento',cenarios.capacidade,'Armazenamento','AMBIENTAL'],
    ['Estimativa de heap JavaScript',cenarios.memoria,'Desempenho e memória','AMBIENTAL']);
  if(modo!=='rapido')testes.push(
    ['Integridade do cofre sintético nativo e reabertura',()=>cenarios.lote(100,cancelar),'Armazenamento','NATIVO'],
    ['Cadastro: homônimos, reservas e preferências',cenarios.cadastroPreferencias,'Avaliados e ajustes','NATIVO'],
    ['Recuperação: cancelamento antes do commit e senha incorreta',cenarios.recuperacao,'Recuperação e segurança','NATIVO'],
    ['Concorrência entre conexões e rollback atômico',cenarios.concorrencia,'Armazenamento','NATIVO'],
    ['Autosave: debounce, retomada e conclusão',cenarios.autosave,'Avaliações','NATIVO'],
    ['Histórico de equipamentos e recuperação por snapshot',cenarios.historico,'Equipamentos','NATIVO'],
    ['Integridade cifrada: adulteração, bloqueio e recuperação',cenarios.integridadeCifrada,'Segurança','NATIVO'],
    ['Estatística: revisão, período e indicadores',cenarios.estatistica,'Evolução e estatística','SINTETICO'],
    ['Mediana e amostragem visual de 50 mil',novos.grafico,'Evolução e estatística','SINTETICO'],
    ['Perfil profissional cifrado e cabeçalho HOM35',novos.perfil,'Relatórios','NATIVO'],
    ['Calibração declarada e edição histórica',novos.calibracao,'Equipamentos','NATIVO'],
    ['Cópia individual cifrada e conferência sem restauração',novos.privacidade,'Privacidade e backup','SINTETICO'],
    ['Seletor tardio cancelado sem reter pasta',novos.pastaTardia,'Arquivos e permissões','SIMULADO'],
    ['Backup cifrado: restauração, senha e truncamento',cenarios.backupCifrado,'Backup','SINTETICO'],
    ['Arquivos OPFS: backup, PDF, nomes e integridade',cenarios.arquivos,'Arquivos e permissões','NATIVO'],
    .../** @type {const} */(['completo','executivo','periodo']).map(m=>/** @type {[string,()=>boolean,string,string]} */(['PDF HOM35 '+m,()=>cenarios.pdf(m),'Relatórios','SINTETICO'])));
  if(modo==='auditoria')for(const n of [100,1000,10000,50000]){
    testes.push(['Identidade e esquema: '+n,()=>volume(n,cancelar),'Avaliados','SINTETICO']);
    testes.push(['IndexedDB nativo: '+n+' registros',()=>cenarios.lote(n,cancelar),'Desempenho e memória','NATIVO']);
  }
  // Novos IDs não deslocam a numeração dos diagnósticos históricos (inclusive externos).
  const legadoTotal=testes.length;
  for(const [id,nome,modulo,verificar,natureza] of [...regressoes.rapidos,...(modo==='rapido'?[]:regressoes.completos),...ux.rapidos,...(modo==='rapido'?[]:ux.completos)])testes.push([nome,verificar,modulo,natureza||'SINTETICO',id]);
  if(modo!=='rapido')testes.push(
    ['Entrada direta: chave local e reabertura',()=>sandbox(async(a,abrir)=>{const [p]=sinteticos(1);await a.restaurar([p]);const b=await abrir();return b.obter(p.id)?.id===p.id&&!b.chaveAtiva().extractable;},true),'Armazenamento','NATIVO','D-R21-01'],
    ['Migração autenticada de entrada legada',()=>sandbox(async(a)=>{const [p]=sinteticos(1);await a.restaurar([p]);a.bloquear();if(await a.abrirLocal()!=='senha-legada')return false;let recusada=false;try{await a.abrirLocal('senha-incorreta-sintetica');}catch{recusada=true;}if(!recusada)return false;await a.abrirLocal(SENHA);a.bloquear();await a.abrirLocal();return a.obter(p.id)?.id===p.id&&(await a.verificarIntegridade()).estado==='PASS';}),'Armazenamento','NATIVO','D-R21-02']);
  for(const [id,nome,modulo,verificar,natureza] of [...consolidacao.rapidos,...(modo==='rapido'?[]:consolidacao.completos)])testes.push([nome,verificar,modulo,natureza||'SINTETICO',id]);
  for(const [id,nome,modulo,verificar,natureza] of [...r45.rapidos,...(modo==='rapido'?[]:r45.completos),...r60.rapidos,...(modo==='rapido'?[]:r60.completos),...r75.rapidos,...(modo==='rapido'?[]:r75.completos),...r91.rapidos,...r94.rapidos])testes.push([nome,verificar,modulo,natureza||'SINTETICO',id]);
  /** @type {ResultadoDiagnostico[]} */ const resultados=[];
  for(const [nome,verificar,modulo,natureza,id] of testes){
    /** @type {ResultadoDiagnostico} */ const r={id:id||'D'+String(resultados.length+1).padStart(3,'0'),nome,modulo:modulo||moduloBase(nome),objetivo:'Verificar '+nome.toLowerCase()+'.',natureza:natureza||'SINTETICO',estado:'NAO_EXECUTADO',ms:0};
    const t=performance.now();
    if(!cancelar()){
      try{
        const valor=await verificar();
        if(valor!==null&&typeof valor==='object')Object.assign(r,valor);
        else r.estado=valor===null?'NAO_EXECUTADO':valor?'PASS':'FAIL';
      }catch(e){
        const codigo=e&&typeof e==='object'&&'codigo' in e?e.codigo:null;
        const tipo=e&&typeof e==='object'&&'name' in e?e.name:null;
        r.estado=codigo==='CANCELADO'?'NAO_EXECUTADO':['QUOTA','ARMAZENAMENTO'].includes(String(codigo))||['SecurityError','QuotaExceededError','NotAllowedError'].includes(String(tipo))?'BLOQUEADO':'FAIL';
        r.detalhe=r.estado==='BLOQUEADO'?'Ambiente recusou a operação isolada.':r.estado==='FAIL'?'Verificação não concluída ou divergência detectada.':'Cancelado antes do commit.';
        if(r.estado==='FAIL')r.erro=r.detalhe;
      }
      if(r.estado==='FAIL'&&!r.erro)r.erro='Critério de verificação não atendido.';
      r.ms=Math.round(performance.now()-t);
      r.evidencia=r.detalhe||(r.estado==='PASS'?'Verificação concluída em ambiente isolado sem divergências.':r.estado);
      if(r.natureza==='AMBIENTAL'||r.natureza==='SIMULADO')r.limitacoes='Resultado restrito ao ambiente simulado ou estimado do navegador.';
    }
    if(!r.evidencia)r.evidencia='Não executado por cancelamento.';
    resultados.push(r);progresso(r,resultados.length,testes.length);if(!cancelar())await ceder();
  }
  let externo=legadoTotal;
  for(const [nome,detalhe] of [
    ['Validação científica independente','Normas e protocolos exigem validação profissional independente.'],
    ['Validação da balança de suspensão','Exige calibração e validação física do método.'],
    ['Seletor de pasta do sistema e autorização real','OPFS não equivale a selecionar uma pasta externa no aparelho.'],
    ['Quota física e memória total do aparelho','Medições do navegador não substituem ensaio de espaço esgotado e perfil de memória no dispositivo.'],
    ['Instalação e funcionamento em aparelho real','Exige Windows e Android físicos, inclusive reabertura offline.'],
    ['Direitos de distribuição, privacidade e finalidade comercial','Exige assessoria independente, política e autorização quando aplicável.'],
    ['Auditoria independente de segurança e acessibilidade','Verificações automatizadas não substituem revisão independente e testes manuais.']]){
    resultados.push({id:'D'+String(++externo).padStart(3,'0'),nome,objetivo:'Validar requisito externo: '+nome.toLowerCase()+'.',estado:'BLOQUEADO',ms:0,modulo:'Homologação externa',natureza:'EXTERNO',detalhe,evidencia:'Validação externa pendente.',limitacoes:detalhe});
  }
  return resultados;
}
/** Identifica o módulo dos testes de contrato originais. @param {string} nome */
function moduloBase(nome){
  if(/UUID|Homônimos|Idade/.test(nome))return 'Avaliados';
  if(/Cooper|SFT|funcional|Tempo/.test(nome))return 'Avaliação funcional';
  if(/Preensão|Balança|bilateral|Tentativa|força inferior/.test(nome))return 'Avaliação muscular';
  if(/Restauração/.test(nome))return 'Backup';
  if(/PDF/.test(nome))return 'Relatórios';
  if(/Cofre/.test(nome))return 'Segurança';
  return 'Laboratório e contratos';
}
/** Contabiliza estados explicitamente, sem transformar bloqueio em aprovação.
 * @param {{estado:string}[]} itens */
function contar(itens){
  const r={PASS:0,FAIL:0,WARN:0,BLOQUEADO:0,NAO_EXECUTADO:0};
  for(const item of itens){if(Object.hasOwn(r,item.estado))r[/** @type {keyof typeof r} */(item.estado)]++;}
  return r;
}
/** Agrupa contagens por módulo sem incluir dados pessoais. @param {ResultadoDiagnostico[]} itens */
function porModulo(itens){return Object.fromEntries([...new Set(itens.map(r=>r.modulo||'Outros'))].map(m=>[m,contar(itens.filter(r=>(r.modulo||'Outros')===m))]));}
/** Agrupa resultados por natureza da evidência para não confundir simulação e ensaio nativo. @param {ResultadoDiagnostico[]} itens */
function porNatureza(itens){return Object.fromEntries([...new Set(itens.map(r=>r.natureza||'Outros'))].map(n=>[n,contar(itens.filter(r=>(r.natureza||'Outros')===n))]));}
/** Cria o relatório integral sem depender do DOM nem ler registros do cofre.
 * @param {'rapido'|'completo'|'auditoria'} modo @param {string} inicio @param {boolean} cancelado @param {ResultadoDiagnostico[]} itens */
function relatorioDiagnostico(modo,inicio,cancelado,itens){
  return {esquema:2,versao:VERSAO,revisao:REVISAO,modo,data:new Date().toISOString(),inicio,cancelado,sandbox:'dados sintéticos',contagem:contar(itens),porModulo:porModulo(itens),porNatureza:porNatureza(itens),resultados:itens};
}
module.exports={executar,sinteticos,contar,porModulo,porNatureza,relatorioDiagnostico};

},
"diagnostico/dados.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {novoId}=require("nucleo/contratos.cjs");
/** Gera dados fictícios sem acesso ao cadastro real. @param {number} total */
function sinteticos(total){return Array.from({length:total},()=>({id:novoId(),tipo:'avaliado',rev:1,excluido:false,dados:{nome:'Pessoa fictícia',nascimento:'1980-01-01',categoria:'nao-informada',observacoes:'',arquivado:false}}));}
module.exports={sinteticos};

},
"diagnostico/novos-cenarios.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {sinteticos}=require("diagnostico/dados.cjs");
const {sandbox,SENHA}=require("diagnostico/sandbox.cjs");
const {novoId}=require("nucleo/contratos.cjs");
const {sessao}=require("sessoes/contrato.cjs");
const {dadosDoAvaliado}=require("privacidade/exportacao.cjs");
const {anterioresFuncionais}=require("longitudinal/anterior.cjs");
const {analisar}=require("longitudinal/motor.cjs");
const {indicesGrafico}=require("longitudinal/amostragem.cjs");
const {validarProfissional,perfilPdf}=require("preferencias/profissional.cjs");
const {gerarPdf}=require("relatorios/pdf.cjs");
const {equipamento,estadoCalibracao}=require("equipamentos/contrato.cjs");
const {historicoEquipamento}=require("armazenamento/repositorio.cjs");
const {REFERENCIAS}=require("cientifico/referencias.cjs");
const {TESTES}=require("funcional/protocolos.cjs");
const backup=require("backup/arquivo.cjs");
const {criarDestinoExterno}=require("armazenamento/arquivos-externos.cjs");
/** Cria sessão funcional exclusivamente fictícia. @param {string} id @param {number} v @param {string} data */
function teste(id,v,data){return {id:novoId(),tipo:'sessao',rev:1,excluido:false,dados:sessao({avaliadoId:id,data,modelo:'funcional',estado:'concluida',resultados:{'sft-cadeira-30s-v1':v},testeIds:{'sft-cadeira-30s-v1':novoId()}})};}
/** Referência anterior não mistura homônimos nem preenche campos. */
function anterior(){const [p,q]=sinteticos(2),a=teste(p.id,0,'2025-01-01'),b=teste(q.id,99,'2025-01-02');return anterioresFuncionais([a,b],p.id,'2025-02-01').get('sft-cadeira-30s-v1')?.valor===0;}
/** Mediana calculada na coleção completa, amostra visual preserva extremos. */
function grafico(){const p=Array.from({length:50000},(_,i)=>({valor:i===7?-20:i===49900?100:6,origem:'a',data:'2025-01-01'})),i=indicesGrafico(p),r=analisar(p);return i.length<=1200&&i.includes(7)&&i.includes(49900)&&r.mediana===6&&r.diferenca===null;}
/** Perfil profissional no cofre e PDF gerado com os campos autorizados. */
function perfil(){return sandbox(async(a,abrir)=>{const d={profissional:'Profissional ficticio',cref:'REG-TESTE',estabelecimento:'LOCAL TESTE',contato:''};validarProfissional(d);await a.salvar([{id:novoId(),tipo:'preferencias',rev:0,dados:d}]);const b=await abrir();const bytes=gerarPdf(['Sintetico'],undefined,perfilPdf(b.listar('preferencias')[0].dados)),s=new TextDecoder().decode(bytes);return s.includes('REG-TESTE')&&s.includes('LOCAL TESTE');});}
/** Edição de equipamento preserva configuração anterior e validade declarada. */
function calibracao(){return sandbox(async(a,abrir)=>{const id=novoId(),d=equipamento({tipo:'cronometro',nome:'Ficticio',edicao:'A'});await a.salvar([{id,tipo:'equipamento',rev:0,dados:d}]);const novo=equipamento({...d,calibracao:'2020-01-01',validadeCalibracao:'2021-01-01'});await a.salvar([{id,tipo:'equipamento',rev:1,dados:novo}]);const b=await abrir(),h=historicoEquipamento(b.obter(id));return h.length===2&&h[0].dados.calibracao===undefined&&estadoCalibracao(h[1].dados,'2022-01-01')==='Validade informada vencida';});}
/** Exporta subconjunto por UUID; a conferência retorna só quantidade, sem restaurar. */
async function privacidade(){const [p,q]=sinteticos(2),a=teste(p.id,0,'2025-01-01'),b=teste(q.id,9,'2025-01-01'),selecao=dadosDoAvaliado([p,q,a,b],p.id);const arquivo=await backup.exportar(selecao,SENHA),conferida=await backup.verificar(arquivo,SENHA),restaurado=await backup.importar(arquivo,SENHA);return conferida.registros===2&&restaurado.every((/** @type {any} */ r)=>r.id===p.id||r.id===a.id);}
/** Simula seletor devolvendo uma pasta após cancelamento da sessão. */
async function pastaTardia(){
  /** @type {(p:any)=>void} */ let concluir=()=>{};
  const d=criarDestinoExterno(()=>()=>new Promise(ok=>{concluir=ok;}));
  const p=d.escolher('pdf');d.limpar();concluir({name:'Ficticia'});
  try{await p;return false;}catch{return d.nome('pdf')==='';}
}
/** Catálogo documental não deixa protocolo funcional sem referência. */
function referencias(){return TESTES.every(t=>REFERENCIAS.some(r=>r.protocolos.includes(t.id)))&&REFERENCIAS.some(r=>r.id==='sft'&&r.estado.includes('pendentes'));}
module.exports={anterior,grafico,perfil,calibracao,privacidade,pastaTardia,referencias};

},
"diagnostico/regressoes-r03.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {dataCivil,decimal,idadeEm,novoId}=require("nucleo/contratos.cjs");
const {cadastro}=require("avaliados/cadastro.cjs");
const {sessao}=require("sessoes/contrato.cjs");
const {resultado}=require("funcional/protocolos.cjs");
const {Cronometro}=require("funcional/cronometro.cjs");
const {leitura,testePreensao,PROTOCOLO,resumo}=require("muscular/preensao.cjs");
const {equipamento}=require("equipamentos/contrato.cjs");
const {validarRegistros,simularRestauracao}=require("armazenamento/repositorio.cjs");
const {analisar,serie}=require("longitudinal/motor.cjs");
const {vo2Cooper}=require("cientifico/motor.cjs");
const {gerarPdf,linhasRelatorio}=require("relatorios/pdf.cjs");
const backup=require("backup/arquivo.cjs");
const {derivar,novoSal,cifrar,abrir}=require("seguranca/cofre.cjs");
const {sandbox,SENHA}=require("diagnostico/sandbox.cjs");
const {sinteticos}=require("diagnostico/dados.cjs");
const TESTE='sft-cadeira-30s-v1';
/** Confirma o código de erro esperado, não qualquer exceção acidental. @param {()=>unknown} fn @param {string} codigo */
function recusa(fn,codigo){try{fn();return false;}catch(e){return !!e&&typeof e==='object'&&'codigo' in e&&e.codigo===codigo;}}
/** Variante assíncrona para armazenamento e criptografia. @param {()=>Promise<unknown>} fn @param {string} codigo */
async function recusaAsync(fn,codigo){try{await fn();return false;}catch(e){return !!e&&typeof e==='object'&&'codigo' in e&&e.codigo===codigo;}}
/** Sessão fictícia normalizada, com identidade independente. @param {string} pessoa @param {number} [valor] @param {any} [alteracoes] */
function avaliacao(pessoa,valor=0,alteracoes={}){return {id:novoId(),tipo:'sessao',rev:1,excluido:false,dados:sessao({avaliadoId:pessoa,data:'2025-01-01',modelo:'funcional',estado:'concluida',resultados:{[TESTE]:valor},testeIds:{[TESTE]:novoId()},...alteracoes})};}
/** Fixture de preensão que não usa equipamento ou dados reais. */
function preensao(){return {id:novoId(),tipo:'preensao',protocolo:PROTOCOLO,unidade:'kg',lado:'direito',dominancia:'direita',equipamentoId:novoId(),equipamento:{tipo:'dinamometro',modelo:'EH101',nome:'Fictício',edicao:'A',rev:1},ajuste:'A',posicao:'B',tentativas:[{id:novoId(),valor:0,descanso:0,interrompida:false}]};}
/** Cenários rápidos e completos com IDs estáveis e critérios específicos.
 * @typedef {[string,string,string,()=>any,string?]} Cenario */
/** @type {Cenario[]} */
const rapidos=[
 ['D-R03-01','Datas impossíveis e ano bissexto','Avaliados',()=>dataCivil('2024-02-29')==='2024-02-29'&&recusa(()=>dataCivil('2025-02-29'),'DATA')&&recusa(()=>dataCivil('2025-04-31'),'DATA')],
 ['D-R03-02','Nascimento posterior e aniversário','Avaliados',()=>recusa(()=>idadeEm('2025-01-02','2025-01-01'),'DATA')&&idadeEm('2000-01-01','2025-01-01')===25],
 ['D-R03-03','Cadastro vazio, excesso de caracteres e categoria inválida','Avaliados',()=>{const [p]=sinteticos(1);return recusa(()=>cadastro({...p.dados,nome:' '}),'TEXTO')&&recusa(()=>cadastro({...p.dados,nome:'a'.repeat(141)}),'TEXTO')&&recusa(()=>cadastro({...p.dados,categoria:'inválida'}),'CATEGORIA');}],
 ['D-R03-04','Números infinitos, NaN e notação ambígua','Laboratório e contratos',()=>[Infinity,NaN,'1e3','12..3',true].every(v=>recusa(()=>decimal(v),'NUMERO'))&&decimal('-2,5')===-2.5],
 ['D-R03-05','Medidas fracionárias, negativas e protocolo inválido','Avaliação funcional',()=>recusa(()=>resultado(TESTE,1.5),'MEDIDA')&&recusa(()=>resultado(TESTE,-1),'MEDIDA')&&recusa(()=>resultado('desconhecido',1),'PROTOCOLO')&&resultado('sft-costas-v1',-3.5)===-3.5],
 ['D-R03-06','Cooper: cálculo de referência e entradas inválidas','Avaliação funcional',()=>Math.abs((vo2Cooper(2400)?.valor??0)-42.3544)<1e-8&&[null,Infinity,-1,0].every(v=>vo2Cooper(v)===null)],
 ['D-R03-07','Cronômetro: pausa, retomada, duplo início e reinício','Avaliação funcional',()=>{let t=0;const c=new Cronometro(()=>t);c.iniciar();t=1000;c.iniciar();t=2000;c.pausar();t=7000;c.iniciar();t=8000;c.pausar();const ok=c.medida()===3;c.zerar();return ok&&c.segundos()===0&&recusa(()=>c.medida(),'CRONOMETRO');}],
 ['D-R03-08','Cronômetro: leitura ativa e arredondamento para zero','Avaliação funcional',()=>{let t=0;const c=new Cronometro(()=>t);c.iniciar();t=2;const ativo=recusa(()=>c.medida(),'CRONOMETRO');c.pausar();return ativo&&recusa(()=>c.medida(),'CRONOMETRO');}],
 ['D-R03-09','Preensão: precisão decimal e valor negativo','Avaliação muscular',()=>leitura('12,3')===12.3&&recusa(()=>leitura(12.34),'MEDIDA')&&recusa(()=>leitura(-1),'MEDIDA')],
 ['D-R03-10','Tentativas repetidas e ausência distinta de zero','Avaliação muscular',()=>{const t=preensao();return recusa(()=>testePreensao({...t,tentativas:[...t.tentativas,...t.tentativas]}),'IDENTIDADE')&&resumo(testePreensao(t)).pico===0&&resumo(testePreensao({...t,tentativas:[]})).pico===null;}],
 ['D-R03-11','Equipamento incompatível e lado inválido','Avaliação muscular',()=>{const t=preensao();return recusa(()=>testePreensao({...t,equipamento:{...t.equipamento,modelo:'Outro'}}),'EQUIPAMENTO')&&recusa(()=>testePreensao({...t,lado:'bilateral'}),'MEDIDA');}],
 ['D-R03-12','Validade de calibração anterior à calibração','Equipamentos',()=>recusa(()=>equipamento({tipo:'cronometro',nome:'Fictício',edicao:'A',calibracao:'2025-03-01',validadeCalibracao:'2025-02-01'}),'EQUIPAMENTO')],
 ['D-R03-13','Avaliação vazia não pode ser concluída','Avaliações',()=>recusa(()=>avaliacao(novoId(),0,{resultados:{},testeIds:{}}),'PENDENCIA')],
 ['D-R03-14','Avaliação: teste sem ID ou ID repetido','Avaliações',()=>{const id=novoId();return recusa(()=>avaliacao(novoId(),0,{testeIds:{}}),'IDENTIDADE')&&recusa(()=>avaliacao(novoId(),0,{testeIds:{[TESTE]:id,'sft-flexao-30s-v1':id}}),'IDENTIDADE');}],
 ['D-R03-15','Observação vazia e resultado em modelo incompatível','Avaliações',()=>recusa(()=>avaliacao(novoId(),0,{modelo:'observacional',resultados:{},testeIds:{}}),'PENDENCIA')&&recusa(()=>avaliacao(novoId(),0,{modelo:'observacional',observacoes:'Fictício'}),'MODELO')],
 ['D-R03-16','Estatística vazia, única medida e dias ambíguos','Evolução e estatística',()=>{const a={data:'2025-01-01',valor:0,origem:'a'},b={...a,valor:5};return analisar([]).media===null&&analisar([a]).diferenca===null&&analisar([a,b]).diferenca===null;}],
 ['D-R04-01','Evolução fora da ordem de datas','Evolução e estatística',()=>{const a={data:'2025-01-01',valor:2,origem:'a'},b={...a,data:'2025-02-01',valor:4};const pontos=[b,a];return analisar(pontos).percentual===100&&pontos[0]===b;}],
 ['D-R03-17','Mediana par e cálculo percentual conhecido','Evolução e estatística',()=>{const r=analisar([2,4,6,8].map((valor,i)=>({data:'2025-01-0'+(i+1),valor,origem:'a'})));return r.mediana===5&&r.media===5&&r.percentual===300;}],
];
/** @type {Cenario[]} */
const completos=[
 ['D-R03-18','Sessão órfã e avaliação anterior ao nascimento','Armazenamento',()=>{const [p]=sinteticos(1);return recusa(()=>validarRegistros([avaliacao(p.id)]),'VINCULO')&&recusa(()=>validarRegistros([p,avaliacao(p.id,0,{data:'1979-01-01'})]),'VINCULO');}],
 ['D-R03-19','Identidade de teste repetida entre sessões','Armazenamento',()=>{const [p]=sinteticos(1),a=avaliacao(p.id),b=avaliacao(p.id,1,{testeIds:a.dados.testeIds});return recusa(()=>validarRegistros([p,a,b]),'IDENTIDADE');}],
 ['D-R03-20','Revisão de avaliação de outra pessoa','Avaliações',()=>{const [p,q]=sinteticos(2),a=avaliacao(p.id),b=avaliacao(q.id,0,{revisaoDe:a.id,motivoRevisao:'Fictício'});return recusa(()=>validarRegistros([p,q,a,b]),'REVISAO');}],
 ['D-R03-21','Duas revisões da mesma avaliação','Avaliações',()=>{const [p]=sinteticos(1),a=avaliacao(p.id),b=avaliacao(p.id,1,{revisaoDe:a.id,motivoRevisao:'A'}),c=avaliacao(p.id,2,{revisaoDe:a.id,motivoRevisao:'B'});return recusa(()=>validarRegistros([p,a,b,c]),'REVISAO');}],
 ['D-R03-22','Backup não reutiliza cadastro excluído','Backup',()=>{const [p]=sinteticos(1),reserva={...p,rev:2,excluido:true,dados:null};const r=simularRestauracao([reserva],[p]);return r.conflitos.includes(p.id)&&r.novos.length===0;}],
 ['D-R03-23','Backup com versão incompatível','Backup',()=>recusaAsync(()=>backup.importar(JSON.stringify({formato:'evoluforce-2-backup',versao:99,sal:'x',envelope:{}}),SENHA),'FORMATO')],
 ['D-R03-24','Cifra: IV independente e conteúdo autenticado','Segurança',async()=>{const k=await derivar(SENHA,novoSal()),a=await cifrar(k,{n:0},'diag'),b=await cifrar(k,{n:0},'diag');return a.iv!==b.iv&&a.cifra!==b.cifra&&(await abrir(k,b,'diag')).n===0&&await recusaAsync(()=>abrir(k,{...a,cifra:b.cifra},'diag'),'COFRE');}],
 ['D-R03-25','Evolução: período invertido, anulação e pessoa diferente','Evolução e estatística',()=>{const [p,q]=sinteticos(2),a=avaliacao(p.id,0),b=avaliacao(q.id,99),c=avaliacao(p.id,4,{estado:'anulada'});return serie([a,b,c],p.id,TESTE).length===1&&serie([a,b,c],p.id,TESTE,'2025-02-01','2025-01-01').length===0;}],
 ['D-R03-26','PDF preserva zero, parecer e caracteres acentuados','Relatórios',()=>{const [p]=sinteticos(1),a=avaliacao(p.id,0,{parecer:'Avaliação fictícia'}),linhas=linhasRelatorio(p,a,true);return linhas.some(l=>l.includes('0 repetições'))&&linhas.includes('Parecer: Avaliação fictícia')&&new TextDecoder().decode(gerarPdf(linhas)).trimEnd().endsWith('%%EOF');}],
 ['D-R04-02','PDF recusa pessoa diferente da sessão','Relatórios',()=>{const [p,q]=sinteticos(2),s=avaliacao(p.id);return recusa(()=>linhasRelatorio(q,s,true),'VINCULO');}],
 ['D-R05-01','Backup com envelope ou sal de tipo inválido','Backup',()=>recusaAsync(()=>backup.importar(JSON.stringify({formato:'evoluforce-2-backup',versao:1,sal:42,envelope:null}),SENHA),'FORMATO')],
 ['D-R03-27','Cofre bloqueado impede leitura e exportação','Segurança',()=>sandbox(async(a)=>{await a.restaurar(sinteticos(1));a.bloquear();return recusa(()=>a.listar('avaliado'),'BLOQUEADO')&&recusa(()=>a.exportar(),'BLOQUEADO');}),'NATIVO'],
 ['D-R03-28','Tentativa de trocar avaliado em rascunho salvo','Armazenamento',()=>sandbox(async(a)=>{const [p,q]=sinteticos(2),s=avaliacao(p.id,0,{estado:'rascunho'});await a.restaurar([p,q,s]);const antes=JSON.stringify(a.exportar());return await recusaAsync(()=>a.salvar([{...s,dados:{...s.dados,avaliadoId:q.id}}]),'IDENTIDADE')&&JSON.stringify(a.exportar())===antes;}),'NATIVO'],
 ['D-R03-29','Edição simultânea e revisão desatualizada recusada','Armazenamento',()=>sandbox(async(a,abrirOutro)=>{const [p]=sinteticos(1);await a.restaurar([p]);const b=await abrirOutro();await a.salvar([{...p,dados:{...p.dados,nome:'Alterado'}}]);return await recusaAsync(()=>b.salvar([{...p,dados:{...p.dados,nome:'Conflito'}}]),'CONFLITO')&&a.obter(p.id).dados.nome==='Alterado';}),'NATIVO'],
 ['D-R03-30','Leitura do cadastro é cópia independente','Armazenamento',()=>sandbox(async(a)=>{const [p]=sinteticos(1);await a.restaurar([p]);const copia=a.obter(p.id);copia.dados.nome='Mutação fictícia';return a.obter(p.id).dados.nome===p.dados.nome;}),'NATIVO'],
];
module.exports={rapidos,completos};

},
"diagnostico/regressoes-r20.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {normalizarBusca,dataBr,periodoDias,dispersao}=require("nucleo/usabilidade.cjs");
/** Cenários sintéticos dos novos contratos, sem ler cadastros pessoais. */
const rapidos=/** @type {[string,string,string,()=>boolean,string?][]} */([
  ['D-R20-01','Pesquisa com acentos e espaços','Avaliados',()=>normalizarBusca('  JOÃO  da Silva  ')==='joao da silva'],
  ['D-R20-02','Data civil brasileira sem fuso','Interface',()=>dataBr('2025-01-02')==='02/01/2025'&&dataBr(null)==='Não informada'],
  ['D-R20-03','Período inclusivo atravessa ano bissexto','Resultados',()=>periodoDias('2024-03-01',3).inicio==='2024-02-28'],
  ['D-R20-04','Período inválido recusado','Resultados',()=>{try{periodoDias('2025-02-29',30);return false;}catch{return true;}}],
  ['D-R20-05','Estatística vazia sem inventar zero','Estatística',()=>{const d=dispersao([]);return d.q1===null&&d.desvio===null&&d.origens===0;}],
  ['D-R20-06','Estatística sem mistura de métodos','Estatística',()=>{const d=dispersao([{valor:0,origem:'a'},{valor:10,origem:'b'}]);return d.desvio===null&&d.amplitude===null&&d.origens===2;}]
]);
const completos=/** @type {[string,string,string,()=>boolean,string?][]} */([
  ['D-R20-07','Quartis e desvio amostral','Estatística',()=>{const d=dispersao([0,2,4,6,8].map(valor=>({valor,origem:'a'})));return d.q1===2&&d.q3===6&&d.amplitude===8&&d.desvio!==null&&Math.abs(d.desvio-Math.sqrt(10))<1e-10;}],
  ['D-R20-08','Uma medida não gera desvio amostral','Estatística',()=>{const d=dispersao([{valor:0,origem:'a'}]);return d.q1===0&&d.q3===0&&d.amplitude===0&&d.desvio===null;}],
  ['D-R20-09','Estatística rejeita valor não finito','Estatística',()=>dispersao([{valor:Infinity,origem:'a'}]).q1===null],
  ['D-R20-10','Estatística com 50 mil valores preserva extremos','Estatística',()=>{const d=dispersao(Array.from({length:50000},(_,valor)=>({valor,origem:'a'})));return d.amplitude===49999&&d.q1===12499.75&&d.q3===37499.25;}]
]);
module.exports={rapidos,completos};

},
"diagnostico/regressoes-r30.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {indexarOpcoes,janelaOpcoes}=require("nucleo/selecao.cjs");
const {sessoesAtivas}=require("longitudinal/motor.cjs");
const {sinteticos}=require("diagnostico/dados.cjs");
const {sandbox}=require("diagnostico/sandbox.cjs");
const {sessao}=require("sessoes/contrato.cjs");
const {novoId}=require("nucleo/contratos.cjs");
/** Cria opções fictícias com identidade estável, incluindo homônimos. @param {number} n */
function opcoes(n){return indexarOpcoes(Array.from({length:n},(_,i)=>['id-'+i,'Pessoa fictícia '+i]));}
/** Cenários rápidos: seleção explícita, limites, homônimos e revisões. */
const rapidos=/** @type {[string,string,string,()=>boolean,string?][]} */([
 ['D-R30-01','Seletor limita opções a 100 por página','Interface',()=>{const r=janelaOpcoes(opcoes(1000),'',0,'');return r.opcoes.length===100&&r.paginas===10&&r.selecionado==='';}],
 ['D-R30-02','Seleção permanece ao filtrar outro avaliado','Avaliados',()=>{const r=janelaOpcoes(opcoes(300),'ficticia 299',0,'id-1');return r.total===1&&r.preservada&&r.selecionado==='id-1'&&r.opcoes.length===2;}],
 ['D-R30-03','Seleção inválida não escolhe outra pessoa','Avaliados',()=>janelaOpcoes(opcoes(10),'',0,'inexistente').selecionado===''],
 ['D-R30-04','Homônimos preservam identificadores distintos','Avaliados',()=>{const r=janelaOpcoes(indexarOpcoes([['a','João'],['b','João']]),'joao',0,'b');return r.total===2&&r.selecionado==='b'&&r.opcoes.some(x=>x.id==='a');}],
 ['D-R30-05','Revisão anulada não reativa avaliação substituída','Resultados',()=>sessoesAtivas([{id:'a',excluido:false,dados:{estado:'concluida'}},{id:'b',excluido:false,dados:{estado:'anulada',revisaoDe:'a'}}]).length===0]
]);
/** Casos completos: volume de cadastro e leitura nativa isolada por UUID. */
const completos=/** @type {[string,string,string,()=>boolean|Promise<any>,string?][]} */([
 ['D-R30-06','Pesquisa de 50 mil opções mantém renderização limitada','Desempenho',()=>{const r=janelaOpcoes(opcoes(50000),'',499,'id-0');return r.total===50000&&r.opcoes.length===101&&r.pagina===499&&r.preservada;}],
 ['D-R30-07','Consulta individual e projeção não expõem dados de terceiros','Armazenamento',()=>sandbox(async r=>{
   const [a,b]=sinteticos(2);const sessoes=[a,b].map(p=>({id:novoId(),tipo:'sessao',rev:1,excluido:false,dados:sessao({avaliadoId:p.id,data:'2025-01-01',modelo:'observacional',estado:'rascunho',resultados:{},observacoes:'Fictício'})}));
   await r.restaurar([a,b,...sessoes]);const individual=r.listarSessoes(a.id),resumo=r.resumoSessoes();
   if(individual.length!==1||individual[0].id!==sessoes[0].id||resumo.length!==2||resumo.some(x=>'observacoes' in x.dados||'resultados' in x.dados))return false;
   individual[0].dados.observacoes='Alterado fora do repositório';
   return r.obter(sessoes[0].id)?.dados.observacoes==='Fictício'&&r.listarSessoes('inexistente').length===0;
 },true),'NATIVO']
]);
module.exports={rapidos,completos};

},
"diagnostico/regressoes-r45.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {validarDataColeta}=require("nucleo/data-coleta.cjs");
const {lerSerie,cobertura,resumoRecente,resumoAcumulado}=require("longitudinal/leitura.cjs");
const {resumirPerfil}=require("avaliados/resumo-perfil.cjs");
const {motivoBloqueioConclusao,avisoCientificoConclusao}=require("sessoes/liberacao.cjs");
const {planoPeriodo,exportarPeriodo,LIMITE_LINHAS_PDF}=require("relatorios/periodo.cjs");
const {linhasRelatorio}=require("relatorios/pdf.cjs");
const {sessao}=require("sessoes/contrato.cjs");
const {sinteticos}=require("diagnostico/dados.cjs");
const {sandbox}=require("diagnostico/sandbox.cjs");
const {novoId}=require("nucleo/contratos.cjs");
/** Medições independentes e inteiramente fictícias. */
function pontos(){return [{data:'2025-01-01',valor:10,origem:'a',sessaoId:'s1'},{data:'2025-02-01',valor:12,origem:'a',sessaoId:'s2'},{data:'2025-03-01',valor:15,origem:'a',sessaoId:'s3'}];}
/** Registros mínimos para testar a vigência e cobertura sem acesso a dados reais.
 * @param {string} id @param {string} pessoa @param {string} data @param {string} [estado] @param {string} [revisaoDe] */
function reg(id,pessoa,data,estado='concluida',revisaoDe){return {id,excluido:false,dados:{avaliadoId:pessoa,data,estado,revisaoDe}};}
/** Bloco sintético com o mesmo formato usado pelo exportador.
 * @param {ReturnType<typeof pontos>} [serie] */
function bloco(serie=pontos()){return {id:'ficticio',nome:'Indicador fictício',unidade:'cm',pontos:serie,semMedida:0,total:serie.length};}
/** @param {()=>unknown} fn @param {string} [codigo] */
function rejeita(fn,codigo){try{fn();return false;}catch(e){return !codigo||(e&&typeof e==='object'&&'codigo' in e&&e.codigo===codigo);}}
/** Casos rápidos reproduzem falhas e contratos efetivamente usados pela interface. */
const rapidos=/** @type {[string,string,string,()=>boolean,string?][]} */([
 ['D-R45-01','Data futura bloqueada, data atual aceita','Avaliações',()=>validarDataColeta('2025-03-01','2025-03-01')==='2025-03-01'&&rejeita(()=>validarDataColeta('2025-03-02','2025-03-01'),'DATA_FUTURA')],
 ['D-R45-02','Data civil impossível recusada','Avaliações',()=>rejeita(()=>validarDataColeta('2025-02-29','2025-03-01'))],
 ['D-R45-03','Comparação recente e acumulada independentes','Evolução',()=>{const r=lerSerie(pontos());return r.par.diferenca===3&&r.geral.diferenca===5&&r.par.percentual===25&&r.geral.percentual===50;}],
 ['D-R45-04','Duas leituras divergentes no dia impedem comparação','Evolução',()=>{const a=pontos();a.push({...a[2],valor:17});const r=lerSerie(a);return r.par.diferenca===null&&r.geral.diferenca===null&&!!r.motivo;}],
 ['D-R45-05','Método antigo incompatível não contamina comparação recente','Estatística',()=>{const a=pontos();a[0].origem='b';const r=lerSerie(a);return !r.geral.comparavel&&r.par.diferenca===3&&r.d.desvio===null;}],
 ['D-R45-06','Zero inicial não gera percentual infinito','Evolução',()=>{const a=pontos();a[0].valor=0;const r=lerSerie(a);return r.geral.diferenca===15&&r.geral.percentual===null;}],
 ['D-R45-07','Cobertura conta uma avaliação por UUID','Estatística',()=>{const c=cobertura([reg('s1','a','2025-01-01'),reg('s2','a','2025-02-01'),reg('s3','b','2025-02-01')],[pontos()[0],pontos()[0]],'a','','');return c.total===2&&c.comMedida===1&&c.semMedida===1;}],
 ['D-R45-08','Revisão fora do período substitui original na cobertura','Estatística',()=>cobertura([reg('s1','a','2025-01-01'),reg('s2','a','2025-02-01','concluida','s1')],[pontos()[0]],'a','2025-01-01','2025-01-31').total===0],
 ['D-R45-09','Perfil exclui revisão superada e rascunho da última válida','Avaliados',()=>resumirPerfil([reg('s1','a','2025-01-01'),reg('s2','a','2025-02-01','concluida','s1'),reg('s3','a','2025-03-01','rascunho'),reg('s4','b','2025-04-01')],'a').ultima?.id==='s2'],
 ['D-R45-10','Força inferior: conclusão de leitura experimental com aviso, sem classificação','Avaliações',()=>!motivoBloqueioConclusao('completa',true)&&!motivoBloqueioConclusao('muscular',true)&&!!avisoCientificoConclusao('completa',true)&&!!motivoBloqueioConclusao('combinada',true)]
]);
/** Casos completos verificam os planos PDF, volume e transação real isolada. */
const completos=/** @type {[string,string,string,()=>boolean|Promise<any>,string?][]} */([
 ['D-R45-11','PDF por período distingue homônimos por identidade','Relatórios',()=>{const a=planoPeriodo('Nome fictício','','',[bloco()],false,'',{id:'id-a',nascimento:'1980-01-01'}),b=planoPeriodo('Nome fictício','','',[bloco()],false,'',{id:'id-b',nascimento:'1980-01-01'});return a.secoes[0].linhas.includes('Identificação do avaliado: id-a')&&b.secoes[0].linhas.includes('Identificação do avaliado: id-b');}],
 ['D-R45-12','PDF histórico identifica avaliação superada','Relatórios',()=>{const [p]=sinteticos(1),s={id:novoId(),dados:sessao({avaliadoId:p.id,data:'2025-01-01',estado:'concluida',modelo:'observacional',observacoes:'Fictício'})};return linhasRelatorio(p,s,false,'',true).some(l=>l.includes('superada — registro histórico, não vigente'));}],
 ['D-R45-13','PDF de vários indicadores conserva unidades e tabelas','Relatórios',()=>{const p=planoPeriodo('Pessoa fictícia','','',[bloco(),{...bloco(),nome:'Outro indicador',unidade:'s'}],false,'');return p.secoes[1].tabela?.linhas.length===3&&p.secoes[2].tabela?.linhas[0][1].endsWith(' s')===true&&p.secoes[1].tabela.linhas[0][1].endsWith(' cm');}],
 ['D-R45-14','Formato executivo não cria histórico completo','Relatórios',()=>{const p=planoPeriodo('Pessoa fictícia','','',[bloco()],true,'');return !p.secoes[1].tabela&&!p.secoes[1].serieTemporal&&p.secoes[1].linhas.some(l=>l.startsWith('Evolução acumulada'));}],
 ['D-R45-15','PDF técnico acima do limite não trunca silenciosamente','Relatórios',()=>rejeita(()=>planoPeriodo('Pessoa fictícia','','',[bloco(Array(LIMITE_LINHAS_PDF+1).fill(pontos()[0]))],false,''))],
 ['D-R45-16','Executivo com 50 mil medições gera PDF válido','Desempenho',()=>{const a=Array.from({length:50000},(_,i)=>({...pontos()[0],valor:i}));const plano=planoPeriodo('Pessoa fictícia','','',[bloco(a)],true,'');const b=exportarPeriodo(plano,{nome:'Fictício',cref:'',estabelecimento:'',contato:'',cor:'#176b60',logo:''});return new TextDecoder().decode(b).startsWith('%PDF-1.4')&&plano.secoes[1].linhas.includes('n: 50000');}],
 ['D-R45-17','PDF e tela usam os mesmos resumos de evolução','Relatórios',()=>{const r=lerSerie(pontos()),p=planoPeriodo('Pessoa fictícia','','',[bloco()],false,'');return p.secoes[1].linhas.includes('Comparação mais recente: '+resumoRecente(r,'cm'))&&p.secoes[1].linhas.includes('Evolução acumulada: '+resumoAcumulado(r,'cm'));}],
 ['D-R45-18','Data futura rejeitada em transação nativa sem alteração','Armazenamento',()=>sandbox(async r=>{const [p]=sinteticos(1);await r.restaurar([p]);const id=novoId();try{await r.salvar([{id,tipo:'sessao',rev:0,dados:sessao({avaliadoId:p.id,data:'2099-01-01',modelo:'observacional',estado:'concluida',observacoes:'Fictício'})}]);return false;}catch(e){return !!e&&typeof e==='object'&&'codigo' in e&&e.codigo==='DATA_FUTURA'&&r.obter(id)===null&&r.listarSessoes(p.id).length===0;}},true),'NATIVO']
]);
module.exports={rapidos,completos};

},
"diagnostico/regressoes-r60.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {cadastro}=require("avaliados/cadastro.cjs");
const {novoId}=require("nucleo/contratos.cjs");
const {sessao}=require("sessoes/contrato.cjs");
const {resultado}=require("funcional/protocolos.cjs");
const {conferir,atipicos}=require("funcional/conferencia.cjs");
const {rotuloPeriodo}=require("nucleo/usabilidade.cjs");
const {linhasRelatorio}=require("relatorios/pdf.cjs");
const {sandbox}=require("diagnostico/sandbox.cjs");
/** @param {()=>unknown} acao @param {string} texto */
function recusa(acao,texto){try{acao();return false;}catch(e){return e instanceof Error&&e.message.includes(texto);}}
/** Registro mínimo para testar confirmação e exportação, nunca dados reais. */
function amostra(){const id=novoId();return {avaliadoId:id,data:'2025-12-10',modelo:'funcional',estado:'concluida',resultados:{'sft-cadeira-30s-v1':150,'sft-244-v1':5.2},testeIds:{'sft-cadeira-30s-v1':novoId(),'sft-244-v1':novoId()}};}
const rapidos=/** @type {[string,string,string,()=>boolean,string?][]} */([
 ['D-R60-01','Provisório não inventa nascimento','Avaliados',()=>{const p=cadastro({nome:'Sem cadastro',nascimento:'',provisorio:true});return p.nascimento===''&&p.provisorio===true;}],
 ['D-R60-02','Cadastro regular exige nome e nascimento','Avaliados',()=>recusa(()=>cadastro({nome:' ',nascimento:'1980-01-01'}),'Informe o nome')&&recusa(()=>cadastro({nome:'Teste',nascimento:''}),'Data inválida')],
 ['D-R60-03','Nome longo indica limite correto','Avaliados',()=>recusa(()=>cadastro({nome:'a'.repeat(141),nascimento:'1980-01-01'}),'140')],
 ['D-R60-04','Conferência diferencia extremos, ausência e zero','Avaliações',()=>conferir('sft-cadeira-30s-v1',150)&&!conferir('sft-cadeira-30s-v1',0)&&!conferir('sft-cadeira-30s-v1',null)&&conferir('cooper-12min-v1',99999)],
 ['D-R60-05','Repetições inválidas são rejeitadas','Avaliações',()=>[-3,'abc',1.5].every(v=>recusa(()=>resultado('sft-cadeira-30s-v1',v),'') )],
 ['D-R60-06','Confirmação atípica mantém medida e identidade','Avaliações',()=>{const a=amostra(),ids=atipicos(a.resultados),s=sessao({...a,atipicosConfirmados:ids});return s.resultados['sft-cadeira-30s-v1']===150&&s.atipicosConfirmados?.[0]===ids[0]&&recusa(()=>sessao({...a,atipicosConfirmados:['inexistente']}),'Confirmação');}],
 ['D-R60-07','Período aberto tem rótulo claro','Resultados',()=>rotuloPeriodo('','')==='Todo o histórico'&&rotuloPeriodo('2025-01-01','')==='Desde 01/01/2025'],
 ['D-R60-08','PDF usa datas e decimais brasileiros','Relatórios',()=>{const a=amostra(),s=sessao(a),l=linhasRelatorio({id:a.avaliadoId,dados:cadastro({nome:'Fictício',nascimento:'1980-01-01'})},{id:novoId(),dados:s},false);return l.some(x=>x.includes('10/12/2025'))&&l.some(x=>x.includes('5,2 s'))&&l.includes('Estado: Concluída');}],
 ['D-R60-09','PDF provisório não inventa idade','Relatórios',()=>{const a=amostra(),l=linhasRelatorio({id:a.avaliadoId,dados:cadastro({nome:'Fictício',nascimento:'',provisorio:true})},{id:novoId(),dados:sessao(a)},true);return l.some(x=>x.includes('Idade: Não informada'));}],
 ['D-R60-10','Nascimento falso em provisório recusado','Avaliados',()=>recusa(()=>cadastro({nome:'Teste',nascimento:'1980-01-01',provisorio:true}),'provisório')]
]);
const completos=/** @type {[string,string,string,()=>boolean|Promise<any>,string?][]} */([
 ['D-R60-11','Criação e promoção do provisório mantêm UUID e sessão','Armazenamento',()=>sandbox(async r=>{const id=novoId(),sid=novoId();const dados=cadastro({nome:'Sem cadastro',nascimento:'',provisorio:true});await r.salvar([{id,tipo:'avaliado',rev:0,dados},{id:sid,tipo:'sessao',rev:0,dados:sessao({avaliadoId:id,data:'2025-01-01',modelo:'funcional',estado:'rascunho'})}]);const p=r.obter(id);await r.salvar([{...p,dados:cadastro({nome:'Fictício',nascimento:'1980-01-01'})}]);return r.obter(id)?.dados.nome==='Fictício'&&r.obter(sid)?.dados.avaliadoId===id;},true),'NATIVO'],
 ['D-R60-12','Transação provisória inválida não grava identidade órfã','Armazenamento',()=>sandbox(async r=>{const id=novoId(),sid=novoId();try{await r.salvar([{id,tipo:'avaliado',rev:0,dados:cadastro({nome:'Fictício',nascimento:'',provisorio:true})},{id:sid,tipo:'sessao',rev:0,dados:sessao({avaliadoId:novoId(),data:'2025-01-01',modelo:'funcional',estado:'rascunho'})}]);return false;}catch{return r.obter(id)===null&&r.obter(sid)===null;}},true),'NATIVO']
]);
module.exports={rapidos,completos};

},
"diagnostico/regressoes-r75.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {novoId}=require("nucleo/contratos.cjs");
const {compromisso,meta,recorrencia,situacao,progresso}=require("planejamento/contrato.cjs");
const {validarEventos}=require("nucleo/eventos.cjs");
const {sinteticos}=require("diagnostico/dados.cjs");
const {validarRegistros}=require("armazenamento/repositorio.cjs");
const {dadosDoAvaliado}=require("privacidade/exportacao.cjs");
const {sandbox}=require("diagnostico/sandbox.cjs");
const backup=require("backup/arquivo.cjs");
const {sessao}=require("sessoes/contrato.cjs");
const {equipamento}=require("equipamentos/contrato.cjs");
const {PROTOCOLO,eh101,suspensao,disponibilidade,tipoCompativel,testePreensao,MANUAL_PRE,MANUAL_INF,leituraProtocolo}=require("muscular/preensao.cjs");
/** Cria fixture inteiramente fictícia para os contratos. */
function amostra(){const [p,q]=sinteticos(2),c={id:novoId(),tipo:'compromisso',rev:1,excluido:false,dados:compromisso({avaliadoId:p.id,data:'2024-02-29',hora:'09:00',titulo:'Fictício'})},m={id:novoId(),tipo:'meta',rev:1,excluido:false,dados:meta({avaliadoId:p.id,indicador:'sft-cadeira-30s-v1',alvo:10,sentido:'maior',arquivada:false})};return {p,q,c,m};}
/** @param {()=>unknown} fn */
function rejeita(fn){try{fn();return false;}catch{return true;}}
const rapidos=/** @type {[string,string,string,()=>boolean,string?][]} */([
 ['D-R75-01','Recorrência civil e ano bissexto','Agenda',()=>recorrencia(amostra().c.dados,30,3).map(c=>c.data).join(',')==='2024-02-29,2024-03-30,2024-04-29'],
 ['D-R75-02','Intervalo, total e horário inválidos recusados','Agenda',()=>{const c=amostra().c.dados;return rejeita(()=>recorrencia(c,0,2))&&rejeita(()=>recorrencia(c,30,13))&&rejeita(()=>compromisso({...c,hora:'25:00'}));}],
 ['D-R75-03','Agenda atrasada não modifica sessão','Agenda',()=>situacao(amostra().c.dados,'2024-03-01')==='atrasada'],
 ['D-R75-04','Metas incompatíveis não classificadas','Metas',()=>progresso(amostra().m.dados,[{data:'2024-01-01',valor:12,origem:'a'},{data:'2024-01-02',valor:8,origem:'b'}]).valor===null],
 ['D-R75-05','Meta de comparação inequívoca, zero preservado','Metas',()=>{const m=amostra().m.dados;return progresso(m,[{data:'2024-01-01',valor:12,origem:'a'}]).estado==='atingida'&&progresso(m,[{data:'2024-01-01',valor:0,origem:'a'}]).valor===0&&progresso(m,[{data:'2024-01-01',valor:8,origem:'a'},{data:'2024-01-01',valor:12,origem:'a'}]).valor===null;}],
 ['D-R75-06','Planejamento órfão e campos extras bloqueados','Armazenamento',()=>{const {p,c,m}=amostra();return rejeita(()=>validarRegistros([c]))&&rejeita(()=>validarRegistros([p,{...m,dados:{...m.dados,extra:'x'}}]));}],
 ['D-R75-07','Cópia individual inclui somente planejamento do UUID','Privacidade e backup',()=>{const {p,q,c,m}=amostra(),outro={...c,id:novoId(),dados:{...c.dados,avaliadoId:q.id}},r=dadosDoAvaliado([p,q,c,m,outro],p.id);return r.length===3&&!r.some(x=>x.id===q.id||x.id===outro.id);}],
 ['D-R75-12','EH101: aliases explícitos e modelo divergente recusado','Equipamentos',()=>eh101({tipo:'dinamometro',modelo:'Camry EH-101'})&&eh101({tipo:'dinamometro',modelo:'',nome:'Camry EH101'})&&!eh101({tipo:'dinamometro',modelo:'EH102',nome:'Camry EH101'})],
 ['D-R75-13','Balança sem modelo sinalizada ao usuário','Equipamentos',()=>!suspensao({tipo:'suspensao',modelo:''})&&disponibilidade({tipo:'suspensao',modelo:''}).includes('força inferior manual')&&suspensao({tipo:'suspensao',modelo:'SINTÉTICO'})],
 ['D-R79-01','Fitmetria e outros dinamômetros disponíveis para registro manual','Equipamentos',()=>{const eq={tipo:'dinamometro',nome:'Fictício Fitmetria',modelo:'Fitmetria',edicao:'A',rev:1};return tipoCompativel(eq,false)&&!eh101(eq)&&!tipoCompativel(eq,true)&&testePreensao({id:novoId(),tipo:'preensao',protocolo:MANUAL_PRE,unidade:'kg',lado:'direito',dominancia:'nao-informada',equipamentoId:novoId(),equipamento:eq,tentativas:[]}).equipamento?.modelo==='Fitmetria';}],
 ['D-R79-02','Registro manual sem instrumento: identidade nula, zero e decimal','Avaliação muscular',()=>{const t=testePreensao({id:novoId(),tipo:'suspensao',protocolo:MANUAL_INF,unidade:'kg',lado:'direito',dominancia:'nao-informada',equipamentoId:null,equipamento:null,perfil200:false,tentativas:[{id:novoId(),valor:0,interrompida:false}]});const ausente=testePreensao({...t,id:novoId(),naoRealizado:true,tentativas:[]}),d=sessao({avaliadoId:novoId(),data:'2024-02-29',modelo:'muscular',estado:'concluida',muscular:[t,ausente]});return t.equipamentoId===null&&t.equipamento===null&&t.tentativas[0].valor===0&&d.muscular?.[1].naoRealizado===true&&rejeita(()=>sessao({...d,muscular:[ausente]}))&&leituraProtocolo('100,5',MANUAL_PRE)===100.5&&rejeita(()=>leituraProtocolo(-1,MANUAL_INF));}],
 ['D-R82-01','CSV tabular escapa fórmulas e preserva números negativos','Relatórios',()=>{const {p}=amostra(),f='sft-alcance-sentado-v1',s=sessao({avaliadoId:p.id,data:'2024-02-29',modelo:'funcional',estado:'concluida',resultados:{[f]:-5},testeIds:{[f]:novoId()}});const c=require("relatorios/pdf.cjs").csvSessao({id:p.id,dados:{nome:'=1+1'}},{id:novoId(),dados:s});return c.includes('Valor')&&c.includes("'=1+1")&&c.includes(';-5;');}],
 ['D-R75-08','Log técnico remove texto e campos pessoais','Segurança',()=>{const r=validarEventos([{codigo:'ERRO_INTERFACE',data:'2025-01-01T00:00:00.000Z',nome:'fictício'},{codigo:'nome pessoal',data:'2025-01-01T00:00:00.000Z'}]);return r.length===1&&Object.keys(r[0]).length===2;}]
]);
const completos=/** @type {[string,string,string,()=>boolean|Promise<any>,string?][]} */([
 ['D-R80-01','Troca de equipamento em rascunho, arquivamento e retomada segura','Avaliação muscular',()=>sandbox(async(r,abrir)=>{
   const {p}=amostra(),eqId=novoId(),sid=novoId(),tid=novoId(),aid=novoId(),eq=equipamento({tipo:'dinamometro',nome:'Fictício',modelo:'EH101',edicao:'A'});
   await r.salvar([{...p,rev:0},{id:eqId,tipo:'equipamento',rev:0,dados:eq}]);
   const t={id:tid,tipo:'preensao',lado:'direito',dominancia:'direita',protocolo:PROTOCOLO,unidade:'kg',equipamentoId:eqId,equipamento:{...eq,rev:1},ajuste:'A',posicao:'Sentada',tentativas:[{id:aid,valor:30,interrompida:false}]};
   const d=sessao({avaliadoId:p.id,data:'2024-02-29',modelo:'muscular',estado:'rascunho',muscular:[t]});
   await r.salvar([{id:sid,tipo:'sessao',rev:0,dados:d}]);
   const manual=sessao({...d,muscular:[{...t,protocolo:MANUAL_PRE,equipamentoId:null,equipamento:null,ajuste:''}]});
   await r.salvar([{...r.obter(sid),dados:manual}]);await r.salvar([{...r.obter(p.id),dados:{...p.dados,arquivado:true}}]);
   const b=await abrir();try{await b.salvar([{...b.obter(sid),dados:sessao({...manual,estado:'concluida'})}]);return false;}catch{}
   await b.salvar([{...b.obter(p.id),dados:{...p.dados,arquivado:false}}]);await b.salvar([{...b.obter(sid),dados:sessao({...manual,estado:'concluida'})}]);
   const c=b.obter(sid).dados;return c.estado==='concluida'&&c.muscular[0].equipamentoId===null&&c.muscular[0].tentativas[0].id===aid;
 },true),'NATIVO'],
 ['D-R84-01','Atualização autenticada mantém revisão de edição concorrente','Armazenamento',()=>sandbox(async(r,abrir)=>{const {p}=amostra();await r.salvar([{...p,rev:0}]);const b=await abrir(),antigo=b.obter(p.id);await r.salvar([{...r.obter(p.id),dados:{...p.dados,nome:'Alterado'}}]);await b.atualizarLeitura();try{await b.salvar([{...antigo,dados:{...antigo.dados,nome:'Conflitante'}}]);return false;}catch{return b.obter(p.id).dados.nome==='Alterado';}},true),'NATIVO'],
 ['D-R75-09','Persistência nativa de cadastro, avaliação funcional, instrumento, preferências, agenda e meta após reabertura','Armazenamento',()=>sandbox(async(r,abrir)=>{
   const {p,c,m}=amostra(),s={id:novoId(),tipo:'sessao',rev:0,dados:sessao({avaliadoId:p.id,data:'2024-02-29',modelo:'funcional',estado:'concluida',resultados:{'sft-cadeira-30s-v1':0},testeIds:{'sft-cadeira-30s-v1':novoId()}})},eq={id:novoId(),tipo:'equipamento',rev:0,dados:equipamento({tipo:'cronometro',nome:'Fictício',edicao:'A'})},pref={id:novoId(),tipo:'preferencias',rev:0,dados:{profissional:'Fictício'}};
   await r.salvar([p,c,m].map(x=>({...x,rev:0})).concat([]));await r.salvar([s,eq,pref]);
   const b=await abrir();return b.exportar().length===6&&JSON.stringify(b.exportar().sort((a,b)=>a.id.localeCompare(b.id)))===JSON.stringify(r.exportar().sort((a,b)=>a.id.localeCompare(b.id)))&&(await b.verificarIntegridade()).estado==='PASS';
 },true),'NATIVO'],
 ['D-R75-10','Recorrência e vínculo: rollback e identidade invariável','Armazenamento',()=>sandbox(async r=>{const {p,q,c}=amostra();await r.salvar([p,q,c].map(x=>({...x,rev:0})));const antes=JSON.stringify(r.exportar());try{await r.salvar([{...c,dados:{...c.dados,avaliadoId:q.id}}]);return false;}catch{}try{await r.salvar([{...c,id:novoId(),rev:0},{...c,id:novoId(),rev:0,dados:{...c.dados,avaliadoId:novoId()}}]);return false;}catch{return JSON.stringify(r.exportar())===antes;}},true),'NATIVO'],
 ['D-R75-11','Backup cifrado com novos registros e restauração nativa','Backup',()=>sandbox(async r=>{const {p,c,m}=amostra(),dados=[p,c,m],arquivo=await backup.exportar(dados,'senha-ficticia-123');const restaurado=await backup.importar(arquivo,'senha-ficticia-123');await r.restaurar(restaurado);return r.listar('compromisso').length===1&&r.listar('meta').length===1&&(await r.verificarIntegridade()).estado==='PASS';},true),'NATIVO']
]);
module.exports={rapidos,completos};

},
"diagnostico/regressoes-r91.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {testesDoModelo,idadeCompativel}=require("sessoes/modelos.cjs");
const {classificarResultado}=require("funcional/classificacao.cjs");
const {linhasRelatorio,modeloRelatorio}=require("relatorios/pdf.cjs");
const {sessao}=require("sessoes/contrato.cjs");
const {cadastro}=require("avaliados/cadastro.cjs");
const {novoId}=require("nucleo/contratos.cjs");
/** @type {ReadonlyArray<[string,string,string,()=>boolean,string?]>} */
const rapidos=Object.freeze([
 ['D-R91-01','Baterias etárias: 18–59 somente Cooper; 60+ seis SFT','Avaliações',()=>testesDoModelo('adulto-18-59').map(t=>t.id).join(',')==='cooper-12min-v1'&&testesDoModelo('senior-60-mais').length===6&&!idadeCompativel('adulto-18-59',60)&&idadeCompativel('senior-60-mais',60)],
 ['D-R91-02','Cooper: classe por idade/sexo e limites da referência','Funcional',()=>classificarResultado('cooper-12min-v1',2500,30,'masculina')==='Boa'&&classificarResultado('cooper-12min-v1',2500,30,'feminina')==='Superior'&&classificarResultado('cooper-12min-v1',2500,30,'nao-informada')===null],
 ['D-R91-03','SFT: sentido do tempo, conversão de unidade e idade','Funcional',()=>classificarResultado('sft-244-v1',3.7,60,'masculina')==='Acima da média'&&classificarResultado('sft-alcance-sentado-v1',-6.35,60,'masculina')==='Na faixa de referência'&&classificarResultado('sft-cadeira-30s-v1',15,95,'feminina')===null],
 ['D-R91-04','PDF: identificação do avaliador e classificação funcional na coluna','Relatórios',()=>{const id=novoId(),p={id,dados:cadastro({nome:'Sintético',nascimento:'1995-01-01',categoria:'masculina'})},t='cooper-12min-v1',s=sessao({avaliadoId:id,data:'2025-01-01',modelo:'funcional',estado:'concluida',resultados:{[t]:2500},testeIds:{[t]:novoId()}}),l=linhasRelatorio(p,{id:novoId(),dados:s},true,'Sintético'),d=modeloRelatorio(l);return l.includes('Avaliador: Sintético')&&d.secoes.some(x=>x.titulo==='Resultados funcionais'&&x.tabela?.linhas.some(x=>x[2]==='Boa'))&&!l.some(x=>x.startsWith('Ressalva:'));}]
]);
module.exports={rapidos};

},
"diagnostico/regressoes-r94.cjs":function(module,exports,require){
// @ts-check
'use strict';
const m=require("estatistica/motor.cjs");
const {novoId}=require("nucleo/contratos.cjs");
const {validarRegistros}=require("armazenamento/repositorio.cjs");
const {dadosDoAvaliado}=require("privacidade/exportacao.cjs");
const {sinteticos}=require("diagnostico/dados.cjs");
const {pdfTreino}=require("estatistica/relatorio.cjs");
/** @param {string} id @param {number} [carga] @param {string} [data] */
function row(id,carga=50,data='2025-01-01'){return {id:novoId(),tipo:'treino',rev:1,excluido:false,dados:m.treino({avaliadoId:id,data,exercicio:'Supino sintético',variante:'',grupo:'Peito',series:3,repeticoes:10,carga})};}
/** @type {ReadonlyArray<[string,string,string,()=>boolean,string?]>} */
const rapidos=Object.freeze([
 ['D-R94-01','Carga externa: volume e 1RM Epley','Estatística de treinamento',()=>{const t=row(novoId()).dados;return t.volume===1500&&m.epley(t)===66.67&&m.epley(row(novoId(),0).dados)===null;}],
 ['D-R94-02','Recorde diário, variação e frequência','Estatística de treinamento',()=>{const id=novoId(),rows=[row(id,50),row(id,40),row(id,60,'2025-01-08')],x=m.analisar(rows)[0],r=m.resumo(rows);return x.primeira===50&&x.ultima===60&&x.percentual===20&&x.progressoes===1&&r.dias===2&&r.volume===4500;}],
 ['D-R94-03','UUID: isolamento, backup individual e rejeição de vínculo ausente','Estatística de treinamento',()=>{const [p,q]=sinteticos(2),a=row(p.id),b=row(q.id),reg=[p,q,a,b];if(validarRegistros(reg).size!==4||m.recorte([a,b],p.id,'2025-01-01','2025-01-31').length!==1||dadosDoAvaliado(reg,p.id).some(r=>r.id===q.id||r.id===b.id))return false;const recibo={id:novoId(),tipo:'treino-importacao',rev:1,excluido:false,dados:m.reciboImportacao({avaliadoId:p.id,data:'2025-01-01',itens:[{id:a.id,rev:1}]})};if(m.planoReversao(recibo,[...reg,recibo]).map(x=>x.id).join()!==[a.id,recibo.id].join())return false;try{validarRegistros([p,b]);return false;}catch{return true;}}],
 ['D-R94-04','PDF de treinamento: conteúdo e assinatura estruturada','Relatórios',()=>{const r=row(novoId()),pdf=pdfTreino('Fictício','2025-01-01','2025-01-01',[r],[r],'Parecer sintético',true,{nome:'Profissional fictício',cref:'',estabelecimento:'',contato:'',cor:'#17568c',logo:''});return pdf.length>1000&&new TextDecoder().decode(pdf).startsWith('%PDF-1.4');}]
]);
module.exports={rapidos};

},
"diagnostico/sandbox.cjs":function(module,exports,require){
// @ts-check
'use strict';
const idb=require("armazenamento/indexeddb.cjs");
const {Repositorio}=require("armazenamento/repositorio.cjs");
const {novoId}=require("nucleo/contratos.cjs");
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

},
"equipamentos/contrato.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {texto,exigir,objetoDados,dataCivil}=require("nucleo/contratos.cjs");
/** Registra identificação e edição do instrumento; cadastro não comprova validade.
 * @param {unknown} dados */
function equipamento(dados){
  exigir(objetoDados(dados),'REGISTRO','Dados inválidos.');
  exigir(typeof dados.tipo==='string'&&['cronometro','dinamometro','suspensao','outro'].includes(dados.tipo),'EQUIPAMENTO','Tipo inválido.');
  const calibracao=dados.calibracao?dataCivil(dados.calibracao):null,validade=dados.validadeCalibracao?dataCivil(dados.validadeCalibracao):null,certificado=texto(dados.certificado??'',120);
  exigir(!calibracao||!validade||calibracao<=validade,'EQUIPAMENTO','A validade não pode ser anterior à calibração informada.');
  return {tipo:dados.tipo,nome:texto(dados.nome,120,true),modelo:texto(dados.modelo??'',120),edicao:texto(dados.edicao??'',80,true),observacoes:texto(dados.observacoes??'',600),...(calibracao?{calibracao}:{}),...(validade?{validadeCalibracao:validade}:{}),...(certificado?{certificado}:{})};
}
/** Estado informativo de datas declaradas; não comprova calibração nem validade científica.
 * @param {{calibracao?:string,validadeCalibracao?:string}} dados @param {string} hoje */
function estadoCalibracao(dados,hoje){dataCivil(hoje);if(dados.calibracao&&dados.calibracao>hoje)return 'Data futura — conferir';if(!dados.validadeCalibracao)return 'Validade não informada';return dados.validadeCalibracao<hoje?'Validade informada vencida':'Validade informada até '+dados.validadeCalibracao;}
module.exports={equipamento,estadoCalibracao};

},
"estatistica/backup.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {exigir,idValido,objetoDados,copiar}=require("nucleo/contratos.cjs");
const {novoSal,derivar,cifrar,abrir}=require("seguranca/cofre.cjs");
const {validarRegistros,simularRestauracao}=require("armazenamento/repositorio.cjs");
const FORMATO='evoluforce-estatistica-treino',VERSAO=1,LIMITE=25000000;
/** Backup portátil e cifrado de registros de treino de um UUID, sem cadastro ou dados de outra pessoa.
 * @param {import('./motor.cjs').RegistroTreino[]} registros @param {string} id @param {string} senha */
async function exportarTreinos(registros,id,senha){
  exigir(idValido(id),'VINCULO','Selecione um avaliado válido.');
  const dados=registros.filter(r=>r.tipo==='treino'&&r.dados.avaliadoId===id).map(copiar);
  const sal=novoSal(),chave=await derivar(senha,sal),envelope=await cifrar(chave,{avaliadoId:id,registros:dados},FORMATO+':'+VERSAO);
  const pacote=JSON.stringify({formato:FORMATO,versao:VERSAO,sal,envelope});exigir(pacote.length<=LIMITE,'LIMITE','Backup de treino excede 25 MB.');return pacote;
}
/** Autentica e prepara somente registros do avaliado escolhido; nenhuma escrita.
 * @param {string} conteudo @param {string} senha @param {string} id @param {unknown[]} atuais */
async function prepararTreinos(conteudo,senha,id,atuais){
  exigir(typeof conteudo==='string'&&conteudo.length<=LIMITE,'LIMITE','Backup de treino excede 25 MB.');
  let pacote;try{pacote=JSON.parse(conteudo);}catch{throw Error('Arquivo de treinamento inválido.');}
  exigir(objetoDados(pacote)&&pacote.formato===FORMATO&&pacote.versao===VERSAO&&typeof pacote.sal==='string'&&objetoDados(pacote.envelope)&&Object.keys(pacote).length===4,'FORMATO','Backup de treinamento incompatível.');
  const payload=await abrir(await derivar(senha,pacote.sal),/** @type {{v:number,iv:string,cifra:string}} */(pacote.envelope),FORMATO+':'+VERSAO);
  exigir(payload&&payload.avaliadoId===id&&Array.isArray(payload.registros)&&payload.registros.length<=50000,'VINCULO','Arquivo pertence a outro avaliado ou está inválido.');
  const base=validarRegistros(atuais),p=base.get(id);exigir(p&&p.tipo==='avaliado'&&!p.excluido,'VINCULO','Avaliado não encontrado.');
  exigir(payload.registros.every((/** @type {any} */ r)=>r&&r.tipo==='treino'&&!r.excluido&&r.dados?.avaliadoId===id),'VINCULO','Arquivo contém registros fora do avaliado selecionado.');
  const plano=simularRestauracao(atuais,[p,...payload.registros]);return plano;
}
module.exports={exportarTreinos,prepararTreinos};

},
"estatistica/motor.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {exigir,objetoDados,idValido,dataCivil,decimal,texto}=require("nucleo/contratos.cjs");
const {hojeCivil}=require("nucleo/data-coleta.cjs");
const {somarDias}=require("planejamento/contrato.cjs");
/** Grupos e limites equivalentes ao motor P2 do EvoluFísico2, main fde999a. */
const GRUPOS=Object.freeze(['Peito','Costas','Ombros','Bíceps','Tríceps','Quadríceps','Posteriores','Glúteos','Panturrilhas','Abdômen','Outros']);
/** @param {number} n */
const arredondar=n=>Math.round(n*100)/100;
/** @param {string} s */
const chaveTexto=s=>s.trim().replace(/\s+/g,' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
/** Registra carga externa, nunca medidas de avaliação. Dados canônicos e vínculo UUID.
 * @param {unknown} entrada */
function treino(entrada){
  exigir(objetoDados(entrada)&&idValido(entrada.avaliadoId),'VINCULO','Selecione um avaliado válido.');
  const exercicio=texto(entrada.exercicio,100,true).replace(/\s+/g,' '),variante=texto(entrada.variante??'',80).replace(/\s+/g,' ');
  exigir(exercicio.length>=2,'TREINO','Informe o exercício (2 a 100 caracteres).');
  const grupo=entrada.grupo;exigir(typeof grupo==='string'&&GRUPOS.includes(grupo),'TREINO','Selecione o grupo muscular.');
  const data=dataCivil(entrada.data),series=decimal(entrada.series),repeticoes=decimal(entrada.repeticoes),carga=decimal(entrada.carga);
  exigir(series!==null&&Number.isInteger(series)&&series>=1&&series<=30,'TREINO','Séries devem estar entre 1 e 30.');
  exigir(repeticoes!==null&&Number.isInteger(repeticoes)&&repeticoes>=1&&repeticoes<=100,'TREINO','Repetições devem estar entre 1 e 100.');
  exigir(carga!==null&&carga>=0&&carga<=1000,'TREINO','Informe uma carga entre 0 e 1000 kg; zero é permitido.');
  const resultado={avaliadoId:entrada.avaliadoId,data,exercicio,variante,grupo,series,repeticoes,carga};
  return {...resultado,volume:volume(resultado)};
}
/** @typedef {ReturnType<typeof treino>} Treino */
/** @typedef {{id:string,rev:number,tipo:string,dados:Treino}} RegistroTreino */
/** Volume externo; zero preservado. @param {{series:number,repeticoes:number,carga:number}} t */
function volume(t){return arredondar(t.series*t.repeticoes*t.carga);}
/** Epley conforme origem: não extrapolar >12 reps ou carga zero. @param {Treino} t */
function epley(t){return t.carga>0&&t.repeticoes<=12?(t.repeticoes===1?t.carga:arredondar(t.carga*(1+t.repeticoes/30))):null;}
/** Identidade por exercício, grupo e variante, sem acentos. @param {Treino} t */
function chaveExercicio(t){return JSON.stringify([chaveTexto(t.exercicio),t.grupo,chaveTexto(t.variante)]);}
/** Intervalo restrito à data civil local, sem dados futuros. @param {string} inicio @param {string} fim @param {string} [referencia] */
function periodo(inicio,fim,referencia=hojeCivil()){const a=dataCivil(inicio),b=dataCivil(fim);exigir(a<=b&&b<=referencia,'DATA','Informe um período válido, sem datas futuras.');return {inicio:a,fim:b};}
/** Nunca agrega dados de pessoas diferentes. @param {RegistroTreino[]} registros @param {string} id @param {string} inicio @param {string} fim @param {string} grupo */
function recorte(registros,id,inicio,fim,grupo='todos'){return registros.filter(r=>r.dados.avaliadoId===id&&r.dados.data>=inicio&&r.dados.data<=fim&&(grupo==='todos'||r.dados.grupo===grupo)).sort((a,b)=>a.dados.data.localeCompare(b.dados.data)||a.id.localeCompare(b.id));}
/** @typedef {{chave:string,nome:string,grupo:string,variante:string,registros:number,series:number,volume:number,maiorCarga:number|null,dataRecorde:string|null,maiorVolume:number|null,maior1RM:number|null,pontos:{data:string,carga:number,volume:number}[],primeira:number|null,ultima:number|null,delta:number|null,percentual:number|null,progressoes:number}} Exercicio */
/** Consolida catálogo histórico e análise do período; histórico fora do recorte não entra em indicadores.
 * @param {RegistroTreino[]} registros @param {RegistroTreino[]} catalogo */
function analisar(registros,catalogo=registros){
  /** @type {Map<string,Exercicio>} */const mapa=new Map();
  /** @type {Map<string,Map<string,{data:string,carga:number,volume:number}>>} */const diarios=new Map();
  for(const r of [...catalogo,...registros]){const t=r.dados,k=chaveExercicio(t);if(!mapa.has(k)){mapa.set(k,{chave:k,nome:t.exercicio,grupo:t.grupo,variante:t.variante,registros:0,series:0,volume:0,maiorCarga:null,dataRecorde:null,maiorVolume:null,maior1RM:null,pontos:[],primeira:null,ultima:null,delta:null,percentual:null,progressoes:0});diarios.set(k,new Map());}}
  for(const r of registros){const t=r.dados,k=chaveExercicio(t),x=mapa.get(k),d=diarios.get(k);if(!x||!d)continue;
    x.registros++;x.series+=t.series;x.volume=arredondar(x.volume+volume(t));
    if(x.maiorCarga===null||t.carga>x.maiorCarga||t.carga===x.maiorCarga&&t.data<(x.dataRecorde||'')){x.maiorCarga=t.carga;x.dataRecorde=t.data;}
    x.maiorVolume=Math.max(x.maiorVolume??0,volume(t));const rm=epley(t);if(rm!==null)x.maior1RM=Math.max(x.maior1RM??0,rm);
    const anterior=d.get(t.data);if(!anterior||t.carga>anterior.carga||t.carga===anterior.carga&&volume(t)>anterior.volume)d.set(t.data,{data:t.data,carga:t.carga,volume:volume(t)});
  }
  for(const [k,x] of mapa){x.pontos=[...(diarios.get(k)?.values()||[])].sort((a,b)=>a.data.localeCompare(b.data));if(!x.pontos.length)continue;
    x.primeira=x.pontos[0].carga;x.ultima=x.pontos.at(-1)?.carga??null;
    if(x.pontos.length>=2&&x.ultima!==null){x.delta=arredondar(x.ultima-x.primeira);x.percentual=x.primeira>0?arredondar(x.delta/x.primeira*100):null;}
    let pico=-1;x.pontos.forEach((p,i)=>{if(p.carga>pico){if(i)x.progressoes++;pico=p.carga;}});
  }
  return [...mapa.values()].sort((a,b)=>(b.maiorCarga??-1)-(a.maiorCarga??-1)||b.volume-a.volume||a.nome.localeCompare(b.nome,'pt-BR'));
}
/** Totais, distribuição muscular e frequência observada (dias, não sessões inferidas).
 * @param {RegistroTreino[]} registros @param {Exercicio[]} exercicios */
function resumo(registros,exercicios=analisar(registros)){
  const grupos=GRUPOS.map(grupo=>({grupo,series:0,volume:0})),porGrupo=new Map(grupos.map(g=>[g.grupo,g])),dias=new Set();
  let series=0,repeticoes=0,total=0;
  for(const r of registros){const t=r.dados,v=volume(t),g=porGrupo.get(t.grupo);series+=t.series;repeticoes+=t.series*t.repeticoes;total+=v;dias.add(t.data);if(g){g.series+=t.series;g.volume=arredondar(g.volume+v);}}
  return {registros:registros.length,series,repeticoes,volume:arredondar(total),dias:dias.size,exercicios:exercicios.filter(x=>x.registros).length,progressoes:exercicios.reduce((s,x)=>s+x.progressoes,0),grupos:grupos.filter(g=>g.series).sort((a,b)=>b.series-a.series)};
}
/** Oito semanas civis, segunda a domingo, incluindo semana parcial; independente do filtro temporal.
 * @param {RegistroTreino[]} registros @param {string} referencia */
function semanas(registros,referencia){const d=new Date(referencia+'T12:00:00Z'),segunda=somarDias(referencia,-(d.getUTCDay()+6)%7),blocos=Array.from({length:8},(_,i)=>({data:somarDias(segunda,(i-7)*7),volume:0,series:0}));
  for(const r of registros){const t=r.dados;if(t.data<blocos[0].data||t.data>referencia)continue;for(let i=7;i>=0;i--)if(t.data>=blocos[i].data){blocos[i].volume=arredondar(blocos[i].volume+volume(t));blocos[i].series+=t.series;break;}}return blocos;}
/** Recibo cifrado de importação, apenas identidades novas e revisões iniciais.
 * @param {unknown} entrada */
function reciboImportacao(entrada){
  exigir(objetoDados(entrada)&&idValido(entrada.avaliadoId)&&Array.isArray(entrada.itens)&&entrada.itens.length>0&&entrada.itens.length<=50000,'BACKUP','Recibo de importação inválido.');
  const data=dataCivil(entrada.data);const ids=new Set();
  const itens=entrada.itens.map(x=>{exigir(objetoDados(x)&&idValido(x.id)&&typeof x.rev==='number'&&Number.isSafeInteger(x.rev)&&x.rev>=1&&!ids.has(x.id),'BACKUP','Identidade de importação inválida.');ids.add(x.id);return {id:x.id,rev:x.rev};});
  return {avaliadoId:entrada.avaliadoId,data,itens};
}
/** Reverte exclusivamente registros novos da importação não modificados. CAS impede alterações concorrentes.
 * @param {any} recibo @param {any[]} registros */
function planoReversao(recibo,registros){
  exigir(recibo?.tipo==='treino-importacao'&&!recibo.excluido,'BACKUP','Importação não localizada.');
  const dados=reciboImportacao(recibo.dados),mapa=new Map(registros.map(r=>[r.id,r]));
  const itens=dados.itens.map(x=>mapa.get(x.id));
  exigir(itens.every((x,i)=>x&&!x.excluido&&x.tipo==='treino'&&x.dados.avaliadoId===dados.avaliadoId&&x.rev===dados.itens[i].rev),'CONFLITO','Há registros importados alterados ou excluídos. Reversão não executada.');
  return [...itens.map(x=>({id:x.id,tipo:x.tipo,rev:x.rev,dados:null,excluido:true})),{id:recibo.id,tipo:recibo.tipo,rev:recibo.rev,dados:null,excluido:true}];
}
module.exports={GRUPOS,treino,volume,epley,chaveExercicio,periodo,recorte,analisar,resumo,semanas,reciboImportacao,planoReversao};

},
"estatistica/relatorio.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {gerar}=require("relatorios/render-pdf.cjs");
const {analisar,resumo,semanas}=require("estatistica/motor.cjs");
const {dataBr}=require("nucleo/usabilidade.cjs");
const {hojeCivil}=require("nucleo/data-coleta.cjs");
/** @param {number|null} n */
const kg=n=>n===null?'—':n.toLocaleString('pt-BR',{maximumFractionDigits:2})+' kg';
/** Relatório local baseado nos mesmos registros e filtros da tela. @param {string} nome @param {string} inicio @param {string} fim @param {import('./motor.cjs').RegistroTreino[]} registros @param {import('./motor.cjs').RegistroTreino[]} catalogo @param {string} parecer @param {boolean} historico @param {Parameters<typeof gerar>[1]} perfil */
function pdfTreino(nome,inicio,fim,registros,catalogo,parecer,historico,perfil){
  if(historico&&registros.length>10000)throw Error('Reduza o período ou desmarque o histórico detalhado (limite de 10.000 registros).');
  const ex=analisar(registros,catalogo),r=resumo(registros,ex),w=semanas(catalogo,hojeCivil()),maxSemana=Math.max(1,...w.map(x=>x.volume));
  /** @type {import('../relatorios/render-pdf.cjs').SecaoPdf[]} */
  const secoes=[{titulo:'Identificação e período',linhas:['Avaliado: '+nome,'Período: '+(inicio==='1900-01-01'?'Todo o histórico até '+dataBr(fim):dataBr(inicio)+' a '+dataBr(fim)),'Carga externa de treinamento, independente das avaliações musculares.']},
    {titulo:'Resumo do treinamento',linhas:['Registros: '+r.registros+' | Dias com registro: '+r.dias,'Séries: '+r.series+' | Repetições: '+r.repeticoes+' | Volume externo: '+kg(r.volume),'Exercícios no período: '+r.exercicios+' | Progressões de recorde: '+r.progressoes]},
    {titulo:'Séries por grupo muscular',linhas:['Distribuição percentual por séries; valores absolutos em cada rótulo.'],barras:r.grupos.map(g=>({rotulo:g.grupo+' · '+g.series+' séries',valor:r.series?g.series/r.series*100:0}))},
    {titulo:'Volume semanal',linhas:['Últimas oito semanas até hoje, independente do filtro de período. Barras relativas à maior semana; carga absoluta indicada.'],barras:w.map(x=>({rotulo:dataBr(x.data)+' · '+kg(x.volume),valor:x.volume/maxSemana*100}))},
    {titulo:'Exercícios, evolução e recordes',linhas:['1RM estimado por Epley para 1–12 repetições e carga positiva. Ausência não significa zero.'],tabela:{cabecalho:['Exercício / variante / grupo','Primeira → última','Δ carga / %','Recorde / 1RM','Situação'],pesos:[.29,.19,.16,.19,.17],linhas:ex.map(x=>[[x.nome,x.variante,x.grupo].filter(Boolean).join(' · '),kg(x.primeira)+' → '+kg(x.ultima),kg(x.delta)+' / '+(x.percentual===null?'—':x.percentual+'%'),kg(x.maiorCarga)+' / '+kg(x.maior1RM),!x.registros?'Sem registros':x.delta===null?'Uma data':x.delta===0?'Sem progressão':x.delta>0?'Progrediu':'Redução'])}}];
  if(historico)secoes.push({titulo:'Histórico detalhado',linhas:[],tabela:{cabecalho:['Data','Exercício / variante','Séries × reps','Carga','Volume'],pesos:[.16,.35,.17,.16,.16],linhas:registros.map(r=>[dataBr(r.dados.data),[r.dados.exercicio,r.dados.variante,r.dados.grupo].filter(Boolean).join(' · '),r.dados.series+' × '+r.dados.repeticoes,kg(r.dados.carga),kg(r.dados.volume)])}});
  if(parecer.trim())secoes.push({titulo:'Parecer do profissional',linhas:[parecer.trim()]});
  return gerar({titulo:'Estatística de treinamento',subtitulo:nome,compacto:true,rodape:'EvoluForce',secoes},perfil);
}
module.exports={pdfTreino};

},
"funcional/classificacao.cjs":function(module,exports,require){
// @ts-check
'use strict';
// Jones & Rikli, Journal on Active Aging (2002), tabelas 1/2, p.28:
// https://professor.ufop.br/sites/default/files/lenice/files/senior_fitness_test_rikli02.pdf
// Faixas centrais de 50% por sexo/idade. Polegadas e jardas mantidas como unidade de referência;
// a entrada do aplicativo é convertida exatamente de cm e m. Menor tempo no 8-foot up-and-go é melhor.
const SFT={
 'sft-cadeira-30s-v1':{masculina:[[14,19],[12,18],[12,17],[11,17],[10,15],[8,14],[7,12]],feminina:[[12,17],[11,16],[10,15],[10,15],[9,14],[8,13],[4,11]],divisor:1},
 'sft-flexao-30s-v1':{masculina:[[16,22],[15,21],[14,21],[13,19],[13,19],[11,17],[10,14]],feminina:[[13,19],[12,18],[12,17],[11,17],[10,16],[10,15],[8,13]],divisor:1},
 'sft-alcance-sentado-v1':{masculina:[[-2.5,4],[-3,3],[-3.5,2.5],[-4,2],[-5.5,1.5],[-5.5,.5],[-6.5,-.5]],feminina:[[-.5,5],[-.5,4.5],[-1,4],[-1.5,3.5],[-2,3],[-2.5,2.5],[-4.5,1]],divisor:2.54},
 'sft-costas-v1':{masculina:[[-6.5,0],[-7.5,-1],[-8,-1],[-9,-2],[-9.5,-2],[-10,-3],[-10.5,-4]],feminina:[[-3,1.5],[-3.5,1.5],[-4,1],[-5,.5],[-5.5,0],[-7,-1],[-8,-1]],divisor:2.54},
 'sft-244-v1':{masculina:[[3.8,5.6],[4.3,5.7],[4.2,6],[4.6,7.2],[5.2,7.6],[5.3,8.9],[6.2,10]],feminina:[[4.4,6],[4.8,6.4],[4.9,7.1],[5.2,7.4],[5.7,8.7],[6.2,9.6],[7.3,11.5]],divisor:1},
 'sft-6min-v1':{masculina:[[610,735],[560,700],[545,680],[470,640],[445,605],[380,570],[305,500]],feminina:[[545,660],[500,635],[480,615],[430,585],[385,540],[340,510],[275,440]],divisor:.9144}
};
// Cooper (1982), tabela 1.1 publicada pela CEV/UECE (Comunicado 14/2023, p.3).
// https://www.cev.uece.br/wp-content/uploads/2023/02/comunicado142023cev.pdf
// Limites discretos de 10 m: comparação na resolução da tabela, preservado o valor bruto.
const COOPER={
 masculina:[[2090,2210,2520,2780,3000],[1960,2120,2410,2650,2830],[1900,2100,2410,2520,2720],[1830,2000,2250,2470,2660],[1660,1880,2100,2330,2540],[1400,1650,1940,2130,2490]],
 feminina:[[1610,1910,2090,2310,2430],[1550,1800,1980,2170,2330],[1510,1700,1970,2090,2240],[1420,1590,1800,2010,2160],[1350,1510,1700,1910,2090],[1260,1400,1600,1760,1900]]
};
/** @param {string} id @param {number|null|undefined} valor @param {number|null|undefined} idade @param {string} categoria */
function classificarResultado(id,valor,idade,categoria){
 if(typeof valor!=='number'||!Number.isFinite(valor))return null;
 if(typeof idade!=='number'||!Number.isInteger(idade)||idade<18||idade>150||(categoria!=='masculina'&&categoria!=='feminina'))return null;
 if(id==='cooper-12min-v1'){
   if(valor<0||valor>10000)return null;
   const faixa=idade<20?0:Math.min(5,Math.floor((idade-20)/10)+1),[fraca,media,boa,excelente,superior]=COOPER[categoria][faixa],m=Math.round(valor/10)*10;
   return m<fraca?'Muito fraca':m<media?'Fraca':m<boa?'Média':m<excelente?'Boa':m<=superior?'Excelente':'Superior';
 }
 if(!Object.hasOwn(SFT,id)||idade<60||idade>94)return null;
 if((id==='sft-cadeira-30s-v1'||id==='sft-flexao-30s-v1')&&(!Number.isInteger(valor)||valor<0))return null;
 if(id==='sft-244-v1'&&valor<=0||id==='sft-6min-v1'&&valor<0)return null;
 const tabela=SFT[/** @type {keyof typeof SFT} */(id)], [min,max]=tabela[categoria][Math.floor((idade-60)/5)],v=valor/tabela.divisor,menorMelhor=id==='sft-244-v1',eps=1e-8;
 if(v<min-eps)return menorMelhor?'Acima da média':'Abaixo da média';
 if(v>max+eps)return menorMelhor?'Abaixo da média':'Acima da média';
 return 'Na faixa de referência';
}
const FONTE_SFT='SFT: Jones e Rikli (2002), tabelas 1–2 (60–94 anos); comparação referencial, protocolos padronizados.';
const FONTE_COOPER='Cooper (1982), tabela reproduzida pela CEV/UECE (2023); distância de referência arredondada a 10 m.';
module.exports={classificarResultado,FONTE_SFT,FONTE_COOPER};

},
"funcional/conferencia.cjs":function(module,exports,require){
// @ts-check
'use strict';
/** Limites de conferência de digitação, NÃO limites fisiológicos/normativos.
 * São hipóteses da auditoria R45; não constituem diagnóstico nem bloqueiam dado confirmado. */
const faixas=/** @type {Record<string,[number,number]>} */({
 'sft-cadeira-30s-v1':[0,45],'sft-flexao-30s-v1':[0,50],'sft-alcance-sentado-v1':[-60,60],
 'sft-costas-v1':[-60,60],'sft-244-v1':[1.5,30],'sft-6min-v1':[50,1000],'cooper-12min-v1':[300,4500]
});
/** Identifica valor que merece revisão humana; ausência e zero não são confundidos.
 * @param {string} id @param {number|null|undefined} v */
function conferir(id,v){const f=faixas[id];return !!(f&&typeof v==='number'&&(v<f[0]||v>f[1]));}
/** @param {Record<string,number|null>} resultados */
function atipicos(resultados){return Object.keys(resultados).filter(id=>conferir(id,resultados[id])).sort();}
module.exports={conferir,atipicos,faixas};

},
"funcional/cronometro.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {exigir}=require("nucleo/contratos.cjs");
/** Cronômetro monotônico com pausa e reinício. A medida nunca é salva automaticamente. */
class Cronometro {
  /** @param {()=>number} [relogio] */
  constructor(relogio=()=>performance.now()){
    this.relogio=relogio;this.acumulado=0;
    /** @type {number|null} */ this.inicio=null;
  }
  /** Inicia ou retoma; chamada repetida não perde tempo acumulado. */
  iniciar(){if(this.inicio===null)this.inicio=this.relogio();}
  /** Retorna segundos decorridos, sem depender da hora civil. */
  segundos(){return (this.acumulado+(this.inicio===null?0:Math.max(0,this.relogio()-this.inicio)))/1000;}
  /** Pausa e preserva o tempo medido. */
  pausar(){if(this.inicio!==null){this.acumulado=this.segundos()*1000;this.inicio=null;}}
  /** Reinicia somente mediante ação explícita. */
  zerar(){this.inicio=null;this.acumulado=0;}
  /** Converte a medida parada em segundos com duas casas, sem aceitar zero. */
  medida(){const valor=Math.round(this.segundos()*100)/100;exigir(this.inicio===null&&valor>0,'CRONOMETRO','Pause o cronômetro e registre uma medida positiva.');return valor;}
}
module.exports={Cronometro};

},
"funcional/protocolos.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {decimal,exigir}=require("nucleo/contratos.cjs");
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

},
"funcional/sft-normas.cjs":function(module,exports,require){
// @ts-check
'use strict';
// Tabelas históricas recuperadas da versão própria HOM34 (linhas 5147–5179), fonte UDESC p. 6–9.
// Preservar valores impressos e ambiguidades; não converter unidades por presunção.
const FONTE='SFT · tabela do PDF fornecido · v1 (p. 6–9)';
// Não transforma uma transcrição histórica em norma científica validada.
const AVISO_NORMA='Classificação experimental (pdf-v1). Unidades e limites normativos em revisão; não utilizar para decisões clínicas.';
const CLASSES=['Muito fraco','Fraco','Regular','Bom','Muito bom'];
// Cada coluna etária contém os cinco intervalos inclusivos, na ordem acima.
// null = extremo aberto; pares [mínimo, máximo]. Preservamos as inconsistências impressas.
const TABELAS={
 'sft-cadeira-v1':{
 feminino:[[[null,12],[13,15],[16,17],[18,20],[21,null]],[[null,12],[13,14],[15,16],[17,19],[20,null]],[[null,11],[12,13],[14,16],[17,18],[19,null]],[[null,10],[11,13],[13,15],[16,18],[19,null]],[[null,10],[11,12],[13,14],[15,16],[17,null]],[[null,9],[10,11],[12,13],[14,15],[16,null]],[[null,8],[9,10],[11,12],[12,15],[15,null]]],
 masculino:[[[null,13],[14,15],[16,17],[18,20],[21,null]],[[null,11],[12,14],[15,16],[17,19],[20,null]],[[null,11],[12,13],[14,16],[17,18],[19,null]],[[null,10],[11,13],[14,15],[16,18],[19,null]],[[null,9],[10,11],[12,13],[14,16],[17,null]],[[null,7],[8,10],[11,12],[13,15],[16,null]],[[null,7],[8,9],[9,11],[11,13],[14,null]]]},
 'sft-braco-v1':{
 masculino:[[[null,15],[16,18],[19,20],[21,23],[24,null]],[[null,14],[15,17],[18,20],[21,23],[24,null]],[[null,13],[14,16],[17,19],[20,22],[23,null]],[[null,12],[13,15],[16,17],[18,20],[21,null]],[[null,12],[13,15],[15,17],[18,20],[21,null]],[[null,10],[11,13],[14,15],[16,17],[18,null]],[[null,9],[10,11],[12,13],[14,15],[16,null]]],
 feminino:[[[null,13],[14,15],[16,18],[19,21],[22,null]],[[null,11],[12,14],[15,17],[18,20],[21,null]],[[null,11],[12,14],[15,16],[17,19],[20,null]],[[null,10],[11,13],[14,16],[17,18],[19,null]],[[null,9],[10,11],[12,14],[15,17],[18,null]],[[null,7],[8,10],[11,13],[14,16],[17,null]],[[null,6],[7,9],[10,11],[12,14],[15,null]]]},
 'sft-alcance-v1':{
 masculino:[[[null,-3.4],[-3.3,-0.6],[-0.5,1.8],[1.9,4.6],[4.7,null]],[[null,-3.9],[-3.8,-1.1],[-1,1.1],[1.2,3.9],[4,null]],[[null,-3.9],[-3.8,-1.2],[-1.1,1.1],[1.2,3.8],[3.9,null]],[[null,-5],[-4.9,-2.3],[-2.2,0.1],[0,2.8],[2.9,null]],[[null,-6.2],[-6.1,-3.2],[-3.1,-0.8],[-0.7,2.2],[2.3,null]],[[null,-5.9],[-5.8,-3.5],[-3.4,-1.3],[-1.2,1.1],[1.2,null]],[[null,-7.2],[-7.1,-4.7],[-4.6,-2.5],[-2.4,0],[0.1,null]]],
 feminino:[[[null,-1.3],[-1.2,1.1],[1.2,3.1],[3.2,5.5],[5.6,null]],[[null,-1],[-0.9,1.1],[1.2,2.9],[3,5],[5.1,null]],[[null,-1.7],[-1.6,0.5],[0.6,2.3],[2.4,4.5],[4.6,null]],[[null,-2],[-1.9,0.2],[0.3,2.1],[2.2,4.4],[4.5,null]],[[null,-2.6],[-2.5,-0.4],[-0.3,1.4],[1.5,3.6],[3.7,null]],[[null,-3.2],[-3.1,-1],[-0.9,0.8],[0.9,3],[3.1,null]],[[null,-5.1],[-5,-2.7],[-2.6,-0.7],[-0.6,1.7],[1.8,null]]]},
 'sft-costas-v1':{
 masculino:[[[null,-7.4],[-7.3,-4.6],[-4.5,-2.2],[-2.1,0.6],[0.7,null]],[[null,-8.2],[-8.1,-5.3],[-5.2,-2.9],[-2.8,0],[0.1,null]],[[null,-8.6],[-8.5,-5.7],[-5.6,-3.3],[-3.2,-0.4],[-0.3,null]],[[null,-9.9],[-9.8,-6.9],[-6.8,-4.31],[-4.2,-1.3],[-1.2,null]],[[null,-10.5],[-10.4,-7.1],[-7,-4.3],[-4.2,-1.2],[-1.1,null]],[[null,-10.2],[-10,-7.4],[-7.3,-5],[-4.9,-2.2],[-2.1,null]],[[null,-11.2],[-11.1,-8.4],[-8.3,-6],[-5.9,-3.2],[-3.1,null]]],
 feminino:[[[null,-3.6],[-3.5,-1.6],[-1.5,0.2],[0.3,1.9],[2,null]],[[null,-4.3],[-4.2,-2.1],[-2,-0.3],[-0.2,1.9],[2,null]],[[null,-4.9],[-4.8,-2.6],[-2.5,-0.8],[-0.7,1.5],[1.6,null]],[[null,-5.5],[-5.4,-3.1],[-3,-1.1],[-1,1.3],[1.4,null]],[[null,-6.1],[-6,-3.7],[-3.6,-1.6],[-1.5,0.9],[1,null]],[[null,-7.7],[-7.6,-5],[-4.9,-2.8],[-2.7,-0.1],[0,null]],[[null,-8.9],[-8.8,-5.8],[-5.7,-3.2],[-3.1,-0.1],[0,null]]]},
 'sft-agilidade-v1':{
 masculino:[[[5.8,null],[5,5.7],[4.4,4.9],[3.6,4.3],[null,3.5]],[[6.1,null],[5.4,6],[4.8,5.3],[4.1,4.7],[null,4]],[[6.4,null],[5.6,6.3],[5,5.5],[4.2,4.9],[null,4.1]],[[7.5,null],[6.4,7.4],[5.4,6.3],[4.3,5.3],[null,4.2]],[[7.9,null],[6.9,7.8],[6,6.8],[4.9,5.9],[null,4.8]],[[9.4,null],[7.9,9.3],[6.5,7.8],[5,6.4],[null,4.9]],[[10.5,null],[8.8,10.4],[7.4,8.7],[5.7,7.3],[null,5.6]]],
 feminino:[[[6.2,null],[5.5,6.1],[4.9,5.4],[4.2,4.8],[null,4.1]],[[6.6,null],[5.9,6.5],[5.3,5.8],[4.6,5.2],[null,4.5]],[[7.3,null],[6.4,7.2],[5.6,6.3],[4.7,5.5],[null,4.6]],[[7.6,null],[6.7,7.5],[5.9,6.6],[5,5.8],[null,4.9]],[[9,null],[7.8,8.9],[6.7,7.7],[5.4,6.6],[null,5.3]],[[10,null],[8.5,9.9],[7.3,8.4],[5.8,7.2],[null,5.7]],[[12.1,null],[10.2,12],[8.6,10.1],[6.7,8.5],[null,6.6]]]},
 'sft-caminhada-v1':{
 masculino:[[[null,597],[598,651],[652,697],[698,751],[752,null]],[[null,544],[545,605],[606,657],[658,718],[719,null]],[[null,526],[527,586],[587,638],[639,698],[699,null]],[[null,449],[450,524],[525,586],[587,661],[662,null]],[[null,423],[424,494],[495,554],[555,625],[626,null]],[[null,358],[359,442],[443,512],[513,596],[697,null]],[[null,279],[280,366],[367,440],[441,527],[528,null]]],
 feminino:[[[null,532],[533,582],[583,624],[625,674],[675,null]],[[null,483],[484,543],[544,593],[594,653],[654,null]],[[null,466],[467,524],[525,572],[573,630],[631,null]],[[null,413],[414,480],[481,538],[539,605],[606,null]],[[null,364],[365,433],[434,491],[492,560],[561,null]],[[null,318],[319,394],[395,458],[459,534],[535,null]],[[null,251],[252,326],[327,388],[389,463],[464,null]]]}
};
/** Classifica somente um valor pertencente a exatamente um intervalo da fonte. @param {string} protocolo @param {number|null} valor @param {number|null} idade @param {string} sexo */
function classificar(protocolo,valor,idade,sexo){
 const falha=(/** @type {string} */ motivo)=>({classe:null,pontos:null,valor,valorBruto:valor,faixa:null,motivo});
 if(!Object.hasOwn(TABELAS,protocolo))return falha('Teste sem tabela SFT.');
 if(idade===null||!Number.isInteger(idade)||idade<60||idade>94)return falha('Sem referência para a idade (60 a 94 anos).');
 if(sexo!=='masculino'&&sexo!=='feminino')return falha('Informe o sexo de referência no cadastro.');
 if(valor===null||!Number.isFinite(valor))return falha('Aguardando resultado válido.');
 // Repetições fracionárias, distâncias negativas na caminhada e tempos não positivos não são medições válidas.
 if((protocolo==='sft-cadeira-v1'||protocolo==='sft-braco-v1')&&(!Number.isInteger(valor)||valor<0||valor>10000))return falha('Número de repetições inválido.');
 if(protocolo==='sft-caminhada-v1'&&(valor<0||valor>10000))return falha('Distância de caminhada inválida.');
 if(protocolo==='sft-agilidade-v1'&&(valor<=0||valor>3600))return falha('Tempo de agilidade inválido.');
 if((protocolo==='sft-alcance-v1'||protocolo==='sft-costas-v1')&&Math.abs(valor)>500)return falha('Distância de alcance inválida.');
 const p=/** @type {keyof typeof TABELAS} */(protocolo), faixa=Math.floor((idade-60)/5), base=60+faixa*5;
 const inteiro=p==='sft-cadeira-v1'||p==='sft-braco-v1'||p==='sft-caminhada-v1';
 // A tabela tem passos inteiros (rep./m) ou décimos (cm/s). Mantém o bruto no registro.
 const v=inteiro?Math.round(valor):Math.round(valor*10)/10;
 const intervalos=TABELAS[p][sexo][faixa];
 const matches=intervalos.map(([a,b],i)=>(a===null||v>=a)&&(b===null||v<=b)?i:-1).filter(i=>i>=0);
 if(matches.length!==1){
   const antes=intervalos.map(([_a,b],i)=>({i,b})).filter(x=>x.b!==null&&x.b<v).sort((a,b)=>Number(b.b)-Number(a.b))[0];
   const depois=intervalos.map(([a,_b],i)=>({i,a})).filter(x=>x.a!==null&&x.a>v).sort((a,b)=>Number(a.a)-Number(b.a))[0];
   const classes=matches.length?matches.map(i=>CLASSES[i]).join(' / '):antes&&depois?[CLASSES[antes.i],CLASSES[depois.i]].join(' / '):'';
   return {...falha((matches.length?'Sobreposição':'Lacuna')+' na tabela fornecida'+(classes?' ('+classes+')':'')+'. Conferir referência.'),valor:v,faixa:`${base}–${base+4}`};
 }
 const i=matches[0], peso=p==='sft-agilidade-v1'||p==='sft-caminhada-v1'?5:2.5;
 return {classe:CLASSES[i],pontos:(i+1)*peso,valor:v,valorBruto:valor,faixa:`${base}–${base+4}`,motivo:''};
}
const EXCECOES_DA_FONTE=Object.freeze([
 {protocolo:'sft-cadeira-v1',sexo:'feminino',idade:75,pagina:6,tipo:'Sobreposição',valores:[13]},
 {protocolo:'sft-cadeira-v1',sexo:'feminino',idade:90,pagina:6,tipo:'Sobreposição',valores:[12,15]},
 {protocolo:'sft-cadeira-v1',sexo:'masculino',idade:90,pagina:6,tipo:'Sobreposição',valores:[9,11]},
 {protocolo:'sft-braco-v1',sexo:'masculino',idade:80,pagina:6,tipo:'Sobreposição',valores:[15]},
 {protocolo:'sft-alcance-v1',sexo:'masculino',idade:75,pagina:7,tipo:'Sobreposição',valores:[0,0.1]},
 {protocolo:'sft-costas-v1',sexo:'masculino',idade:75,pagina:8,tipo:'Lacuna',valores:[-4.3]},
 {protocolo:'sft-costas-v1',sexo:'masculino',idade:85,pagina:8,tipo:'Lacuna',valores:[-10.1]},
 {protocolo:'sft-caminhada-v1',sexo:'masculino',idade:85,pagina:7,tipo:'Lacuna',valores:Array.from({length:100},(_,i)=>597+i)},
]);
/** Varre todos os valores discretos entre os extremos impressos, para revelar novas lacunas ou sobreposições. */
function auditarNormas(){
 const encontrados=[];
 for(const protocolo of Object.keys(TABELAS))for(const sexo of /** @type {const} */(['feminino','masculino']))for(let idade=60;idade<=90;idade+=5){
   const escala=['sft-cadeira-v1','sft-braco-v1','sft-caminhada-v1'].includes(protocolo)?1:10;
   const coluna=TABELAS[/** @type {keyof typeof TABELAS} */(protocolo)][sexo][(idade-60)/5];
   const limites=coluna.flat().filter(/** @returns {x is number} */x=>x!==null);
   const grupos=new Map();
   for(let i=Math.floor(Math.min(...limites)*escala)-1;i<=Math.ceil(Math.max(...limites)*escala)+1;i++){
     const valor=i/escala,r=classificar(protocolo,valor,idade,sexo);
     if(!r.classe){const tipo=r.motivo.split(' ')[0];const valores=grupos.get(tipo)||[];valores.push(valor);grupos.set(tipo,valores);}
   }
   for(const [tipo,valores] of grupos)encontrados.push({protocolo,sexo,idade,tipo,valores});
 }
 const chave=(/** @type {{protocolo:string,sexo:string,idade:number,tipo:string,valores:number[]}} */ e)=>JSON.stringify([e.protocolo,e.sexo,e.idade,e.tipo,e.valores]);
 return {encontrados,integridade:JSON.stringify(encontrados.map(chave).sort())===JSON.stringify(EXCECOES_DA_FONTE.map(chave).sort())};
}

/** Mapeia IDs novos para a referência histórica, sem afirmar equivalência metodológica. */
const MAPA=Object.freeze({'sft-cadeira-30s-v1':'sft-cadeira-v1','sft-flexao-30s-v1':'sft-braco-v1','sft-alcance-sentado-v1':'sft-alcance-v1','sft-costas-v1':'sft-costas-v1','sft-244-v1':'sft-agilidade-v1','sft-6min-v1':'sft-caminhada-v1'});
/** Calcula somente simulação histórica. Na sessão, bloqueia medidas com unidade/carga indefinidas.
 * @param {string} id @param {number|null} valor @param {number} idade @param {string} categoria @param {boolean} [historico] */
function simular(id,valor,idade,categoria,historico=false){
  const protocolo=MAPA[/** @type {keyof typeof MAPA} */(id)];
  const sexo=categoria==='feminina'?'feminino':categoria==='masculina'?'masculino':'nao-informado';
  if(!historico&&!['sft-cadeira-v1','sft-agilidade-v1'].includes(protocolo))return {classe:null,pontos:null,valor,valorBruto:valor,faixa:null,motivo:'Unidade, carga ou contexto do protocolo pendente de validação.'};
  return classificar(protocolo,valor,idade,sexo);
}
/** Texto de simulação para revisão e relatório, sempre rotulado experimental.
 * @param {Record<string,number|null>} resultados @param {{idade:number,categoria:string}|null|undefined} ref */
function linhasSft(resultados,ref){
  if(!ref)return ['SFT: sem classificação — referência experimental não selecionada.'];
  return [...Object.keys(MAPA).filter(id=>resultados[id]!==null&&resultados[id]!==undefined).map(id=>{
    const r=simular(id,resultados[id],ref.idade,ref.categoria);
    return id+': '+(r.classe?'Classificação experimental: '+r.classe+' · faixa '+r.faixa:'Sem classificação: '+r.motivo);
  }),AVISO_NORMA,'Referência histórica UDESC (pdf-v1); não usar para decisões clínicas.'];
}
module.exports={FONTE,AVISO_NORMA,EXCECOES_DA_FONTE,auditarNormas,simular,linhasSft};


},
"interface/ajustes.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {vincular}=require("interface/ciclo.cjs");
const {VERSAO,REVISAO}=require("nucleo/versao.cjs");
const {area,ir,renderizar,reiniciarSessao}=require("interface/shell.cjs");
const {formulario,avisar,seletor,campo,card,vazio,paginado,el,botao,mensagem,confirmarAcao}=require("interface/componentes.cjs");
const {estadoApp,inspecao,demonstracao,notificacoesInstalacao,profissional,hoje,prefixoPreferencias}=require("interface/contexto.cjs");
const {disponibilidade}=require("muscular/preensao.cjs");
const {equipamento,estadoCalibracao}=require("equipamentos/contrato.cjs");

const {historicoEquipamento}=require("armazenamento/repositorio.cjs");

const {baixar,painelPastas}=require("interface/arquivos.cjs");
const backup=require("backup/arquivo.cjs");

const {TESTES}=require("funcional/protocolos.cjs");
const {REFERENCIAS}=require("cientifico/referencias.cjs");

const {painelDiagnostico}=require("interface/diagnostico.cjs");
/** Referência única do ouvinte de instalação para impedir acúmulo de nós desconectados. */
/** @type {EventListener|null} */ let ouvinteInstalacao=null;

/** Editor de equipamento separado; uma alteração cria nova revisão, não altera sessões antigas.
 * @param {any} registro */
function editarEquipamento(registro){
  const d=registro?.dados||{};
  estadoApp.tela='equipamento';
  const form=formulario(async v=>{
    await estadoApp.repositorio.salvar([{id:registro?.id||estadoApp.repositorio.gerarId(),tipo:'equipamento',rev:registro?.rev||0,dados:equipamento(v)}]);
    estadoApp.coletaAlterada=false;ir('ajustes');avisar('Equipamento salvo. O cadastro não valida o instrumento. '+disponibilidade(v));
  },'Salvar equipamento',seletor('tipo','Tipo',d.tipo||'cronometro',[['cronometro','Cronômetro'],['dinamometro','Dinamômetro de preensão'],['suspensao','Balança de suspensão'],['outro','Outro']]),campo('nome','Nome',d.nome||'','text',true),campo('modelo','Modelo',d.modelo||''),campo('edicao','Edição / identificação',d.edicao||'','text',true),campo('observacoes','Observações',d.observacoes||'','textarea'),campo('calibracao','Calibração informada (opcional)',d.calibracao||'','date'),campo('validadeCalibracao','Validade informada (opcional)',d.validadeCalibracao||'','date'),campo('certificado','Referência do certificado (opcional)',d.certificado||''));form.prepend(el('p',{class:'muted'},'Informe o tipo e modelo reais. Qualquer dinamômetro cadastrado pode ser selecionado na preensão; a balança de suspensão na força inferior. É possível registrar manualmente sem equipamento.'));form.addEventListener('input',()=>{estadoApp.coletaAlterada=true;});area(registro?'Editar equipamento':'Cadastrar equipamento',form,{registroId:registro?.id||null});
}

 /** Exibe edições cifradas preservadas e sinaliza lacunas legadas sem fabricar dados.
 * @param {any} e */
function verHistoricoEquipamento(e){
  const h=historicoEquipamento(e);estadoApp.tela='historico-equipamento';
  area('Histórico de equipamento',card(e.dados.nome,h[0].rev>1?vazio('Revisões anteriores a '+h[0].rev+' não estão disponíveis no catálogo legado.'):null,paginado([...h].reverse(),r=>el('div',{class:'pilha'},el('strong',{},'Revisão '+r.rev+' · '+r.dados.edicao),el('p',{},r.dados.nome+' · '+r.dados.modelo),vazio(r.dados.observacoes||'Sem observações'),vazio('Calibração: '+(r.dados.calibracao||'Não informada')+' · Validade: '+(r.dados.validadeCalibracao||'Não informada')+' · Certificado: '+(r.dados.certificado||'Não informado'))),20),botao('Voltar aos ajustes',()=>ir('ajustes'))),{registroId:e.id});
}

 /** Mostra capacidade local sem confundir instalação, persistência e validação física. */
function painelDispositivo(){
  const painel=el('div',{class:'pilha'}),estado=el('p',{role:'status',class:'estado-salvamento'},'Consultando armazenamento…');
  const modo=el('p',{}),instalar=botao('Instalar aplicativo',async()=>{
    const evento=estadoApp.eventoInstalacao;if(!evento)return;estadoApp.eventoInstalacao=null;atualizarInstalacao();
    try{await evento.prompt();const escolha=await evento.userChoice;avisar(escolha.outcome==='accepted'?'Solicitação de instalação aceita pelo navegador. Confirme o ícone no dispositivo.':'Instalação não realizada.');}catch(e){avisar(mensagem(e),true);}
  },'primario');
  /** Renderiza somente controles disponíveis no dispositivo. */
  function atualizarInstalacao(){
    const standalone=window.matchMedia('(display-mode: standalone)').matches;
    modo.textContent=inspecao?'HTML de inspeção: instalação e atualização PWA desativadas.':standalone?'Modo de exibição independente detectado.':'Modo navegador. Para instalar, use a opção do navegador se estiver disponível.';
    instalar.hidden=inspecao||standalone||!estadoApp.eventoInstalacao;
  }
  /** Consulta status, sem solicitar permissão automaticamente. */
  async function capacidade(){
    try{const persistente=await navigator.storage?.persisted?.(),e=await navigator.storage?.estimate?.();
      estado.textContent=(persistente===true?'Armazenamento persistente concedido.':persistente===false?'Armazenamento persistente não concedido.':'Persistência não informada.')+(e?.quota!==undefined&&e?.usage!==undefined?' Ocupação aproximada: '+(e.usage/1048576).toFixed(1)+' / '+(e.quota/1048576).toFixed(1)+' MiB.':'');
    }catch{estado.textContent='Não foi possível consultar a capacidade. Guarde cópias externas.';}
  }
  const pedir=botao('Solicitar armazenamento persistente',async()=>{try{const concedido=await navigator.storage.persist();avisar(concedido?'Persistência concedida. Ainda é necessário manter backup.':'Solicitação de persistência não concedida.');}catch(e){avisar(mensagem(e),true);}await capacidade();});
  pedir.hidden=inspecao||typeof navigator.storage?.persist!=='function';
  if(ouvinteInstalacao)notificacoesInstalacao.removeEventListener('mudou',ouvinteInstalacao);
  ouvinteInstalacao=()=>{if(painel.isConnected)atualizarInstalacao();else if(ouvinteInstalacao){notificacoesInstalacao.removeEventListener('mudou',ouvinteInstalacao);ouvinteInstalacao=null;}};
  notificacoesInstalacao.addEventListener('mudou',ouvinteInstalacao);
  const ouvinteLocal=ouvinteInstalacao;vincular(painel,()=>{notificacoesInstalacao.removeEventListener('mudou',ouvinteLocal);if(ouvinteInstalacao===ouvinteLocal)ouvinteInstalacao=null;});
  atualizarInstalacao();void capacidade();painel.append(modo,instalar,estado,pedir,vazio('A disponibilidade técnica não substitui testes de instalação e funcionamento em Android e Windows reais.'));
  return painel;
}

/** Mantém a atualização manual acessível sem reiniciar automaticamente uma coleta. */
function painelAtualizacao(){
  const painel=el('div',{class:'pilha'});
  const estado=el('p',{class:'muted',role:'status','aria-live':'polite'},inspecao?'A atualização está desativada no HTML de inspeção.':'Verifique se existe uma versão mais recente do aplicativo.');
  /** @type {ServiceWorkerRegistration|null} */ let registro=null;
  const abortador=new AbortController();let timer=0;
  vincular(painel,()=>{abortador.abort();window.clearTimeout(timer);});
  /** Habilita a aplicação apenas quando há uma nova versão aguardando. */
  function sincronizar(){
    const pendente=registro?.waiting||null;
    const disponivel=Boolean(pendente&&navigator.serviceWorker?.controller&&!estadoApp.atualizacaoSolicitada);
    aplicar.disabled=inspecao||!disponivel;
    if(disponivel){estadoApp.atualizar=pendente;estado.textContent='Nova atualização disponível. Salve o trabalho e escolha Aplicar atualização.';}
    return disponivel;
  }
  /** Observa a conclusão da instalação sem pressionar a atualização durante a coleta. */
  function observar(){
    const instalando=registro?.installing;
    if(!instalando)return;
    estado.textContent='Preparando a nova versão…';
    instalando.addEventListener('statechange',()=>{
      if(!painel.isConnected)return;
      if(instalando.state==='installed'){
        if(!sincronizar())estado.textContent='Aplicativo preparado. Nenhuma nova atualização pendente.';
      }else if(instalando.state==='redundant')estado.textContent='A atualização não foi instalada. Tente verificar novamente.';
    },{signal:abortador.signal});
  }
  const verificar=botao('Verificar atualizações',async()=>{
    if(inspecao)return;
    if(!('serviceWorker'in navigator)){estado.textContent='Este navegador não oferece suporte à atualização PWA.';return;}
    verificar.disabled=true;
    estado.textContent='Procurando atualizações…';
    try{
      registro=await navigator.serviceWorker.getRegistration()||await navigator.serviceWorker.register('./sw.js');
      if(abortador.signal.aborted||sincronizar())return;
      registro.removeEventListener('updatefound',observar);
      registro.addEventListener('updatefound',observar,{once:true,signal:abortador.signal});
      await registro.update();
      if(abortador.signal.aborted||sincronizar())return;
      if(registro.installing)observar();
      else estado.textContent='Nenhuma atualização disponível no momento. Você já está na versão publicada.';
    }catch(e){estado.textContent='Não foi possível verificar as atualizações: '+mensagem(e);}
    finally{verificar.disabled=false;}
  },'primario');
  const aplicar=botao('Aplicar atualização',async()=>{
    const pendente=registro?.waiting||null;
    if(!pendente){sincronizar();estado.textContent='Nenhuma atualização pronta. Use Verificar atualizações.';return;}
    if(estadoApp.coletaAlterada||estadoApp.gravandoColeta||estadoApp.executando||estadoApp.exportando){
      estado.textContent='Salve e conclua a operação atual antes de aplicar a atualização.';
      return;
    }
    if(!(await confirmarAcao('Aplicar a nova versão agora? Confirme que suas avaliações e alterações estão salvas.',{titulo:'Aplicar atualização',confirmarTexto:'Aplicar agora'})))return;
    estadoApp.atualizacaoSolicitada=true;
    estado.textContent='Aplicando atualização. A página será recarregada após a ativação segura.';
    aplicar.disabled=true;
    pendente.postMessage('ATIVAR');
  });
  aplicar.disabled=true;
  verificar.disabled=inspecao;
  painel.append(el('div',{class:'linha'},verificar,aplicar),estado);
  if(!inspecao&&'serviceWorker'in navigator){
    // A instalação pode terminar entre a abertura do painel e o evento statechange.
    // Consulta o registro da página enquanto o painel existe, mesmo se perdeu o evento.
    async function consultarPendente(){
      if(!painel.isConnected)return;
      try{registro=await navigator.serviceWorker.getRegistration()||null;if(painel.isConnected)sincronizar();}catch{}
      if(!abortador.signal.aborted&&painel.isConnected)timer=window.setTimeout(consultarPendente,1000);
    }
    timer=window.setTimeout(consultarPendente,0);
  }
  return painel;
}

/** Ajustes locais, biblioteca, exportação e diagnóstico. */
function ajustes(){
  const eqs=estadoApp.repositorio.listar('equipamento'),reg=estadoApp.repositorio.listar('preferencias')[0];
  const historico=el('div',{class:'pilha'});
  estadoApp.repositorio.diasSnapshot().then(dias=>historico.replaceChildren(el('p',{class:'muted'},dias.length?'Snapshots locais (não são cópias externas)':'Nenhum snapshot automático ainda.'),...dias.map(dia=>formulario(async d=>{const dados=await estadoApp.repositorio.abrirSnapshot(dia);await baixar(await backup.exportar(dados,d.senha),'application/json','evoluforce-snapshot-'+dia+'.json');},'Exportar snapshot '+dia,campo('senha','Senha própria do arquivo','','password',true))))).catch(()=>historico.append(vazio('Histórico de snapshots indisponível.')));
  const backupForm=formulario(async d=>{const conteudo=await backup.exportar(estadoApp.repositorio.exportar(),d.senha);if(await baixar(conteudo,'application/json','evoluforce-backup-'+hoje()+'-'+new Date().toTimeString().slice(0,8).replaceAll(':','')+'.json'))try{localStorage.setItem(prefixoPreferencias+'ultima-exportacao-backup',new Date().toISOString());}catch{}},'Exportar backup',campo('senha','Senha própria do backup','','password',true));
  const restauracao=formulario(async d=>{const arquivo=/** @type {HTMLInputElement|null} */(restauracao.querySelector('input[type=file]'))?.files?.[0];if(!arquivo)throw new Error('Selecione o backup.');if(arquivo.size>50000000)throw new Error('Arquivo grande demais.');const dados=await backup.importar(await arquivo.text(),d.senha);const origemDemo=require("demonstracao/amostra.cjs").contemDemonstracao(dados);if(!demonstracao&&origemDemo)throw Error('Este backup contém exemplos de demonstração. Restaure no HTML DEMO, não em um banco de uso real.');if(demonstracao&&!origemDemo)throw Error('O HTML DEMO não importa backups de uso normal. Abra a inspeção sem exemplos.');const plano=estadoApp.repositorio.simularRestauracao(dados);if(plano.conflitos)throw new Error(plano.conflitos+' identidades divergentes. Nada foi alterado.');if(!(await confirmarAcao('Importar '+plano.novos+' novos registros e manter '+plano.iguais+' idênticos? Nenhum registro será sobrescrito.',{titulo:'Confirmar restauração',confirmarTexto:'Importar registros'})))return;const r=await estadoApp.repositorio.restaurar(dados);renderizar();avisar('Restauração conferida: '+r.novos+' novos registros.');},'Verificar e restaurar backup',campo('senha','Senha do backup','','password',true),el('label',{class:'campo'},'Arquivo de backup',el('input',{type:'file',name:'arquivo',accept:'.json',required:true})));
  const verificacao=formulario(async d=>{
    const arquivo=/** @type {HTMLInputElement|null} */(verificacao.querySelector('input[type=file]'))?.files?.[0];
    if(!arquivo||arquivo.size>50000000)throw new Error('Selecione um arquivo de backup válido, de até 50 MB.');
    const resultado=await backup.verificar(await arquivo.text(),d.senha);estadoApp.ultimoBackupVerificado=new Date().toISOString();
    renderizar();avisar('Cópia autenticada: '+resultado.registros+' registros. Nenhum dado foi restaurado.');
  },'Verificar cópia sem restaurar',campo('senha','Senha da cópia a verificar','','password',true),el('label',{class:'campo'},'Arquivo para conferência',el('input',{type:'file',name:'arquivo-verificacao',accept:'.json',required:true})));
  // A exportação é o único botão primário deste grupo. Senhas independentes não são reaproveitadas entre arquivos.
  for(const f of [restauracao,verificacao])f.querySelector('button[type=submit]')?.classList.remove('primario');
  const conferirCofre=botao('Conferir integridade do armazenamento',async()=>{if(estadoApp.executando||estadoApp.repositorio.ocupado)return;conferirCofre.disabled=true;estadoApp.executando=true;try{await estadoApp.repositorio.verificarIntegridade();avisar('Cofre local autenticado: integridade conferida, sem alteração dos registros.');}catch(e){require("nucleo/eventos.cjs").registrarEvento('INTEGRIDADE_FALHOU');avisar('Não foi possível confirmar a integridade. '+mensagem(e)+' Preserve os dados e confira uma cópia externa.',true);}finally{estadoApp.executando=false;conferirCofre.disabled=false;}});
  const recuperacao=card('Conferência e recuperação',conferirCofre,vazio(estadoApp.ultimaCopiaExterna?'Última gravação externa completa confirmada nesta sessão: '+new Date(estadoApp.ultimaCopiaExterna).toLocaleString('pt-BR'):'Nenhuma gravação externa completa confirmada nesta sessão. Downloads não são confirmação de arquivo gravado.'),vazio(estadoApp.ultimoBackupVerificado?'Última cópia autenticada nesta sessão: '+new Date(estadoApp.ultimoBackupVerificado).toLocaleString('pt-BR'):'Verifique periodicamente a cópia externa e a senha.'),verificacao,vazio('Não existe recuperação remota de senhas de backups ou de cofres antigos. Para recuperar dados de um backup independente, use um perfil separado do navegador e restaure sem apagar o cofre original.'));
  const conta=card('Preferências',seletor('tema','Tema',document.documentElement.dataset.tema||'sistema',[['sistema','Sistema'],['claro','Claro'],['escuro','Escuro']]),seletor('paleta','Paleta',document.documentElement.dataset.paleta||'original',[['original','Original'],['oceano','Oceano'],['esmeralda','Esmeralda'],['grafite','Grafite'],['ameixa','Ameixa']]),seletor('modo','Modo de apresentação',document.documentElement.dataset.modo||'essencial',[['essencial','Essencial'],['avancado','Avançado']]),formulario(async d=>{await estadoApp.repositorio.salvar([{id:reg?.id||estadoApp.repositorio.gerarId(),tipo:'preferencias',rev:reg?.rev||0,dados:{profissional:d.profissional.slice(0,160),cref:d.cref.slice(0,40),estabelecimento:d.estabelecimento.slice(0,120),contato:d.contato.slice(0,120)}}]);renderizar();avisar('Preferência salva.');},'Salvar profissional',campo('profissional','Nome profissional (ou nome e registro legado)',profissional()),campo('cref','Registro profissional / CREF',reg?.dados.cref||''),campo('estabelecimento','Estabelecimento',reg?.dados.estabelecimento||''),campo('contato','Contato profissional (opcional)',reg?.dados.contato||'')));
  const equipamentosCard=card('Equipamentos',eqs.length?eqs.map(e=>el('article',{class:'registro-equipamento'},el('div',{class:'pilha registro-equipamento-info'},el('strong',{},e.dados.nome),el('span',{class:'muted'},e.dados.edicao+' · revisão '+e.rev),vazio(estadoCalibracao(e.dados,hoje())),vazio(disponibilidade(e.dados))),el('div',{class:'linha'},botao('Editar equipamento',()=>editarEquipamento(e)),botao('Histórico de edições',()=>verHistoricoEquipamento(e))))):vazio('Nenhum equipamento cadastrado.'),botao('Cadastrar equipamento',()=>editarEquipamento(null),'primario'));
  const biblioteca=card('Biblioteca',el('p',{},'Protocolos funcionais versionados'),TESTES.map(t=>el('p',{},t.nome+' · '+t.id)),el('p',{class:'muted'},'SFT: comparação com faixas de Jones e Rikli (2002), 60–94 anos. Cooper: classificação de referência por idade e sexo e VO₂máx estimado, não medição laboratorial.'),el('details',{},el('summary',{},'Referências e situação de validação'),...REFERENCIAS.map(r=>el('div',{class:'pilha referencia'},el('strong',{},r.nome),vazio(r.fonte),vazio(r.estado)))));
  const pastas=card('Pastas de arquivos',painelPastas()),copias=card('Backup e restauração',vazio('Guarde cópias externas. Restauração preserva registros atuais; divergências bloqueiam a operação.'),backupForm,el('details',{},el('summary',{},'Snapshots locais'),historico),el('details',{open:true},el('summary',{},'Restaurar backup'),restauracao));
  const diagnostico=painelDiagnostico();
  const sistema=card('Segurança e distribuição',el('p',{class:'muted'},'Versão '+VERSAO+' · '+REVISAO+' · Candidata de inspeção com dados fictícios, não homologada para uso real.'),painelDispositivo(),painelAtualizacao(),vazio('Entrada direta: a chave local não exige senha. Proteja o acesso ao seu computador ou celular.'),botao('Reiniciar sessão',reiniciarSessao));
  const privacidade=card('Privacidade local',vazio('Os registros são cifrados localmente, mas a chave é mantida no navegador para entrada direta. Isso não impede o acesso por outras pessoas que utilizem o mesmo perfil. PDFs compartilhados não são cifrados pelo aplicativo. Não inclua informações desnecessárias nas observações.'),vazio('Consulte o perfil para exportar uma cópia individual cifrada. A versão candidata não substitui política de privacidade, análise de base legal, retenção ou atendimento de solicitações de titulares.'));
  const homologacao=card('Antes de usar com dados reais',
    el('ul',{},...[
      'PWA: instalar, reabrir sem internet, testar atualização e confirmar que o cadastro e o rascunho continuam salvos.',
      'Recuperação: exportar uma cópia e restaurar em um perfil isolado, só com dados fictícios.',
      'Protocolos: validar instrumento e método de força inferior, preensão e referências de classificação; não tratar a simulação SFT ou o Cooper como medidas clínicas.',
      'Privacidade e acessibilidade: aprovar a política de acesso, compartilhamento e retenção e testar teclado, zoom e leitor de tela.',
      'Distribuição: confirmar os direitos de uso das referências antes de divulgar o aplicativo ou as tabelas.'
    ].map(item=>el('li',{},item))),
    vazio('Testes automatizados não substituem essas verificações. Esta versão continua em homologação.'));
  const grupos=[{id:'conta',nome:'Conta',paineis:[conta]},{id:'equipamentos',nome:'Equipamentos',paineis:[equipamentosCard,biblioteca]},{id:'dados',nome:'Dados e backup',paineis:[copias,pastas,recuperacao,privacidade]},{id:'sistema',nome:'Sistema',paineis:[sistema,require("interface/operacao.cjs").historicoEventos(),homologacao,diagnostico]}];
  const opcoes=[...grupos.map(({id,nome})=>({id,nome})),{id:'todos',nome:'Todos os ajustes'}];
  const navegacao=el('div',{class:'filtro-ajustes',role:'group','aria-label':'Exibir seção de ajustes'});
  const paineis=el('div',{class:'pilha'},...grupos.flatMap(g=>g.paineis));
  const botoes=opcoes.map(g=>botao(g.nome,()=>{estadoApp.ajustesGrupo=g.id;atualizarGrupos();}));
  /** Mostra o grupo sem destruir campos preenchidos ou cancelar uma auditoria em execução. */
  function atualizarGrupos(){for(const g of grupos)for(const p of g.paineis)p.hidden=estadoApp.ajustesGrupo!=='todos'&&estadoApp.ajustesGrupo!==g.id;botoes.forEach((b,i)=>{const ativo=opcoes[i].id===estadoApp.ajustesGrupo;b.setAttribute('aria-pressed',String(ativo));b.classList.toggle('primario',ativo);});}
  navegacao.append(...botoes);atualizarGrupos();return el('div',{class:'pilha ajustes-layout'},navegacao,paineis);
}
module.exports={editarEquipamento,verHistoricoEquipamento,painelDispositivo,ajustes};


},
"interface/app.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {aplicarAparencia,prefixoPreferencias,estadoApp,inspecao,demonstracao,root}=require("interface/contexto.cjs");

const {Repositorio}=require("armazenamento/repositorio.cjs");
const {abrirBanco}=require("armazenamento/indexeddb.cjs");

const {abrirEntrada}=require("interface/shell.cjs");

const {el,card,botao,avisar}=require("interface/componentes.cjs");
/** Garante registro único do Service Worker e impede recarregamentos em cascata. */
let swRegistrado=false,recarregando=false,iniciando=false;

/** Inicia armazenamento real; falha é exibida, não simulada. */
async function iniciar(){
  if(iniciando)return;iniciando=true;
  try{for(const [chave,padrao] of [['tema','sistema'],['paleta','original'],['modo','essencial']])document.documentElement.dataset[chave]=localStorage.getItem(prefixoPreferencias+chave)||padrao;}catch{}
  aplicarAparencia();
  try{estadoApp.repositorio=new Repositorio(await abrirBanco(demonstracao?'evoluforce-2-demonstracao-r76':inspecao?'evoluforce-2-inspecao-beta1':undefined));await abrirEntrada();}
  catch(e){require("nucleo/eventos.cjs").registrarEvento('ABERTURA_FALHOU');estadoApp.repositorio?.db.close();root.replaceChildren(el('main',{class:'entrada',id:'conteudo'},card('Armazenamento indisponível',el('p',{},'Não foi possível abrir o armazenamento local. Nenhum registro foi alterado.'),el('p',{class:'muted'},'Abra em um navegador compatível, fora de modos que bloqueiam armazenamento. Não apague dados do navegador. Use um backup verificado se precisar recuperar o cofre.'),botao('Tentar novamente',()=>iniciar()))));}
  if(!inspecao&&!swRegistrado&&'serviceWorker'in navigator){swRegistrado=true;try{const r=await navigator.serviceWorker.register('./sw.js');estadoApp.atualizar=r.waiting;r.addEventListener('updatefound',()=>r.installing?.addEventListener('statechange',()=>{if(r.waiting)estadoApp.atualizar=r.waiting;}));navigator.serviceWorker.addEventListener('controllerchange',()=>{if(estadoApp.atualizacaoSolicitada&&!estadoApp.coletaAlterada&&!estadoApp.gravandoColeta&&!estadoApp.executando&&!estadoApp.exportando&&!estadoApp.repositorio?.ocupado&&!recarregando){recarregando=true;location.reload();}else if(!recarregando){estadoApp.atualizacaoSolicitada=false;avisar('Nova versão ativa. Salve seu trabalho antes de recarregar.');}});}catch{swRegistrado=false;}}
  iniciando=false;
}
window.addEventListener('beforeunload',evento=>{if(estadoApp.coletaAlterada||estadoApp.gravandoColeta){evento.preventDefault();evento.returnValue='';}});
window.addEventListener('error',()=>require("nucleo/eventos.cjs").registrarEvento('ERRO_INTERFACE'));
window.addEventListener('unhandledrejection',()=>require("nucleo/eventos.cjs").registrarEvento('ERRO_INTERFACE'));
iniciar();

},
"interface/arquivos.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {vincular}=require("interface/ciclo.cjs");
const {el,botao,avisar,mensagem,vazio,formulario,campo}=require("interface/componentes.cjs");

const {root,destinoExterno,estadoApp,hoje,demonstracao}=require("interface/contexto.cjs");

const backup=require("backup/arquivo.cjs");

/** Oferece download manual e persistente até sair da tela; libera URLs ao navegar.
 * @param {Blob} blob @param {string} nome */
function downloadLocal(blob,nome){
  limparDownloads();
  const url=URL.createObjectURL(blob),a=el('a',{href:url,download:nome,class:'botao'},'Baixar arquivo');
  const painel=el('div',{class:'linha','data-arquivo-temporario':true},a,blob.type==='application/pdf'?el('a',{href:url,target:'_blank',rel:'noopener noreferrer',class:'botao'},'Abrir PDF'):null,botao('Fechar opções de arquivo',()=>{painel.remove();URL.revokeObjectURL(url);}));
  if(blob.type==='application/pdf'&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'){
    const arquivo=new File([blob],nome,{type:'application/pdf'});
    try{if(navigator.canShare({files:[arquivo]}))painel.append(botao('Compartilhar PDF',async()=>{try{await navigator.share({files:[arquivo]});}catch{avisar('Compartilhamento cancelado ou indisponível. Use Baixar arquivo.');}}));}catch{}
  }
  const status=document.getElementById('status');if(status){status.after(painel);}
  // Mantém a ação manual disponível mesmo quando o navegador bloqueia o clique automático.
  const observador=new MutationObserver(()=>{if(!painel.isConnected){URL.revokeObjectURL(url);observador.disconnect();}});
  if(status){observador.observe(root,{childList:true,subtree:true});vincular(painel,()=>{observador.disconnect();URL.revokeObjectURL(url);});}
  a.click();if(!status)setTimeout(()=>URL.revokeObjectURL(url),30000);
}

// Geração invalida operações cujo relatório foi trocado durante uma gravação externa.
let geracaoArquivo=0;
/** Elimina links temporários de arquivos ao trocar relatório ou iniciar nova exportação. */
function limparDownloads(){geracaoArquivo++;root.querySelectorAll('[data-arquivo-temporario]').forEach(n=>n.remove());const status=document.getElementById('status');if(status?.dataset.avisoArquivo){status.hidden=true;delete status.dataset.avisoArquivo;}}
/** Marca avisos de exportação para que sejam removidos ao trocar a seleção.
 * @param {string} texto @param {boolean} [erro] */
function avisarArquivo(texto,erro=false){avisar(texto,erro);const status=document.getElementById('status');if(status)status.dataset.avisoArquivo='true';}

/** Salva na pasta escolhida ou inicia download normal quando nenhuma pasta foi selecionada.
 * @param {BlobPart} dados @param {string} tipo @param {string} nome */
async function baixar(dados,tipo,nome){
  limparDownloads();const blob=new Blob([dados],{type:tipo}),origem=document.getElementById('status'),geracao=geracaoArquivo;
  const atual=()=>origem?.isConnected&&geracao===geracaoArquivo;
  const categoria=tipo==='application/pdf'?'pdf':/^evoluforce-(backup|snapshot)-?/.test(nome)?'backup':null;
  estadoApp.exportando++;
  try{
    const nomeFinal=demonstracao?'DEMO-'+nome:nome;
    const salvo=categoria?await destinoExterno.salvar(categoria,blob,nomeFinal):null;
    if(salvo){if(/^evoluforce-backup-/.test(nome))estadoApp.ultimaCopiaExterna=new Date().toISOString();if(atual())avisarArquivo('Arquivo salvo na pasta '+salvo.pasta+': '+salvo.arquivo);return true;}
    if(!atual())return false;
    downloadLocal(blob,nomeFinal);avisarArquivo('Arquivo preparado. Confira o download ou toque em Baixar arquivo.');return true;
  }catch(e){require("nucleo/eventos.cjs").registrarEvento('BACKUP_FALHOU');if(atual())avisarArquivo('Não foi possível gravar na pasta selecionada: '+mensagem(e)+'. Escolha outra pasta ou use o download normal.',true);return false;}finally{estadoApp.exportando--;}
}

/** Copia o cofre cifrado após conclusão, apenas se ativado na sessão pelo usuário.
 * Falha externa nunca invalida a avaliação já confirmada no armazenamento local. */
async function copiaExternaAposAvaliacao(){
  if(!estadoApp.senhaCopiaExterna||!destinoExterno.nome('backup'))return;
  const senha=estadoApp.senhaCopiaExterna,origem=document.getElementById('status');estadoApp.exportando++;
  try{
    const conteudo=await backup.exportar(estadoApp.repositorio.exportar(),senha);
    if(estadoApp.senhaCopiaExterna!==senha||!destinoExterno.nome('backup'))return;
    const salvo=await destinoExterno.salvar('backup',new Blob([conteudo],{type:'application/json'}),(demonstracao?'DEMO-':'')+'evoluforce-backup-avaliacao-'+hoje()+'.json');
    if(salvo){estadoApp.ultimaCopiaExterna=new Date().toISOString();if(origem?.isConnected)avisar('Avaliação concluída e salva. Cópia externa cifrada confirmada: '+salvo.arquivo);}
  }catch(e){require("nucleo/eventos.cjs").registrarEvento('BACKUP_FALHOU');if(origem?.isConnected)avisar('Avaliação concluída e salva localmente. A cópia externa falhou: '+mensagem(e)+'. Exporte o backup manualmente.',true);}finally{estadoApp.exportando--;}
}

/** Exibe as pastas da sessão e ações explícitas de concessão ou remoção de acesso. */
function painelPastas(){
  const painel=el('div',{class:'pilha'}),estado=el('p',{role:'status',class:'muted'}),auto=el('p',{role:'status',class:'muted'});
  /** Atualiza rótulos sem presumir acesso permanente. */
  function atualizar(){estado.textContent='PDF: '+(destinoExterno.nome('pdf')||'Downloads')+' · Backup: '+(destinoExterno.nome('backup')||'Downloads');auto.textContent=estadoApp.senhaCopiaExterna?'Cópia externa automática ativa nesta sessão.':'Cópia externa automática desativada.';}
  for(const categoria of /** @type {const} */(['pdf','backup'])){
    const rotulo=categoria==='pdf'?'PDF das avaliações':'backups criptografados';
    painel.append(el('div',{class:'linha'},botao('Escolher pasta — '+rotulo,async()=>{try{await destinoExterno.escolher(categoria);atualizar();avisar('Pasta da sessão selecionada.');}catch(e){avisar(mensagem(e),true);}}),botao('Usar Downloads — '+rotulo,()=>{if(estadoApp.exportando){avisar('Aguarde a exportação em curso.');return;}destinoExterno.esquecer(categoria);if(categoria==='backup')estadoApp.senhaCopiaExterna=null;atualizar();})));
  }
  atualizar();
  if(!destinoExterno.disponivel())painel.prepend(vazio('Seleção direta de pasta não disponível neste navegador. Use Downloads e mova os arquivos pelo gerenciador de arquivos.'));
  painel.append(estado,auto,vazio('A pasta é escolhida novamente após reiniciar a sessão. PDFs não são criptografados; backups incluem as avaliações e são cifrados.'),
    formulario(async d=>{if(!destinoExterno.nome('backup'))throw Error('Escolha uma pasta para backups primeiro.');if(String(d.senha).length<12)throw Error('Informe uma senha com pelo menos 12 caracteres.');estadoApp.senhaCopiaExterna=String(d.senha);const input=painel.querySelector('input[name=senha]');if(input instanceof HTMLInputElement)input.value='';atualizar();avisar('Cópia automática ativada até reiniciar ou fechar o aplicativo.');},'Ativar cópia após concluir avaliação',campo('senha','Senha da cópia automática','','password',true)),botao('Desativar cópia automática',()=>{estadoApp.senhaCopiaExterna=null;atualizar();}),vazio('Opcional: gera um backup completo e criptografado a cada conclusão. A senha permanece apenas na memória desta sessão.'));
  return painel;
}
module.exports={downloadLocal,limparDownloads,baixar,copiaExternaAposAvaliacao,painelPastas};

},
"interface/avaliados.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {el,paginado,card,botao,vazio,formulario,avisar,campo,seletor,mensagem,selo,confirmarAcao}=require("interface/componentes.cjs");
const {estadoApp,hoje,profissional,profissionalPdf}=require("interface/contexto.cjs");

const {ir,area,renderizar}=require("interface/shell.cjs");

const {normalizarBusca,dataBr}=require("nucleo/usabilidade.cjs");
const {cadastro}=require("avaliados/cadastro.cjs");
const {resumirPerfil,rotuloModelo}=require("avaliados/resumo-perfil.cjs");
const {MODELOS}=require("sessoes/modelos.cjs");

const {superadas,sessoesAtivas}=require("longitudinal/motor.cjs");
const {temForcaInferiorExperimental,ROTULO_EXPERIMENTAL,AVISO_EXPERIMENTAL}=require("sessoes/liberacao.cjs");
const {TESTES}=require("funcional/protocolos.cjs");
const {idadeEm}=require("nucleo/contratos.cjs");

const {editarSessao}=require("interface/coleta.cjs");
const {baixar}=require("interface/arquivos.cjs");
const {gerarPdf,linhasRelatorio,csvHistorico}=require("relatorios/pdf.cjs");
const {dadosDoAvaliado}=require("privacidade/exportacao.cjs");
const backup=require("backup/arquivo.cjs");

/** Listagem com pesquisa local e acesso ao perfil. */
function avaliados(){
  const lista=el('div',{class:'pilha'}),pessoas=estadoApp.repositorio.listar('avaliado'),sessoes=estadoApp.repositorio.resumoSessoes();
  const ultimas=new Map(),rascunhos=new Set(),experimentais=new Set();
  for(const s of sessoes)if(s.dados.estado==='rascunho')rascunhos.add(s.dados.avaliadoId);
  for(const s of sessoesAtivas(sessoes)){
    const id=s.dados.avaliadoId,anterior=ultimas.get(id)||'';
    if(s.dados.data>anterior){ultimas.set(id,s.dados.data);experimentais.delete(id);}
    if(s.dados.data===ultimas.get(id)&&s.dados.forcaInferiorExperimental)experimentais.add(id);
  }
  const sufixo=require("nucleo/usabilidade.cjs").sufixoHomonimos(pessoas);
  const busca=el('input',{placeholder:'Buscar pelo nome',type:'search'}),filtro=seletor('filtro-cadastro','Exibir','todos',[['todos','Todos'],['ativos','Ativos'],['arquivados','Arquivados'],['rascunhos','Com rascunho']]),ordem=seletor('ordem-cadastro','Ordenar por','nome',[['nome','Nome'],['recente','Última avaliação']]);
  const vista=seletor('vista-cadastro','Visualização','cartoes',[['cartoes','Cartões'],['compacta','Lista compacta']]);
  /** Filtra registros por UUID e estado; ordena sem alterar a coleção original. */
  function filtrar(){
    const termo=normalizarBusca(busca.value),tipo=filtro.querySelector('select')?.value,ordenar=ordem.querySelector('select')?.value;
    const encontrados=pessoas.filter(p=>normalizarBusca(p.dados.nome).includes(termo)&&(tipo==='todos'||(tipo==='ativos'&&!p.dados.arquivado)||(tipo==='arquivados'&&p.dados.arquivado)||(tipo==='rascunhos'&&rascunhos.has(p.id)))).sort((a,b)=>(ordenar==='recente'?String(ultimas.get(b.id)||'').localeCompare(String(ultimas.get(a.id)||'')):0)||a.dados.nome.localeCompare(b.dados.nome,'pt-BR')||a.id.localeCompare(b.id));
    const compacto=vista.querySelector('select')?.value==='compacta';
    lista.replaceChildren(encontrados.length?paginado(encontrados,p=>compacto?el('div',{class:'linha linha-registro'},el('div',{class:'texto-registro'},el('strong',{},p.dados.nome),vazio(dataBr(p.dados.nascimento)+sufixo(p)),ultimas.has(p.id)?vazio('Última avaliação: '+dataBr(ultimas.get(p.id))+(experimentais.has(p.id)?' · contém registro de força inferior experimental nessa data':'')):null),selo(p.dados.arquivado?'arquivado':'ativo'),rascunhos.has(p.id)?selo('rascunho'):null,botao('Abrir perfil',()=>{estadoApp.pessoaId=p.id;ir('perfil');})):card(p.dados.nome,el('div',{class:'linha'},vazio(dataBr(p.dados.nascimento)+sufixo(p)),selo(p.dados.arquivado?'arquivado':'ativo')),rascunhos.has(p.id)?selo('rascunho'):null,ultimas.has(p.id)?vazio('Última avaliação: '+dataBr(ultimas.get(p.id))+(experimentais.has(p.id)?' · contém registro de força inferior experimental nessa data':'')):null,botao('Abrir perfil',()=>{estadoApp.pessoaId=p.id;ir('perfil');})),30,compacto?'pilha':'grade'):vazio('Nenhum avaliado encontrado.'));
  }
  busca.addEventListener('input',filtrar);filtro.addEventListener('change',filtrar);ordem.addEventListener('change',filtrar);vista.addEventListener('change',filtrar);filtrar();
  return el('div',{class:'pilha'},el('div',{class:'linha'},botao('Cadastrar avaliado',()=>editarPessoa(null),'primario')),el('section',{class:'card painel-filtros-avaliados','aria-label':'Localizar cadastro'},el('div',{class:'grade-filtros-avaliados'},el('label',{class:'campo'},'Buscar avaliado',busca),filtro,ordem,vista)),lista);
}

 /** Seleção pesquisável de pessoa ativa antes de iniciar coleta. Homônimos continuam distintos. */
function selecionarAvaliado(){
  const pessoas=estadoApp.repositorio.listar('avaliado').filter(p=>!p.dados.arquivado).sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR')||a.id.localeCompare(b.id));
  const sufixo=require("nucleo/usabilidade.cjs").sufixoHomonimos(pessoas);
  const lista=el('div',{class:'pilha'}),busca=el('input',{type:'search',placeholder:'Nome do avaliado',autocomplete:'off'});
  function atualizar(){const termo=normalizarBusca(busca.value),filtrados=pessoas.filter(p=>normalizarBusca(p.dados.nome).includes(termo));lista.replaceChildren(filtrados.length?paginado(filtrados,p=>el('div',{class:'linha linha-registro'},el('div',{class:'texto-registro'},el('strong',{},p.dados.nome),vazio(dataBr(p.dados.nascimento)+sufixo(p))),botao('Avaliar',()=>{estadoApp.pessoaId=p.id;editarSessao(null,false,true);},'primario')),15):vazio('Nenhum avaliado ativo encontrado. Cadastre uma pessoa para continuar.'));}
  busca.addEventListener('input',atualizar);atualizar();
  return card('Quem será avaliado?',el('label',{class:'campo'},'Buscar avaliado',busca),lista,el('div',{class:'linha'},botao('Cadastrar e avaliar',()=>editarPessoa(null,true),'primario'),botao('Avaliar sem cadastro',avaliarSemCadastro),botao('Cancelar',()=>ir('inicio'))));
}

 /** Prepara identidade provisória em memória; só persiste no IndexedDB ao gravar dados reais. */
async function avaliarSemCadastro(){
  if(estadoApp.executando||estadoApp.repositorio.ocupado)return;
  try{
    const id=estadoApp.repositorio.gerarId();
    const dados=cadastro({nome:'Sem cadastro · '+id.slice(-8),nascimento:'',provisorio:true});
    estadoApp.provisorioPendente={id,dados};
    estadoApp.pessoaId=id;estadoApp.coletaAlterada=false;
    editarSessao(null,false,true);
  }catch(e){avisar(mensagem(e),true);}
}
/** Criação e edição de pessoa, preservando UUID e revisão.
 * @param {any} registro @param {boolean} [iniciar] */
function editarPessoa(registro,iniciar=false){
  const d=registro?.dados||{};
  estadoApp.tela='cadastro';
  const form=formulario(async v=>{if(v.nascimento>hoje())throw Error('Nascimento não pode ser posterior à data atual.');const id=registro?.id||estadoApp.repositorio.gerarId();await estadoApp.repositorio.salvar([{id,tipo:'avaliado',rev:registro?.rev||0,dados:cadastro({...v,arquivado:d.arquivado})}]);estadoApp.pessoaId=id;estadoApp.coletaAlterada=false;if(iniciar)editarSessao(null,false,true);else ir('perfil');avisar('Cadastro salvo.');},'Salvar cadastro',campo('nome','Nome',d.provisorio?'':d.nome||'','text',true),campo('nascimento','Nascimento',d.nascimento||'','date',true),seletor('categoria','Sexo para referência normativa',d.categoria||'nao-informada',[['nao-informada','Não informada'],['feminina','Feminina'],['masculina','Masculina']]),campo('observacoes','Informações complementares',d.observacoes||'','textarea'));
  const nascimento=form.querySelector('input[name=nascimento]');if(nascimento instanceof HTMLInputElement)nascimento.max=hoje();
  const nome=form.querySelector('input[name=nome]');
  /** Explica erros nativos e do domínio junto ao campo. */
  function validarCadastro(){
    if(nome instanceof HTMLInputElement){const m=!nome.value.trim()?'Informe o nome do avaliado.':nome.value.trim().length>140?'Use até 140 caracteres no nome.':'';nome.setCustomValidity(m);require("interface/componentes.cjs").erroCampo(nome,m);}
    if(nascimento instanceof HTMLInputElement){const m=!nascimento.value?'Informe uma data de nascimento válida.':nascimento.value>hoje()?'A data de nascimento não pode ser futura.':nascimento.value<'1900-01-01'?'Informe uma data a partir de 1900.':'';nascimento.setCustomValidity(m);require("interface/componentes.cjs").erroCampo(nascimento,m);}
  }
  form.addEventListener('invalid',validarCadastro,true);
  form.addEventListener('input',()=>{estadoApp.coletaAlterada=true;validarCadastro();});
  form.append(botao('Cancelar',()=>{if(!estadoApp.executando)ir(iniciar?'selecionar-avaliado':registro?'perfil':'avaliados');}));
  area('Cadastro do avaliado',form,{registroId:registro?.id||null,iniciar});
}

/** Histórico individual vinculado exclusivamente ao UUID. */
function perfil(){
  const p=estadoApp.repositorio.obter(estadoApp.pessoaId);if(!p)return vazio('Avaliado não encontrado.');
  const pessoas=estadoApp.repositorio.listar('avaliado').sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR')||a.id.localeCompare(b.id));
  const sufixo=require("nucleo/usabilidade.cjs").sufixoHomonimos(pessoas);
  const {historico:sessoes,rascunhos,ultima,naUltimaData}=resumirPerfil(estadoApp.repositorio.listarSessoes(p.id),p.id);
  const anteriores=superadas(sessoes),rascunho=rascunhos[0];
  const temPlanejamento=['compromisso','meta','treino','treino-importacao'].some(tipo=>estadoApp.repositorio.listar(tipo).some(r=>r.dados.avaliadoId===p.id));
  const abrirNova=()=>{estadoApp.pessoaId=p.id;editarSessao(null);};
  const idade=p.dados.provisorio?'Nascimento não informado':p.dados.nascimento>hoje()?'Nascimento posterior à data atual':idadeEm(p.dados.nascimento,hoje())+' anos';
  const primeiraAcao=p.dados.arquivado?null:rascunho?botao('Retomar rascunho',()=>editarSessao(rascunho.id),'primario'):!p.dados.arquivado?botao('Nova avaliação',abrirNova,'primario'):null;
  // Exibe até três medições da sessão vigente, sem misturar avaliações.
  const ultimasMedidas=ultima&&naUltimaData.length===1?TESTES.filter(t=>typeof ultima.dados.resultados[t.id]==='number').slice(0,3):[];
  const painelPerfil=card(p.dados.nome,
    el('div',{class:'linha'},el('p',{class:'muted'},dataBr(p.dados.nascimento)+' · '+idade+sufixo(p)),p.dados.provisorio?selo('provisorio'):null,p.dados.arquivado?selo('arquivado'):null),
    el('dl',{class:'perfil-resumo'},
      el('div',{},el('dt',{},'Última avaliação concluída'),el('dd',{},ultima?dataBr(ultima.dados.data)+' · '+(naUltimaData.length===1?rotuloModelo(ultima.dados.modelo):naUltimaData.length+' avaliações nesta data'):'Ainda não realizada'),naUltimaData.some(s=>temForcaInferiorExperimental(s.dados))?el('small',{class:'aviso-experimental'},naUltimaData.length===1?AVISO_EXPERIMENTAL:'Há registro de força inferior nesta data. '+AVISO_EXPERIMENTAL):null),
      el('div',{},el('dt',{},'Rascunho em andamento'),el('dd',{},rascunho?dataBr(rascunho.dados.data)+' · '+rotuloModelo(rascunho.dados.modelo):'Nenhum rascunho'),rascunhos.length>1?el('small',{class:'muted'},rascunhos.length+' rascunhos no histórico'):null)),
    ultimasMedidas.length&&ultima?el('details',{},el('summary',{},'Medições da última avaliação'),...ultimasMedidas.map(t=>vazio(t.nome+': '+ultima.dados.resultados[t.id]+' '+t.unidade))):null,
    el('div',{class:'linha perfil-acoes'},primeiraAcao,p.dados.provisorio?botao('Salvar como avaliado',()=>editarPessoa(p),'primario'):null,rascunho&&!p.dados.arquivado?botao('Nova avaliação',abrirNova):null,!p.dados.arquivado?botao('Agendar reavaliação',()=>ir('agenda')):null,botao('Metas individuais',()=>ir('metas')),ultima&&naUltimaData.length===1&&!p.dados.arquivado&&!sessoes.some(x=>x.dados.revisaoDe===ultima.id&&x.dados.estado!=='descartada')?botao('Editar última avaliação',()=>editarSessao(ultima.id,true)):null,botao('Ver evolução',()=>{estadoApp.pessoaId=p.id;ir('resultados');}),botao('Estatística de treino',()=>{estadoApp.pessoaId=p.id;ir('treino-estatistica');}),botao('Gerar relatórios PDF',()=>{estadoApp.pessoaId=p.id;ir('relatorios');})),
    el('details',{class:'acoes-perfil'},el('summary',{},'Dados e gerenciamento do cadastro'),
      el('p',{},p.dados.observacoes||'Sem informações complementares.'),vazio('ID '+p.id.slice(-8)),
      el('div',{class:'linha'},botao('Editar cadastro',()=>editarPessoa(p)),botao('Trocar avaliado',()=>ir('avaliados')),
        botao(p.dados.arquivado?'Reativar':'Arquivar',async()=>{if(!p.dados.arquivado&&!await confirmarAcao(rascunho?'Arquivar este avaliado? Os rascunhos serão preservados e poderão ser editados após reativação.':'Arquivar este avaliado? O histórico será preservado.',{titulo:'Arquivar avaliado',confirmarTexto:'Arquivar'}))return;try{await estadoApp.repositorio.salvar([{...p,dados:{...p.dados,arquivado:!p.dados.arquivado}}]);renderizar();avisar(p.dados.arquivado?'Cadastro reativado.':'Cadastro arquivado.');}catch(e){avisar(mensagem(e),true);}}),
        p.dados.arquivado&&!sessoes.length&&!temPlanejamento&&botao('Excluir cadastro',async()=>{if(!(await confirmarAcao('Excluir cadastro arquivado sem avaliações? O identificador será reservado.',{titulo:'Excluir cadastro',confirmarTexto:'Excluir',perigo:true})))return;try{await estadoApp.repositorio.salvar([{id:p.id,tipo:'avaliado',rev:p.rev,dados:null,excluido:true}]);estadoApp.pessoaId=null;ir('avaliados');avisar('Cadastro excluído; identidade reservada.');}catch(e){avisar(mensagem(e),true);}},'perigo'))));
  painelPerfil.classList.add('perfil-destaque');
  const filtroModelo=seletor('historico-modelo','Tipo','todos',[['todos','Todos os tipos'],...MODELOS.map(m=>[...m])]);
  const filtroEstado=seletor('historico-estado','Situação','todos',[['todos','Todas'],['rascunho','Rascunhos'],['concluida','Concluídas vigentes'],['superada','Superadas'],['data-futura','Data futura (legado)'],['anulada','Anuladas'],['descartada','Descartadas']]);
  const listaHistorico=el('div',{class:'pilha'});
  /** Classifica registros legados sem apagá-los nem incluí-los na evolução. @param {typeof sessoes[number]} s */
  function situacao(s){return anteriores.has(s.id)?'superada':s.dados.data>hoje()&&s.dados.estado==='concluida'?'data-futura':s.dados.estado;}
  function renderHistorico(){
    const modelo=filtroModelo.querySelector('select')?.value,estado=filtroEstado.querySelector('select')?.value;
    const filtradas=sessoes.filter(s=>(modelo==='todos'||s.dados.modelo===modelo)&&(estado==='todos'||situacao(s)===estado));
    listaHistorico.replaceChildren(filtradas.length?paginado(filtradas,s=>el('div',{class:'linha linha-registro'},
      el('strong',{},dataBr(s.dados.data)),el('span',{class:'tag'},rotuloModelo(s.dados.modelo)),selo(situacao(s)),s.dados.muscular?.some((/** @type {{naoRealizado?:boolean}} */ t)=>t.naoRealizado)?el('span',{class:'tag'},'Muscular parcial'):null,temForcaInferiorExperimental(s.dados)?el('span',{class:'aviso-experimental'},ROTULO_EXPERIMENTAL):null,situacao(s)==='data-futura'?vazio('Data futura: fora da evolução até correção ou chegada da data.'):null,
      s.dados.estado==='rascunho'&&p.dados.arquivado?vazio('Rascunho preservado — reative para editar.'):botao(s.dados.estado==='rascunho'?'Retomar':'Visualizar',()=>editarSessao(s.id)),
      !p.dados.arquivado&&situacao(s)==='concluida'&&!sessoes.some(x=>x.dados.revisaoDe===s.id&&x.dados.estado!=='descartada')?botao('Editar dados',()=>editarSessao(s.id,true)):null,
      s.dados.estado==='concluida'&&botao(situacao(s)!=='concluida'?'PDF histórico':'PDF',()=>baixar(gerarPdf(linhasRelatorio(p,s,false,profissional(),anteriores.has(s.id)),undefined,profissionalPdf()),'application/pdf','avaliacao.pdf'))),20):vazio('Nenhuma avaliação para os filtros selecionados.'));
  }
  filtroModelo.addEventListener('change',renderHistorico);filtroEstado.addEventListener('change',renderHistorico);renderHistorico();
  const conteudo=el('div',{class:'pilha'},painelPerfil,card('Histórico de avaliações',sessoes.length?botao('Exportar histórico CSV',()=>baixar(csvHistorico(p,sessoes),'text/csv;charset=utf-8','historico-avaliacoes.csv')):null,el('div',{class:'formgrade'},filtroModelo,filtroEstado),listaHistorico));
  const exportacao=formulario(async d=>{
    const dados=dadosDoAvaliado(estadoApp.repositorio.exportar(),p.id);
    if(!(await confirmarAcao('Exportar somente este avaliado, seu histórico, planejamento e equipamentos relacionados em arquivo cifrado?',{titulo:'Exportar dados do avaliado',confirmarTexto:'Exportar'})))return;
    const conteudo=await backup.exportar(dados,d.senha);
    await baixar(conteudo,'application/json','evoluforce-backup-avaliado-'+p.id.slice(-8)+'.json');
  },'Exportar dados do avaliado',campo('senha','Senha exclusiva da exportação','','password',true));
  conteudo.append(card('Privacidade',el('details',{},el('summary',{},'Cópia individual cifrada'),vazio('Inclui cadastro, histórico, planejamento e instrumentos vinculados; não inclui outros avaliados. Notas livres devem conter somente informações pertinentes. Guarde o arquivo e a senha separadamente.'),exportacao,vazio('Arquivar não exclui o histórico. Solicitações de eliminação precisam de análise de retenção e tratamento de cópias externas.'))));
  const painel=card('Alternar avaliado',paginado(pessoas,q=>{const b=botao(q.dados.nome+' · '+dataBr(q.dados.nascimento)+sufixo(q),()=>{estadoApp.pessoaId=q.id;ir('perfil');},'perfil-seletor');if(q.id===p.id)b.setAttribute('aria-current','true');return b;},12));
  painel.classList.add('perfil-lateral');
  return el('div',{class:'perfil-layout'},painel,conteudo);
}
module.exports={avaliarSemCadastro,selecionarAvaliado,avaliados,editarPessoa,perfil};


},
"interface/ciclo.cjs":function(module,exports,require){
// @ts-check
'use strict';
/** Recursos transitórios pertencem ao nó da tela, nunca a uma lista global forte. */
/** @type {WeakMap<Element,Array<()=>void>>} */
const recursos=new WeakMap();
/** Vincula a liberação ao ciclo de vida de um componente. @param {HTMLElement} no @param {()=>void} liberar */
function vincular(no,liberar){no.dataset.ciclo='true';const lista=recursos.get(no)||[];lista.push(liberar);recursos.set(no,lista);}
/** Libera timers, listeners externos e referências antes de substituir a árvore. @param {Element} raiz */
function liberarTela(raiz){for(const no of raiz.querySelectorAll('[data-ciclo]')){const lista=recursos.get(no)||[];recursos.delete(no);for(const fn of lista)try{fn();}catch{/* A limpeza de um recurso não impede os demais. */}}}
module.exports={vincular,liberarTela};

},
"interface/coleta.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {temporizadorTeste}=require("interface/temporizador-teste.cjs");
const {salvarRota}=require("interface/navegacao.cjs");
const {vincular}=require("interface/ciclo.cjs");
const {validarDataColeta}=require("nucleo/data-coleta.cjs");
const {criarAutosave}=require("sessoes/autosave.cjs");
const {rotuloModelo}=require("avaliados/resumo-perfil.cjs");
const {MODELOS,testesDoModelo,modeloEtario,temMuscular,idadeCompativel,modeloSugerido}=require("sessoes/modelos.cjs");
const {classificarResultado,FONTE_COOPER,FONTE_SFT}=require("funcional/classificacao.cjs");
const {Cronometro}=require("funcional/cronometro.cjs");
const {el,botao,avisar,mensagem,seletor,campo,card,erroCampo,confirmarAcao}=require("interface/componentes.cjs");
const {equipamento:criarEquipamento}=require("equipamentos/contrato.cjs");

const {disponibilidade,eh101,suspensao,tipoCompativel,protocoloLeitura,leituraProtocolo,testePreensao,SUSPENSAO,requisitosMusculares,pendenciasMusculares}=require("muscular/preensao.cjs");

const {dataBr}=require("nucleo/usabilidade.cjs");
const {novoId,idadeEm,decimal}=require("nucleo/contratos.cjs");

const {estadoApp,hoje,profissional,profissionalPdf}=require("interface/contexto.cjs");

const {ir,area}=require("interface/shell.cjs");
const {linhasRelatorio,gerarPdf,modeloRelatorio,csvSessao}=require("relatorios/pdf.cjs");

const {baixar,copiaExternaAposAvaliacao}=require("interface/arquivos.cjs");

const {superadas}=require("longitudinal/motor.cjs");
const {anterioresFuncionais}=require("longitudinal/anterior.cjs");
const {sessao}=require("sessoes/contrato.cjs");
const {motivoBloqueioConclusao,avisoCientificoConclusao}=require("sessoes/liberacao.cjs");
const {conferir,atipicos,faixas}=require("funcional/conferencia.cjs");
const {TESTES,resultado}=require("funcional/protocolos.cjs");

const {resumo:resumoPreensao}=require("muscular/preensao.cjs");
const {linhasBilaterais,compararLados}=require("muscular/bilateral.cjs");

const {linhasSft}=require("funcional/sft-normas.cjs");
const {vo2Cooper}=require("cientifico/motor.cjs");

/** Cronômetro auxiliar, sem atribuir automaticamente resultados de distância/repetições.
 * @param {HTMLFormElement} formularioColeta */
function painelCronometro(formularioColeta){
  const relogio=new Cronometro(),visor=el('output',{class:'num','aria-label':'Tempo decorrido'},'0,00 s'),painel=el('div',{class:'pilha'});
  let intervalo=0;
  /** Atualiza o visor; interrompe o intervalo quando a coleta foi fechada. */
  function mostrar(){if(!painel.isConnected){window.clearInterval(intervalo);intervalo=0;return;}visor.textContent=relogio.segundos().toFixed(2).replace('.',',')+' s';}
  painel.append(el('h3',{},'Cronômetro auxiliar'),visor,el('div',{class:'linha'},
    botao('Iniciar',()=>{relogio.iniciar();if(!intervalo)intervalo=window.setInterval(mostrar,50);}),
    botao('Pausar',()=>{relogio.pausar();window.clearInterval(intervalo);intervalo=0;mostrar();}),
    botao('Zerar',()=>{relogio.zerar();window.clearInterval(intervalo);intervalo=0;mostrar();}),
    botao('Aplicar ao teste 2,44 m',()=>{try{const input=/** @type {HTMLInputElement|null} */(formularioColeta.querySelector('[name="sft-244-v1"]'));if(input){input.value=String(relogio.medida());input.dispatchEvent(new Event('input',{bubbles:true}));}}catch(e){avisar(mensagem(e),true);}})));
  vincular(painel,()=>{window.clearInterval(intervalo);intervalo=0;});
  return painel;
}

/** Editor muscular bilateral e força inferior experimental, com tentativas identificadas,
 * destaque da melhor tentativa, simetria bilateral ao vivo e cadastro rápido do Camry EH101.
 * @param {HTMLFormElement} form @param {any[]} equipamentos @param {any[]} iniciais */
function painelPreensao(form,equipamentos,iniciais){
  const lista=el('div',{class:'pilha coleta-testes-forca'}),painel=el('div',{class:'pilha'});
  const elegiveis=equipamentos.filter(e=>tipoCompativel(e.dados,false)||tipoCompativel(e.dados,true));
  // Valor reservado à interface; nunca é salvo como UUID fictício.
  const SEM='sem-equipamento';
  /** Resolve a seleção atual e conserva a identificação histórica de testes salvos.
   * @param {any} t @param {string} chave @param {boolean} perfil */
  function instrumentoAtual(t,chave,perfil){
    const inferior=t.original.tipo==='suspensao';
    const eq=elegiveis.find(e=>e.id===chave);
    const snapshot=!chave||chave===SEM?null:chave&&chave===t.original.equipamentoId?t.original.equipamento:eq?{...eq.dados,rev:eq.rev}:null;
    const protocolo=protocoloLeitura(inferior,snapshot,perfil);
    return {snapshot,protocolo,perfil200:protocolo===SUSPENSAO,equipamentoId:!chave||chave===SEM?null:chave};
  }
  const simetriaBox=el('div',{class:'simetria-box',hidden:true,'aria-live':'polite'});
  /** @type {{id:string, lado:string,original:any, bloco:HTMLElement|null, tentativas:{id:string,original:any,wrap:HTMLElement,badge:HTMLElement}[]}[]} */ const testes=[];
  /** Sinaliza alteração para revisão e persistência de rascunho. */
  function mudou(){atualizarIndicadores();form.dispatchEvent(new Event('input',{bubbles:true}));}
  /** Atualiza destaque da melhor tentativa por bloco e barra visual de simetria bilateral. */
  function atualizarIndicadores(){
    for(const t of testes){
      let melhorVal=-Infinity,melhorItem=null;
      const sel=/** @type {HTMLSelectElement|null} */(t.bloco?.querySelector('select[name$="-eq"]'));
      const perfil=/** @type {HTMLInputElement|null} */(t.bloco?.querySelector('input[name$="-perfil200"]'));
      const instrumento=instrumentoAtual(t,sel?.value||'',!!perfil?.checked);
      if(perfil){perfil.disabled=!suspensao(instrumento.snapshot);if(perfil.disabled)perfil.checked=false;}
      for(const a of t.tentativas){
        const inp=/** @type {HTMLInputElement|null} */(a.wrap.querySelector('input[name$="-valor"]'));
        const inter=/** @type {HTMLInputElement|null} */(a.wrap.querySelector('input[name$="-interrompida"]'));
        a.wrap.classList.remove('tentativa-melhor');a.badge.hidden=true;
        try{const num=leituraProtocolo(String(inp?.value||''),instrumento.protocolo);if(inp)erroCampo(inp,'');if(num!==null&&!inter?.checked&&num>melhorVal){melhorVal=num;melhorItem=a;}}catch(e){if(inp)erroCampo(inp,mensagem(e));}
      }
      const ignorado=Boolean(/** @type {HTMLInputElement|null} */(t.bloco?.querySelector('input[name$="-naoRealizado"]'))?.checked);
      if(melhorItem&&!ignorado){melhorItem.wrap.classList.add('tentativa-melhor');melhorItem.badge.hidden=false;}
      const status=t.bloco?.querySelector('.coleta-status-teste');
      for(const nome of ['ajuste','posicao','movimento','grupo']){
        const campo=t.bloco?.querySelector('input[name$="-'+nome+'"]');
        if(campo)campo.setAttribute('aria-required',String(!ignorado&&Boolean(melhorItem)&&requisitosMusculares(instrumento.protocolo).includes(nome)));
      }
      const teveTentativa=t.tentativas.some(a=>{const inp=/** @type {HTMLInputElement|null} */(a.wrap.querySelector('input[name$="-valor"]')),inter=/** @type {HTMLInputElement|null} */(a.wrap.querySelector('input[name$="-interrompida"]'));return Boolean(inp?.value.trim()||inter?.checked);});
      if(status)status.textContent=ignorado?'Não realizado — sem resultado de força.':melhorItem?'Leitura registrada. '+(requisitosMusculares(instrumento.protocolo).length?'Complete o contexto específico do protocolo.':'Contexto opcional; resultado descritivo.'):teveTentativa?'Tentativa sem leitura válida. Corrija a leitura ou marque Não realizado em caso de interrupção.':'Sem tentativa informada; será identificado como não realizado ao concluir.';
    }
    simetriaBox.hidden=true;
    try{
      const r=compararLados(coletar(Object.fromEntries(new FormData(form))));
      if(!r.comparavel||r.percentual===null)return;
      const sim=100-r.percentual;
      simetriaBox.replaceChildren(el('strong',{},'Diferença bilateral descritiva'),
        el('progress',{max:100,value:sim,'aria-label':'Proximidade entre os picos'}),
        el('p',{},'Δ '+r.percentual.toFixed(1).replace('.',',')+'% · '+r.motivo));
      simetriaBox.hidden=false;
    }catch{/* Não comparar valores inválidos ou contextos incompletos. */}
  }
  /** Cadastro rápido de Camry EH101 direto na coleta, sem sair da avaliação. */
  const eh101Painel=el('div',{class:'eh101-rapido',hidden:elegiveis.some(e=>tipoCompativel(e.dados,false))});
  const eh101Edicao=campo('eh101-edicao-rapida','Identificação / série do Camry EH101','');
  const btnSalvarEh101=botao('Cadastrar Camry EH101 agora',async()=>{
    if(estadoApp.executando||estadoApp.repositorio.ocupado)return;
    const inp=eh101Edicao.querySelector('input');
    const edicao=(inp?.value||'').trim();if(!edicao){avisar('Informe a identificação do equipamento.',true);return;}
    estadoApp.executando=true;
    try{
      const id=estadoApp.repositorio.gerarId();
      const dados=criarEquipamento({tipo:'dinamometro',nome:'Camry EH101',modelo:'EH101',edicao,observacoes:'Cadastro rápido na coleta.'});
      await estadoApp.repositorio.salvar([{id,tipo:'equipamento',rev:0,dados}]);
      const salvo=estadoApp.repositorio.obter(id);
      if(salvo){
        equipamentos.push(salvo);elegiveis.push(salvo);
        const rotulo=salvo.dados.nome+' · '+salvo.dados.edicao;
        for(const sel of lista.querySelectorAll('select[name$="-eq"]')){
          const tId=sel.getAttribute('name')?.slice(2,-3);
          const teste=testes.find(x=>x.id===tId);
          if(teste&&teste.original.tipo!=='suspensao'){
            sel.append(el('option',{value:salvo.id},rotulo));
            if(sel instanceof HTMLSelectElement&&!sel.value)sel.value=salvo.id;
            teste.bloco?.querySelector('.aviso-equipamento')?.setAttribute('hidden','');
          }
        }
        const geral=form.querySelector('select[name=equipamentoId]');geral?.append(el('option',{value:salvo.id},salvo.dados.nome));
        // Não vincula o instrumento geral automaticamente: a coleta pode utilizar vários aparelhos.
        eh101Painel.hidden=true;
        avisar('Camry EH101 cadastrado e disponível para a preensão.');
        mudou();
      }
    }catch(e){avisar(mensagem(e),true);}
    finally{estadoApp.executando=false;}
  },'primario compacto');
  eh101Painel.append(el('strong',{},'Nenhum dinamômetro Camry EH101 cadastrado'),el('small',{class:'muted'},'Opcional: cadastre sem sair da coleta ou continue sem equipamento.'),el('div',{class:'linha'},eh101Edicao,btnSalvarEh101));

  /** Corrige um cadastro existente ou cadastra balança sem sair da avaliação.
   * Usa o mesmo UUID para corrigir e preserva as edições históricas.
   */
  const reparar=el('details',{},el('summary',{},'Equipamento não aparece? Corrigir ou cadastrar'));
  const candidatos=equipamentos.filter(e=>['dinamometro','suspensao'].includes(e.dados.tipo)&&!eh101(e.dados)&&!suspensao(e.dados));
  const escolhas=seletor('eq-reparar','Cadastro a corrigir','',[['','Nova balança de suspensão'],...candidatos.map(e=>[e.id,e.dados.nome+' · '+e.dados.edicao])]);
  const nomeReparo=campo('eq-nome','Nome do instrumento',''),modeloReparo=campo('eq-modelo','Modelo real do instrumento',''),edicaoReparo=campo('eq-edicao','Identificação / edição','');
  const escolha=/** @type {HTMLSelectElement} */(escolhas.querySelector('select'));
  const nomeInput=/** @type {HTMLInputElement} */(nomeReparo.querySelector('input')),modeloInput=/** @type {HTMLInputElement} */(modeloReparo.querySelector('input')),edicaoInput=/** @type {HTMLInputElement} */(edicaoReparo.querySelector('input'));
  escolha.addEventListener('change',()=>{const r=candidatos.find(r=>r.id===escolha.value);nomeInput.value=r?.dados.nome||'';modeloInput.value=r?.dados.modelo||'';edicaoInput.value=r?.dados.edicao||'';});
  const salvarReparo=botao('Salvar instrumento na coleta',async()=>{
    if(estadoApp.executando||estadoApp.repositorio.ocupado)return;
    estadoApp.executando=true;
    try{
      const r=candidatos.find(r=>r.id===escolha.value),tipo=r?.dados.tipo||'suspensao';
      const dados=criarEquipamento({...r?.dados,tipo,nome:nomeInput.value,modelo:modeloInput.value,edicao:edicaoInput.value});
      if(!(tipoCompativel(dados,false)||tipoCompativel(dados,true)))throw Error(disponibilidade(dados));
      const id=r?.id||estadoApp.repositorio.gerarId();
      await estadoApp.repositorio.salvar([{id,tipo:'equipamento',rev:r?.rev||0,dados}]);
      const salvo=estadoApp.repositorio.obter(id);if(!salvo)throw Error('Instrumento não localizado após a gravação.');
      const pos=equipamentos.findIndex(e=>e.id===id);if(pos>=0)equipamentos[pos]=salvo;else equipamentos.push(salvo);
      const anterior=elegiveis.findIndex(e=>e.id===id);if(anterior>=0)elegiveis[anterior]=salvo;else elegiveis.push(salvo);
      for(const t of testes){
        if(!tipoCompativel(dados,t.original.tipo==='suspensao'))continue;
        const sel=t.bloco?.querySelector('select[name$="-eq"]');if(!(sel instanceof HTMLSelectElement))continue;
        const existente=[...sel.options].find(o=>o.value===id);if(existente)existente.textContent=dados.nome+' · '+dados.edicao;else sel.append(el('option',{value:id},dados.nome+' · '+dados.edicao));
        if(!sel.value)sel.value=id;
        t.bloco?.querySelector('.aviso-equipamento')?.setAttribute('hidden','');
      }
      const geral=form.querySelector('select[name=equipamentoId]');
      if(geral instanceof HTMLSelectElement){const opt=[...geral.options].find(o=>o.value===id);if(opt)opt.textContent=dados.nome;else geral.append(el('option',{value:id},dados.nome));}
      if(r){escolha.querySelector('option[value="'+id+'"]')?.remove();candidatos.splice(candidatos.indexOf(r),1);}
      if(eh101(dados))eh101Painel.hidden=true;
      escolha.value='';nomeInput.value='';modeloInput.value='';edicaoInput.value='';reparar.open=false;
      avisar('Instrumento salvo e disponível na coleta.');mudou();
    }catch(e){avisar(mensagem(e),true);}finally{estadoApp.executando=false;}
  });
  reparar.append(el('p',{class:'muted'},'Escolha o cadastro a corrigir. Não troque o modelo por outro aparelho. Balança: registro experimental do visor, sem classificação normativa.'),...candidatos.map(e=>el('p',{class:'muted'},e.dados.nome+' — '+disponibilidade(e.dados))),el('div',{class:'formgrade'},escolhas,nomeReparo,modeloReparo,edicaoReparo),salvarReparo);

  /** @param {any} inicial */
  function adicionar(inicial){
    if(testes.length>=30){avisar('Limite de 30 testes.',true);return;}
    const id=inicial.id||novoId(),prefixo='g-'+id+'-',lado=inicial.lado;
    const t={id,lado,original:inicial,bloco:/** @type {HTMLElement|null} */(null),tentativas:/** @type {{id:string,original:any,wrap:HTMLElement,badge:HTMLElement}[]} */([])};
    testes.push(t);
    const linhas=el('div',{class:'coleta-tentativas'}),numero=testes.length;
    const inferior=inicial.tipo==='suspensao';
    const elegiveisTipo=elegiveis.filter(e=>tipoCompativel(e.dados,inferior));
    const opcoes=/** @type {string[][]} */([[SEM,'Ignorar equipamento / registro manual'],...elegiveisTipo.map(e=>[e.id,e.dados.nome+' · '+e.dados.edicao])]);
    if(inicial.equipamentoId&&!opcoes.some(o=>o[0]===inicial.equipamentoId))opcoes.push([inicial.equipamentoId,inicial.equipamento.nome+' (histórico)']);
    // Um cadastro existente nunca vincula automaticamente uma nova medição.
    const eqPadrao=inicial.equipamentoId||SEM;
    const eq=seletor(prefixo+'eq','Equipamento '+numero,eqPadrao,opcoes);
    const semEquip=el('small',{class:'muted aviso-equipamento',hidden:elegiveisTipo.length>0},inferior?'Nenhuma balança cadastrada. Você pode ignorar o equipamento e registrar os dados.':'Nenhum dinamômetro cadastrado. Você pode ignorar o equipamento e registrar os dados.');
    /** @param {any} a */
    function tentativa(a){
      if(t.tentativas.length>=12){avisar('Limite de 12 tentativas.',true);return;}
      const tid=a.id||novoId(),chave=prefixo+tid+'-',n=t.tentativas.length+1;
      const valor=campo(chave+'valor','Tentativa '+n+' — '+lado+' (kg no visor)',String(a.valor??''));
      const input=valor.querySelector('input');if(input)input.inputMode='decimal';
      const badge=el('span',{class:'badge-melhor',hidden:true},'★ Melhor');
      const wrap=el('div',{class:'tentativa'},el('div',{class:'linha'},valor,badge),el('details',{},el('summary',{},'Detalhes da tentativa '+n),el('div',{class:'formgrade'},campo(chave+'descanso','Descanso (s)',String(a.descanso??'')),campo(chave+'desconforto','Desconforto',a.desconforto||''),el('label',{class:'linha'},el('input',{type:'checkbox',name:chave+'interrompida',checked:!!a.interrompida}),'Interrompida — excluir do cálculo'))));
      t.tentativas.push({id:tid,original:a,wrap,badge});
      linhas.append(wrap);
    }
    for(const a of inicial.tentativas??[])tentativa(a);
    if(!t.tentativas.length)for(let i=0;i<3;i++)tentativa({});
    const optAusencia=el('label',{class:'linha coleta-nao-realizado'},el('input',{type:'checkbox',name:prefixo+'naoRealizado',checked:inicial.naoRealizado===true,'aria-label':'Não realizado — registrar ausência do teste'}),'Não realizado — registrar ausência do teste');
    const status=el('small',{class:'muted coleta-status-teste'});
    const bloco=card((inferior?'Força inferior experimental ':'Preensão ')+lado+' · teste '+numero,optAusencia,status,el('div',{class:'formgrade'},eq,semEquip,seletor(prefixo+'dominancia','Dominância',inicial.dominancia||'nao-informada',[['nao-informada','Não informada'],['direita','Direita'],['esquerda','Esquerda'],['ambidestra','Ambidestra']]),inferior?el('label',{class:'linha'},el('input',{type:'checkbox',name:prefixo+'perfil200',checked:inicial.perfil200===true}),'Indicação declarada: 200 kg / 0,1 kg'):null,inferior?campo(prefixo+'movimento','Movimento',inicial.movimento||''):null,inferior?campo(prefixo+'grupo','Grupo muscular',inicial.grupo||''):null,campo(prefixo+'ajuste',inferior?'Configuração registrada':'Ajuste da empunhadura',inicial.ajuste||''),campo(prefixo+'posicao','Posição de coleta',inicial.posicao||'')),linhas,el('div',{class:'linha'},botao('Adicionar tentativa',()=>{tentativa({});mudou();}),!inicial.id?botao('Remover teste novo',()=>{if(t.original.id){avisar('Teste já salvo. Preserve seu histórico.',true);return;}testes.splice(testes.indexOf(t),1);bloco.remove();mudou();},'perigo'):null));
    bloco.classList.add('coleta-teste-forca');bloco.dataset.testeId=id;t.bloco=bloco;lista.append(bloco);
  }
  for(const t of iniciais)adicionar(t);
  painel.addEventListener('input',e=>{const i=e.target;if(i instanceof HTMLInputElement&&i.value.trim()&&!i.name.endsWith('-valor'))erroCampo(i,'');atualizarIndicadores();});
  painel.addEventListener('change',atualizarIndicadores);
  painel.append(
    el('p',{class:'muted'},'Selecione o aparelho real ou ignore o equipamento. EH101: 0 a 90 kg; balança com perfil declarado: 0 a 200 kg. Outros modelos e registros manuais: leitura em kg, sem capacidade verificada, conversão ou classificação normativa.'),
    eh101Painel,reparar,
    el('div',{class:'linha'},
      botao('Adicionar preensão direita',()=>{adicionar({lado:'direito'});mudou();},'primario'),
      botao('Adicionar preensão esquerda',()=>{adicionar({lado:'esquerdo'});mudou();},'primario'),
      ...['direito','esquerdo','bilateral'].map(lado=>botao('Adicionar força inferior — '+lado,()=>{adicionar({tipo:'suspensao',lado});mudou();}))),
    simetriaBox,
    lista);
  atualizarIndicadores();

  /** Coleta um teste e mantém IDs, inclusive nas ausências e revisões.
   * @param {typeof testes[number]} t @param {Record<string,FormDataEntryValue>} v @param {boolean} finalizar */
  function coletarUm(t,v,finalizar){
    const inferior=t.original.tipo==='suspensao',prefixo='g-'+t.id+'-',eqId=String(v[prefixo+'eq']||SEM);
    const instrumento=instrumentoAtual(t,eqId,v[prefixo+'perfil200']!==undefined);
    const tentativas=t.tentativas.flatMap(a=>{
      const chave=prefixo+a.id+'-',valor=String(v[chave+'valor']??''),descanso=String(v[chave+'descanso']??''),desconforto=String(v[chave+'desconforto']??''),interrompida=v[chave+'interrompida']!==undefined;
      if(!a.original.id&&!valor&&!descanso&&!desconforto&&!interrompida)return [];
      return [{id:a.id,valor:leituraProtocolo(valor,instrumento.protocolo),descanso,desconforto,interrompida}];
    });
    const naoRealizado=v[prefixo+'naoRealizado']!==undefined||(finalizar&&tentativas.every(a=>a.valor===null&&!a.interrompida));
    return testePreensao({id:t.id,tipo:inferior?'suspensao':'preensao',protocolo:instrumento.protocolo,unidade:'kg',lado:t.lado,perfil200:instrumento.perfil200,movimento:v[prefixo+'movimento'],grupo:v[prefixo+'grupo'],dominancia:v[prefixo+'dominancia'],ajuste:String(v[prefixo+'ajuste']??''),posicao:String(v[prefixo+'posicao']??''),equipamentoId:instrumento.equipamentoId,equipamento:instrumento.snapshot,tentativas,...(naoRealizado?{naoRealizado:true}:{})});
  }
  /** @param {Record<string,FormDataEntryValue>} v @param {boolean} [finalizar] */
  function coletar(v,finalizar=false){return testes.map(t=>coletarUm(t,v,finalizar));}
    /** Marca somente IDs efetivamente persistidos; não substitui valores atuais do formulário.
   * @param {any[]} salvos */
  function confirmar(salvos){
    for(const salvo of salvos){
      const t=testes.find(x=>x.id===salvo.id);if(!t)continue;
      t.original=salvo;
      const bloco=[...lista.children].find(x=>x.getAttribute('data-teste-id')===t.id);
      for(const b of bloco?.querySelectorAll('button')??[])if(b.textContent==='Remover teste novo')b.remove();
      for(const a of t.tentativas){const gravada=salvo.tentativas.find((/** @type {any} */ x)=>x.id===a.id);if(gravada)a.original=gravada;}
    }
  }
  /** Valida cada campo separadamente usando a mesma regra de conclusão do domínio.
   * Campos incompletos não invalidam um rascunho. */
  function validarConclusao(){
    atualizarIndicadores();
    const v=Object.fromEntries(new FormData(form));
    /** @type {HTMLInputElement[]} */ const invalidos=[];
    /** @param {HTMLInputElement|null} inp @param {string} msg */
    function marcar(inp,msg){if(!inp)return;erroCampo(inp,msg);if(msg)invalidos.push(inp);}
    for(const t of testes){
      const prefixo='g-'+t.id+'-',sel=/** @type {HTMLSelectElement|null} */(t.bloco?.querySelector('select[name$="-eq"]'));
      const instrumento=instrumentoAtual(t,sel?.value||SEM,v[prefixo+'perfil200']!==undefined);
      const antes=invalidos.length;
      for(const [nome,limite] of [['ajuste',100],['posicao',200],['movimento',120],['grupo',120]]){
        const inp=/** @type {HTMLInputElement|null} */(t.bloco?.querySelector('input[name$="-'+nome+'"]'));
        if(inp)marcar(inp,inp.value.trim().length>Number(limite)?'Use até '+limite+' caracteres.':'');
      }
      const ausente=/** @type {HTMLInputElement|null} */(t.bloco?.querySelector('input[name$="-naoRealizado"]'));marcar(ausente,'');
      for(const a of t.tentativas){
        const inp=/** @type {HTMLInputElement|null} */(a.wrap.querySelector('input[name$="-valor"]'));
        try{leituraProtocolo(inp?.value||'',instrumento.protocolo);marcar(inp,'');}catch(e){marcar(inp,mensagem(e));}
        const descanso=/** @type {HTMLInputElement|null} */(a.wrap.querySelector('input[name$="-descanso"]'));
        let msg='';try{const n=decimal(descanso?.value||'');if(n!==null&&(!Number.isInteger(n)||n<0||n>3600))msg='Informe descanso entre 0 e 3600 segundos (inteiro).';}catch{msg='Informe descanso em segundos (inteiro de 0 a 3600).';}marcar(descanso,msg);
        const desconforto=/** @type {HTMLInputElement|null} */(a.wrap.querySelector('input[name$="-desconforto"]'));marcar(desconforto,desconforto&&desconforto.value.trim().length>300?'Use até 300 caracteres.':'');
      }
      if(invalidos.length!==antes){
        // Uma leitura malformada não oculta as demais pendências do protocolo.
        if(!ausente?.checked&&t.tentativas.some(a=>String(v[prefixo+a.id+'-valor']??'').trim()||v[prefixo+a.id+'-interrompida']!==undefined)){
          for(const nome of requisitosMusculares(instrumento.protocolo)){
            const inp=/** @type {HTMLInputElement|null} */(t.bloco?.querySelector('input[name$="-'+nome+'"]'));
            if(inp&&!inp.value.trim())marcar(inp,({ajuste:'Informe o ajuste do aparelho para este protocolo.',posicao:'Informe a posição de coleta para este protocolo.',movimento:'Informe o movimento realizado.',grupo:'Informe o grupo muscular avaliado.'})[/** @type {'ajuste'|'posicao'|'movimento'|'grupo'} */(nome)]);
          }
        }
        continue;
      }
      const teste=coletarUm(t,v,true);
      for(const p of pendenciasMusculares(teste)){
        const inp=p.campo==='tentativa'?/** @type {HTMLInputElement|null} */(t.tentativas[0]?.wrap.querySelector('input[name$="-valor"]')):/** @type {HTMLInputElement|null} */(t.bloco?.querySelector('input[name$="-'+p.campo+'"]'));
        marcar(inp,p.mensagem);
      }
    }
    // A ordem dos controles no formulário determina o primeiro campo a receber foco.
    return [...form.querySelectorAll('input[aria-invalid="true"]')].filter(x=>invalidos.includes(/** @type {HTMLInputElement} */(x)));
  }
  return {painel,coletar,confirmar,atualizarIndicadores,validarConclusao,quantidade:()=>testes.length,contemSuspensao:()=>testes.some(t=>t.original.tipo==='suspensao')};

}

/** Coleta e revisão. A força é registrada como indicação do visor, sem classificação.
 * @param {string|null} id @param {boolean} [corrigir] @param {boolean} [guiado] */
function editarSessao(id,corrigir=false,guiado=false){
  const origem=id?estadoApp.repositorio.obter(id):null;if(id&&(!origem||origem.tipo!=='sessao')){avisar('Avaliação não encontrada. Volte ao histórico.',true);return;}const registro=corrigir?null:origem;const d=corrigir&&origem?{...origem.dados,estado:'rascunho',testeIds:{},...(origem.dados.muscular?{muscular:origem.dados.muscular.map((/** @type {any} */ t)=>({...t,id:novoId(),tentativas:t.tentativas.map((/** @type {any} */ a)=>({...a,id:novoId()}))}))}:{}),revisaoDe:origem.id,motivoRevisao:''}:registro?.dados||{avaliadoId:estadoApp.pessoaId,data:hoje(),modelo:'funcional',estado:'rascunho',resultados:{}};
  estadoApp.pessoaId=d.avaliadoId;const pendente=estadoApp.provisorioPendente?.id===estadoApp.pessoaId?estadoApp.provisorioPendente:null;const pessoa=estadoApp.repositorio.obter(estadoApp.pessoaId)||(pendente?{id:pendente.id,rev:0,dados:pendente.dados}:null);
  if(!pessoa){ir('avaliados');return;}
  estadoApp.tela='coleta';
  if(pessoa.dados.arquivado&&(!registro||d.estado==='rascunho')){ir('perfil');avisar('Reative este cadastro para iniciar ou editar uma avaliação.',true);return;}
  if(registro&&d.estado!=='rascunho'){
    const superada=superadas(estadoApp.repositorio.listarSessoes(pessoa.id)).has(registro.id);
    const linhas=linhasRelatorio(pessoa,registro,false,profissional(),superada);
    const modelo=modeloRelatorio(linhas.filter(l=>!TESTES.some(t=>l.startsWith(t.nome+': Não informado'))));
    const secoes=modelo.secoes.filter(s=>s.titulo!=='Rastreabilidade').map(s=>card(s.titulo,...s.linhas.map(l=>el('p',{},l)),s.tabela?el('dl',{class:'perfil-resumo'},...s.tabela.linhas.map(([nome,valor,classe])=>el('div',{},el('dt',{},nome),el('dd',{},[valor,classe].filter(Boolean).join(' · '))))):null));
    area('Avaliação',el('div',{class:'pilha'},card(pessoa.dados.nome,el('div',{class:'linha'},botao('PDF completo',()=>baixar(gerarPdf(linhas,undefined,profissionalPdf()),'application/pdf','avaliacao.pdf'),'primario'),botao('PDF executivo',()=>baixar(gerarPdf(linhasRelatorio(pessoa,registro,true,profissional(),superada),undefined,profissionalPdf()),'application/pdf','avaliacao-executiva.pdf')),botao('CSV',()=>baixar(csvSessao(pessoa,registro),'text/csv;charset=utf-8','avaliacao.csv')),botao('Voltar ao perfil',()=>ir('perfil')),!pessoa.dados.arquivado&&d.estado==='concluida'&&!superadas(estadoApp.repositorio.listarSessoes(pessoa.id)).has(registro.id)&&!estadoApp.repositorio.listarSessoes(pessoa.id).some(s=>s.dados.revisaoDe===registro.id&&s.dados.estado!=='descartada')&&botao('Editar avaliação (Criar revisão)',()=>editarSessao(registro.id,true))),
      d.estado==='concluida'&&botao('Anular avaliação',async()=>{if(!(await confirmarAcao('Anular esta avaliação? O registro será mantido no histórico.',{titulo:'Anular avaliação',confirmarTexto:'Anular',perigo:true})))return;try{await estadoApp.repositorio.salvar([{...registro,dados:sessao({...d,estado:'anulada'})}]);ir('perfil');avisar('Avaliação anulada.');}catch(e){avisar(mensagem(e),true);}},'perigo')),...secoes),{registroId:registro.id});
    return;
  }
  const equipamentos=estadoApp.repositorio.listar('equipamento');
  const f=el('form',{class:'pilha coleta-form'});
  let registroAtual=registro,alteracoes=0,tentouConcluir=false;const autosave=criarAutosave();
  const sessaoId=registro?.id||estadoApp.repositorio.gerarId(),testeIds={...Object.fromEntries(TESTES.map(t=>[t.id,novoId()])),...d.testeIds};
  const estadoSalvamento=el('p',{class:'estado-salvamento',role:'status','aria-atomic':'true'},registro?'Rascunho salvo.':'Salvamento automático após dados válidos.');
  const progresso=el('progress',{max:1,value:0,'aria-label':'Preenchimento dos testes funcionais',hidden:true});
  const progressoTexto=el('small',{class:'muted',hidden:true});
  const identificacao=el('p',{class:'muted',id:'coleta-identidade'});
  const proximoPasso=el('p',{class:'coleta-orientacao',id:'coleta-proximo-passo'});
  const contextoColeta=el('section',{class:'coleta-contexto','aria-label':'Dados da coleta'},
    el('strong',{},pessoa.dados.nome),identificacao,estadoSalvamento,progresso,progressoTexto);
  f.setAttribute('aria-describedby','coleta-identidade coleta-proximo-passo');
  const controles=el('div',{class:'formgrade coleta-dados-grade'},campo('data','Data da avaliação',d.data,'date',true),seletor('modelo','Tipo de avaliação',d.modelo,[...MODELOS.map(m=>[...m])]),seletor('equipamentoId','Equipamento (quando usado)',d.equipamentoId||'',[['','Não informado'],...equipamentos.map(e=>[e.id,e.dados.nome])]));
  const dataInput=controles.querySelector('input[name=data]');if(dataInput instanceof HTMLInputElement){dataInput.max=hoje();dataInput.min=pessoa.dados.nascimento;}
  vincular(f,()=>autosave.cancelar());
  const registrosAnteriores=estadoApp.repositorio.listarSessoes(pessoa.id);
  const funcionalidades=el('div',{class:'formgrade coleta-medidas-grade'},TESTES.map(t=>{const c=campo(t.id,t.nome+' ('+t.unidade+')',String(d.resultados[t.id]??''));const input=c.querySelector('input');if(input)input.inputMode='decimal';return el('div',{class:'campo-historico'},c,el('small',{class:'muted'},t.inteiro?'Número inteiro de repetições.':t.negativo?'Valor em cm; sinal negativo permitido.':t.positivo?'Tempo em segundos, maior que zero.':'Distância em metros.'),el('small',{'data-anterior':t.id,class:'muted'}),el('small',{'data-conferencia':t.id,class:'medida-atipica',hidden:true}),el('small',{'data-classificacao':t.id,class:'muted'}),input?temporizadorTeste(t,input):null);}));
  const escolher=el('details',{},el('summary',{},'Escolher testes da avaliação'),el('p',{class:'muted'},'Desmarque testes que não serão aplicados. Valores já preenchidos continuam visíveis.'),...TESTES.map(t=>{const check=el('input',{type:'checkbox',checked:true,'aria-label':t.nome,'data-teste-escolha':t.id});check.addEventListener('change',()=>{const input=/** @type {HTMLInputElement|null} */(funcionalidades.querySelector('[name="'+t.id+'"]'));const bloco=input?.closest('.campo-historico');if(input?.value){check.checked=true;return;}bloco?.toggleAttribute('hidden',!check.checked);revisar();});return el('label',{class:'linha teste-escolha'},check,t.nome);}));
  const resumo=el('div',{class:'pilha'}),preensao=painelPreensao(f,equipamentos,d.muscular??[]);const forcaCard=card('Força',preensao.painel),funcionalCard=card('Funcional',escolher,funcionalidades,!pessoa.dados.provisorio?el('details',{},el('summary',{},'Referência experimental (opcional)'),el('label',{class:'linha'},el('input',{type:'checkbox',name:'sftExperimental',checked:!!d.sftReferencia}),'Simular classificação histórica SFT (somente dados fictícios; não validada)')):null);
  /** Gera a referência experimental congelada por data, sem inventar categoria. 
   * @param {Record<string,FormDataEntryValue>} v */
  function referenciaSft(v){
    if(pessoa.dados.provisorio||!v.sftExperimental||!['funcional','combinada','completa'].includes(String(v.modelo)))return null;
    if(d.sftReferencia?.data===v.data)return d.sftReferencia;
    return {versao:'udesc-pdf-v1-experimental',data:String(v.data),idade:idadeEm(pessoa.dados.nascimento,String(v.data)),categoria:pessoa.dados.categoria};
  }
  // Histórico é imutável nesta coleta; recalcular apenas quando a data mudou.
  let dataHistorico='',anteriores=anterioresFuncionais(registrosAnteriores,pessoa.id,'',d.revisaoDe||null);
  /** Mantém o alerta científico visível sem impedir a conclusão de leituras brutas. */
  function atualizarConclusao(){
    const modelo=String(new FormData(f).get('modelo')||'');
    const motivo=motivoBloqueioConclusao(modelo,preensao.contemSuspensao());
    const aviso=motivo||avisoCientificoConclusao(modelo,preensao.contemSuspensao());
    if(avisoConclusao.textContent!==aviso)avisoConclusao.textContent=aviso;
    avisoConclusao.hidden=!aviso;
    concluir.hidden=Boolean(motivo);
    concluir.disabled=Boolean(motivo)||estadoApp.gravandoColeta;
    return motivo;
  }
  function revisar(){const v=Object.fromEntries(new FormData(f));
    const bloqueio=atualizarConclusao();
    identificacao.textContent=rotuloModelo(String(v.modelo))+' · '+(v.data?dataBr(String(v.data)):'Data a definir');
    if(dataHistorico!==String(v.data||'')){dataHistorico=String(v.data||'');anteriores=anterioresFuncionais(registrosAnteriores,pessoa.id,dataHistorico,d.revisaoDe||null);}
    for(const t of TESTES){const n=funcionalidades.querySelector('[data-anterior="'+t.id+'"]'),a=anteriores.get(t.id);if(n)n.textContent=a?(a.valor===null?'Histórico anterior: múltiplos valores em '+a.data:'Anterior: '+a.valor+' '+t.unidade+' · '+dataBr(a.data)+' (histórico)'):'Sem registro anterior';}
    const etario=modeloEtario(String(v.modelo)),selecionados=testesDoModelo(String(v.modelo)),permitidos=new Set(selecionados.map(t=>t.id));
    for(const t of TESTES){
      const check=escolher.querySelector('[data-teste-escolha="'+t.id+'"]'),input=funcionalidades.querySelector('[name="'+t.id+'"]'),preenchido=v[t.id]!==''&&v[t.id]!==undefined;
      if(check instanceof HTMLInputElement&&input instanceof HTMLInputElement){check.disabled=etario;check.closest('label')?.toggleAttribute('hidden',!permitidos.has(t.id)&&!preenchido);if(etario)check.checked=permitidos.has(t.id)||preenchido;input.closest('.campo-historico')?.toggleAttribute('hidden',!preenchido&&(!permitidos.has(t.id)||!check.checked));}
    }
    const exper=funcionalCard.querySelector('input[name=sftExperimental]');if(exper instanceof HTMLInputElement)exper.closest('details')?.toggleAttribute('hidden',etario);
    forcaCard.hidden=!temMuscular(String(v.modelo))&&!preensao.quantidade();funcionalCard.hidden=!selecionados.length&&!TESTES.some(t=>v[t.id]);resumo.replaceChildren(el('p',{},'Pessoa: '+pessoa.dados.nome+' · Data: '+dataBr(String(v.data||''))),...(selecionados.length?[el('p',{},'Testes funcionais preenchidos: '+selecionados.filter(t=>v[t.id]!==''&&v[t.id]!==undefined).length+' de '+selecionados.length)]:[]));
    let idade=null;try{if(pessoa.dados.nascimento&&v.data)idade=idadeEm(pessoa.dados.nascimento,String(v.data));}catch{}
    if(idade!==null)resumo.append(el('p',{class:'muted'},'Bateria sugerida: '+rotuloModelo(modeloSugerido(idade))));
    for(const t of TESTES){const no=funcionalidades.querySelector('[data-classificacao="'+t.id+'"]');if(!no)continue;let classe=null;try{const val=resultado(t.id,v[t.id]);if(val!==null&&!conferir(t.id,val))classe=classificarResultado(t.id,val,idade,pessoa.dados.categoria);}catch{}no.textContent=classe?'Classificação de referência: '+classe:'';}
    if(etario)resumo.append(el('p',{class:'muted'},String(v.modelo)==='senior-60-mais'?FONTE_SFT:FONTE_COOPER));
    const mostraFuncional=testesDoModelo(String(v.modelo)).length>0;
    const preenchidos=selecionados.filter(t=>v[t.id]!==''&&v[t.id]!==undefined).length;
    progresso.hidden=!mostraFuncional;progressoTexto.hidden=!mostraFuncional;progresso.max=Math.max(1,selecionados.length);progresso.value=preenchidos;progressoTexto.textContent=preenchidos+' de '+selecionados.length+' medições preenchidas (não indica validade).';
    const erros=TESTES.filter(t=>{try{resultado(t.id,v[t.id]);return false;}catch{return true;}});
    for(const t of TESTES){const campo=funcionalidades.querySelector('[name="'+t.id+'"]');if(campo instanceof HTMLInputElement){const msg=erros.includes(t)?t.inteiro?'Use um número inteiro, zero ou maior.':t.positivo?'Informe um número maior que zero.':t.negativo?'Informe um número válido em centímetros.':'Informe um número válido, zero ou maior.':'';erroCampo(campo,msg);}}
    for(const t of TESTES){const no=funcionalidades.querySelector('[data-conferencia="'+t.id+'"]');if(no){let aviso=false;try{aviso=conferir(t.id,resultado(t.id,v[t.id]));}catch{}no.toggleAttribute('hidden',!aviso);no.textContent=aviso?'Confira a digitação: valor fora da faixa de conferência (não normativa).':'';}}
    for(const t of erros)resumo.append(el('p',{class:'alerta erro'},'Medida inválida: '+t.nome));
    try{const testes=preensao.coletar(v,true);for(const t of testes){const r=resumoPreensao(t);resumo.append(el('p',{},(t.tipo==='suspensao'?'Força inferior experimental ':'Preensão ')+t.lado+': '+(t.naoRealizado?'Não realizado':r.pico===null?'Sem leitura válida':r.pico.toFixed(1)+' kg (visor)')+' · n='+r.n));}if(testes.some(t=>t.tipo==='preensao'))resumo.append(el('section',{class:'pilha'},...linhasBilaterais(compararLados(testes)).map(x=>el('p',{},x))));}catch{if(temMuscular(String(v.modelo)))resumo.append(el('p',{class:'muted'},'Confira as leituras nos campos destacados.'));}
    try{const ref=referenciaSft(v);if(ref)resumo.append(el('section',{class:'pilha'},...linhasSft(Object.fromEntries(TESTES.map(t=>[t.id,resultado(t.id,v[t.id])])),ref).map(x=>el('p',{},x))));}catch{}
    try{const estimativa=vo2Cooper(resultado('cooper-12min-v1',v['cooper-12min-v1']));if(estimativa&&!conferir('cooper-12min-v1',resultado('cooper-12min-v1',v['cooper-12min-v1'])))resumo.append(el('p',{},'VO₂máx estimado: '+estimativa.valor.toFixed(2)+' '+estimativa.unidade));}catch{}
    // A orientação usa o mesmo contrato da gravação, sem gravar ou gerar outro registro.
    let instrucao;
    const data=String(v.data||'');
    if(!data)instrucao='Informe a data da avaliação.';
    else if(data>hoje())instrucao='A data da avaliação não pode ser posterior a hoje.';
    else if(data<pessoa.dados.nascimento)instrucao='A data da avaliação não pode ser anterior ao nascimento.';
    else if(!idadeCompativel(String(v.modelo),idade))instrucao='Tipo de avaliação incompatível com a idade na data informada.';
    else if(erros.length)instrucao='Revise a medida destacada: '+erros[0].nome+'.';
    else if(bloqueio)instrucao='Você pode salvar o rascunho. A conclusão está indisponível.';
    else if(d.revisaoDe&&!String(v.motivoRevisao||'').trim())instrucao='Informe o motivo da edição antes de concluir.';
    else try{dadosAtuais(true);instrucao='Dados mínimos preenchidos. Confira a revisão antes de concluir.';}
    catch(e){instrucao=mensagem(e);if(temMuscular(String(v.modelo))){try{if(preensao.coletar(v,true).some(t=>pendenciasMusculares(t).length))instrucao='Confira os campos obrigatórios do protocolo antes de concluir.';}catch{instrucao='Confira as leituras e detalhes das tentativas.';}}}
    if(dataInput instanceof HTMLInputElement)erroCampo(dataInput,!data?'Informe a data da avaliação.':data>hoje()?'A data da avaliação não pode ser posterior a hoje.':data<pessoa.dados.nascimento?'Data anterior ao nascimento.':'');
    if(tentouConcluir&&temMuscular(String(v.modelo)))preensao.validarConclusao();
    if(proximoPasso.textContent!==instrucao)proximoPasso.textContent=instrucao;proximoPasso.hidden=guiado&&passo!==2&&!erros.length;
  }
  const dadosCard=card('Dados',controles,el('p',{class:'muted'},'18–59: Cooper, preensão palmar e força inferior. 60+: seis testes SFT, preensão palmar e força inferior. Equipamento opcional; os modelos anteriores seguem disponíveis.')),obsCard=card('Observações',d.revisaoDe?campo('motivoRevisao','Motivo da revisão',d.motivoRevisao||'','textarea'):null,campo('observacoes','Contexto e condições',d.observacoes||'','textarea'),campo('parecer','Parecer profissional',d.parecer||'','textarea'));
  dadosCard.classList.add('coleta-dados');forcaCard.classList.add('coleta-forca');funcionalCard.classList.add('coleta-funcional');obsCard.classList.add('coleta-observacoes');
  const medidas=el('div',{class:'pilha'},forcaCard,funcionalCard),campos=el('div',{class:'pilha coleta-campos'},dadosCard,medidas,obsCard);
  const avisoConclusao=el('p',{class:'alerta',role:'status',id:'limite-conclusao',hidden:true});
  const concluir=/** @type {HTMLButtonElement} */(el('button',{class:'botao primario',type:'submit',value:'concluir'},'Concluir avaliação'));
  const revisao=card('Revisão',resumo,el('div',{class:'linha'},el('button',{class:'botao',type:'submit',value:'rascunho'},'Salvar rascunho'),concluir,botao('Descartar rascunho',descartar,'perigo')));
  const lateral=el('aside',{class:'coleta-resumo','aria-label':'Resumo da avaliação'},revisao);
  let passo=0;const paginas=[dadosCard,medidas,obsCard],legendas=['Dados','Medidas','Revisão'];
  const etapas=legendas.map((nome,i)=>botao((i+1)+'. '+nome,()=>mudarEtapa(i)));
  const modo=botao('Modo guiado',()=>{guiado=!guiado;mostrarPasso();});
  const anterior=botao('Voltar etapa',()=>mudarEtapa(passo-1)),proxima=botao('Próxima etapa',()=>mudarEtapa(passo+1),'primario');
  const navegacao=el('div',{class:'linha coleta-acoes-etapa'},anterior,proxima,botao('Salvar e sair',()=>gravar(false,false))),trilha=el('div',{class:'passos-coleta','aria-label':'Etapas da avaliação'},...etapas);
  const legenda=el('p',{role:'status',class:'muted'});
  /** Controla somente a visibilidade. Os campos continuam no mesmo formulário e autosave. */
  function mostrarPasso(){f.dataset.guiado=String(guiado);f.dataset.etapa=String(passo);paginas.forEach((p,i)=>p.hidden=guiado&&i!==passo);lateral.hidden=guiado&&passo!==2;trilha.hidden=!guiado;navegacao.hidden=!guiado;modo.textContent=guiado?'Formulário completo':'Modo guiado';legenda.textContent=guiado?'Etapa '+(passo+1)+' de 3 · '+legendas[passo]:'';etapas.forEach((b,i)=>b.setAttribute('aria-current',i===passo?'step':'false'));anterior.disabled=passo===0;proxima.disabled=passo===2;}
  /** @param {number} indice */
  function mudarEtapa(indice){
    passo=Math.max(0,Math.min(2,indice));mostrarPasso();revisar();
    const titulo=[...paginas[passo].querySelectorAll('h2,h3')].find(n=>!n.closest('[hidden]'));
    if(titulo instanceof HTMLElement){titulo.tabIndex=-1;titulo.focus();}
  }
  const voltarColeta=botao(estadoApp.repositorio.obter(pessoa.id)?'Voltar ao perfil':'Voltar ao início',()=>ir(estadoApp.repositorio.obter(pessoa.id)?'perfil':'inicio'));
  f.append(contextoColeta,el('div',{class:'linha'},modo,voltarColeta),trilha,legenda,proximoPasso,avisoConclusao,el('div',{class:'coleta-layout'},campos,lateral),navegacao);
  f.addEventListener('invalid',e=>{if(!guiado)return;const i=paginas.findIndex(p=>e.target instanceof Node&&p.contains(e.target));if(i>=0){passo=i;mostrarPasso();}},true);
  mostrarPasso();
  /** Abandona a edição sem apagar identidades já registradas.
   * Usa o último commit válido, mesmo quando o formulário atual está inválido. */
  async function descartar(){
    if(estadoApp.executando||estadoApp.gravandoColeta)return;
    if(!(await confirmarAcao('Descartar este rascunho? O último registro salvo será mantido como descartado, sem entrar nos resultados.',{titulo:'Descartar rascunho',confirmarTexto:'Descartar',perigo:true})))return;
    autosave.cancelar();
    estadoApp.gravandoColeta=true;estadoApp.executando=true;
    const controlesForm=[...f.querySelectorAll('input,select,textarea,button')].map(c=>/** @type {HTMLInputElement} */(c)),estados=controlesForm.map(c=>c.disabled);controlesForm.forEach(c=>c.disabled=true);
    let ok=false;
    try{
      if(registroAtual)await estadoApp.repositorio.salvar([{...registroAtual,dados:sessao({...registroAtual.dados,estado:'descartada'})}]);
      estadoApp.coletaAlterada=false;ok=true;
    }catch(e){avisar(mensagem(e),true);}
    finally{estadoApp.gravandoColeta=false;estadoApp.executando=false;controlesForm.forEach((c,i)=>c.disabled=estados[i]);}
    if(ok){const salvo=Boolean(estadoApp.repositorio.obter(pessoa.id));if(!salvo)estadoApp.provisorioPendente=null;await ir(salvo?'perfil':'inicio');avisar('Rascunho descartado.');}
  }
  /** Gera o contrato canônico usando IDs estáveis entre salvamentos.
   * @param {boolean} finalizar */
  function dadosAtuais(finalizar){
    const v=Object.fromEntries(new FormData(f)),eq=equipamentos.find(x=>x.id===v.equipamentoId),muscular=preensao.coletar(v,finalizar);
    const anterior=registroAtual?.dados||d;
    const data=String(v.data||'');const idade=pessoa.dados.nascimento?idadeEm(pessoa.dados.nascimento,data):null;
    if(!idadeCompativel(String(v.modelo),idade))throw Error('O tipo selecionado não corresponde à idade na data da avaliação.');
    const classificacaoReferencia=d.classificacaoReferencia?.data===data?d.classificacaoReferencia:{versao:'cooper1982-sft2002-v1',data,idade,categoria:pessoa.dados.categoria};
    const dados=sessao({...v,...(muscular.length||anterior.muscular!==undefined?{muscular}:{}),...(d.revisaoDe?{revisaoDe:d.revisaoDe}:{}),avaliadoId:pessoa.id,classificacaoReferencia,...(v.sftExperimental||anterior.sftReferencia!==undefined?{sftReferencia:referenciaSft(v)}:{}),estado:finalizar?'concluida':'rascunho',resultados:Object.fromEntries(TESTES.map(t=>[t.id,v[t.id]])),testeIds,equipamento:eq?(eq.id===anterior.equipamentoId&&anterior.equipamento?anterior.equipamento:{...eq.dados,rev:eq.rev}):null});
    validarDataColeta(dados.data);
    if(dados.data<pessoa.dados.nascimento)throw new Error('Data anterior ao nascimento.');
    return dados;
  }
  /** Agenda somente um commit após a última alteração. */
  function agendar(){autosave.agendar(()=>{if(f.isConnected&&estadoApp.coletaAlterada){if(estadoApp.executando||estadoApp.gravandoColeta||estadoApp.confirmando){agendar();return;}void gravar(false,true);}});}
  /** Revela a etapa e detalhes antes de focar o campo inválido.
   * @param {Element|undefined|null} invalido */
  function focar(invalido){
    if(!(invalido instanceof HTMLElement))return;
    if(guiado){const i=paginas.findIndex(p=>p.contains(invalido));if(i>=0){passo=i;mostrarPasso();}}
    for(let d=invalido.closest('details');d;d=d.parentElement?.closest('details')??null)d.open=true;
    invalido.scrollIntoView({block:'center'});invalido.focus();
  }
  /** Salva por transação; edição durante o commit permanece pendente.
   * @param {boolean} finalizar @param {boolean} automatico */
  async function gravar(finalizar,automatico){
    if(estadoApp.executando||estadoApp.gravandoColeta||estadoApp.confirmando||!f.isConnected)return;
    const bloqueio=atualizarConclusao();
    if(finalizar&&bloqueio){avisar(bloqueio,true);return;}
    autosave.cancelar();
    const versao=alteracoes;
    if(finalizar){
      tentouConcluir=true;
      const invalidos=preensao.validarConclusao();
      if(invalidos.length){
        proximoPasso.textContent='Revise os campos destacados para concluir. Você pode salvar o rascunho.';
        proximoPasso.hidden=false;focar(invalidos[0]);if(estadoApp.coletaAlterada)agendar();return;
      }
    }
    const motivo=f.querySelector('textarea[name=motivoRevisao]');
    if(motivo instanceof HTMLTextAreaElement&&((finalizar&&!motivo.value.trim())||motivo.value.trim().length>600)){if(!automatico){erroCampo(motivo,!motivo.value.trim()?'Informe o motivo da edição.':'Use até 600 caracteres no motivo.');if(guiado){passo=2;mostrarPasso();}motivo.focus();}return;}
    /** @type {ReturnType<typeof sessao>} */ let dados;
    try{dados=dadosAtuais(finalizar);}catch(e){
      if(finalizar&&temMuscular(String(new FormData(f).get('modelo')))){
        proximoPasso.textContent=mensagem(e);proximoPasso.hidden=false;
        const invalido=f.querySelector('[aria-invalid="true"]');
        const botoes=[...preensao.painel.querySelectorAll('button')],primeiro=botoes.find(b=>b.textContent==='Adicionar preensão direita'),inferior=botoes.find(b=>b.textContent==='Adicionar força inferior — direito');
        focar(invalido||(mensagem(e).includes('força inferior')?inferior:primeiro));if(estadoApp.coletaAlterada)agendar();
      }else{estadoSalvamento.textContent=automatico?(temMuscular(String(new FormData(f).get('modelo')))&&f.querySelector('[aria-invalid="true"]')?'Rascunho não salvo: confira os campos destacados.':'Não salvo: '+mensagem(e)):'Alterações não salvas.';if(!automatico){avisar(mensagem(e),true);focar(f.querySelector('[aria-invalid="true"]'));}}
      return;
    }
    if(!registroAtual&&pendente&&!Object.values(dados.resultados).some(v=>v!==null)&&!dados.muscular?.some(t=>resumoPreensao(t).n>0)&&!( !finalizar&&dados.muscular?.length)&&!dados.observacoes.trim()&&!dados.parecer.trim()){if(!automatico)avisar('Informe uma medida ou observação antes de salvar a avaliação sem cadastro.',true);return;}
    const verificar=atipicos(dados.resultados);
    if(finalizar&&verificar.length&&!(await confirmarAcao('Confira as medidas atípicas (faixas de conferência, não limites fisiológicos): '+verificar.map(id=>{const t=TESTES.find(t=>t.id===id);return (t?.nome||id)+': '+dados.resultados[id]+' '+(t?.unidade||'')+' (conferência '+faixas[id].join(' a ')+')';}).join('; ')+'. Confirmar os valores digitados?',{titulo:'Conferir medidas atípicas',confirmarTexto:'Confirmar valores'}))){if(estadoApp.coletaAlterada)agendar();return;}
    if(finalizar&&!(await confirmarAcao('Confirmar conclusão desta avaliação?\nTestes funcionais preenchidos: '+Object.values(dados.resultados).filter(v=>v!==null).length+' de '+TESTES.length+'; testes musculares realizados: '+(dados.muscular?.filter(t=>!t.naoRealizado).length||0)+'; não realizados: '+(dados.muscular?.filter(t=>t.naoRealizado).length||0)+'.\nConfira as medidas e o parecer antes de concluir. '+avisoCientificoConclusao(dados.modelo,Boolean(dados.muscular?.some(t=>t.tipo==='suspensao'))),{titulo:'Concluir avaliação',confirmarTexto:'Confirmar e concluir'}))){if(estadoApp.coletaAlterada)agendar();return;}
    if(finalizar&&verificar.length)dados=sessao({...dados,atipicosConfirmados:verificar});
    estadoApp.gravandoColeta=true;estadoApp.executando=true;
    const controlesSalvar=[...f.querySelectorAll(automatico?'button':'input,select,textarea,button')].map(c=>/** @type {HTMLInputElement} */(c)),estados=controlesSalvar.map(c=>c.disabled);controlesSalvar.forEach(c=>c.disabled=true);
    estadoSalvamento.textContent='Salvando…';
    let sair=false;
    try{
      const lote=[],provisorio=estadoApp.provisorioPendente;if(provisorio&&provisorio.id===pessoa.id&&!estadoApp.repositorio.obter(pessoa.id))lote.push({id:pessoa.id,tipo:'avaliado',rev:0,dados:provisorio.dados});lote.push({id:sessaoId,tipo:'sessao',rev:registroAtual?.rev||0,dados});await estadoApp.repositorio.salvar(lote);if(estadoApp.provisorioPendente?.id===pessoa.id)estadoApp.provisorioPendente=null;
      registroAtual=estadoApp.repositorio.obter(sessaoId);voltarColeta.textContent='Voltar ao perfil';salvarRota(sessaoId);
      preensao.confirmar(dados.muscular??[]);
      estadoApp.coletaAlterada=alteracoes!==versao;
      estadoSalvamento.textContent=estadoApp.coletaAlterada?'Alterações aguardando salvamento.':'Rascunho salvo automaticamente.';
      sair=!automatico;
    }catch(e){require("nucleo/eventos.cjs").registrarEvento('GRAVACAO_FALHOU');estadoApp.coletaAlterada=true;estadoSalvamento.textContent=automatico?'Não salvo: '+mensagem(e):'Alterações não salvas.';if(!automatico)avisar(mensagem(e),true);}
    finally{estadoApp.gravandoColeta=false;estadoApp.executando=false;controlesSalvar.forEach((c,i)=>c.disabled=estados[i]);atualizarConclusao();}
    if(sair){estadoApp.coletaAlterada=false;ir('perfil');avisar(finalizar?'Avaliação concluída e salva.':'Rascunho salvo.');if(finalizar)void copiaExternaAposAvaliacao();}
    else if(alteracoes!==versao&&estadoApp.coletaAlterada)agendar();
  }
  /** Registra alterações reais sem gravar dados inválidos. */
  let ultimaEntrada='';
  function mudouColeta(){const entrada=JSON.stringify([...new FormData(f)]);if(entrada===ultimaEntrada)return;ultimaEntrada=entrada;alteracoes++;estadoApp.coletaAlterada=true;estadoSalvamento.textContent='Alterações aguardando salvamento.';revisar();agendar();}
  f.addEventListener('input',e=>{const c=e.target;if(c instanceof HTMLTextAreaElement&&c.name==='motivoRevisao'&&c.value.trim()&&c.value.trim().length<=600)erroCampo(c,'');});
  f.addEventListener('input',mudouColeta);f.addEventListener('change',mudouColeta);
  f.addEventListener('submit',e=>{e.preventDefault();void gravar(/** @type {HTMLButtonElement|null} */(e.submitter)?.value==='concluir',false);});
  ultimaEntrada=JSON.stringify([...new FormData(f)]);revisar();preensao.atualizarIndicadores();area((corrigir||d.revisaoDe?'Editar avaliação · ':'Nova avaliação · ')+(pessoa.dados.provisorio?'Sem cadastro':pessoa.dados.nome),f,{registroId:id,revisao:corrigir,guiado});
}
module.exports={painelCronometro,painelPreensao,editarSessao};


},
"interface/componentes.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {estadoApp}=require("interface/contexto.cjs");

/** @param {unknown} erro */
function mensagem(erro){return erro instanceof Error?erro.message:'Operação não concluída.';}

/** @typedef {string|number|boolean|null|undefined|Node|Array<string|number|boolean|null|undefined|Node|Node[]>} Filho */

/** Cria elementos seguros; conteúdo do avaliado sempre tratado como texto.
 * @template {keyof HTMLElementTagNameMap} K @param {K} tag @param {Record<string,unknown>} [atributos] @param {...Filho} filhos @returns {HTMLElementTagNameMap[K]} */
function el(tag,atributos={},...filhos){
  const n=document.createElement(tag);
  for(const [k,v] of Object.entries(atributos)){
    if(k.startsWith('on')&&typeof v==='function')n.addEventListener(k.slice(2),/** @type {EventListener} */(v));
    else if(k==='class')n.className=String(v);
    else if(k==='value'&&(n instanceof HTMLInputElement||n instanceof HTMLSelectElement||n instanceof HTMLOptionElement||n instanceof HTMLTextAreaElement))n.value=String(v);
    else if(k==='checked'&&n instanceof HTMLInputElement)n.checked=Boolean(v);
    else if(v!==false&&v!==null&&v!==undefined)n.setAttribute(k,v===true?'':String(v));
  }
  /** Expande filhos sem coerção de elementos nem HTML interpretado. @param {Filho} f */
  function anexar(f){if(Array.isArray(f))f.forEach(anexar);else if(f!==null&&f!==undefined&&f!==false)n.append(f instanceof Node?f:document.createTextNode(String(f)));}
  filhos.forEach(anexar);
  return n;
}

/** Botão padronizado, sem submissão acidental.
 * @param {string} nome @param {()=>unknown} acao @param {string} [classe] */
function botao(nome,acao,classe=''){return el('button',{type:'button',class:'botao '+classe,onclick:acao},nome);}

/** Agrupa informações e campos em painel consistente.
 * @param {string} titulo @param {...Filho} filhos */
function card(titulo,...filhos){return el('section',{class:'card'},el('h2',{},titulo),...filhos);}

/** Campo de formulário associado ao rótulo nativo.
 * @param {string} nome @param {string} label @param {string} [valor] @param {string} [tipo] @param {boolean} [obrigatorio] */
function campo(nome,label,valor='',tipo='text',obrigatorio=false){
  // O nome acessível não incorpora a mensagem de erro inserida no label:
  // ela é anunciada separadamente por aria-describedby, sem duplicidade.
  const controle=tipo==='textarea'?el('textarea',{name:nome,required:obrigatorio,'aria-label':label},valor):el('input',{name:nome,type:tipo,value:valor,required:obrigatorio,'aria-label':label,autocomplete:tipo==='password'?'current-password':'off'});
  return el('label',{class:'campo'},label,controle);
}

 /** Mensagem local vinculada ao campo; não remove outras descrições de acessibilidade.
 * @param {HTMLInputElement|HTMLTextAreaElement} input @param {string} mensagem */
function erroCampo(input,mensagem){
  const id='erro-'+input.name;let no=input.parentElement?.querySelector('[data-erro-campo]');
  if(!no){no=el('small',{id,'data-erro-campo':true,class:'erro-campo'});input.after(no);}
  no.textContent=mensagem;no.toggleAttribute('hidden',!mensagem);input.setAttribute('aria-invalid',String(!!mensagem));
  const ids=new Set((input.getAttribute('aria-describedby')||'').split(' ').filter(Boolean));if(mensagem)ids.add(id);else ids.delete(id);if(ids.size)input.setAttribute('aria-describedby',[...ids].join(' '));else input.removeAttribute('aria-describedby');
}
/** Seletor nativo com valores explícitos.
 * @param {string} nome @param {string} label @param {string} atual @param {string[][]} opcoes */
function seletor(nome,label,atual,opcoes){
  const select=el('select',{name:nome},opcoes.map(([v,l])=>el('option',{value:v},l)));select.value=atual;return el('label',{class:'campo'},label,select);
}

/** Formulário com ação assíncrona e confirmação após gravação.
 * @param {(dados:Record<string,string>)=>Promise<unknown>} acao @param {string} titulo @param {...Filho} campos */
function formulario(acao,titulo,...campos){
  const f=el('form',{class:'pilha'},el('div',{class:'formgrade'},...campos),el('button',{type:'submit',class:'botao primario'},titulo));
  f.addEventListener('submit',async e=>{e.preventDefault();if(estadoApp.executando)return;estadoApp.executando=true;const b=f.querySelector('button');if(!b){estadoApp.executando=false;return;}const dados=Object.fromEntries([...new FormData(f)].map(([k,v])=>[k,typeof v==='string'?v:v.name]));const controles=[...f.querySelectorAll('input,select,textarea,button')].map(n=>/** @type {HTMLInputElement} */(n));const estados=controles.map(c=>c.disabled);controles.forEach(c=>c.disabled=true);f.setAttribute('aria-busy','true');try{await acao(dados);}catch(err){require("nucleo/eventos.cjs").registrarEvento('GRAVACAO_FALHOU');if(f.isConnected)avisar(mensagem(err),true);}finally{estadoApp.executando=false;controles.forEach((c,i)=>c.disabled=estados[i]);f.removeAttribute('aria-busy');}});
  return f;
}

/** Mensagem de estado anunciada a tecnologias assistivas.
 * @param {string} s @param {boolean} [erro] */
function avisar(s,erro=false){const n=document.getElementById('status');if(n){delete n.dataset.avisoArquivo;n.className='alerta'+(erro?' erro':'');n.textContent=s+(estadoApp.repositorio?.avisoBackup?' '+estadoApp.repositorio.avisoBackup:'');n.hidden=false;if(erro&&s.startsWith('Outra aba alterou os dados'))n.append(el('div',{class:'linha'},botao('Atualizar dados sem apagar formulário',async()=>{try{await estadoApp.repositorio.atualizarLeitura();avisar('Dados atualizados. Confira o formulário e tente salvar novamente. Se o mesmo registro mudou em outra aba, abra a versão atual antes de editar.');}catch(e){avisar(mensagem(e),true);}})));}}

/** Informa estado vazio sem criar indicadores decorativos.
 * @param {string} s */
function vazio(s){return el('p',{class:'muted'},s);}

/** Pagina listas extensas sem criar milhares de nós DOM.
 * @template T @param {T[]} itens @param {(item:T)=>Node} renderItem @param {number} [tamanho] @param {string} [layout] */
function paginado(itens,renderItem,tamanho=30,layout='pilha'){
  let pagina=0;const total=Math.max(1,Math.ceil(itens.length/tamanho)),lista=el('div',{class:layout}),rotulo=el('span',{class:'muted',role:'status','aria-live':'polite'});
  const anterior=botao('Anterior',()=>{pagina=Math.max(0,pagina-1);atualizarPagina();}),proximo=botao('Próxima',()=>{pagina=Math.min(total-1,pagina+1);atualizarPagina();});
  /** Renderiza somente o recorte atual e atualiza os controles. */
  function atualizarPagina(){lista.replaceChildren(...itens.slice(pagina*tamanho,(pagina+1)*tamanho).map(renderItem));rotulo.textContent='Página '+(pagina+1)+' de '+total+' · '+itens.length+' registros';anterior.disabled=pagina===0;proximo.disabled=pagina===total-1;}
  atualizarPagina();return el('div',{class:'pilha'},lista,total>1?el('div',{class:'linha'},anterior,rotulo,proximo):null);
}
/** Selo textual de estado; ícone e cor reforçam, sem substituir o texto. @param {string} estado */
function selo(estado){const nomes={rascunho:'Rascunho',concluida:'Concluída',superada:'Superada',provisorio:'Sem cadastro','data-futura':'Data futura',anulada:'Anulada',descartada:'Descartada',arquivado:'Arquivado',ativo:'Ativo'};const simbolos={rascunho:'◷',concluida:'✓',superada:'↺',provisorio:'•','data-futura':'!',anulada:'×',descartada:'×',arquivado:'▣',ativo:'●'};const k=/** @type {keyof typeof nomes} */(estado);return el('span',{class:'selo','data-estado':estado},el('span',{'aria-hidden':'true'},simbolos[k]||'•'),nomes[k]||estado);}
/** Diálogo modal acessível de confirmação; substitui window.confirm().
 * @param {string} mensagemTexto @param {{titulo?:string,confirmarTexto?:string,cancelarTexto?:string,perigo?:boolean}} [opcoes]
 * @returns {Promise<boolean>} */
function confirmarAcao(mensagemTexto,opcoes={}){
  if(estadoApp.confirmando)return Promise.resolve(false);
  estadoApp.confirmando=true;
  return new Promise(resolve=>{
    const anterior=document.activeElement instanceof HTMLElement?document.activeElement:null;
    const tituloId='modal-titulo',descricaoId='modal-descricao';
    let encerrado=false;
    /** Finaliza exatamente uma vez e restaura o foco. @param {boolean} resposta */
    function fechar(resposta){
      if(encerrado)return;
      encerrado=true;estadoApp.confirmando=false;
      if(caixa.open)caixa.close();
      caixa.remove();
      if(anterior?.isConnected)anterior.focus();
      resolve(resposta);
    }
    const btnCancelar=botao(opcoes.cancelarTexto||'Cancelar',()=>fechar(false));
    const btnConfirmar=botao(opcoes.confirmarTexto||'Confirmar',()=>fechar(true),opcoes.perigo?'perigo':'primario');
    const caixa=el('dialog',{class:'modal-caixa','aria-modal':'true','aria-labelledby':tituloId,'aria-describedby':descricaoId},
      el('h2',{id:tituloId},opcoes.titulo||'Confirmar ação'),
      el('p',{id:descricaoId,class:'modal-mensagem'},mensagemTexto),
      el('div',{class:'modal-acoes'},btnCancelar,btnConfirmar));
    caixa.addEventListener('cancel',e=>{e.preventDefault();fechar(false);});
    caixa.addEventListener('close',()=>fechar(false));
    caixa.addEventListener('click',e=>{if(e.target===caixa){const r=caixa.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)fechar(false);}});
    caixa.addEventListener('keydown',e=>{if(e.key!=='Tab')return;if(e.shiftKey&&document.activeElement===btnCancelar){e.preventDefault();btnConfirmar.focus();}else if(!e.shiftKey&&document.activeElement===btnConfirmar){e.preventDefault();btnCancelar.focus();}});
    document.body.append(caixa);
    try{caixa.showModal();btnCancelar.focus();}catch{fechar(false);}
  });
}
module.exports={confirmarAcao,erroCampo,selo,mensagem,el,botao,card,campo,seletor,formulario,avisar,vazio,paginado};


},
"interface/contexto.cjs":function(module,exports,require){

// @ts-check
'use strict';
const {criarDestinoExterno}=require("armazenamento/arquivos-externos.cjs");
const destinoExterno=criarDestinoExterno();
const root=/** @type {HTMLElement} */(document.getElementById('app'));
if(!root)throw new Error('Elemento principal ausente.');
const inspecao=document.documentElement.dataset.distribuicao==='inspecao';
const demonstracao=inspecao&&document.documentElement.dataset.demonstracao==='sim';
const prefixoPreferencias=demonstracao?'ef2-demo-':inspecao?'ef2-inspecao-':'ef2-';
/** @typedef {Event & {prompt:()=>Promise<void>,userChoice:Promise<{outcome:string}>}} EventoInstalacao */
/** Estado compartilhado da sessão; o repositório é inicializado antes da abertura do cofre. */
const estadoApp={
 repositorio:/** @type {import('../armazenamento/repositorio.cjs').Repositorio} */(/** @type {unknown} */(null)),
 pessoaId:/** @type {string|null} */(null),senhaCopiaExterna:/** @type {string|null} */(null),
 atualizar:/** @type {ServiceWorker|null} */(null),eventoInstalacao:/** @type {EventoInstalacao|null} */(null),
 provisorioPendente:/** @type {{id:string,dados:ReturnType<typeof import('../avaliados/cadastro.cjs').cadastro>}|null} */(null),confirmando:false,
 tela:'inicio',ajustesGrupo:'conta',exportando:0,ultimaCopiaExterna:'',ultimoBackupVerificado:'',cancelarAuditoria:false,auditoriaAtiva:false,executando:false,coletaAlterada:false,atualizacaoSolicitada:false,gravandoColeta:false
};
const notificacoesInstalacao=new EventTarget();
if(!inspecao)window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();estadoApp.eventoInstalacao=/** @type {EventoInstalacao} */(e);notificacoesInstalacao.dispatchEvent(new Event('mudou'));});
if(!inspecao)window.addEventListener('appinstalled',()=>{estadoApp.eventoInstalacao=null;notificacoesInstalacao.dispatchEvent(new Event('mudou'));});
const rotas=[['inicio','Início'],['avaliados','Avaliados'],['resultados','Resultados'],['relatorios','Relatórios'],['ajustes','Ajustes']];

/** Resolve a preferência em um único conjunto de tokens, inclusive mudanças do sistema. */
const esquemaSistema=matchMedia('(prefers-color-scheme: dark)');
function aplicarAparencia(){
  const tema=document.documentElement.dataset.tema;
  document.documentElement.dataset.aparencia=tema==='escuro'||(tema!=='claro'&&esquemaSistema.matches)?'escuro':'claro';
}
esquemaSistema.addEventListener('change',aplicarAparencia);

/** Identifica data civil local para novos rascunhos. */
function hoje(){return require("nucleo/data-coleta.cjs").hojeCivil();}

/** Retorna configuração profissional cifrada. */
function profissional(){return estadoApp.repositorio.listar('preferencias')[0]?.dados.profissional||'';}
/** Perfil profissional usado no cabeçalho HOM35, sem novos dados do avaliado. */
function profissionalPdf(){return require("preferencias/profissional.cjs").perfilPdf(estadoApp.repositorio.listar('preferencias')[0]?.dados);}
module.exports={aplicarAparencia,hoje,profissional,profissionalPdf,estadoApp,root,inspecao,demonstracao,prefixoPreferencias,notificacoesInstalacao,destinoExterno,rotas};

},
"interface/diagnostico.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {vincular}=require("interface/ciclo.cjs");
const {el,card,botao,vazio}=require("interface/componentes.cjs");
const {estadoApp}=require("interface/contexto.cjs");
const {baixar}=require("interface/arquivos.cjs");
const diagnostico=require("diagnostico/central.cjs");
/** Último diagnóstico em memória, sem persistir conteúdo no cofre. */
let ultimo=/** @type {ReturnType<typeof diagnostico.relatorioDiagnostico>|null} */(null);
/** Receptor único para a tela atual; não mantém uma coleção de telas descartadas. */
let receptor=/** @type {(()=>void)|null} */(null);
/** Central independente do cofre real; exporta resultados agregados e cancelamento explícito. */
function painelDiagnostico(){
  const painel=el('div',{class:'pilha'}),lista=el('div',{class:'pilha diag-resultados'}),status=el('p',{class:'estado-salvamento',role:'status'},'Escolha o modo de verificação.');
  const barra=/** @type {HTMLProgressElement} */(el('progress',{class:'diag-progresso',max:'1',value:'0','aria-label':'Progresso do diagnóstico'}));barra.hidden=true;
  const cancelar=botao('Cancelar',()=>{estadoApp.cancelarAuditoria=true;cancelar.disabled=true;status.textContent='Cancelando: aguardando encerramento seguro…';});cancelar.disabled=true;cancelar.hidden=true;
  const modos=/** @type {const} */(['rapido','completo','auditoria']);
  const botoes=modos.map((m,i)=>botao(['Rápido','Completo','Auditoria'][i],()=>void rodar(m)));
  /** @param {typeof modos[number]} modo */
  async function rodar(modo){
    if(estadoApp.executando)return;
    estadoApp.executando=true;estadoApp.auditoriaAtiva=true;estadoApp.cancelarAuditoria=false;
    botoes.forEach(b=>b.disabled=true);cancelar.disabled=false;cancelar.hidden=false;lista.replaceChildren();barra.hidden=false;barra.removeAttribute('value');
    const inicio=new Date().toISOString();status.textContent='Verificação '+modo+' em execução…';
    const parou=()=>estadoApp.cancelarAuditoria||!painel.isConnected;
    try{
      const itens=await diagnostico.executar(modo,parou,(_r,i,total)=>{
        if(painel.isConnected){barra.max=total;barra.value=i;if(!parou())status.textContent='Verificação em andamento · '+Math.floor(i/total*100)+'%';}
      });
      ultimo=diagnostico.relatorioDiagnostico(modo,inicio,parou(),itens);
      mostrar(ultimo);
    }catch{status.textContent='Diagnóstico interrompido por falha de execução.';}
    finally{estadoApp.executando=false;estadoApp.auditoriaAtiva=false;botoes.forEach(b=>b.disabled=false);cancelar.disabled=true;cancelar.hidden=true;barra.hidden=true;if(!painel.isConnected)receptor?.();}
  }
  /** Exibe resumo e exportação do resultado mais recente, inclusive após voltar à tela.
   * @param {ReturnType<typeof diagnostico.relatorioDiagnostico>} relatorio */
  function mostrar(relatorio){
    const {contagem,cancelado}=relatorio;
    // A interface mostra somente totais; o JSON conserva cada evidência original.
    barra.hidden=true;
    status.textContent=cancelado?'Diagnóstico cancelado':contagem.FAIL?'Diagnóstico concluído com falhas':'Diagnóstico concluído';
    const resumo=el('div',{class:'diag-resumo','aria-label':'Resumo do resultado'},...[
      ['Aprovados',contagem.PASS],['Falhas',contagem.FAIL],['Avisos',contagem.WARN],['Bloqueados',contagem.BLOQUEADO],['Não executados',contagem.NAO_EXECUTADO]
    ].map(([rotulo,valor])=>el('div',{},el('small',{},rotulo),el('strong',{},valor))));
    lista.replaceChildren(botao('Exportar diagnóstico JSON',()=>baixar(JSON.stringify(relatorio,null,2),'application/json','evoluforce-diagnostico.json'),'primario'),resumo,el('p',{class:contagem.FAIL?'alerta erro':'muted'},cancelado?'Verificação incompleta. Execute novamente.':contagem.FAIL?'Foram detectadas falhas. Envie o JSON para análise.':contagem.BLOQUEADO||contagem.WARN?'Nenhuma falha detectada nos testes executados. Há verificações que exigem atenção ou validação externa.':'Nenhuma falha detectada.'),vazio('O arquivo JSON contém os testes completos e as evidências; a interface exibe somente o resumo.'),el('p',{class:'muted'},relatorio.resultados.length+' verificações · '+relatorio.modo+' · '+((Date.parse(relatorio.data)-Date.parse(relatorio.inicio))/1000).toLocaleString('pt-BR',{maximumFractionDigits:1})+' s'));
  }
  receptor=()=>{if(!painel.isConnected){receptor=null;return;}botoes.forEach(b=>b.disabled=false);if(ultimo)mostrar(ultimo);};
  const receptorLocal=receptor;vincular(painel,()=>{if(receptor===receptorLocal)receptor=null;});
  if(estadoApp.auditoriaAtiva){botoes.forEach(b=>b.disabled=true);status.textContent='Aguardando o encerramento seguro da verificação anterior…';}
  else if(ultimo)mostrar(ultimo);
  painel.append(vazio('Dados fictícios em armazenamento temporário. Nenhum cadastro ou arquivo pessoal é lido. Rápido: contratos e ambiente; Completo: fluxos nativos e PDFs; Auditoria: inclui 100, 1.000, 10.000 e 50.000 registros.'),el('div',{class:'linha'},...botoes,cancelar),status,barra,lista);
  return card('Central de diagnóstico',painel);
}
module.exports={painelDiagnostico};

},
"interface/ferramentas.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {vincular}=require("interface/ciclo.cjs");
const {el,card,botao,campo,vazio}=require("interface/componentes.cjs");
const {Cronometro}=require("funcional/cronometro.cjs");
const {decimal}=require("nucleo/contratos.cjs");
const {conferir}=require("funcional/conferencia.cjs");
const {vo2Cooper}=require("cientifico/motor.cjs");
/** Ferramentas auxiliares independentes: nenhum valor é associado a um avaliado ou gravado. */
function ferramentas(){
  const cronometro=new Cronometro(),visor=el('output',{class:'num','aria-label':'Tempo decorrido'},'0,00 s'),statusTempo=el('small',{class:'muted',role:'status'},'Modo livre (progressivo)'),painel=el('div',{class:'pilha'});
  let timer=0,alvoSeg=0;
  function parar(){window.clearInterval(timer);timer=0;}
  /** @param {number} seg */
  function formatar(seg){const m=Math.floor(seg/60),s=seg-m*60;return m>0?m+' min '+s.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+' s':seg.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+' s';}
  function atualizar(){
    if(!painel.isConnected){parar();return;}
    const decorrido=cronometro.segundos();
    if(alvoSeg>0){
      const restante=Math.max(0,alvoSeg-decorrido);
      visor.textContent=formatar(restante);
      if(restante<=0){cronometro.pausar();parar();statusTempo.textContent='Tempo concluído ('+formatar(alvoSeg)+').';}
    }else{
      visor.textContent=formatar(decorrido);
    }
  }
  /** @param {number} seg @param {string} rotulo */
  function definirAlvo(seg,rotulo){
    cronometro.zerar();parar();alvoSeg=seg;
    visor.textContent=formatar(seg);
    statusTempo.textContent=seg>0?'Contagem regressiva: '+rotulo:'Modo livre (progressivo)';
  }
  const presets=el('div',{class:'presets-tempo'},
    botao('Livre',()=>definirAlvo(0,'Livre')),
    botao('30 s',()=>definirAlvo(30,'30 segundos')),
    botao('2 min',()=>definirAlvo(120,'2 minutos')),
    botao('6 min',()=>definirAlvo(360,'6 minutos')),
    botao('12 min',()=>definirAlvo(720,'12 minutos')));
  painel.append(visor,statusTempo,presets,el('div',{class:'linha'},
    botao('Iniciar',()=>{cronometro.iniciar();if(!timer)timer=window.setInterval(atualizar,50);},'primario'),
    botao('Pausar',()=>{cronometro.pausar();parar();atualizar();}),
    botao('Zerar',()=>{cronometro.zerar();parar();visor.textContent=formatar(alvoSeg);statusTempo.textContent=alvoSeg>0?'Contagem regressiva pronta.':'Modo livre (progressivo)';})));
  vincular(painel,parar);

  let n=0;const contagem=el('output',{class:'num','aria-label':'Repetições'},'0');
  /** @param {number} delta */function contar(delta){n=Math.max(0,Math.min(99999,n+delta));contagem.textContent=String(n);}

  const distancia=campo('distancia','Distância em 12 minutos (m)'),controle=distancia.querySelector('input'),res=el('p',{role:'status'},'Informe a distância para estimar o VO₂máx.');
  if(controle)controle.inputMode='decimal';
  distancia.addEventListener('input',()=>{try{const v=decimal(controle?.value||''),r=vo2Cooper(v);res.textContent=conferir('cooper-12min-v1',v)?'Confira a distância digitada. Fora da faixa de conferência; estimativa não exibida.':r?'Estimativa: '+r.valor.toLocaleString('pt-BR',{maximumFractionDigits:2})+' '+r.unidade:'Estimativa indisponível para a distância informada.';}catch{res.textContent='Distância inválida.';}});

  const peso=campo('peso-aux','Peso (kg)'),altura=campo('altura-aux','Altura (cm)'),cintura=campo('cintura-aux','Cintura (cm)'),quadril=campo('quadril-aux','Quadril (cm)');
  const resAntropo=el('p',{role:'status'},'Informe peso e altura para calcular o IMC, ou cintura e quadril para a RCQ.');
  for(const c of [peso,altura,cintura,quadril]){const i=c.querySelector('input');if(i)i.inputMode='decimal';}
  function calcAntropo(){
    const ler=(/** @type {HTMLElement} */ c)=>{const raw=String(c.querySelector('input')?.value||'').trim().replace(',','.');const v=raw!==''?Number(raw):NaN;return Number.isFinite(v)&&v>0?v:null;};
    const p=ler(peso),a=ler(altura),ci=ler(cintura),q=ler(quadril);
    const partes=[];
    if(p&&a&&a>=50&&a<=260&&p<=400){const imc=p/((a/100)*(a/100));partes.push('IMC: '+imc.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+' kg/m²');}
    if(ci&&q&&ci<=300&&q<=300){const rcq=ci/q;partes.push('RCQ: '+rcq.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}));}
    resAntropo.textContent=partes.length?partes.join(' · '):'Informe medidas válidas para calcular IMC e RCQ.';
  }
  const blocoAntropo=el('div',{class:'pilha'},el('div',{class:'formgrade'},peso,altura,cintura,quadril),resAntropo,vazio('Cálculo auxiliar sem classificação clínica ou gravação no histórico.'));
  blocoAntropo.addEventListener('input',calcAntropo);

  return el('div',{class:'pilha ferramentas-layout'},
    vazio('Uso auxiliar, sem salvar resultados ou substituir o protocolo de avaliação.'),
    el('div',{class:'grade'},
      card('Cronômetro e temporizador',painel),
      card('Contador de repetições',contagem,el('div',{class:'linha'},botao('−1',()=>contar(-1)),botao('+1',()=>contar(1),'primario'),botao('Zerar contagem',()=>contar(-n)))),
      card('Teste de Cooper',distancia,res,vazio('Estimativa matemática, não medição direta nem classificação clínica.')),
      card('IMC e RCQ (auxiliar)',blocoAntropo)));
}
module.exports={ferramentas};


},
"interface/inicio.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {estadoApp,prefixoPreferencias,hoje}=require("interface/contexto.cjs");
const {el,card,botao,paginado,vazio,selo}=require("interface/componentes.cjs");

const {normalizarBusca,dataBr}=require("nucleo/usabilidade.cjs");
const {ir}=require("interface/shell.cjs");
const {sessoesAtivas}=require("longitudinal/motor.cjs");

const {ROTULO_EXPERIMENTAL}=require("sessoes/liberacao.cjs");
const {rotuloModelo}=require("avaliados/resumo-perfil.cjs");
const {editarSessao}=require("interface/coleta.cjs");
const {pendenciasAgenda}=require("interface/planejamento.cjs");
const {somarDias}=require("planejamento/contrato.cjs");

/** Início operacional com rascunhos reais. */
function inicio(){
  const pessoas=estadoApp.repositorio.listar('avaliado'),sessoes=estadoApp.repositorio.resumoSessoes(),ativos=new Set(pessoas.filter(p=>!p.dados.arquivado).map(p=>p.id)),rascunhos=sessoes.filter(s=>s.dados.estado==='rascunho'&&ativos.has(s.dados.avaliadoId)).sort((a,b)=>b.dados.data.localeCompare(a.dados.data)||a.id.localeCompare(b.id));
  const porId=new Map(pessoas.map(p=>[p.id,p])),achados=el('div',{class:'pilha'}),busca=el('input',{type:'search',placeholder:'Nome do avaliado',autocomplete:'off'});
  const sufixo=require("nucleo/usabilidade.cjs").sufixoHomonimos(pessoas);
  const nomes=new Map(pessoas.map(p=>[p.id,normalizarBusca(p.dados.nome)]));
  // Busca local por nome e identificação explícita de homônimos; não grava o termo.
  busca.addEventListener('input',()=>{const termo=normalizarBusca(busca.value);achados.replaceChildren();if(!termo)return;const lista=pessoas.filter(p=>nomes.get(p.id)?.includes(termo)).sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR'));achados.append(lista.length?paginado(lista,p=>el('div',{class:'linha linha-registro'},el('div',{class:'pilha texto-registro'},el('strong',{},p.dados.nome),vazio(dataBr(p.dados.nascimento)+sufixo(p))),selo(p.dados.arquivado?'arquivado':'ativo'),botao('Abrir perfil',()=>{estadoApp.pessoaId=p.id;ir('perfil');})),8):vazio('Nenhum avaliado encontrado.'));});
  const recentes=sessoesAtivas(sessoes).sort((a,b)=>b.dados.data.localeCompare(a.dados.data)||a.id.localeCompare(b.id)).slice(0,8);
  const temPerfil=!!estadoApp.repositorio.listar('preferencias')[0]?.dados.profissional,temEquip=estadoApp.repositorio.listar('equipamento').length>0;
  let dispensado=false;try{dispensado=localStorage.getItem(prefixoPreferencias+'dispensar-inicio')==='sim';}catch{}
  const primeiros=!dispensado?card('Primeiros passos',vazio(pessoas.length?'Configurações opcionais para seu trabalho.':'Comece uma avaliação; o cadastro pode ser completado depois.'),
    el('div',{class:'linha'},botao('Avaliar sem cadastro',()=>require("interface/avaliados.cjs").avaliarSemCadastro(),'primario'),botao('Cadastrar avaliado',()=>require("interface/avaliados.cjs").editarPessoa(null))),
    el('details',{},el('summary',{},'Configurar depois'),el('div',{class:'grade-atalhos'},botao((temPerfil?'✓ ':'')+'Configurar perfil profissional',()=>{estadoApp.ajustesGrupo='conta';ir('ajustes');}),botao((temEquip?'✓ ':'')+'Cadastrar instrumentos',()=>{estadoApp.ajustesGrupo='equipamentos';ir('ajustes');}),botao('Configurar backup',()=>{estadoApp.ajustesGrupo='dados';ir('ajustes');}))),
    botao('Dispensar',()=>{try{localStorage.setItem(prefixoPreferencias+'dispensar-inicio','sim');}catch{}primeiros?.remove();})):null;
  let ultimo='';try{ultimo=localStorage.getItem(prefixoPreferencias+'ultima-exportacao-backup')||'';}catch{}
  const lembrete=pessoas.length&&(!ultimo||Date.now()-Date.parse(ultimo)>7*86400000)?card('Cópia de segurança',vazio(ultimo?'Última exportação iniciada há mais de 7 dias. Confira se o arquivo está guardado.':'Ainda não há exportação de backup registrada neste navegador.'),botao('Exportar backup',()=>{estadoApp.ajustesGrupo='dados';ir('ajustes');})):null;
  const pendencias=pendenciasAgenda(),concluidas=sessoesAtivas(sessoes),numero=el('p',{class:'num'},concluidas.length),contagemExperimental=vazio(''),periodo=el('select',{'aria-label':'Período das avaliações concluídas'},...['Todos','7','30','90'].map(x=>el('option',{value:x},x==='Todos'?'Todo o histórico':x+' dias')));
  /** Mantém o total administrativo e informa o subconjunto experimental no mesmo recorte. */
  function atualizarContagem(){
    const recorte=periodo.value==='Todos'?concluidas:concluidas.filter(s=>s.dados.data>=somarDias(hoje(),1-Number(periodo.value)));
    numero.textContent=String(recorte.length);
    const n=recorte.filter(s=>s.dados.forcaInferiorExperimental).length;
    contagemExperimental.textContent=n?n+' com força inferior experimental':'';
    contagemExperimental.hidden=!n;
  }
  periodo.addEventListener('change',atualizarContagem);atualizarContagem();
  // DS05: a visão operacional começa pelas métricas e atalhos existentes; onboarding e backup não desaparecem.
  return el('div',{class:'pilha dashboard-inicio'},(pessoas.length||sessoes.length)?el('div',{class:'grade indicadores-inicio'},
    card('Avaliados ativos',el('p',{class:'num'},pessoas.filter(p=>!p.dados.arquivado).length)),
    card('Rascunhos',el('p',{class:'num'},rascunhos.length)),
    card('Avaliações concluídas',numero,contagemExperimental,el('label',{class:'campo largo'},'Período',periodo))):null,
    el('div',{class:'linha atalhos-inicio'},botao('Agenda',()=>ir('agenda')),botao('Metas',()=>ir('metas')),botao('Ferramentas',()=>ir('ferramentas')),botao('Estatística de treinamento',()=>ir('treino-estatistica'))),
    pessoas.length?card('Treinamento registrado',el('p',{class:'num'},estadoApp.repositorio.listar('treino').filter(r=>r.dados.data>=somarDias(hoje(),-29)&&r.dados.data<=hoje()).length),vazio('Registros de carga nos últimos 30 dias'),botao('Consultar estatística',()=>ir('treino-estatistica'))):null,primeiros,lembrete,pessoas.length?card('Buscar avaliado',el('label',{class:'campo'},'Buscar pelo nome',busca),achados):null,
    card('Próximas avaliações',pendencias.length?el('div',{class:'pilha'},...pendencias.slice(0,5).map(r=>el('div',{class:'linha linha-registro'},el('strong',{},r.dados.titulo),vazio((porId.get(r.dados.avaliadoId)?.dados.nome||'Avaliado')+' · '+dataBr(r.dados.data))))):vazio('Nenhum agendamento pendente nos próximos sete dias.'),botao('Abrir agenda',()=>ir('agenda'))),
    card('Avaliações recentes',recentes.length?el('div',{class:'pilha'},...recentes.map(s=>el('div',{class:'linha linha-registro'},el('div',{class:'texto-registro'},el('strong',{},porId.get(s.dados.avaliadoId)?.dados.nome||'Avaliado'),vazio(dataBr(s.dados.data)+' · '+rotuloModelo(s.dados.modelo||'')),s.dados.forcaInferiorExperimental?el('span',{class:'aviso-experimental'},ROTULO_EXPERIMENTAL):null),botao('Consultar',()=>editarSessao(s.id))))):vazio('Nenhuma avaliação concluída.')),
    card('Retomar avaliação',rascunhos.length?paginado(rascunhos,s=>el('div',{class:'linha'},el('strong',{},porId.get(s.dados.avaliadoId)?.dados.nome||'Avaliado'),el('span',{class:'muted'},dataBr(s.dados.data)),selo('rascunho'),botao('Retomar',()=>editarSessao(s.id))),15):vazio('Nenhum rascunho. Comece uma avaliação quando quiser.')));
}
module.exports={inicio};

},
"interface/navegacao.cjs":function(module,exports,require){
// @ts-check
'use strict';
/** Histórico local da interface. Identidades ficam no state, nunca no endereço. */
const chave='evoluforce-r60';
/** @typedef {{rota:string,pessoaId:string|null,registroId?:string|null,revisao?:boolean,guiado?:boolean,iniciar?:boolean}} Destino */
/** @type {{marca:string,indice:number,destino:Destino}|null} */ let atual=null;
let restaurando=false,repondo=false,consultando=false;
/** Registra uma tela sem duplicar renderizações da mesma identidade. @param {Destino} destino */
function registrar(destino){
  if(restaurando)return;
  if(atual&&JSON.stringify(atual.destino)===JSON.stringify(destino))return;
  const novo={marca:chave,indice:atual?atual.indice+1:0,destino};
  try{if(atual)history.pushState(novo,'');else history.replaceState(novo,'');atual=novo;}catch{/* Navegação interna continua ativa. */}
}
/** Atualiza a identidade do rascunho após commit sem criar uma nova entrada. @param {string} id */
function salvarRota(id){if(atual?.destino.rota!=='coleta')return;atual={...atual,destino:{...atual.destino,registroId:id,revisao:false}};try{history.replaceState(atual,'');}catch{}}
/** Instala um único listener. Cancelar Voltar restaura a posição anterior sem perder o formulário.
 * @param {()=>boolean|Promise<boolean>} podeSair @param {(d:Destino)=>void} abrir */
function instalar(podeSair,abrir){
  window.addEventListener('popstate',e=>{
    if(repondo){repondo=false;return;}
    const alvo=e.state;
    if(!atual||alvo?.marca!==chave)return;
    if(consultando)return;
    consultando=true;
    Promise.resolve(podeSair()).then(ok=>{
      consultando=false;const destino=history.state;
      if(!atual||destino?.marca!==chave)return;
      if(!ok){const delta=atual.indice-destino.indice;if(delta){repondo=true;history.go(delta);}return;}
      atual=destino;restaurando=true;try{abrir(destino.destino);}finally{restaurando=false;}
    }).catch(()=>{consultando=false;});
  });
}
module.exports={registrar,salvarRota,instalar};


},
"interface/operacao.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {estadoApp,hoje,prefixoPreferencias}=require("interface/contexto.cjs");
const {el,card,botao,vazio,paginado}=require("interface/componentes.cjs");
const {normalizarBusca,dataBr}=require("nucleo/usabilidade.cjs");
const {pendenciasAgenda}=require("interface/planejamento.cjs");
const {lerEventos}=require("nucleo/eventos.cjs");
/** Pesquisa local em destinos conhecidos e registros por UUID, sem guardar termos. */
function buscaGlobal(){
  const repo=estadoApp.repositorio,pessoas=repo.listar('avaliado'),nomes=new Map(pessoas.map(p=>[p.id,p.dados.nome])),input=el('input',{type:'search',placeholder:'Nome, data, equipamento ou módulo',autocomplete:'off'}),lista=el('div',{class:'pilha'});
  const ir=require("interface/shell.cjs").ir;
  const sufixo=require("nucleo/usabilidade.cjs").sufixoHomonimos(pessoas);
  /** @type {{nome:string,extra:string,acao:()=>unknown}[]} */
  const indice=[...[
    ['Início','inicio','dashboard'],['Avaliados','avaliados','cadastro'],['Resultados','resultados','estatística evolução'],['Relatórios PDF','relatorios','exportar'],['Agenda','agenda','agendar reavaliação'],['Metas','metas','objetivos'],['Ferramentas','ferramentas','laboratório'],['Ajustes','ajustes','configurações backup diagnóstico equipamentos']
  ].map(([nome,rota,extra])=>({nome,extra,acao:()=>ir(rota),modulo:true})),
  ...pessoas.map(p=>({nome:p.dados.nome,extra:'Avaliado · '+dataBr(p.dados.nascimento)+sufixo(p),acao:()=>{estadoApp.pessoaId=p.id;ir('perfil');}})),
  ...repo.resumoSessoes().map(r=>({nome:nomes.get(r.dados.avaliadoId)||'Avaliado',extra:'Avaliação · '+dataBr(r.dados.data)+' '+r.dados.estado+(r.dados.forcaInferiorExperimental?' · força inferior experimental':''),acao:()=>require("interface/coleta.cjs").editarSessao(r.id)})),
  ...repo.listar('equipamento').map(r=>({nome:r.dados.nome,extra:'Equipamento · '+r.dados.modelo,acao:()=>require("interface/ajustes.cjs").verHistoricoEquipamento(r)}))];
  /** Todos os termos precisam coincidir; renderização paginada preserva desempenho. */
  function atualizar(){const termos=normalizarBusca(input.value).split(/\s+/).filter(Boolean);const filtrados=termos.length?indice.filter(r=>termos.every(t=>normalizarBusca(r.nome+' '+r.extra).includes(t))):indice.slice(0,8);lista.replaceChildren(filtrados.length?paginado(filtrados,r=>el('div',{class:'linha linha-registro'},el('div',{class:'texto-registro'},el('strong',{},r.nome),vazio(r.extra)),botao('Abrir',r.acao)),20):vazio('Nenhum resultado.'));}
  input.addEventListener('input',atualizar);atualizar();
  return card('Pesquisar no aplicativo',el('label',{class:'campo'},'Busca global',input),lista);
}
/** Avisos atuais não usam notificações em segundo plano nem guardam nomes no registro técnico. */
function avisos(){
  const repo=estadoApp.repositorio,avisosLocal=el('div',{class:'pilha'}),nomes=new Map(repo.listar('avaliado').map(p=>[p.id,p.dados.nome]));
  const chave=prefixoPreferencias+'avisos-agenda';
  let mostrar=true;try{mostrar=localStorage.getItem(chave)!=='nao';}catch{}
  const controle=el('input',{type:'checkbox',checked:mostrar});
  function atualizar(){
    const itens=pendenciasAgenda(),rascunhos=repo.resumoSessoes().filter(s=>s.dados.estado==='rascunho');
    let ultimo='';try{ultimo=localStorage.getItem(prefixoPreferencias+'ultima-exportacao-backup')||'';}catch{}
    avisosLocal.replaceChildren(el('div',{class:'pilha'},controle.checked&&itens.length?card('Agenda: atrasadas e próximos sete dias',paginado(itens,r=>el('div',{class:'linha linha-registro'},el('div',{class:'texto-registro'},el('strong',{},r.dados.titulo),vazio((nomes.get(r.dados.avaliadoId)||'Avaliado')+' · '+dataBr(r.dados.data)+(r.dados.data<hoje()?' · Atrasada':''))),botao('Abrir agenda',()=>require("interface/shell.cjs").ir('agenda'))),10)):null,
      rascunhos.length?card('Rascunhos',vazio(rascunhos.length+' avaliações em andamento.'),botao('Ver início',()=>require("interface/shell.cjs").ir('inicio'))):null,
      repo.avisoBackup||!ultimo||Date.now()-Date.parse(ultimo)>7*86400000?card('Cópia de segurança',vazio(repo.avisoBackup||'Confira se possui uma cópia externa recente e verificada.'),botao('Abrir backup',()=>{estadoApp.ajustesGrupo='dados';require("interface/shell.cjs").ir('ajustes');})):null));
    if(!avisosLocal.firstElementChild?.childElementCount)avisosLocal.append(vazio('Nenhuma pendência operacional.'));
  }
  controle.addEventListener('change',()=>{try{localStorage.setItem(chave,controle.checked?'sim':'nao');}catch{}atualizar();});atualizar();
  return el('div',{class:'pilha'},card('Notificações locais',el('label',{class:'check-pdf'},controle,'Mostrar avisos de agenda'),vazio('Avisos dentro do aplicativo; não há alerta garantido com o navegador fechado.')),avisosLocal);
}
/** Eventos técnicos são restritos a códigos, sem texto de erros ou dados pessoais. */
function historicoEventos(){const itens=lerEventos();return card('Histórico técnico',vazio('Eventos recentes sem nomes, valores, medições ou mensagens livres.'),itens.length?paginado([...itens].reverse(),r=>el('div',{class:'linha linha-registro'},el('strong',{},r.codigo),vazio(new Date(r.data).toLocaleString('pt-BR'))),15):vazio('Nenhum evento técnico registrado.'));}
module.exports={buscaGlobal,avisos,historicoEventos};

},
"interface/planejamento.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {estadoApp,hoje}=require("interface/contexto.cjs");
const {el,card,botao,campo,seletor,formulario,vazio,avisar,mensagem,paginado,confirmarAcao,erroCampo}=require("interface/componentes.cjs");
const {dataBr}=require("nucleo/usabilidade.cjs");
const {indicadorExperimental,AVISO_EXPERIMENTAL}=require("sessoes/liberacao.cjs");
const {compromisso,meta,recorrencia,situacao,somarDias,progresso,indicadores}=require("planejamento/contrato.cjs");
const {serie}=require("longitudinal/motor.cjs");
/** Persiste ações de planejamento com o mesmo repositório cifrado das avaliações. @param {any[]} mudancas */
async function gravar(mudancas){await estadoApp.repositorio.salvar(mudancas);estadoApp.coletaAlterada=false;require("interface/shell.cjs").renderizar();avisar('Planejamento salvo.');}
/** Opções de pessoas ativas; homônimos são diferenciados por UUID. */
function pessoasAtivas(){return estadoApp.repositorio.listar('avaliado').filter(p=>!p.dados.arquivado).sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR'));}
/** Exibe agenda mensal e lista filtrada, com edição e recorrência explícitas. */
function agenda(){
  const repo=estadoApp.repositorio,pessoas=repo.listar('avaliado'),ativos=pessoasAtivas(),nomes=new Map(pessoas.map(p=>[p.id,p.dados.nome])),itens=repo.listar('compromisso');
  let dia=hoje(),mes=dia.slice(0,7),filtro='dia';
  const painel=el('div',{class:'pilha'}),lista=el('div',{class:'pilha'}),cal=el('div',{class:'calendario'}),rotulo=el('strong',{'aria-live':'polite'}),editor=el('div',{class:'pilha'});
  /** Edita um compromisso existente ou cria uma série limitada de compromissos. @param {any} [r] */
  function editar(r){
    const sufixo=require("nucleo/usabilidade.cjs").sufixoHomonimos(ativos);
    const opcoes=r?[[r.dados.avaliadoId,nomes.get(r.dados.avaliadoId)||'Avaliado']]:[['','Selecione'],...ativos.map(p=>[p.id,p.dados.nome+sufixo(p)])];
    const d=r?.dados;
    const f=formulario(async v=>{
      const item=compromisso({...v,estado:d?.estado||'agendada'});
      if(item.data<hoje()&&item.estado==='agendada'&&!await confirmarAcao('Data no passado: ficará como atrasado. Deseja salvar?',{titulo:'Data anterior a hoje',confirmarTexto:'Salvar agendamento'}))return;
      const ocorrencias=r?[item]:recorrencia(item,Number(v.intervalo),Number(v.total));
      await gravar(ocorrencias.map(x=>({id:r?.id||repo.gerarId(),tipo:'compromisso',rev:r?.rev||0,dados:x})));
    },r?'Salvar alteração':'Salvar agendamento',seletor('avaliadoId','Avaliado',d?.avaliadoId||(ativos.some(p=>p.id===estadoApp.pessoaId)?String(estadoApp.pessoaId):''),opcoes),campo('titulo','Compromisso',d?.titulo||'Reavaliação','text',true),campo('data','Data agendada',d?.data||dia,'date',true),campo('hora','Horário',d?.hora||'','time'),
      r?null:seletor('intervalo','Repetir a cada','0',[['0','Não repetir'],...['30','60','90','120'].map(x=>[x,x+' dias'])]),r?null:seletor('total','Total de ocorrências','1',Array.from({length:12},(_,i)=>[String(i+1),String(i+1)])));
    const titulo=f.querySelector('input[name=titulo]');
    if(titulo instanceof HTMLInputElement){const validar=()=>{const m=!titulo.value.trim()?'Informe o compromisso.':titulo.value.trim().length>120?'Use até 120 caracteres.':'';erroCampo(titulo,m);titulo.setCustomValidity(m);};titulo.addEventListener('input',validar);titulo.addEventListener('invalid',validar);}
    f.addEventListener('input',()=>{estadoApp.coletaAlterada=true;});
    f.append(botao('Fechar formulário',async()=>{if(!estadoApp.coletaAlterada||await confirmarAcao('Descartar as alterações deste agendamento?')){estadoApp.coletaAlterada=false;editor.replaceChildren();}}));
    editor.replaceChildren(card(r?'Editar compromisso':'Novo compromisso',f));editor.scrollIntoView({block:'nearest'});
  }
  /** Salva mudança de situação sem criar, concluir ou apagar avaliações. @param {any} r @param {string} estado */
  async function mudar(r,estado){if(estadoApp.coletaAlterada){avisar('Salve ou feche o formulário primeiro.',true);return;}if(!await confirmarAcao('Alterar a situação deste compromisso? Isso não altera avaliações.'))return;try{await gravar([{...r,dados:compromisso({...r.dados,estado})}]);}catch(e){avisar(mensagem(e),true);}}
  /** Renderiza apenas a lista selecionada; dias vazios permanecem selecionáveis. */
  function atualizar(){
    const [a,m]=mes.split('-').map(Number),inicio=new Date(Date.UTC(a,m-1,1)),dias=new Date(Date.UTC(a,m,0)).getUTCDate(),porDia=new Map();
    for(const r of itens)if(r.dados.data.startsWith(mes)){const chave=r.dados.data;porDia.set(chave,[...(porDia.get(chave)||[]),r]);}
    rotulo.textContent=inicio.toLocaleDateString('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'});
    cal.replaceChildren(...['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(n=>el('span',{class:'muted calendario-semana'},n)),...Array.from({length:inicio.getUTCDay()},()=>el('span',{'aria-hidden':'true'})),...Array.from({length:dias},(_,i)=>{
      const data=mes+'-'+String(i+1).padStart(2,'0'),eventos=porDia.get(data)||[],estados=[...new Set(eventos.map(/** @param {any} r */r=>situacao(r.dados,hoje())))];
      return el('button',{type:'button',class:'botao calendario-dia','aria-label':String(i+1)+', '+dataBr(data)+': '+eventos.length+' compromissos '+estados.join(', '),'aria-pressed':String(data===dia),onclick:()=>{dia=data;filtro='dia';atualizar();}},String(i+1),eventos.length?el('span',{class:'calendario-marcas'},...estados.map(e=>el('span',{'data-agenda':e,'aria-hidden':'true'},'●'))):null);
    }));
    const selecionados=itens.filter(r=>filtro==='dia'?r.dados.data===dia:filtro==='pendentes'?r.dados.estado==='agendada':r.dados.data.startsWith(mes)).sort((a,b)=>(a.dados.data+a.dados.hora).localeCompare(b.dados.data+b.dados.hora));
    lista.replaceChildren(el('h3',{},filtro==='dia'?dataBr(dia):filtro==='pendentes'?'Pendências da agenda':'Compromissos do mês'),selecionados.length?paginado(selecionados,r=>el('div',{class:'linha linha-registro'},el('div',{class:'texto-registro'},el('strong',{},r.dados.titulo),vazio((nomes.get(r.dados.avaliadoId)||'Avaliado')+' · '+dataBr(r.dados.data)+' '+r.dados.hora),el('span',{class:'selo','data-agenda':situacao(r.dados,hoje())},situacao(r.dados,hoje()))),botao('Editar',()=>{if(estadoApp.coletaAlterada)avisar('Feche o formulário primeiro.',true);else editar(r);}),r.dados.estado==='agendada'?botao('Marcar realizada',()=>mudar(r,'realizada')):null,r.dados.estado==='agendada'?botao('Cancelar compromisso',()=>mudar(r,'cancelada')):null),20):vazio('Nenhum compromisso neste recorte.'));
  }
  /** Alteração de mês não modifica o cofre. @param {number} passo */
  function navegar(passo){const [a,m]=mes.split('-').map(Number),d=new Date(Date.UTC(a,m-1+passo,1));if(d.getUTCFullYear()<1900||d.getUTCFullYear()>9999)return;mes=d.toISOString().slice(0,7);dia=mes+'-01';atualizar();}
  painel.append(card('Calendário',el('div',{class:'linha agenda-controles'},botao('Mês anterior',()=>navegar(-1)),rotulo,botao('Próximo mês',()=>navegar(1)),botao('Hoje',()=>{dia=hoje();mes=dia.slice(0,7);filtro='dia';atualizar();})),cal,el('div',{class:'linha'},...['agendada','realizada','atrasada','cancelada'].map(e=>el('small',{'data-agenda':e},'● '+e))),el('div',{class:'linha'},botao('Ver mês',()=>{filtro='mes';atualizar();}),botao('Ver pendências',()=>{filtro='pendentes';atualizar();}),botao('Novo agendamento',()=>{if(!ativos.length){avisar('Cadastre um avaliado ativo primeiro.',true);return;}if(estadoApp.coletaAlterada)avisar('Feche o formulário primeiro.',true);else editar();},'primario'))),editor,card('Compromissos',lista));atualizar();return painel;
}
/** Metas opcionais, vinculadas por UUID, com avaliação de progresso conservadora. */
function metas(){
  const repo=estadoApp.repositorio,ativos=pessoasAtivas(),pessoas=repo.listar('avaliado'),nomes=new Map(pessoas.map(p=>[p.id,p.dados.nome])),editor=el('div',{class:'pilha'});
  const lista=repo.listar('meta');
  /** Formulário isolado de meta. @param {any} [r] */
  function editar(r){
    if(estadoApp.coletaAlterada){avisar('Feche o formulário primeiro.',true);return;}
    const sufixo=require("nucleo/usabilidade.cjs").sufixoHomonimos(ativos);
    const d=r?.dados,opcoes=r?[[d.avaliadoId,nomes.get(d.avaliadoId)||'Avaliado']]:[['','Selecione'],...ativos.map(p=>[p.id,p.dados.nome+sufixo(p)])];
    const f=formulario(async v=>{const m=meta({...v,arquivada:d?.arquivada||false});const {TESTES,resultado}=require("funcional/protocolos.cjs");const funcional=TESTES.find(t=>t.id===m.indicador);if(funcional)resultado(m.indicador,m.alvo);else if(m.alvo<0)throw Error('Informe um alvo não negativo.');const atipico=require("funcional/conferencia.cjs").conferir(m.indicador,m.alvo);if((atipico||(m.ate&&m.ate<hoje())||(m.ate&&Number(m.ate.slice(0,4))>Number(hoje().slice(0,4))+10))&&!await confirmarAcao('Confira o valor alvo ou o prazo incomum da meta. Deseja manter?',{titulo:'Conferir meta',confirmarTexto:'Salvar meta'}))return;await gravar([{id:r?.id||repo.gerarId(),tipo:'meta',rev:r?.rev||0,dados:m}]);},'Salvar meta',seletor('avaliadoId','Avaliado',d?.avaliadoId||(ativos.some(p=>p.id===estadoApp.pessoaId)?String(estadoApp.pessoaId):''),opcoes),seletor('indicador','Indicador',d?.indicador||indicadores[0].id,indicadores.map(t=>[t.id,t.nome+' ('+t.unidade+')'])),seletor('sentido','Objetivo',d?.sentido||'maior',[['maior','Atingir ou superar'],['menor','Atingir ou ficar abaixo']]),campo('alvo','Valor alvo',d?String(d.alvo):'','text',true),campo('ate','Prazo opcional',d?.ate||'','date'));
    const alvo=f.querySelector('input[name=alvo]'),indicador=f.querySelector('select[name=indicador]');
    function validarAlvo(){if(!(alvo instanceof HTMLInputElement)||!(indicador instanceof HTMLSelectElement))return;let m='';try{const v=require("nucleo/contratos.cjs").decimal(alvo.value);if(v===null)throw Error('Informe o valor alvo.');const {TESTES,resultado}=require("funcional/protocolos.cjs");if(TESTES.some(t=>t.id===indicador.value))resultado(indicador.value,v);else if(v<0)throw Error('Informe um alvo não negativo.');}catch(e){m=mensagem(e);}erroCampo(alvo,m);alvo.setCustomValidity(m);}
    alvo?.addEventListener('input',validarAlvo);indicador?.addEventListener('change',validarAlvo);alvo?.addEventListener('invalid',validarAlvo);
    f.addEventListener('input',()=>{estadoApp.coletaAlterada=true;});f.append(botao('Fechar formulário',async()=>{if(!estadoApp.coletaAlterada||await confirmarAcao('Descartar alterações da meta?')){estadoApp.coletaAlterada=false;editor.replaceChildren();}}));editor.replaceChildren(card('Editar meta',f));
  }
  return el('div',{class:'pilha'},card('Metas individuais',vazio('Objetivos definidos pelo profissional, sem prescrição ou classificação automática.'),botao('Nova meta',()=>ativos.length?editar():avisar('Cadastre um avaliado ativo primeiro.',true),'primario')),editor,lista.length?paginado(lista,r=>{
    const d=r.dados,t=indicadores.find(t=>t.id===d.indicador),p=progresso(d,serie(repo.listarSessoes(d.avaliadoId),d.avaliadoId,d.indicador));
    return card(nomes.get(d.avaliadoId)||'Avaliado',el('p',{},t?.nome+' · alvo '+d.alvo+' '+t?.unidade),indicadorExperimental(d.indicador)?el('p',{class:'aviso-experimental'},AVISO_EXPERIMENTAL):null,vazio((d.arquivada?'Arquivada':p.estado)+' · '+(p.valor===null?'Sem medição comparável':'Última medição: '+p.valor+' '+t?.unidade)+(d.ate?' · prazo '+dataBr(d.ate):'')),el('div',{class:'linha'},botao('Editar meta',()=>editar(r)),botao(d.arquivada?'Reativar meta':'Arquivar meta',async()=>{if(estadoApp.coletaAlterada){avisar('Feche o formulário primeiro.',true);return;}try{await gravar([{...r,dados:meta({...d,arquivada:!d.arquivada})}]);}catch(e){avisar(mensagem(e),true);}})));
  },15,'grade'):vazio('Nenhuma meta cadastrada.'));
}
/** Retorna pendências dos próximos sete dias, sem registrar notificações sensíveis no dispositivo. */
function pendenciasAgenda(){const h=hoje(),fim=somarDias(h,7);return estadoApp.repositorio.listar('compromisso').filter(r=>r.dados.estado==='agendada'&&r.dados.data<=fim).sort((a,b)=>a.dados.data.localeCompare(b.dados.data));}
module.exports={agenda,metas,pendenciasAgenda};

},
"interface/relatorios.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {estadoApp,profissional,profissionalPdf,hoje}=require("interface/contexto.cjs");
const {sessoesAtivas,serie}=require("longitudinal/motor.cjs");
const {dataBr,periodoDias}=require("nucleo/usabilidade.cjs");
const {card,vazio,botao,seletor,campo,el,avisar,mensagem}=require("interface/componentes.cjs");

const {seletorPesquisa}=require("interface/selecao.cjs");
const {ir}=require("interface/shell.cjs");
const {TESTES}=require("funcional/protocolos.cjs");
const {rotuloModelo}=require("sessoes/modelos.cjs");
const {INDICADORES}=require("muscular/preensao.cjs");

const {baixar,limparDownloads}=require("interface/arquivos.cjs");
const {gerarPdf,linhasRelatorio}=require("relatorios/pdf.cjs");
const {planoPeriodo,exportarPeriodo}=require("relatorios/periodo.cjs");
const {temForcaInferiorExperimental,ROTULO_EXPERIMENTAL}=require("sessoes/liberacao.cjs");
const {cobertura}=require("longitudinal/leitura.cjs");

/** Central de PDF: seleção explícita de pessoa, formato, sessão ou período.
 * Usa somente sessões válidas e os mesmos motores dos atalhos já existentes. */
function relatorios(){
  const pessoas=estadoApp.repositorio.listar('avaliado').sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR')||a.id.localeCompare(b.id));
  let registros=estadoApp.repositorio.listarSessoes(''),sessoes=sessoesAtivas(registros);
  if(!pessoas.length)return require("interface/resultados.cjs").exemploResultados();
  const indicadores=[...TESTES,...INDICADORES];
  const sufixo=require("nucleo/usabilidade.cjs").sufixoHomonimos(pessoas);
  const pessoa=seletorPesquisa('pdf-pessoa','Avaliado',pessoas.some(p=>p.id===estadoApp.pessoaId)?String(estadoApp.pessoaId):'',pessoas.map(p=>[p.id,p.dados.nome+' · '+dataBr(p.dados.nascimento)+sufixo(p)]),'Selecione o avaliado').elemento;
  const tipo=seletor('pdf-tipo','Tipo de relatório','completo',[['completo','Avaliação individual (técnico)'],['executivo','Avaliação individual (executivo)'],['periodo','Evolução e estatística por período']]);
  const pesquisaSessao=seletorPesquisa('pdf-sessao','Avaliação','',[],'Selecione uma avaliação'),seletorSessao=pesquisaSessao.elemento;
  const indicador=seletor('pdf-indicador','Indicador principal','',[['','Selecione um indicador'],...indicadores.map(t=>[t.id,t.nome])]);
  const granularidade=seletor('pdf-detalhe','Detalhamento do período','tecnico',[['tecnico','Técnico · com histórico'],['executivo','Executivo · resumo']]);
  const extras=el('details',{class:'largo detalhe-resultados'},el('summary',{},'Adicionar indicadores (opcional)'));
  const extraCampos=indicadores.map(t=>el('input',{type:'checkbox',name:'pdf-extra',value:t.id}));
  extras.append(el('div',{class:'checks-pdf'},...extraCampos.map((input,i)=>el('label',{class:'check-pdf'},input,indicadores[i].nome))));
  const inicio=campo('pdf-inicio','Início do período','','date'),fim=campo('pdf-fim','Fim do período','','date');
  const filtrosPeriodo=el('div',{class:'formgrade largo'},indicador,granularidade,inicio,fim,extras,el('div',{class:'linha largo'},...[30,90,180].map(d=>botao(d+' dias',()=>{const periodo=periodoDias(hoje(),d);/** @type {HTMLInputElement} */(inicio.querySelector('input')).value=periodo.inicio;/** @type {HTMLInputElement} */(fim.querySelector('input')).value=periodo.fim;atualizar();})),botao('Todo o histórico',()=>{/** @type {HTMLInputElement} */(inicio.querySelector('input')).value='';/** @type {HTMLInputElement} */(fim.querySelector('input')).value='';atualizar();})));
  const filtros=el('div',{class:'formgrade'},pessoa,tipo,seletorSessao,filtrosPeriodo);
  const previa=el('div',{class:'pilha previa-pdf'}),estado=el('p',{role:'status',class:'muted'});
  /** Obtém o valor de um filtro sem confiar no texto apresentado. @param {string} n */
  const ler=n=>/** @type {HTMLInputElement|HTMLSelectElement|null} */(filtros.querySelector('[name="'+n+'"]'))?.value||'';
  /** @type {{linhas:string[],nome:string}|{plano:ReturnType<typeof planoPeriodo>,nome:string}|null} */ let documento=null;
  const gerar=botao('Gerar e baixar PDF',async()=>{if(!documento)return;try{await baixar('plano' in documento?exportarPeriodo(documento.plano,profissionalPdf()):gerarPdf(documento.linhas,undefined,profissionalPdf()),'application/pdf',documento.nome);}catch(e){avisar(mensagem(e),true);}},'primario');
  /** Limpa a prévia ao trocar a seleção para impedir exportação de informações obsoletas. */
  function atualizar(){
    documento=null;limparDownloads();gerar.disabled=true;previa.replaceChildren();estado.textContent='';
    const p=pessoas.find(p=>p.id===ler('pdf-pessoa')),modo=ler('pdf-tipo'),periodo=modo==='periodo';
    seletorSessao.hidden=periodo;filtrosPeriodo.hidden=!periodo;
    if(!p){estado.textContent='Selecione o avaliado.';return;}
    if(!sessoes.length){estado.textContent='Nenhuma avaliação concluída disponível para este avaliado.';return;}
    if(periodo){
      const t=indicadores.find(t=>t.id===ler('pdf-indicador')),a=ler('pdf-inicio'),b=ler('pdf-fim');
      if(a&&b&&a>b){estado.textContent='O início não pode ser posterior ao fim.';return;}
      if(!t){estado.textContent='Selecione o indicador. Datas em branco incluem todo o histórico.';return;}
      // O indicador principal não pode entrar duas vezes no relatório.
      const ids=new Set([t.id,...extraCampos.filter(i=>i.checked).map(i=>i.value)]);
      const blocos=[t,...indicadores.filter(i=>i.id!==t.id&&ids.has(i.id))].map(i=>{
        const pontos=serie(registros,p.id,i.id,a,b||'9999-12-31');
        return {...i,pontos,...cobertura(registros,pontos,p.id,a,b)};
      });
      if(!blocos.some(i=>i.pontos.length)){estado.textContent='Nenhum resultado para este indicador e período.';return;}
      const executivo=ler('pdf-detalhe')==='executivo';
      try{documento={plano:planoPeriodo(p.dados.nome,a,b,blocos,executivo,profissional(),{id:p.id,nascimento:p.dados.nascimento}),nome:'evolucao-'+(executivo?'executivo':'tecnico')+'-'+p.id.slice(-8)+'.pdf'};}catch(e){estado.textContent=mensagem(e);return;}
    }else{
      const s=sessoes.find(s=>s.id===ler('pdf-sessao'));
      if(!s){estado.textContent='Selecione uma avaliação concluída.';return;}
      documento={linhas:linhasRelatorio(p,s,modo==='executivo',profissional()),nome:'avaliacao-'+modo+'-'+s.dados.data+'-'+s.id.slice(-8)+'.pdf'};
    }
    if('plano' in documento){
      previa.replaceChildren(el('p',{class:'previa-titulo'},documento.plano.titulo),...documento.plano.secoes.map(secao=>el('section',{class:'previa-secao'},
        el('h3',{},secao.titulo),...secao.linhas.map(l=>el('p',{},l)),
        secao.tabela?vazio('No PDF: '+secao.tabela.linhas.length+' linhas de histórico'+(secao.serieTemporal?' e gráfico.':'.')):null)));
    }else{
      const linhas=documento.linhas;previa.replaceChildren(...linhas.slice(0,80).map(l=>el('p',{},l||' ')));
      if(linhas.length>80)previa.append(vazio('Prévia limitada às primeiras 80 linhas. O PDF contém todas as linhas.'));
    }
    estado.textContent='Relatório pronto para gerar.';gerar.disabled=false;
  }
  /** Atualiza opções por UUID, sem reutilizar a avaliação da pessoa anterior. */
  function trocarPessoa(){
    const id=ler('pdf-pessoa');estadoApp.pessoaId=id||null;
    registros=id?estadoApp.repositorio.listarSessoes(id):[];
    sessoes=sessoesAtivas(registros).sort((a,b)=>b.dados.data.localeCompare(a.dados.data)||a.id.localeCompare(b.id));
    pesquisaSessao.atualizar(sessoes.map(s=>[s.id,dataBr(s.dados.data)+' · '+rotuloModelo(s.dados.modelo)+(temForcaInferiorExperimental(s.dados)?' · '+ROTULO_EXPERIMENTAL:'')+' · '+s.id.slice(-8)]));
    atualizar();
  }
  pessoa.addEventListener('change',trocarPessoa);filtros.addEventListener('change',atualizar);trocarPessoa();
  return el('div',{class:'pilha'},el('div',{class:'relatorio-layout'},card('Configurar relatório',filtros,estado,gerar,botao('Configurar pasta de salvamento',()=>{estadoApp.ajustesGrupo='dados';ir('ajustes');})),card('Prévia do conteúdo',previa)),vazio('Apenas avaliações concluídas e vigentes. Revisões superadas e registros anulados permanecem no histórico individual.'));
}
module.exports={relatorios};

},
"interface/resultados.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {estadoApp,profissional,profissionalPdf,hoje,prefixoPreferencias}=require("interface/contexto.cjs");
const {vazio,el,seletor,campo,botao,card,avisar,mensagem}=require("interface/componentes.cjs");
const {seletorPesquisa}=require("interface/selecao.cjs");
const {TESTES}=require("funcional/protocolos.cjs");
const {indicadorExperimental,AVISO_EXPERIMENTAL}=require("sessoes/liberacao.cjs");
const {INDICADORES}=require("muscular/preensao.cjs");

const {dataBr,periodoDias,rotuloPeriodo}=require("nucleo/usabilidade.cjs");
const {serie}=require("longitudinal/motor.cjs");
const {cobertura,lerSerie,medida,resumoRecente,resumoAcumulado}=require("longitudinal/leitura.cjs");
const {indicesGrafico}=require("longitudinal/amostragem.cjs");

const {planoPeriodo,exportarPeriodo}=require("relatorios/periodo.cjs");

const {ir}=require("interface/shell.cjs");
const {baixar,limparDownloads}=require("interface/arquivos.cjs");

/** Gráfico de série compatível, com escala sobre todos os pontos.
 * @param {{data:string,valor:number}[]} pontos @param {string} unidade */
function grafico(pontos,unidade){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 600 240');svg.setAttribute('role','img');svg.setAttribute('aria-label','Série temporal; valores completos na tabela abaixo.');svg.classList.add('grafico');
  /** @param {string} tag @param {Record<string,string|number>} attrs @param {string} [texto] */
  function desenhar(tag,attrs,texto){const n=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,String(v));if(texto!==undefined)n.textContent=texto;svg.append(n);return n;}
  const datas=pontos.map(p=>Date.parse(p.data));let min=Infinity,max=-Infinity,primeira=Infinity,ultima=-Infinity;
  for(let i=0;i<pontos.length;i++){min=Math.min(min,pontos[i].valor);max=Math.max(max,pontos[i].valor);primeira=Math.min(primeira,datas[i]);ultima=Math.max(ultima,datas[i]);}
  const indices=indicesGrafico(pontos);
  const x=(/** @type {number} */ i)=>primeira===ultima?320:74+(datas[i]-primeira)/(ultima-primeira)*484;
  const y=(/** @type {number} */ v)=>max===min?110:190-(v-min)/(max-min)*140;
  const fmt=(/** @type {number} */ v)=>v.toLocaleString('pt-BR',{maximumFractionDigits:2});
  desenhar('line',{x1:74,y1:190,x2:558,y2:190,stroke:'var(--evolu-secundario)','stroke-opacity':.4});
  desenhar('text',{x:74,y:18,fill:'var(--evolu-secundario)','font-size':15},unidade);
  // Escala explícita e linhas guias, sem sugerir melhoria clínica.
  const marcas=min===max?[min]:[min,min+(max-min)/2,max];
  for(const v of marcas){desenhar('line',{x1:74,x2:558,y1:y(v),y2:y(v),stroke:'var(--evolu-secundario)','stroke-opacity':.25,'stroke-dasharray':'4 4'});desenhar('text',{x:68,y:y(v)+4,fill:'var(--evolu-secundario)','font-size':15,'text-anchor':'end'},fmt(v));}
  if(new Set(datas).size===datas.length&&pontos.length>1)desenhar('polyline',{points:indices.map(i=>x(i)+','+y(pontos[i].valor)).join(' '),fill:'none',stroke:'currentColor','stroke-width':3,'stroke-linejoin':'round','stroke-linecap':'round'});
  for(const i of indices){const p=pontos[i],no=desenhar('circle',{cx:x(i),cy:y(p.valor),r:pontos.length>1200?2:4,fill:'currentColor'});const titulo=document.createElementNS(ns,'title');titulo.textContent=p.data+' · '+fmt(p.valor)+' '+unidade;no.append(titulo);}
  if(indices.length<pontos.length)desenhar('text',{x:558,y:20,fill:'currentColor','font-size':16,'text-anchor':'end'},'Amostra visual: '+indices.length+' / '+pontos.length);
  desenhar('text',{x:74,y:215,fill:'var(--evolu-secundario)','font-size':15},dataBr(pontos[0].data));
  if(primeira!==ultima)desenhar('text',{x:558,y:215,fill:'var(--evolu-secundario)','font-size':15,'text-anchor':'end'},dataBr(pontos[pontos.length-1].data));
  return svg;
}

/** Exibe os números com nomes estáveis e hierarquia visual.
 * @param {[string,string|number][]} valores */
function metricas(valores){
  return el('dl',{class:'metricas-resultados'},...valores.map(([nome,valor])=>el('div',{class:'metrica'},el('dt',{},nome),el('dd',{},valor))));
}

/** Tabela sempre disponível, com paginação sem mover o foco nos filtros.
 * @param {{data:string,valor:number}[]} pontos @param {string} nome @param {string} unidade */
function tabelaSerie(pontos,nome,unidade){
  const corpo=el('tbody',{}),status=el('span',{class:'muted',role:'status'});
  const tabela=el('table',{class:'tabela'},el('caption',{},'Medições registradas · '+nome),
    el('thead',{},el('tr',{},el('th',{scope:'col'},'Data'),el('th',{scope:'col'},'Valor ('+unidade+')'))),corpo);
  let pagina=0;const total=Math.ceil(pontos.length/60);
  const voltar=botao('Anterior',()=>{pagina--;atualizar();}),avancar=botao('Próxima',()=>{pagina++;atualizar();});
  /** Mantém no DOM só a página atual. */
  function atualizar(){
    corpo.replaceChildren(...pontos.slice(pagina*60,(pagina+1)*60).map(p=>el('tr',{},el('td',{},dataBr(p.data)),el('td',{},p.valor.toLocaleString('pt-BR',{maximumFractionDigits:20})))));
    voltar.disabled=pagina===0;avancar.disabled=pagina===total-1;
    status.textContent='Página '+(pagina+1)+' de '+total;
  }
  atualizar();return el('div',{class:'pilha'},tabela,total>1?el('div',{class:'linha'},voltar,status,avancar):null);
}

 /** Exemplo isolado: não cria registro, não entra em estatística ou backup. */
function exemploResultados(){
  const t=TESTES[0],pontos=[{data:'2025-01-10',valor:12,origem:'exemplo'},{data:'2025-02-10',valor:15,origem:'exemplo'}];
  return card('Exemplo fictício',vazio('Veja como a evolução é exibida antes de cadastrar uma pessoa. Estes números não são seus dados.'),el('figure',{class:'figura-resultados'},grafico(pontos,t.unidade),el('figcaption',{},'12 → 15 repetições · +25% (exemplo)')),el('div',{class:'linha'},botao('Ver relatório de exemplo (PDF)',()=>baixar(exportarPeriodo(planoPeriodo('EXEMPLO FICTÍCIO','','',[{...t,pontos,semMedida:0,total:2}],false,'Profissional fictício'),{nome:'Profissional fictício',cref:'',estabelecimento:'EVOLUFORCE · EXEMPLO',contato:'',cor:'#17568c',logo:''}),'application/pdf','evoluforce-exemplo.pdf')),botao('Começar avaliação',()=>ir('selecionar-avaliado'),'primario')));
}
/** Exibe evolução, estatística e cobertura do mesmo indicador e recorte. */
function resultados(){
  const pessoas=estadoApp.repositorio.listar('avaliado').sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR')||a.id.localeCompare(b.id));
  if(!pessoas.length)return el('div',{class:'pilha'},botao('Estatística de treinamento',()=>ir('treino-estatistica')),exemploResultados());
  const indicadores=[...TESTES,...INDICADORES];
  const inicio=campo('inicio','Início','','date'),fim=campo('fim','Fim','','date');
  const sufixo=require("nucleo/usabilidade.cjs").sufixoHomonimos(pessoas);
  const filtros=el('div',{class:'formgrade resultados-filtros'},seletorPesquisa('pessoa','Avaliado',pessoas.some(p=>p.id===estadoApp.pessoaId)?String(estadoApp.pessoaId):'',pessoas.map(p=>[p.id,p.dados.nome+' · '+dataBr(p.dados.nascimento)+sufixo(p)]),'Selecione o avaliado').elemento,
    seletor('protocolo','Indicador',indicadores[0].id,indicadores.map(t=>[t.id,t.nome])),inicio,fim);
  const saida=el('div',{class:'pilha'});
  // Preferências guardam somente IDs de indicadores, nunca pessoas ou medições.
  const chaveFavoritos=prefixoPreferencias+'indicadores-favoritos';
  const favoritos=new Set();
  try{const ids=JSON.parse(localStorage.getItem(chaveFavoritos)||'[]');if(Array.isArray(ids))for(const t of indicadores)if(ids.includes(t.id))favoritos.add(t.id);}catch{/* A consulta funciona mesmo sem localStorage. */}
  const atalhosFavoritos=el('div',{class:'linha'});
  const favorito=botao('Favoritar indicador',()=>{
    const id=/** @type {HTMLSelectElement|null} */(filtros.querySelector('select[name=protocolo]'))?.value;if(!id)return;
    if(favoritos.has(id))favoritos.delete(id);else favoritos.add(id);
    try{localStorage.setItem(chaveFavoritos,JSON.stringify([...favoritos]));}catch{/* Preferência permanece disponível na tela. */}
    renderFavoritos();
  });
  /** Sincroniza atalhos e estado do botão com o indicador atual. */
  function renderFavoritos(){
    const seletor=/** @type {HTMLSelectElement|null} */(filtros.querySelector('select[name=protocolo]'));
    const marcado=favoritos.has(seletor?.value);favorito.textContent=marcado?'Remover favorito':'Favoritar indicador';favorito.setAttribute('aria-pressed',String(marcado));
    atalhosFavoritos.replaceChildren(...indicadores.filter(t=>favoritos.has(t.id)).map(t=>botao(t.nome,()=>{if(seletor)seletor.value=t.id;atualizarSerie();})));
  }
  const abas=[['evolucao','Evolução'],['estatistica','Estatística'],['qualidade','Qualidade dos dados']];
  let aba='evolucao',consultada='',sessoes=estadoApp.repositorio.listarSessoes('');
  const botoes=abas.map(([id,nome])=>botao(nome,()=>{aba=id;atualizarSerie();}));
  /** Define o intervalo de uma vez e recalcula apenas após a alteração completa.
   * @param {string} a @param {string} b */
  function aplicarPeriodo(a,b){
    const i=inicio.querySelector('input'),f=fim.querySelector('input');
    if(i&&f){i.value=a;f.value=b;}atualizarSerie();
  }
  const atalhos=el('div',{class:'linha resultados-periodos'},...[7,30,90,180].map(d=>botao(d+' dias',()=>{const p=periodoDias(hoje(),d);aplicarPeriodo(p.inicio,p.fim);})),botao('Todo o histórico',()=>aplicarPeriodo('','')));
  /** Atualiza as visualizações sem misturar pessoas, métodos ou versões. */
  function atualizarSerie(){
    renderFavoritos();
    botoes.forEach((b,i)=>{b.setAttribute('aria-pressed',String(abas[i][0]===aba));});
    const ler=(/** @type {string} */ n)=>/** @type {HTMLInputElement|HTMLSelectElement|null} */(filtros.querySelector('[name="'+n+'"]'))?.value||'';
    const p=pessoas.find(p=>p.id===ler('pessoa')),t=indicadores.find(t=>t.id===ler('protocolo')),a=ler('inicio'),b=ler('fim');
    limparDownloads();
    if(!p||!t){saida.replaceChildren(card('Escolha o avaliado',vazio('Selecione um avaliado para consultar a evolução.')));return;}
    if(a&&b&&a>b){saida.replaceChildren(card('Período inválido',vazio('O início não pode ser posterior ao fim.')));return;}
    estadoApp.pessoaId=p.id;
    if(consultada!==p.id){consultada=p.id;sessoes=estadoApp.repositorio.listarSessoes(p.id);}
    const pontos=serie(sessoes,p.id,t.id,a,b||'9999-12-31'),r=lerSerie(pontos),c=cobertura(sessoes,pontos,p.id,a,b);
    const contexto=vazio(p.dados.nome+sufixo(p)+' · '+t.nome+' · '+rotuloPeriodo(a,b));
    const avisoExperimental=indicadorExperimental(t.id)?el('p',{class:'aviso-experimental'},AVISO_EXPERIMENTAL):null;
    const n=vazio('Observações (n): '+r.geral.n);
    const coberturaResumo=vazio(c.semMedida+' de '+c.total+' avaliações vigentes sem medição deste indicador no período.');
    const limite=pontos.length&&!r.geral.comparavel?vazio('Métodos ou equipamentos incompatíveis no período. Sem gráfico nem agregação para a série inteira.'):null;
    const f=(/** @type {number|null} */ v)=>medida(v,t.unidade);
    if(aba==='estatistica'){
      saida.replaceChildren(card('Estatística',contexto,avisoExperimental,n,metricas([['Mediana',f(r.geral.mediana)],['Média',f(r.geral.media)],['Amplitude',f(r.d.amplitude)],['Desvio-padrão amostral',f(r.d.desvio)],['Mínimo',f(r.geral.min)],['Máximo',f(r.geral.max)],['1º quartil (Q1)',f(r.d.q1)],['3º quartil (Q3)',f(r.d.q3)]]),coberturaResumo,limite,
        el('details',{class:'detalhe-resultados'},el('summary',{},'Como os números são calculados'),vazio('Quartis por interpolação linear. Desvio-padrão exige duas ou mais medições compatíveis. Ausência não vale zero e não é classificação clínica.'))));return;
    }
    if(aba==='qualidade'){
      saida.replaceChildren(card('Qualidade dos dados',contexto,avisoExperimental,metricas([['Avaliações vigentes',c.total],['Com medição',c.comMedida],['Sem medição',c.semMedida],['Rascunhos',c.rascunhos],['Conjuntos de métodos',r.d.origens]]),n,coberturaResumo,limite,
        vazio('Rascunhos, registros anulados e revisões substituídas não compõem a série. Uma avaliação sem o indicador pode simplesmente não ter aplicado esse teste.')));return;
    }
    saida.replaceChildren(card('Evolução',contexto,avisoExperimental,el('div',{class:'resumo-resultados'},el('h3',{},'Comparação mais recente'),el('p',{},resumoRecente(r,t.unidade)),r.geral.n>2?el('h3',{},'Evolução acumulada'):null,r.geral.n>2?el('p',{},resumoAcumulado(r,t.unidade)):null,n),limite,
      pontos.length===1?card('Última medição',el('p',{class:'num'},medida(pontos[0].valor,t.unidade)),vazio('Faça uma segunda avaliação para ver a evolução.')):r.geral.comparavel&&pontos.length>1?el('figure',{class:'figura-resultados'},grafico(pontos,t.unidade),el('figcaption',{class:'muted'},'Histórico em '+t.unidade+'. Datas repetidas são exibidas sem linha.')):null,
      pontos.length?tabelaSerie(pontos,t.nome,t.unidade):vazio('Nenhum resultado disponível.'),
      pontos.length?el('div',{class:'linha'},botao('PDF do período',async()=>{try{const doc=planoPeriodo(p.dados.nome,a,b,[{...t,pontos,...c}],false,profissional(),{id:p.id,nascimento:p.dados.nascimento});await baixar(exportarPeriodo(doc,profissionalPdf()),'application/pdf','evolucao-periodo.pdf');}catch(e){avisar(mensagem(e),true);}},'primario')):null));
  }
  filtros.addEventListener('change',atualizarSerie);atualizarSerie();
  return el('div',{class:'resultados-layout'},card('Filtros',botao('Estatística de treinamento',()=>ir('treino-estatistica')),filtros,atalhos,botao('Exportar relatórios',()=>ir('relatorios')),el('details',{},el('summary',{},'Indicadores favoritos'),favorito,atalhosFavoritos)),el('div',{class:'pilha'},el('div',{class:'filtro-ajustes abas-resultados',role:'group','aria-label':'Visualização dos resultados'},...botoes),saida));
}
module.exports={grafico,resultados,exemploResultados};

},
"interface/selecao.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {el,botao}=require("interface/componentes.cjs");
const {indexarOpcoes,janelaOpcoes}=require("nucleo/selecao.cjs");
/** Seletor acessível com pesquisa e paginação apenas em listas extensas.
 * @param {string} nome @param {string} label @param {string} atual @param {string[][]} opcoes @param {string} vazio */
function seletorPesquisa(nome,label,atual,opcoes,vazio){
  const select=el('select',{name:nome}),busca=el('input',{type:'search',autocomplete:'off',placeholder:'Pesquisar '+label.toLocaleLowerCase('pt-BR')}),status=el('small',{role:'status',class:'muted'});
  let indice=indexarOpcoes(opcoes),pagina=0;
  const anterior=botao('Anterior',()=>{pagina--;renderizar(select.value);}),proximo=botao('Próxima',()=>{pagina++;renderizar(select.value);});
  const pesquisa=el('div',{class:'pilha'},el('label',{class:'campo'},'Filtrar '+label.toLocaleLowerCase('pt-BR'),busca),el('div',{class:'linha seletor-paginacao'},anterior,status,proximo));
  const elemento=el('div',{class:'pilha seletor-pesquisa'},pesquisa,el('label',{class:'campo'},label,select));
  /** Atualiza apenas opções visíveis; nenhum resultado é selecionado implicitamente. @param {string} escolhido */
  function renderizar(escolhido){
    const r=janelaOpcoes(indice,busca.value,pagina,escolhido);pagina=r.pagina;
    select.replaceChildren(el('option',{value:''},vazio),...r.opcoes.map(o=>el('option',{value:o.id},o.rotulo)));
    select.value=r.selecionado;pesquisa.hidden=indice.length<=100;anterior.disabled=pagina===0;proximo.disabled=pagina===r.paginas-1;
    status.textContent=r.total+' registros · '+(pagina+1)+'/'+r.paginas+(r.preservada?' · seleção mantida':'');
  }
  // A pesquisa não modifica o valor selecionado nem dispara consultas do formulário pai.
  busca.addEventListener('input',e=>{e.stopPropagation();pagina=0;renderizar(select.value);});
  busca.addEventListener('change',e=>e.stopPropagation());
  /** Troca a coleção e elimina seleção antiga, salvo quando explicitamente solicitada. @param {string[][]} novas @param {string} [escolhido] */
  function atualizar(novas,escolhido=''){indice=indexarOpcoes(novas);pagina=0;busca.value='';renderizar(escolhido);}
  renderizar(atual);return {elemento,atualizar};
}
module.exports={seletorPesquisa};

},
"interface/shell.cjs":function(module,exports,require){
// @ts-check
'use strict';
const nav=require("interface/navegacao.cjs");
const {liberarTela}=require("interface/ciclo.cjs");
const {REVISAO}=require("nucleo/versao.cjs");
const {inspecao,demonstracao,aplicarAparencia,estadoApp,destinoExterno,root,rotas,prefixoPreferencias}=require("interface/contexto.cjs");
const {el,avisar,formulario,campo,vazio,botao,mensagem,confirmarAcao}=require("interface/componentes.cjs");

/** Marca vetorial compacta, a mesma identidade do ícone PWA, sem requisição externa. */
function marca(){return el('div',{class:'marca'},el('span',{class:'marca-simbolo','aria-hidden':'true'},'E'),el('span',{class:'marca-nome'},'Evolu',el('span',{},'Force')));}

/** Aviso permanente da distribuição de inspeção, sem dados reais. */
function avisoInspecao(){return demonstracao?el('p',{class:'aviso-inspecao'},'DEMONSTRAÇÃO · 3 avaliados fictícios no banco de teste. Não utilize dados reais.'):inspecao?el('p',{class:'aviso-inspecao'},'HTML de inspeção · Utilize apenas dados fictícios. Banco separado da PWA; não instalável.'):null;}

/** Exibe a tela selecionada, conservando a identidade de navegação.
 */
function podeSair(){if(estadoApp.confirmando)return false;if(estadoApp.repositorio?.ocupado||estadoApp.gravandoColeta){avisar('Aguarde a gravação em andamento.');return false;}if(!estadoApp.coletaAlterada)return true;return confirmarAcao(estadoApp.tela==='cadastro'?'Há dados não salvos neste cadastro. Deseja sair sem salvar?':'Existem alterações não salvas. Deseja sair mesmo assim?',{titulo:'Alterações não salvas',confirmarTexto:'Sair sem salvar',perigo:true});}
/** Libera a coleta somente depois de autorização. @param {string} rota */
function ir(rota){const decisao=podeSair(),destino={rota,pessoaId:estadoApp.pessoaId};if(typeof decisao==='boolean'){if(decisao)abrirDestino(destino);return;}return decisao.then(ok=>{if(ok)abrirDestino(destino);});}
/** Restaura a identidade da tela anterior, sem reaproveitar outro avaliado.
 * @param {import('./navegacao.cjs').Destino} d */
function abrirDestino(d){
  if(estadoApp.auditoriaAtiva)estadoApp.cancelarAuditoria=true;estadoApp.coletaAlterada=false;if(d.rota!=='coleta')estadoApp.provisorioPendente=null;estadoApp.pessoaId=d.pessoaId;estadoApp.tela=d.rota;
  if(d.rota==='coleta'){if(d.registroId&&estadoApp.repositorio.obter(d.registroId))require("interface/coleta.cjs").editarSessao(d.registroId,!!d.revisao,!!d.guiado);else if(d.pessoaId&&estadoApp.repositorio.obter(d.pessoaId))require("interface/coleta.cjs").editarSessao(null,false,!!d.guiado);else{estadoApp.tela='avaliados';renderizar();}return;}
  if(d.rota==='cadastro'){require("interface/avaliados.cjs").editarPessoa(d.registroId?estadoApp.repositorio.obter(d.registroId):null,!!d.iniciar);return;}
  if(d.rota==='equipamento'){require("interface/ajustes.cjs").editarEquipamento(d.registroId?estadoApp.repositorio.obter(d.registroId):null);return;}
  if(d.rota==='historico-equipamento'&&d.registroId){const eq=estadoApp.repositorio.obter(d.registroId);if(eq){require("interface/ajustes.cjs").verHistoricoEquipamento(eq);return;}}
  renderizar();
}
nav.instalar(()=>estadoApp.executando&&!estadoApp.auditoriaAtiva?false:podeSair(),abrirDestino);

 /** Encaminha a nova avaliação de forma explícita, sem reutilizar silenciosamente outro cadastro. */
function iniciarAvaliacao(){
  if(estadoApp.executando||estadoApp.gravandoColeta){avisar('Aguarde a operação atual.');return;}
  if(estadoApp.tela==='perfil'&&estadoApp.pessoaId){const p=estadoApp.repositorio.obter(estadoApp.pessoaId);if(p&&!p.dados.arquivado){require("interface/coleta.cjs").editarSessao(null);return;}}
  ir('selecionar-avaliado');
}

/** Limpa credenciais transitórias de exportação e a seleção anterior. */
function limparSessao(){
  destinoExterno.limpar();estadoApp.senhaCopiaExterna=null;estadoApp.ultimaCopiaExterna='';estadoApp.ultimoBackupVerificado='';estadoApp.pessoaId=null;estadoApp.ajustesGrupo='conta';if(estadoApp.auditoriaAtiva)estadoApp.cancelarAuditoria=true;
}

/** Abre diretamente, salvo quando a instalação anterior precisa migrar uma chave. */
async function abrirEntrada(){
  limparSessao();
  root.replaceChildren(el('main',{class:'entrada',id:'conteudo'},cardEntrada('Abrindo EvoluForce…','Carregando os registros locais.')));
  const resultado=await estadoApp.repositorio.abrirLocal();
  if(resultado==='aberto'){if(demonstracao)await require("demonstracao/amostra.cjs").prepararAmostra(estadoApp.repositorio);ir('inicio');return;}
  root.replaceChildren(el('main',{class:'entrada',id:'conteudo'},el('section',{class:'card'},
    marca(),el('h1',{},'Atualizar acesso ao aplicativo'),avisoInspecao(),
    el('p',{},'Informe a senha antiga uma única vez para preservar os seus registros e liberar a entrada direta neste dispositivo.'),
    el('p',{class:'alerta'},'Após a migração, qualquer pessoa com acesso ao seu perfil do navegador poderá abrir o aplicativo. A senha dos backups externos continua obrigatória.'),
    el('div',{id:'status',role:'status','aria-live':'polite',hidden:true}),
    formulario(async d=>{await estadoApp.repositorio.abrirLocal(d.senha);ir('inicio');},'Migrar e entrar',campo('senha','Senha antiga','','password',true)),
    vazio('Se não lembrar a senha antiga, não apague o banco. Restaure uma cópia externa autenticada em outro perfil do navegador.'))));
}

/** Painel simples durante a abertura ou recuperação. @param {string} titulo @param {string} texto */
function cardEntrada(titulo,texto){return el('section',{class:'card'},marca(),el('h1',{},titulo),el('p',{role:'status'},texto));}

/** Encerra a sessão em memória e reabre diretamente, sem prometer bloqueio de acesso. */
async function reiniciarSessao(){
  try{
    if(estadoApp.gravandoColeta||estadoApp.executando||estadoApp.exportando){avisar('Aguarde a operação de salvamento, exportação ou diagnóstico.');return;}
    if(estadoApp.coletaAlterada&&!(await confirmarAcao('Existem alterações não salvas. Deseja reiniciar a sessão mesmo assim?',{titulo:'Reiniciar sessão',confirmarTexto:'Reiniciar',perigo:true})))return;
    estadoApp.repositorio.bloquear();estadoApp.coletaAlterada=false;
    // Recarregar elimina controles e permissões transitórias e utiliza a abertura normal.
    location.reload();
  }catch(e){avisar(mensagem(e),true);}
}

/** Instala o shell visual com navegação única e conteúdo atual.
 * @param {string} titulo @param {Node} conteudo @param {Partial<import('./navegacao.cjs').Destino>} [detalhes] */
function area(titulo,conteudo,detalhes={}){
  document.title=titulo+' · EvoluForce';nav.registrar({rota:estadoApp.tela,pessoaId:estadoApp.pessoaId,...detalhes});
  /** Seleciona a seção principal também nas telas internas de cada módulo. */
  const rotaAtiva=['ferramentas','agenda','metas','busca','avisos'].includes(estadoApp.tela)?'inicio':estadoApp.tela==='treino-estatistica'?'resultados':['perfil','cadastro','coleta','selecionar-avaliado'].includes(estadoApp.tela)?'avaliados':['equipamento','historico-equipamento'].includes(estadoApp.tela)?'ajustes':estadoApp.tela;
  const menu=rotas.map(([id,n])=>el('button',{type:'button','aria-label':n,title:n,class:'botao nav-item'+(rotaAtiva===id?' ativo':''),'aria-current':rotaAtiva===id?'page':null,onclick:()=>{if(estadoApp.executando&&!estadoApp.auditoriaAtiva){avisar('Aguarde a operação atual.');return;}ir(id);}},el('span',{class:'icone-nav','aria-hidden':'true','data-icone':id}),el('span',{},n)));
  // DS03: um único menu sem duplicar comandos; CSS adapta sidebar desktop e barra inferior mobile.
  liberarTela(root);
  root.replaceChildren(el('div',{class:'shell'},
    el('header',{class:'topo-app'},el('div',{class:'topo-identidade'},marca(),el('small',{class:'versao-app'},REVISAO)),
      el('nav',{class:'menu-superior','aria-label':'Menu principal'},menu)),
    el('main',{id:'conteudo',class:'principal'},
      el('header',{class:'cabecalho'},el('h1',{tabindex:'-1'},titulo),el('div',{class:'linha acoes-cabecalho'},botao('Buscar',()=>{if(!estadoApp.executando||estadoApp.auditoriaAtiva)ir('busca');}),botao('Avisos',()=>{if(!estadoApp.executando||estadoApp.auditoriaAtiva)ir('avisos');}),['inicio','avaliados','resultados','relatorios'].includes(estadoApp.tela)?botao('Nova avaliação',iniciarAvaliacao,'primario'):null)),
      el('div',{id:'status',role:'status','aria-live':'polite',hidden:true}),avisoInspecao(),conteudo)));
  root.querySelector('h1')?.focus({preventScroll:true});window.scrollTo(0,0);
  for(const chave of ['tema','paleta','modo']){
    const controle=/** @type {HTMLSelectElement|null} */(root.querySelector('[name='+chave+']'));
    if(controle)controle.addEventListener('change',()=>{document.documentElement.dataset[chave]=controle.value;aplicarAparencia();try{localStorage.setItem(prefixoPreferencias+chave,controle.value);}catch{}});
  }
}

/** Renderiza destino sem duplicar motores de domínio. */
function renderizar(){switch(estadoApp.tela){case 'selecionar-avaliado':area('Nova avaliação',require("interface/avaliados.cjs").selecionarAvaliado());break;case 'avaliados':area('Avaliados',require("interface/avaliados.cjs").avaliados());break;case 'perfil':area('Perfil do avaliado',require("interface/avaliados.cjs").perfil());break;case 'resultados':area('Resultados',require("interface/resultados.cjs").resultados());break;case 'treino-estatistica':area('Estatística de treinamento',require("interface/treino-estatistica.cjs").estatisticaTreino());break;case 'relatorios':area('Relatórios PDF',require("interface/relatorios.cjs").relatorios());break;case 'agenda':area('Agenda',require("interface/planejamento.cjs").agenda());break;case 'metas':area('Metas',require("interface/planejamento.cjs").metas());break;case 'busca':area('Busca',require("interface/operacao.cjs").buscaGlobal());break;case 'avisos':area('Avisos',require("interface/operacao.cjs").avisos());break;case 'ferramentas':area('Ferramentas',require("interface/ferramentas.cjs").ferramentas());break;case 'ajustes':area('Ajustes',require("interface/ajustes.cjs").ajustes());break;default:area('Início',require("interface/inicio.cjs").inicio());}}
module.exports={iniciarAvaliacao,reiniciarSessao,avisoInspecao,ir,abrirEntrada,area,renderizar};


},
"interface/temporizador-teste.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {el,botao}=require("interface/componentes.cjs");
const {vincular}=require("interface/ciclo.cjs");
const {Cronometro}=require("funcional/cronometro.cjs");
/** Cronômetro por protocolo; apenas ação explícita copia a contagem/tempo para a medida.
 * @param {{id:string,nome:string,inteiro:boolean}} teste @param {HTMLInputElement} entrada */
function temporizadorTeste(teste,entrada){
  const limite=teste.id.includes('30s')?30:teste.id.includes('6min')?360:teste.id.includes('12min')?720:0;
  if(!limite&&teste.id!=='sft-244-v1')return null;
  const relogio=new Cronometro(),visor=el('output',{'aria-label':'Tempo '+teste.nome},limite?limite+' s':'0,00 s'),contagem=el('output',{'aria-label':'Repetições '+teste.nome},'0'),estado=el('p',{role:'status',class:'muted'});
  const painel=el('details',{class:'temporizador-teste'},el('summary',{},limite?'Cronômetro '+limite+' s':'Cronômetro do percurso'));
  let timer=0,n=0,terminou=false;
  function parar(){relogio.pausar();window.clearInterval(timer);timer=0;}
  function atualizar(){const tempo=relogio.segundos();visor.textContent=(limite?Math.max(0,limite-tempo):tempo).toFixed(2).replace('.',',')+' s';if(limite&&tempo>=limite&&!terminou){terminou=true;parar();estado.textContent='Tempo concluído.';try{navigator.vibrate?.(200);}catch{}}}
  /** Copia apenas medida observável; distância nunca é inferida do tempo. @param {number} valor */
  function aplicar(valor){entrada.value=String(valor);entrada.dispatchEvent(new Event('input',{bubbles:true}));}
  painel.append(el('div',{class:'linha'},visor,botao('Iniciar tempo',()=>{if(terminou)return;relogio.iniciar();if(!timer)timer=window.setInterval(atualizar,100);}),botao('Pausar tempo',()=>{parar();atualizar();}),botao('Reiniciar tempo',()=>{parar();relogio.zerar();terminou=false;estado.textContent='';atualizar();})),estado);
  if(teste.inteiro)painel.append(el('div',{class:'linha'},contagem,botao('−1 repetição',()=>{n=Math.max(0,n-1);contagem.textContent=String(n);}),botao('+1 repetição',()=>{n++;contagem.textContent=String(n);}),botao('Zerar repetições',()=>{n=0;contagem.textContent='0';}),botao('Aplicar repetições',()=>aplicar(n))));
  if(!limite)painel.append(botao('Aplicar tempo',()=>{try{aplicar(relogio.medida());}catch(e){estado.textContent=e instanceof Error?e.message:'Pause primeiro.';}}));
  vincular(painel,parar);return painel;
}
module.exports={temporizadorTeste};

},
"interface/treino-estatistica.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {estadoApp,hoje,profissionalPdf}=require("interface/contexto.cjs");
const {el,card,campo,seletor,botao,formulario,paginado,vazio,avisar,mensagem,confirmarAcao}=require("interface/componentes.cjs");
const {seletorPesquisa}=require("interface/selecao.cjs");
const {ir}=require("interface/shell.cjs");
const {dataBr,sufixoHomonimos}=require("nucleo/usabilidade.cjs");
const {GRUPOS,treino,periodo,recorte,analisar,resumo,semanas,epley,chaveExercicio,reciboImportacao,planoReversao}=require("estatistica/motor.cjs");
const {grafico}=require("interface/resultados.cjs");
const {pdfTreino}=require("estatistica/relatorio.cjs");
const {exportarTreinos,prepararTreinos}=require("estatistica/backup.cjs");
const {baixar,limparDownloads}=require("interface/arquivos.cjs");
/** @param {number|null} n */
const kg=n=>n===null?'—':n.toLocaleString('pt-BR',{maximumFractionDigits:2})+' kg';
/** @param {import('../estatistica/motor.cjs').RegistroTreino} r */
const nomeEx=r=>[r.dados.exercicio,r.dados.variante,r.dados.grupo].filter(Boolean).join(' · ');
/** @param {string} titulo @param {string|number} valor */
const kpi=(titulo,valor)=>el('div',{class:'metrica'},el('dt',{},titulo),el('dd',{},valor));
/** Estatística independente das avaliações; os controles usam os mesmos componentes do Design System. */
function estatisticaTreino(){
  const repo=estadoApp.repositorio,pessoas=repo.listar('avaliado').sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR')||a.id.localeCompare(b.id)),sufixo=sufixoHomonimos(pessoas);
  if(!pessoas.length)return card('Estatística de treinamento',vazio('Cadastre um avaliado para registrar cargas de treinamento.'),botao('Cadastrar avaliado',()=>ir('avaliados'),'primario'),botao('Resultados de avaliações',()=>ir('resultados')));
  const referencia=hoje(),pessoa=seletorPesquisa('treino-pessoa','Avaliado',pessoas.some(p=>p.id===estadoApp.pessoaId)?String(estadoApp.pessoaId):'',pessoas.map(p=>[p.id,p.dados.nome+' · '+dataBr(p.dados.nascimento)+sufixo(p)]),'Selecione o avaliado').elemento;
  const grupo=seletor('treino-grupo','Grupo muscular','todos',[['todos','Todos'],...GRUPOS.map(g=>[g,g])]),p=seletor('treino-periodo','Período','mes',[['mes','Mês atual'],['6m','Últimos 6 meses'],['12m','Últimos 12 meses'],['todos','Todo o histórico'],['personalizado','Personalizado']]);
  const inicio=campo('treino-inicio','Data inicial',referencia.slice(0,7)+'-01','date'),fim=campo('treino-fim','Data final',referencia,'date');
  const filtros=el('div',{class:'formgrade'},pessoa,grupo,p,inicio,fim),saida=el('div',{class:'pilha'}),editor=el('div',{class:'pilha'});
  /** @param {string} n */
  const ler=n=>/** @type {HTMLInputElement|HTMLSelectElement|null} */(filtros.querySelector('[name="'+n+'"]'))?.value||'';
  /** @param {string} n @param {string} v */
  function definir(n,v){const c=/** @type {HTMLInputElement|HTMLSelectElement|null} */(filtros.querySelector('[name="'+n+'"]'));if(c)c.value=v;}
  /** @type {import('../estatistica/motor.cjs').RegistroTreino|null} */ let edicao=null;
  let selecionado=ler('treino-pessoa');
  const chaveOpt='evoluforce-r94-copias-treino';
  const copiaAuto=()=>{try{return localStorage.getItem(chaveOpt)==='1';}catch{return false;}};
  async function autoSnapshot(){if(copiaAuto())try{await repo.snapshotTreino();}catch{repo.avisoBackup='Cópia privada de treinamento indisponível. Exporte um backup.';}}
  /** @param {any[]} novos @param {string} id */
  async function mesclarTreinos(novos,id){
    if(ler('treino-pessoa')!==id)throw Error('Avaliado alterado. Confira novamente.');
    if(!await confirmarAcao('Importar '+novos.length+' registros novos de treinamento? Nenhum registro existente será sobrescrito.',{titulo:'Prévia da importação',confirmarTexto:'Importar'}))return false;
    await autoSnapshot();
    const recibo={id:repo.gerarId(),tipo:'treino-importacao',rev:1,excluido:false,dados:reciboImportacao({avaliadoId:id,data:referencia,itens:novos.map(x=>({id:x.id,rev:x.rev}))})};
    await repo.restaurar([repo.obter(id),...novos,recibo]);estadoApp.coletaAlterada=false;abrirEditor();render();avisar('Backup de treino importado.');return true;
  }

  async function podeDescartar(){return !estadoApp.coletaAlterada||await confirmarAcao('Descartar alterações do registro de treinamento?',{titulo:'Alterações não salvas',confirmarTexto:'Descartar',perigo:true});}
  /** @param {import('../estatistica/motor.cjs').RegistroTreino|null} [registro] */
  function abrirEditor(registro=null){
    edicao=registro;editor.replaceChildren();const pessoaAtual=pessoas.find(q=>q.id===selecionado);if(!pessoaAtual||pessoaAtual.dados.arquivado)return;
    const t=registro?.dados,opcoes=[...new Set(repo.listar('treino').filter(r=>r.dados.avaliadoId===selecionado).map(r=>String(r.dados.exercicio)))].sort();
    const exercicio=campo('exercicio','Exercício',t?.exercicio||'','text',true);exercicio.querySelector('input')?.setAttribute('list','treino-catalogo');
    const form=formulario(async v=>{
      const id=selecionado;if(!id||id!==ler('treino-pessoa'))throw Error('Escolha o avaliado novamente.');
      const dados=treino({...v,avaliadoId:id});await autoSnapshot();await repo.salvar([{id:edicao?.id||repo.gerarId(),tipo:'treino',rev:edicao?.rev||0,dados}]);estadoApp.coletaAlterada=false;abrirEditor();render();avisar('Registro de treinamento salvo.');
    },registro?'Salvar edição':'Salvar registro',campo('data','Data do treino',t?.data||referencia,'date',true),exercicio,el('datalist',{id:'treino-catalogo'},...opcoes.map(x=>el('option',{value:x}))),campo('variante','Variante (opcional)',t?.variante||''),seletor('grupo','Grupo muscular',t?.grupo||'',[['','Selecione'],...GRUPOS.map(g=>[g,g])]),campo('series','Séries',String(t?.series??''),'number',true),campo('repeticoes','Repetições',String(t?.repeticoes??''),'number',true),campo('carga','Carga externa (kg)',String(t?.carga??''),'text',true));
    form.addEventListener('input',()=>{estadoApp.coletaAlterada=true;});
    for(const [n,min,max] of [['series','1','30'],['repeticoes','1','100']]){const c=form.querySelector('[name="'+n+'"]');c?.setAttribute('min',min);c?.setAttribute('max',max);}
    form.append(botao('Cancelar',async()=>{if(estadoApp.executando||!await podeDescartar())return;estadoApp.coletaAlterada=false;abrirEditor();}));
    editor.append(card(registro?'Editar registro':'Registrar exercício',vazio('Registre séries com as mesmas repetições e carga. Para cargas diferentes, crie um registro por série. Carga 0 é válida e não representa medida de força.'),form));
  }
  /** Recalcula com o UUID e período selecionados, nunca com nomes. */
  function render(){
    limparDownloads();saida.replaceChildren();const id=ler('treino-pessoa'),q=pessoas.find(x=>x.id===id);if(!q){saida.append(vazio('Selecione um avaliado.'));return;}
    estadoApp.pessoaId=id;
    try{
      const intervalo=periodo(ler('treino-inicio'),ler('treino-fim')),g=ler('treino-grupo'),todos=/** @type {import('../estatistica/motor.cjs').RegistroTreino[]} */(repo.listar('treino')),catalogo=recorte(todos,id,'1900-01-01',referencia,g),rows=recorte(todos,id,intervalo.inicio,intervalo.fim,g),ex=analisar(rows,catalogo),r=resumo(rows,ex),w=semanas(catalogo,referencia);
      const distribuicao=card('Séries por grupo muscular',r.grupos.length?el('div',{class:'pilha'},...r.grupos.map(x=>el('div',{class:'linha linha-registro'},el('strong',{},x.grupo),el('span',{},x.series+' séries · '+kg(x.volume)),el('meter',{min:0,max:Math.max(1,...r.grupos.map(j=>j.series)),value:x.series,'aria-label':'Séries de '+x.grupo})))):vazio('Sem registros no período.'));
      const top=card('Exercícios com maior volume',...ex.filter(x=>x.registros).sort((a,b)=>b.volume-a.volume).slice(0,10).map(x=>el('div',{class:'linha linha-registro'},el('strong',{},x.nome+' '+x.variante),el('span',{},kg(x.volume)))));
      const escolha=seletor('treino-exercicio','Exercício',ex[0]?.chave||'',ex.map(x=>[x.chave,[x.nome,x.variante,x.grupo].filter(Boolean).join(' · ')])),indicador=seletor('treino-indicador','Indicador','carga',[['carga','Carga externa'],['volume','Volume externo'],['rm','1RM estimado'],['recorde','Maior carga diária']]),graf=el('div',{class:'pilha'});
      function desenhar(){const item=ex.find(x=>x.chave===escolha.querySelector('select')?.value),metrica=indicador.querySelector('select')?.value;if(!item||!item.registros){graf.replaceChildren(vazio('Sem registros no período.'));return;}const pontos=metrica==='recorde'?item.pontos.map(z=>({data:z.data,valor:z.carga})):rows.filter(z=>chaveExercicio(z.dados)===item.chave).flatMap(z=>{const valor=metrica==='volume'?z.dados.volume:metrica==='rm'?epley(z.dados):z.dados.carga;return valor===null?[]:[{data:z.dados.data,valor}];});graf.replaceChildren(el('dl',{class:'metricas-resultados'},kpi('Primeira carga',kg(item.primeira)),kpi('Última carga',kg(item.ultima)),kpi('Variação',kg(item.delta)),kpi('Recorde',kg(item.maiorCarga)),kpi('1RM estimado',kg(item.maior1RM))),pontos.length?grafico(pontos,'kg'):vazio('Sem valores válidos para o indicador.'),vazio((item.percentual===null?'Sem percentual comparável':item.percentual+'% de variação')+' · '+item.progressoes+' progressões de recorde'),el('details',{},el('summary',{},'Valores do gráfico'),paginado(pontos,x=>el('div',{class:'linha'},dataBr(x.data),kg(x.valor)),60)));}
      escolha.addEventListener('change',desenhar);indicador.addEventListener('change',desenhar);desenhar();
      const prInicio=campo('treino-pr-inicio','Início dos recordes',intervalo.inicio,'date'),prFim=campo('treino-pr-fim','Fim dos recordes',intervalo.fim,'date'),prResultado=el('div',{class:'pilha'});
      function prRender(){try{const a=periodo(prInicio.querySelector('input')?.value||'',prFim.querySelector('input')?.value||''),lista=analisar(recorte(todos,id,a.inicio,a.fim,g),catalogo);
        prResultado.replaceChildren(paginado(lista,x=>el('div',{class:'linha linha-registro'},el('strong',{},[x.nome,x.variante,x.grupo].filter(Boolean).join(' · ')),vazio(!x.registros?'Sem registros':kg(x.maiorCarga)+' · '+(x.dataRecorde?dataBr(x.dataRecorde):'—')+' · 1RM '+kg(x.maior1RM)+' · Volume recorde '+kg(x.maiorVolume)+' · Δ '+kg(x.delta)+' / '+(x.percentual===null?'—':x.percentual+'%'))),30));
      }catch(e){prResultado.replaceChildren(vazio(mensagem(e)));}}
      prInicio.addEventListener('change',prRender);prFim.addEventListener('change',prRender);prRender();
      const marcas=card('Melhores marcas · período independente',el('div',{class:'formgrade'},prInicio,prFim),prResultado);
      const parecer=campo('treino-parecer','Parecer profissional (opcional)','','textarea'),check=el('input',{type:'checkbox',checked:true,'aria-label':'Incluir histórico detalhado'});parecer.querySelector('textarea')?.setAttribute('maxlength','3000');
      const copia=formulario(async v=>{if(!await confirmarAcao('Exportar somente os registros de treinamento deste avaliado em arquivo cifrado?',{titulo:'Backup de treino',confirmarTexto:'Exportar'}))return;await baixar(await exportarTreinos(todos,id,v.senha),'application/json','evoluforce-treino-'+id.slice(-8)+'.json');},'Exportar backup de treino',campo('senha','Senha do backup (12 caracteres ou mais)','','password',true));
      const arquivo=el('input',{type:'file',accept:'.json,application/json','aria-label':'Arquivo de backup de treino'}),senha=campo('senha-importar','Senha do arquivo','','password',true);
      const importar=botao('Conferir e importar backup',async()=>{try{
        if(estadoApp.executando||!await podeDescartar())return;estadoApp.executando=true;
        if(q.dados.arquivado)throw Error('Reative o avaliado antes de importar.');
        const f=arquivo.files?.[0];if(!f||f.size>25000000)throw Error('Escolha um backup de treinamento de até 25 MB.');
        const plano=await prepararTreinos(await f.text(),senha.querySelector('input')?.value||'',id,repo.exportar());
        if(plano.conflitos.length)throw Error('Conflito de identidade: nenhum registro foi importado.');
        if(!plano.novos.length){avisar('Todos os registros já estão neste aparelho. Nenhuma duplicação.');return;}
        await mesclarTreinos(plano.novos,id);
      }catch(e){avisar(mensagem(e),true);}finally{estadoApp.executando=false;}},'primario');
      const opt=el('input',{type:'checkbox',checked:copiaAuto(),'aria-label':'Cópias privadas automáticas de treinamento'}),listaCopias=el('div',{class:'pilha'});
      opt.addEventListener('change',()=>{try{localStorage.setItem(chaveOpt,opt.checked?'1':'0');avisar(opt.checked?'Cópias privadas ativadas.':'Cópias privadas desativadas.');}catch(e){opt.checked=copiaAuto();avisar(mensagem(e),true);}});
      repo.diasSnapshot().then(dias=>{if(!listaCopias.isConnected)return;listaCopias.replaceChildren(...dias.filter(d=>d.startsWith('treino-')).slice(0,5).map(d=>el('div',{class:'linha linha-registro'},vazio('Cópia '+d.slice(7,23).replace('T',' ')),botao('Conferir cópia',async()=>{if(estadoApp.executando||!await podeDescartar())return;estadoApp.executando=true;try{if(q.dados.arquivado)throw Error('Reative o avaliado antes de importar.');const registros=(await repo.abrirSnapshot(d)).filter((/** @type {any} */ x)=>x.tipo==='treino'&&x.dados.avaliadoId===id),plano=require("armazenamento/repositorio.cjs").simularRestauracao(repo.exportar(),[repo.obter(id),...registros]);if(plano.conflitos.length)throw Error('Há registros divergentes. Nenhum dado foi alterado.');if(!plano.novos.length){avisar('Nenhum registro novo nesta cópia.');return;}await mesclarTreinos(plano.novos,id);}catch(e){avisar(mensagem(e),true);}finally{estadoApp.executando=false;}}))));}).catch(()=>listaCopias.replaceChildren(vazio('Cópias locais indisponíveis.')));
      const copiasPrivadas=el('details',{},el('summary',{},'Cópias privadas locais (até cinco)'),el('label',{class:'linha'},opt,'Criar cópia cifrada antes de alterações de treino'),botao('Criar cópia privada agora',async()=>{if(estadoApp.executando)return;estadoApp.executando=true;try{await repo.snapshotTreino();render();avisar('Cópia privada criada.');}catch(e){avisar(mensagem(e),true);}finally{estadoApp.executando=false;}}),listaCopias);
      const backups=card('Cópias de segurança',vazio('O backup completo e os snapshots cifrados do aplicativo também incluem todos os registros de treinamento. A cópia individual preserva somente este UUID.'),el('details',{},el('summary',{},'Backup individual de treino'),copia,el('div',{class:'pilha'},el('label',{class:'campo'},'Arquivo de backup de treino',arquivo),senha,importar)),copiasPrivadas,...repo.listar('treino-importacao').filter(x=>x.dados.avaliadoId===id).map(x=>el('div',{class:'linha linha-registro'},vazio('Importação '+dataBr(x.dados.data)+' · '+x.dados.itens.length+' registros'),botao('Desfazer importação',async()=>{if(estadoApp.executando||!await podeDescartar())return;if(!await confirmarAcao('Desfazer somente os registros novos desta importação? Se algum foi editado, a reversão será bloqueada.',{titulo:'Desfazer importação',confirmarTexto:'Desfazer',perigo:true}))return;estadoApp.executando=true;try{await autoSnapshot();await repo.salvar(planoReversao(x,repo.exportar()));estadoApp.coletaAlterada=false;abrirEditor();render();avisar('Importação desfeita. Registros anteriores preservados.');}catch(e){avisar(mensagem(e),true);}finally{estadoApp.executando=false;}},'perigo'))));
      const relatorio=card('Relatório PDF',vazio('O relatório inclui os exercícios do avaliado, inclusive os sem registros no período.'),parecer,el('label',{class:'linha'},check,'Incluir histórico detalhado'),botao('Gerar PDF de treinamento',async()=>{try{await baixar(pdfTreino(q.dados.nome,intervalo.inicio,intervalo.fim,rows,catalogo,parecer.querySelector('textarea')?.value||'',check.checked,profissionalPdf()),'application/pdf','estatistica-treinamento.pdf');}catch(e){avisar(mensagem(e),true);}},'primario'));
      saida.append(card('Resumo de treinamento',el('dl',{class:'metricas-resultados'},kpi('Registros',r.registros),kpi('Séries',r.series),kpi('Volume externo',kg(r.volume)),kpi('Dias com treino',r.dias),kpi('Repetições',r.repeticoes),kpi('Progressões de recorde',r.progressoes))),card('Volume semanal · últimas 8 semanas',vazio('Inclui a semana atual parcial, independentemente do período escolhido.'),grafico(w.map(x=>({data:x.data,valor:x.volume})),'kg')),distribuicao,top,card('Evolução por exercício',el('div',{class:'formgrade'},escolha,indicador),graf),marcas,card('Catálogo e recordes do avaliado',ex.length?paginado(ex,x=>el('div',{class:'linha linha-registro'},el('strong',{},[x.nome,x.variante,x.grupo].filter(Boolean).join(' · ')),el('span',{},!x.registros?'Sem registros no período':kg(x.primeira)+' → '+kg(x.ultima)+' · Recorde '+kg(x.maiorCarga)+' · 1RM '+kg(x.maior1RM))),30):vazio('Nenhum exercício registrado.')),card('Histórico de treinos',rows.length?paginado([...rows].reverse(),z=>el('div',{class:'linha linha-registro'},el('div',{class:'pilha texto-registro'},el('strong',{},nomeEx(z)),vazio(dataBr(z.dados.data)+' · '+z.dados.series+' × '+z.dados.repeticoes+' × '+kg(z.dados.carga)+' · Volume '+kg(z.dados.volume)+' · 1RM '+kg(epley(z.dados)))),!q.dados.arquivado?botao('Editar registro',async()=>{if(estadoApp.executando||!await podeDescartar())return;estadoApp.coletaAlterada=false;abrirEditor(z);editor.scrollIntoView({block:'start'});}):null,botao('Excluir registro',async()=>{if(estadoApp.executando||!await podeDescartar())return;if(await confirmarAcao('Excluir este registro de treinamento? O UUID ficará reservado.',{titulo:'Excluir registro',confirmarTexto:'Excluir',perigo:true})){estadoApp.executando=true;try{await autoSnapshot();await repo.salvar([{id:z.id,tipo:'treino',rev:z.rev,dados:null,excluido:true}]);estadoApp.coletaAlterada=false;abrirEditor();render();avisar('Registro excluído.');}catch(e){avisar(mensagem(e),true);}finally{estadoApp.executando=false;}}},'perigo')),30):vazio('Nenhum registro no período.')),relatorio,backups);
    }catch(e){saida.append(vazio(mensagem(e)));}
  }
  filtros.addEventListener('change',async e=>{
    if(estadoApp.executando&&ler('treino-pessoa')!==selecionado){definir('treino-pessoa',selecionado);avisar('Aguarde a operação atual para trocar o avaliado.');return;}
    if(ler('treino-pessoa')!==selecionado){
      if(estadoApp.coletaAlterada&&!await confirmarAcao('Descartar alterações do registro de treinamento?',{titulo:'Trocar avaliado',confirmarTexto:'Descartar',perigo:true})){definir('treino-pessoa',selecionado);return;}
      selecionado=ler('treino-pessoa');estadoApp.coletaAlterada=false;abrirEditor();
    }
    if(e.target===p.querySelector('select')){const v=ler('treino-periodo');if(v!=='personalizado'){let a=referencia.slice(0,7)+'-01';if(v==='todos')a='1900-01-01';else if(v!=='mes'){const d=new Date(a+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()-(v==='6m'?5:11));a=d.toISOString().slice(0,10);}definir('treino-inicio',a);definir('treino-fim',referencia);}}
    else if(e.target===inicio.querySelector('input')||e.target===fim.querySelector('input'))definir('treino-periodo','personalizado');
    render();
  });
  abrirEditor();render();
  return el('div',{class:'pilha'},card('Treinamento · acompanhamento complementar',vazio('Cargas externas, séries e repetições registradas separadamente dos testes musculares.'),botao('Resultados de avaliações',()=>ir('resultados')),filtros),editor,saida);
}
module.exports={estatisticaTreino};

},
"longitudinal/amostragem.cjs":function(module,exports,require){
// @ts-check
'use strict';
/** Limita desenho de séries extensas preservando primeiro, último e extremos de cada faixa.
 * A tabela permanece completa; a amostra não participa dos cálculos estatísticos.
 * @param {{valor:number}[]} pontos @param {number} [limite] */
function indicesGrafico(pontos,limite=1200){
  if(pontos.length<=limite)return pontos.map((_,i)=>i);
  const baldes=Math.max(1,Math.floor((limite-2)/2)),selecionados=new Set([0,pontos.length-1]);
  for(let k=0;k<baldes;k++){
    const ini=1+Math.floor(k*(pontos.length-2)/baldes),fim=1+Math.floor((k+1)*(pontos.length-2)/baldes);
    let min=ini,max=ini;
    for(let i=ini+1;i<fim;i++){if(pontos[i].valor<pontos[min].valor)min=i;if(pontos[i].valor>pontos[max].valor)max=i;}
    selecionados.add(min);selecionados.add(max);
  }
  return [...selecionados].sort((a,b)=>a-b);
}
module.exports={indicesGrafico};

},
"longitudinal/anterior.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {sessoesAtivas}=require("longitudinal/motor.cjs");
/** Obtém o último resultado funcional em data estritamente anterior, da mesma identidade.
 * Não retorna comparação clínica, nem escolhe arbitrariamente dois resultados diferentes no mesmo dia.
 * @param {import('./motor.cjs').RegistroSessao[]} sessoes @param {string} pessoa @param {string} data @param {string|null} [excluir] */
function anterioresFuncionais(sessoes,pessoa,data,excluir=null){
  /** @type {Map<string,{data:string,valor:number|null}>} */ const porTeste=new Map();
  for(const r of sessoesAtivas(sessoes)){
    if(r.id===excluir||r.dados.avaliadoId!==pessoa||r.dados.data>=data)continue;
    for(const [id,valor] of Object.entries(r.dados.resultados)){
      if(typeof valor!=='number')continue;
      const a=porTeste.get(id);
      if(!a||a.data<r.dados.data)porTeste.set(id,{data:r.dados.data,valor});
      else if(a.data===r.dados.data&&a.valor!==valor)a.valor=null;
    }
  }
  return porTeste;
}
module.exports={anterioresFuncionais};

},
"longitudinal/leitura.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {analisar,sessoesAtivas}=require("longitudinal/motor.cjs");
const {dataBr,dispersao}=require("nucleo/usabilidade.cjs");

/** Mede cobertura por avaliação, não por quantidade de medidas do mesmo dia.
 * A vigência é resolvida antes de aplicar datas, inclusive para revisões fora do recorte.
 * @param {{id:string,excluido:boolean,dados:{avaliadoId:string,data:string,estado:string,revisaoDe?:string|null}}[]} sessoes
 * @param {{sessaoId:string}[]} pontos @param {string} id @param {string} inicio @param {string} fim */
function cobertura(sessoes,pontos,id,inicio,fim){
  const daPessoa=sessoes.filter(s=>s.dados.avaliadoId===id);
  const noPeriodo=(/** @type {{dados:{data:string}}} */ s)=>(!inicio||s.dados.data>=inicio)&&(!fim||s.dados.data<=fim);
  const medidas=new Set(pontos.map(p=>p.sessaoId));
  const vigentes=sessoesAtivas(daPessoa).filter(noPeriodo);
  const comMedida=vigentes.filter(s=>medidas.has(s.id)).length;
  return {total:vigentes.length,comMedida,semMedida:vigentes.length-comMedida,
    rascunhos:daPessoa.filter(s=>!s.excluido&&s.dados.estado==='rascunho'&&noPeriodo(s)).length};
}

/** Compara os dois dias mais recentes, sem escolher arbitrariamente leituras do mesmo dia.
 * Leituras antigas incompatíveis ainda bloqueiam a agregação e o gráfico do período inteiro.
 * @param {{data:string,valor:number,origem:string}[]} pontos */
function lerSerie(pontos){
  const geral=analisar(pontos),d=dispersao(pontos);
  const datas=[...new Set(pontos.map(p=>p.data))].sort();
  const anterior=datas.at(-2),atual=datas.at(-1);
  const recentes=anterior&&atual?pontos.filter(p=>p.data===anterior||p.data===atual):[];
  const par=analisar(recentes);
  const motivo=!pontos.length?'Nenhuma medição válida no período.':!anterior?'A comparação precisa de medições em duas datas distintas.':
    !par.comparavel?'Protocolo, equipamento ou condições de coleta incompatíveis entre as duas datas.':
    par.diferenca===null?'Há leituras diferentes no mesmo dia, sem uma ordem confiável para comparar.':'';
  return {geral,d,anterior,atual,par,motivo,primeira:datas[0]};
}

/** Formata resultados em PT-BR sem converter ausência em zero.
 * @param {number|null} valor @param {string} [unidade] @param {boolean} [sinal] */
function medida(valor,unidade='',sinal=false){
  if(valor===null)return 'Não disponível';
  const texto=(sinal&&valor>0?'+':'')+valor.toLocaleString('pt-BR',{maximumFractionDigits:2});
  return texto+(unidade==='%'?'%':unidade?' '+unidade:'');
}

/** Explica a comparação recente de forma idêntica na tela e no PDF.
 * @param {ReturnType<typeof lerSerie>} r @param {string} unidade */
function resumoRecente(r,unidade){
  if(r.motivo)return 'Não comparável: '+r.motivo;
  return dataBr(r.anterior)+' → '+dataBr(r.atual)+': '+medida(r.par.diferenca,unidade,true)+
    (r.par.percentual===null?' (sem percentual: a referência não é positiva).':' ('+medida(r.par.percentual,'%',true)+').');
}
/** Compara extremos do intervalo sem misturar métodos nem datas ambíguas.
 * @param {ReturnType<typeof lerSerie>} r @param {string} unidade */
function resumoAcumulado(r,unidade){
  if(!r.geral.n)return 'Sem medições.';
  if(!r.geral.comparavel)return 'Métodos incompatíveis no intervalo.';
  if(r.geral.diferenca===null)return 'Não comparável: são necessárias duas datas distintas sem valores extremos ambíguos.';
  return dataBr(r.primeira)+' → '+dataBr(r.atual)+': '+medida(r.geral.diferenca,unidade,true)+(r.geral.percentual===null?' (sem percentual: referência não positiva).':' ('+medida(r.geral.percentual,'%',true)+').');
}
module.exports={cobertura,lerSerie,medida,resumoRecente,resumoAcumulado};

},
"longitudinal/motor.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {TESTES}=require("funcional/protocolos.cjs");
const {hojeCivil}=require("nucleo/data-coleta.cjs");
const {media}=require("cientifico/motor.cjs");
const {INDICADORES,resumo,contextoComparavel}=require("muscular/preensao.cjs");
/** @typedef {{id:string,excluido:boolean,dados:ReturnType<typeof import('../sessoes/contrato.cjs').sessao>}} RegistroSessao */
 /** @typedef {{id:string,excluido:boolean,dados:{estado:string,data?:string,revisaoDe?:string|null}}} ResumoSessao */
 /** Identifica versões substituídas por revisão concluída ou posteriormente anulada.
 * Rascunhos não substituem uma avaliação publicada.
 * @param {ResumoSessao[]} sessoes */
function superadas(sessoes){
  return new Set(sessoes.filter(s=>!s.excluido&&s.dados.revisaoDe&&['concluida','anulada'].includes(s.dados.estado)).map(s=>s.dados.revisaoDe));
}
/** Filtra registros concluídos que não possuem revisão efetivada.
 * @template {ResumoSessao} T @param {T[]} sessoes */
function sessoesAtivas(sessoes){const anteriores=superadas(sessoes);const hoje=hojeCivil();return sessoes.filter(s=>!s.excluido&&s.dados.estado==='concluida'&&!anteriores.has(s.id)&&(!s.dados.data||s.dados.data<=hoje));}
/** Filtra por pessoa, período e protocolo com identidade explícita.
 * @param {RegistroSessao[]} sessoes @param {string} avaliadoId @param {string} protocolo @param {string} [inicio] @param {string} [fim] */
function serie(sessoes,avaliadoId,protocolo,inicio='',fim='9999-12-31'){
  const muscular=INDICADORES.find(t=>t.id===protocolo);
  if(muscular)return sessoesAtivas(sessoes).filter(r=>r.dados.avaliadoId===avaliadoId&&r.dados.data>=inicio&&r.dados.data<=fim)
    .flatMap(r=>(r.dados.muscular??[]).filter(t=>t.tipo===muscular.tipo&&t.lado===muscular.lado).flatMap(t=>{
      const medidas=resumo(t),valor=muscular.metrica==='pico'?medidas.pico:medidas.media;
      return valor===null?[]:[{id:t.id,sessaoId:r.id,data:r.dados.data,valor,origem:JSON.stringify([t.protocolo,t.unidade,t.lado,contextoComparavel(t)?t.equipamentoId:t.id,t.equipamento?.edicao??null,t.equipamento?.rev??null,t.ajuste,t.posicao,t.dominancia,t.movimento??null,t.grupo??null])}];
    })).sort((a,b)=>a.data.localeCompare(b.data)||a.id.localeCompare(b.id));
  if(!TESTES.some(t=>t.id===protocolo))return [];
  return sessoesAtivas(sessoes).filter(r=>r.dados.avaliadoId===avaliadoId&&r.dados.estado==='concluida'&&r.dados.data>=inicio&&r.dados.data<=fim&&typeof r.dados.resultados[protocolo]==='number')
  .map(r=>({id:r.id,sessaoId:r.id,data:r.dados.data,valor:/** @type {number} */(r.dados.resultados[protocolo]),origem:JSON.stringify([protocolo,r.dados.equipamentoId,r.dados.equipamento?.edicao??null,r.dados.equipamento?.rev??null])}))
  .sort((a,b)=>a.data.localeCompare(b.data)||a.id.localeCompare(b.id));
}
/** Resume somente medições compatíveis; sem inferir melhora ou causalidade.
 * @param {{data:string,valor:number,origem:string}[]} pontos */
function analisar(pontos){
  if(!pontos.length)return {n:0,media:null,mediana:null,min:null,max:null,diferenca:null,percentual:null,comparavel:false};
  const comparavel=pontos.every(p=>p.origem===pontos[0].origem&&Number.isFinite(p.valor));
  if(!comparavel)return {n:pontos.length,media:null,mediana:null,min:null,max:null,diferenca:null,percentual:null,comparavel:false};
  // Não presume que a origem dos dados entregou as datas em ordem cronológica.
  const cronologia=[...pontos].sort((a,b)=>a.data.localeCompare(b.data));
  const valores=cronologia.map(p=>p.valor),ordenados=[...valores].sort((a,b)=>a-b),meio=Math.floor(ordenados.length/2);
  const mediana=ordenados.length%2?ordenados[meio]:(ordenados[meio-1]+ordenados[meio])/2;
  const a=valores[0],b=valores.at(-1),inicio=cronologia[0].data,fim=cronologia.at(-1)?.data;
  // Duas leituras diferentes em um dos dias extremos não fornecem uma ordem temporal única.
  const extremosUnivocos=pontos.every(p=>(p.data!==inicio||p.valor===a)&&(p.data!==fim||p.valor===b));
  const diferenca=pontos.length>1&&inicio!==fim&&extremosUnivocos?Number(b)-a:null;
  // Variação percentual exige linha de base estritamente positiva; evita inversão de sinal em medidas negativas (ex.: alcance em cm).
  return {n:pontos.length,media:media(valores),mediana,min:ordenados[0],max:ordenados.at(-1)??null,diferenca,percentual:diferenca===null||a<=0?null:diferenca/a*100,comparavel};
}
module.exports={serie,analisar,superadas,sessoesAtivas};

},
"muscular/bilateral.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {resumo}=require("muscular/preensao.cjs");
/** @typedef {ReturnType<typeof import('./preensao.cjs').testePreensao>} TesteMuscular */
/** Compara apenas um teste por lado da mesma sessão, sem interpretação clínica.
 * A diferença percentual é referida ao maior valor observado, não à dominância.
 * @param {TesteMuscular[]} testes */
function compararLados(testes){
  const g=testes.filter(t=>t.tipo==='preensao');
  const d=g.filter(t=>t.lado==='direito'),e=g.filter(t=>t.lado==='esquerdo');
  /** @param {string} motivo */
  const bloquear=motivo=>({comparavel:false,motivo,direito:null,esquerdo:null,diferenca:null,percentual:null,mediaDireita:null,mediaEsquerda:null});
  if(d.length!==1||e.length!==1)return bloquear('É necessário exatamente um teste de preensão por lado na mesma sessão.');
  const a=d[0],b=e[0];
  if(!a.equipamentoId||!b.equipamentoId)return bloquear('Equipamento não informado; comparabilidade não verificada.');
  /** Inclui identidade e edição do aparelho, posição, empunhadura e dominância.
   * @param {TesteMuscular} t */
  const contexto=t=>JSON.stringify([t.protocolo,t.unidade,t.equipamentoId,t.equipamento?.rev,t.equipamento?.edicao,t.ajuste,t.posicao,t.dominancia]);
  if(!a.ajuste||!a.posicao||!b.ajuste||!b.posicao||contexto(a)!==contexto(b))return bloquear('Equipamento ou configuração incompatível.');
  const x=resumo(a),y=resumo(b);
  if(x.pico===null||y.pico===null||x.n!==y.n)return bloquear('Número de tentativas válidas diferente ou leitura ausente.');
  /** Confere a sequência registrada de descansos e interrompimentos.
   * @param {TesteMuscular} t */
  const descansos=t=>JSON.stringify(t.tentativas.map(v=>[v.descanso,v.interrompida,v.valor!==null]));
  if(descansos(a)!==descansos(b))return bloquear('Sequência de descanso, ausência ou interrupção diferente.');
  const diferenca=Math.round(Math.abs(x.pico-y.pico)*10)/10,maior=Math.max(x.pico,y.pico);
  return {comparavel:true,motivo:'Comparação descritiva; não determina assimetria clínica. Descansos não registrados não podem ser verificados.',direito:x.pico,esquerdo:y.pico,diferenca,percentual:maior===0?null:diferenca/maior*100,mediaDireita:x.media,mediaEsquerda:y.media};
}
/** Apresenta comparação como texto reutilizado na interface e PDF.
 * @param {ReturnType<typeof compararLados>} r */
function linhasBilaterais(r){
  if(!r.comparavel)return ['Comparação bilateral indisponível: '+r.motivo];
  const fmt=(/** @type {number|null} */ v)=>v===null?'Não disponível':v.toFixed(1).replace('.',',');
  return ['Comparação bilateral descritiva','Picos: direito '+fmt(r.direito)+' | esquerdo '+fmt(r.esquerdo)+' kg (visor)','Médias: direita '+fmt(r.mediaDireita)+' | esquerda '+fmt(r.mediaEsquerda)+' kg (visor)','Diferença absoluta entre picos: '+fmt(r.diferenca)+' kg (visor)','Diferença relativa ao maior pico: '+(r.percentual===null?'Não disponível':fmt(r.percentual)+'%'),r.motivo];
}
module.exports={compararLados,linhasBilaterais};

},
"muscular/preensao.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {exigir,idValido,decimal,texto,objetoDados}=require("nucleo/contratos.cjs");
const {equipamento}=require("equipamentos/contrato.cjs");
const PROTOCOLO='preensao-eh101-visor-v1';
const SUSPENSAO='isometria-suspensao-visor-v1';
const MANUAL_PRE='preensao-manual-visor-v1',MANUAL_INF='isometria-manual-visor-v1';
const INDICADORES=Object.freeze([
  {id:'preensao-direita-pico-v1',nome:'Preensão palmar direita — pico',unidade:'kg (visor)',tipo:'preensao',lado:'direito',metrica:'pico'},
  {id:'preensao-esquerda-pico-v1',nome:'Preensão palmar esquerda — pico',unidade:'kg (visor)',tipo:'preensao',lado:'esquerdo',metrica:'pico'},
  {id:'preensao-direita-media-v1',nome:'Preensão palmar direita — média',unidade:'kg (visor)',tipo:'preensao',lado:'direito',metrica:'media'},
  {id:'preensao-esquerda-media-v1',nome:'Preensão palmar esquerda — média',unidade:'kg (visor)',tipo:'preensao',lado:'esquerdo',metrica:'media'}
  ,...['direito','esquerdo','bilateral'].flatMap(lado=>['pico','media'].map(metrica=>({id:'suspensao-'+lado+'-'+metrica+'-v1',nome:'Força inferior experimental '+lado+' — '+(metrica==='pico'?'pico':'média'),unidade:'kg (visor)',tipo:'suspensao',lado,metrica})))
]);
/** Reconhece somente o modelo confirmado, não atesta calibração do instrumento.
 * @param {unknown} eq */
function eh101(eq){
  if(!objetoDados(eq)||eq.tipo!=='dinamometro')return false;
  // Aceita apenas aliases explícitos do mesmo modelo. Se o campo modelo estiver preenchido, o nome não substitui um modelo divergente.
  const identificacao=String(eq.modelo??'').trim()||String(eq.nome??'');
  return ['EH101','CAMRYEH101'].includes(identificacao.replace(/[^a-z0-9]/gi,'').toUpperCase());
}
/** Leitura bruta do visor em kg: 0–90 e resolução de um décimo.
 * Não representa massa corporal e não converte para outra unidade.
 * @param {unknown} entrada @param {boolean} [inferior] */
function leitura(entrada, inferior=false){
  const v=decimal(entrada);if(v===null)return null;
  exigir(v>=0&&v<=(inferior?200:90)&&Math.abs(v*10-Math.round(v*10))<1e-8,'MEDIDA','Informe a leitura entre 0 e '+(inferior?200:90)+' kg, com uma casa decimal.');
  return Math.round(v*10)/10;
}
 /** Identifica o cadastro declarado para a balança experimental, sem atestar calibração.
 * @param {unknown} eq */
function suspensao(eq){return objetoDados(eq)&&eq.tipo==='suspensao'&&typeof eq.modelo==='string'&&eq.modelo.trim().length>0;}
/** Verifica o tipo cadastrado, independentemente da marca ou do modelo.
 * @param {unknown} eq @param {boolean} inferior */
function tipoCompativel(eq,inferior){return objetoDados(eq)&&eq.tipo===(inferior?'suspensao':'dinamometro');}
/** Escolhe o protocolo específico apenas quando sua identificação foi comprovada no cadastro.
 * @param {boolean} inferior @param {unknown} eq @param {boolean} perfil200 */
function protocoloLeitura(inferior,eq,perfil200){return inferior?(perfil200&&suspensao(eq)?SUSPENSAO:MANUAL_INF):(eh101(eq)?PROTOCOLO:MANUAL_PRE);}
/** Valida a leitura manual sem inventar capacidade para um aparelho desconhecido.
 * @param {unknown} entrada @param {string} protocolo */
function leituraProtocolo(entrada,protocolo){
  if(protocolo===PROTOCOLO||protocolo===SUSPENSAO)return leitura(entrada,protocolo===SUSPENSAO);
  const v=decimal(entrada);if(v===null)return null;
  exigir(v>=0&&Number.isSafeInteger(Math.round(v*10))&&Math.abs(v*10-Math.round(v*10))<1e-8,'MEDIDA','Informe uma leitura não negativa em kg, com uma casa decimal.');
  return Math.round(v*10)/10;
}
/** Valida teste, contexto, tentativas e identificação histórica do aparelho.
 * @param {any} t */
function testePreensao(t){
  const inferior=t?.tipo==='suspensao';
  exigir(t&&idValido(t.id)&&['preensao','suspensao'].includes(t.tipo)&&[inferior?SUSPENSAO:PROTOCOLO,inferior?MANUAL_INF:MANUAL_PRE].includes(t.protocolo)&&t.unidade==='kg','PROTOCOLO','Teste muscular inválido.');
  exigir((inferior?['direito','esquerdo','bilateral']:['direito','esquerdo']).includes(t.lado),'MEDIDA','Lado inválido.');
  exigir(['direita','esquerda','ambidestra','nao-informada'].includes(t.dominancia),'MEDIDA','Dominância inválida.');
  const semEquip=t.equipamentoId===null&&t.equipamento===null;
  exigir(semEquip||(idValido(t.equipamentoId)&&tipoCompativel(t.equipamento,inferior)&&Number.isSafeInteger(t.equipamento.rev)&&t.equipamento.rev>=1),'EQUIPAMENTO','Selecione um instrumento do tipo correto ou registre sem equipamento.');
  const perfil200=inferior&&t.perfil200===true;
  exigir(t.protocolo===protocoloLeitura(inferior,t.equipamento,perfil200) ,'EQUIPAMENTO','Protocolo incompatível com o equipamento informado.');
  if(perfil200)exigir(t.protocolo===SUSPENSAO,'EQUIPAMENTO','O perfil de 200 kg exige uma balança identificada.');
  const snapshot=semEquip?null:{...equipamento(t.equipamento),rev:t.equipamento.rev};
  exigir(t.naoRealizado===undefined||t.naoRealizado===true,'MEDIDA','Estado do teste muscular inválido.');
  const ajuste=texto(t.ajuste??'',100),posicao=texto(t.posicao??'',200);
  exigir(Array.isArray(t.tentativas)&&t.tentativas.length<=12,'LIMITE','Máximo de 12 tentativas por teste.');
  const ids=new Set([t.id]);
  const tentativas=/** @type {unknown[]} */(t.tentativas).map(a=>{
    exigir(objetoDados(a)&&typeof a.id==='string'&&idValido(a.id)&&!ids.has(a.id),'IDENTIDADE','Tentativa duplicada ou inválida.');ids.add(a.id);
    exigir(typeof a.interrompida==='boolean','MEDIDA','Estado de interrupção inválido.');
    const valor=leituraProtocolo(a.valor,t.protocolo),descanso=decimal(a.descanso);
    exigir(descanso===null||(Number.isInteger(descanso)&&descanso>=0&&descanso<=3600),'MEDIDA','Descanso deve estar entre 0 e 3600 segundos.');
    return {id:a.id,valor,descanso,desconforto:texto(a.desconforto??'',300),interrompida:a.interrompida};
  });
  return {id:t.id,tipo:inferior?'suspensao':'preensao',protocolo:t.protocolo,unidade:'kg',lado:t.lado,dominancia:t.dominancia,ajuste,posicao,...(inferior?{perfil200,movimento:texto(t.movimento??'',120),grupo:texto(t.grupo??'',120)}:{}),equipamentoId:t.equipamentoId,equipamento:snapshot,tentativas,...(t.naoRealizado===true?{naoRealizado:true}:{})};
}
/** Resume somente tentativas válidas; zero é leitura legítima. 
 * @param {{tentativas:{interrompida:boolean,valor:number|null}[],naoRealizado?:boolean}} t */
function resumo(t){
  /** @type {number[]} */ const valores=t.naoRealizado?[]:t.tentativas.flatMap(a=>!a.interrompida&&a.valor!==null?[a.valor]:[]);
  return {n:valores.length,pico:valores.length?Math.max(...valores):null,media:valores.length?valores.reduce((a,b)=>a+b,0)/valores.length:null};
}
/** Valida o conjunto, incluindo limites e unicidade de testes e tentativas.
 * @param {unknown} entrada */
function muscular(entrada){
  exigir(Array.isArray(entrada)&&entrada.length<=30,'LIMITE','Máximo de 30 testes musculares.');
  const testes=entrada.map(testePreensao),ids=new Set();
  for(const t of testes){for(const id of [t.id,...t.tentativas.map(a=>a.id)]){exigir(!ids.has(id),'IDENTIDADE','Identidade muscular repetida.');ids.add(id);}}
  return testes;
}
/** Explica a disponibilidade antes de iniciar a coleta, sem inferir compatibilidade. @param {unknown} eq */
function disponibilidade(eq){
  if(!objetoDados(eq))return 'Cadastro inválido.';
  if(eq.tipo==='dinamometro')return eh101(eq)?'Disponível na preensão EH101.':'Disponível para preensão manual, sem validação específica do modelo.';
  if(eq.tipo==='suspensao')return suspensao(eq)?'Disponível para registro experimental de força inferior, sem classificação normativa.':'Disponível para força inferior manual, sem capacidade verificada.';
  return 'Disponível como instrumento geral da avaliação, não como dinamômetro ou balança de suspensão.';
}
/** Somente protocolos específicos exigem contexto técnico na conclusão.
 * Leituras manuais continuam descritivas, sem validar equipamento ou método.
 * @param {string} protocolo */
function requisitosMusculares(protocolo){
  return protocolo===PROTOCOLO?['ajuste','posicao']:protocolo===SUSPENSAO?['ajuste','posicao','movimento','grupo']:[];
}
/** Pendências de um teste normalizado. Ausência explícita nunca gera medida.
 * @param {ReturnType<typeof testePreensao>} t */
function pendenciasMusculares(t){
  const validas=t.tentativas.filter(a=>!a.interrompida&&a.valor!==null).length;
  if(t.naoRealizado)return validas?[{campo:'naoRealizado',mensagem:'Há uma leitura válida. Desmarque Não realizado ou corrija a tentativa sem apagar o histórico.'}]:[];
  const mensagens={ajuste:'Informe o ajuste do aparelho para este protocolo.',posicao:'Informe a posição de coleta para este protocolo.',movimento:'Informe o movimento realizado.',grupo:'Informe o grupo muscular avaliado.'};
  const campos=requisitosMusculares(t.protocolo).filter(c=>!Reflect.get(t,c)).map(c=>({campo:c,mensagem:Reflect.get(mensagens,c)}));
  if(!validas)campos.push({campo:'tentativa',mensagem:'Registre ao menos uma tentativa válida ou marque Não realizado se o teste não foi concluído.'});
  return campos;
}
/** A comparação precisa do contexto completo, mesmo quando o registro bruto é permitido.
 * @param {ReturnType<typeof testePreensao>} t */
function contextoComparavel(t){
  return Boolean(!t.naoRealizado&&t.equipamentoId&&t.ajuste&&t.posicao&&(t.tipo!=='suspensao'||('movimento' in t&&t.movimento&&t.grupo)));
}
module.exports={requisitosMusculares,pendenciasMusculares,contextoComparavel,MANUAL_PRE,MANUAL_INF,tipoCompativel,protocoloLeitura,leituraProtocolo,disponibilidade,PROTOCOLO,SUSPENSAO,INDICADORES,eh101,suspensao,leitura,testePreensao,resumo,muscular};

},
"nucleo/contratos.cjs":function(module,exports,require){
// @ts-check
'use strict';

/** Erro com código estável e mensagem adequada à interface. */
class ErroDominio extends Error {
  /** @param {string} codigo @param {string} mensagem */
  constructor(codigo, mensagem) { super(mensagem); this.codigo = codigo; }
}

/** Interrompe uma operação inválida antes de alterar dados. 
 * @param {unknown} condicao @param {string} codigo @param {string} mensagem
 * @returns {asserts condicao}
 */
function exigir(condicao, codigo, mensagem) {
  if (!condicao) throw new ErroDominio(codigo, mensagem);
}

/** Reconhece somente objetos de dados, não listas, datas ou valores nulos.
 * @param {unknown} valor @returns {valor is Record<string,unknown>} */
function objetoDados(valor){
  return valor!==null&&typeof valor==='object'&&!Array.isArray(valor)&&Object.getPrototypeOf(valor)===Object.prototype;
}

/** Gera identidade imutável com fonte criptograficamente segura. */
function novoId() { return crypto.randomUUID(); }

/** Verifica UUID v4 canônico.
 * @param {unknown} id
 */
function idValido(id) {
  return typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
}

/** Valida nome, texto ou descrição sem interpretar HTML.
 * @param {unknown} valor @param {number} max @param {boolean} [obrigatorio]
 */
function texto(valor, max, obrigatorio = false) {
  exigir(typeof valor === 'string', 'TEXTO', 'Texto inválido.');
  const limpo = valor.trim();
  exigir(limpo.length <= max && (!obrigatorio || limpo.length > 0), 'TEXTO', 'Preencha o texto dentro do limite permitido.');
  return limpo;
}

/** Aceita somente data civil real, sem inferência de fuso horário.
 * @param {unknown} valor
 */
function dataCivil(valor) {
  exigir(typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor), 'DATA', 'Data inválida.');
  const data = new Date(valor + 'T00:00:00Z');
  exigir(Number.isFinite(data.getTime()) && data.toISOString().slice(0,10) === valor && valor >= '1900-01-01', 'DATA', 'Data inválida.');
  return valor;
}

/** Calcula idade na data da avaliação.
 * @param {string} nascimento @param {string} referencia
 */
function idadeEm(nascimento, referencia) {
  const a = dataCivil(nascimento), b = dataCivil(referencia);
  exigir(a <= b, 'DATA', 'Nascimento posterior à avaliação.');
  return Number(b.slice(0,4)) - Number(a.slice(0,4)) - (b.slice(5) < a.slice(5) ? 1 : 0);
}

/** Distingue ausência, zero e formato decimal inválido; não aceita milhares.
 * @param {unknown} entrada
 * @returns {number|null}
 */
function decimal(entrada) {
  if (entrada === null || entrada === undefined || (typeof entrada === 'string' && entrada.trim() === '')) return null;
  if (typeof entrada === 'string') {
    exigir(/^-?\d+(?:[.,]\d+)?$/.test(entrada.trim()), 'NUMERO', 'Digite apenas números (ex.: 15 ou 5,2), sem separador de milhares.');
    entrada = Number(entrada.replace(',', '.'));
  }
  exigir(typeof entrada === 'number' && Number.isFinite(entrada), 'NUMERO', 'Número inválido.');
  return entrada;
}

/** Converte dados copiáveis em uma cópia independente.
 * @template T @param {T} valor @returns {T}
 */
function copiar(valor) { return structuredClone(valor); }

module.exports = {ErroDominio, exigir, novoId, idValido, texto, dataCivil, idadeEm, decimal, copiar, objetoDados};

},
"nucleo/data-coleta.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {dataCivil,exigir}=require("nucleo/contratos.cjs");
/** Data civil do dispositivo, sem conversão UTC que deslocaria o dia. @param {Date} [agora] */
function hojeCivil(agora=new Date()){return [agora.getFullYear(),String(agora.getMonth()+1).padStart(2,'0'),String(agora.getDate()).padStart(2,'0')].join('-');}
/** Valida novas gravações sem impedir leitura ou reparo de registros legados. @param {string} data @param {string} [hoje] */
function validarDataColeta(data,hoje=hojeCivil()){const dia=dataCivil(data);exigir(dia<=hoje,'DATA_FUTURA','A data da avaliação não pode ser posterior a hoje.');return dia;}
module.exports={hojeCivil,validarDataColeta};

},
"nucleo/eventos.cjs":function(module,exports,require){
// @ts-check
'use strict';
const CODIGOS=['GRAVACAO_FALHOU','ABERTURA_FALHOU','BACKUP_FALHOU','INTEGRIDADE_FALHOU','ERRO_INTERFACE'];
/** Registro circular fixo; não aceita mensagens, IDs, valores ou parâmetros do usuário. @param {unknown} entrada */
function validarEventos(entrada){
  if(!Array.isArray(entrada))return [];
  return entrada.filter(r=>r&&CODIGOS.includes(r.codigo)&&typeof r.data==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(r.data)&&Number.isFinite(Date.parse(r.data))).slice(-100).map(r=>({codigo:r.codigo,data:r.data}));
}
/** Retorna eventos estritamente permitidos. */
function chave(){return typeof document!=='undefined'&&document.documentElement.dataset.demonstracao==='sim'?'ef2-demo-eventos-tecnicos':typeof document!=='undefined'&&document.documentElement.dataset.distribuicao==='inspecao'?'ef2-inspecao-eventos-tecnicos':'ef2-eventos-tecnicos';}
function lerEventos(){try{return validarEventos(JSON.parse(localStorage.getItem(chave())||'[]'));}catch{return [];}}
/** Registra somente códigos conhecidos, sem interferir na gravação principal. @param {string} codigo */
function registrarEvento(codigo){if(!CODIGOS.includes(codigo))return;try{localStorage.setItem(chave(),JSON.stringify([...lerEventos(),{codigo,data:new Date().toISOString()}].slice(-100)));}catch{/* Diagnóstico não impede a operação principal. */}}
module.exports={validarEventos,lerEventos,registrarEvento};

},
"nucleo/selecao.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {normalizarBusca}=require("nucleo/usabilidade.cjs");
/** Indexa rótulos uma vez por conjunto, sem usar nomes como identidade.
 * @param {string[][]} opcoes */
function indexarOpcoes(opcoes){return opcoes.filter(([id])=>id!=='').map(([id,rotulo])=>({id,rotulo,chave:normalizarBusca(rotulo)}));}
/** Limita os nós DOM, preservando a seleção explícita mesmo fora da página.
 * @param {ReturnType<typeof indexarOpcoes>} indice @param {string} termo @param {number} pagina @param {string} selecionado */
function janelaOpcoes(indice,termo,pagina,selecionado){
  const chave=normalizarBusca(termo),filtrados=chave?indice.filter(o=>o.chave.includes(chave)):indice;
  const paginas=Math.max(1,Math.ceil(filtrados.length/100)),atual=Math.max(0,Math.min(pagina,paginas-1));
  const opcoes=filtrados.slice(atual*100,atual*100+100),selecionada=indice.find(o=>o.id===selecionado);
  const preservada=!!selecionada&&!opcoes.some(o=>o.id===selecionado);
  if(preservada&&selecionada)opcoes.unshift(selecionada);
  return {opcoes,pagina:atual,paginas,total:filtrados.length,preservada,selecionado:selecionada?selecionado:''};
}
module.exports={indexarOpcoes,janelaOpcoes};

},
"nucleo/usabilidade.cjs":function(module,exports,require){
// @ts-check
'use strict';
/** Normaliza nomes apenas para a pesquisa; a identidade permanece vinculada ao UUID.
 * @param {string} texto */
function normalizarBusca(texto){return texto.normalize('NFD').replace(/\p{M}/gu,'').trim().toLocaleLowerCase('pt-BR').replace(/\s+/g,' ');}
/** Exibe data civil sem conversão de fuso nem alteração do contrato ISO.
 * @param {string|null|undefined} iso */
function dataBr(iso){return iso&&/^\d{4}-\d{2}-\d{2}$/.test(iso)?iso.split('-').reverse().join('/'):'Não informada';}
/** Retorna o intervalo inclusivo de dias civis, sem deslocamento causado por horário de verão.
 * @param {string} fim @param {number} dias */
function periodoDias(fim,dias){if(!/^\d{4}-\d{2}-\d{2}$/.test(fim)||!Number.isSafeInteger(dias)||dias<1||dias>36500)throw new Error('Período inválido.');const data=new Date(fim+'T00:00:00Z');if(!Number.isFinite(data.getTime())||data.toISOString().slice(0,10)!==fim)throw new Error('Data inválida.');data.setUTCDate(data.getUTCDate()-dias+1);return {inicio:data.toISOString().slice(0,10),fim};}
/** Separa estatísticas de amostras incompatíveis. Quartis por interpolação linear e DP amostral.
 * @param {{valor:number,origem:string}[]} pontos */
function dispersao(pontos){
  const vazio={q1:null,q3:null,desvio:null,amplitude:null,origens:new Set(pontos.map(p=>p.origem)).size};
  if(!pontos.length||vazio.origens!==1||pontos.some(p=>!Number.isFinite(p.valor)))return vazio;
  const v=pontos.map(p=>p.valor).sort((a,b)=>a-b),n=v.length;
  /** @param {number} q */const quantil=q=>{const i=(n-1)*q,k=Math.floor(i);return v[k]+(v[Math.min(k+1,n-1)]-v[k])*(i-k);};
  const media=v.reduce((a,b)=>a+b/n,0),desvio=n>1?Math.sqrt(v.reduce((s,x)=>s+(x-media)**2/(n-1),0)):null;
  return {q1:quantil(.25),q3:quantil(.75),desvio,amplitude:v[n-1]-v[0],origens:1};
}
 /** Rótulo de intervalo civil sem termos de implementação. @param {string} inicio @param {string} fim */
function rotuloPeriodo(inicio,fim){return inicio&&fim?dataBr(inicio)+' a '+dataBr(fim):inicio?'Desde '+dataBr(inicio):fim?'Até '+dataBr(fim):'Todo o histórico';}
/** Mostra código curto apenas para nomes repetidos; o UUID continua sendo a chave real.
 * @param {{id:string,dados:{nome:string}}[]} pessoas */
function sufixoHomonimos(pessoas){
  const contagem=new Map();for(const p of pessoas){const nome=normalizarBusca(p.dados.nome);contagem.set(nome,(contagem.get(nome)||0)+1);}
  /** @param {{id:string,dados:{nome:string}}} p */
  return p=>(contagem.get(normalizarBusca(p.dados.nome))||0)>1?' · ID '+p.id.slice(-8):'';
}
module.exports={sufixoHomonimos,rotuloPeriodo,normalizarBusca,dataBr,periodoDias,dispersao};

},
"nucleo/versao.cjs":function(module,exports,require){
// @ts-check
'use strict';
// Revisão de inspeção independente da versão do esquema do banco e do backup.
const VERSAO='2.0.0-beta.2';
const REVISAO='beta.2-r94';
module.exports={VERSAO,REVISAO};


},
"planejamento/contrato.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {dataCivil,idValido,exigir,objetoDados,decimal,texto}=require("nucleo/contratos.cjs");
const {TESTES}=require("funcional/protocolos.cjs");
const {INDICADORES}=require("muscular/preensao.cjs");
/** Catálogo de indicadores existentes; não cria classificações ou normas. */
const indicadores=[...TESTES,...INDICADORES];
/** Valida compromisso administrativo separado de uma avaliação clínica. @param {unknown} entrada */
function compromisso(entrada){
  exigir(objetoDados(entrada)&&idValido(entrada.avaliadoId),'VINCULO','Selecione um avaliado válido.');
  const data=dataCivil(entrada.data),hora=entrada.hora??'',estado=entrada.estado??'agendada';
  exigir(typeof hora==='string'&&(hora===''||/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(hora)),'DATA','Horário inválido.');
  exigir(typeof estado==='string'&&['agendada','realizada','cancelada'].includes(estado),'ESTADO','Situação inválida.');
  return {avaliadoId:entrada.avaliadoId,data,hora,estado,titulo:texto(entrada.titulo,120,true)};
}
/** Meta informada pelo profissional, sem recomendação automática. @param {unknown} entrada */
function meta(entrada){
  exigir(objetoDados(entrada)&&idValido(entrada.avaliadoId),'VINCULO','Selecione um avaliado válido.');
  const indicador=indicadores.find(t=>t.id===entrada.indicador);
  exigir(indicador,'INDICADOR','Indicador inválido.');
  const alvo=decimal(entrada.alvo),sentido=entrada.sentido;
  exigir(alvo!==null&&Math.abs(alvo)<=1000000,'NUMERO','Informe um valor válido.');
  exigir(sentido==='maior'||sentido==='menor','META','Escolha a direção da meta.');
  exigir(typeof entrada.arquivada==='boolean','META','Situação inválida.');
  return {avaliadoId:entrada.avaliadoId,indicador:indicador.id,alvo,sentido,ate:entrada.ate?dataCivil(entrada.ate):'',arquivada:entrada.arquivada};
}
/** Soma dias civis em UTC, sem deslocamento por horário de verão. @param {string} data @param {number} dias */
function somarDias(data,dias){const d=new Date(dataCivil(data)+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+dias);return dataCivil(d.toISOString().slice(0,10));}
/** Gera série finita, explícita e sem duplicatas; todas as ocorrências são gravadas atomicamente. @param {ReturnType<typeof compromisso>} base @param {number} intervalo @param {number} total */
function recorrencia(base,intervalo,total){
  exigir(Number.isInteger(total)&&total>=1&&total<=12&&[0,30,60,90,120].includes(intervalo)&&(intervalo>0||total===1),'AGENDA','Escolha repetição válida (até 12 ocorrências).');
  return Array.from({length:total},(_,i)=>compromisso({...base,data:somarDias(base.data,i*intervalo)}));
}
/** Situação calculada para a agenda, sem alterar o registro nem o prontuário. @param {ReturnType<typeof compromisso>} item @param {string} hoje */
function situacao(item,hoje){return item.estado==='agendada'&&item.data<hoje?'atrasada':item.estado;}
/** Avalia objetivo apenas diante de série compatível e última data inequívoca. @param {ReturnType<typeof meta>} m @param {{data:string,valor:number,origem:string}[]} pontos */
function progresso(m,pontos){
  if(!pontos.length||!pontos.every(p=>p.origem===pontos[0].origem&&Number.isFinite(p.valor)))return {estado:'indisponível',valor:null};
  const data=pontos.reduce((d,p)=>p.data>d?p.data:d,'');
  const ultimos=pontos.filter(p=>p.data===data);
  if(!ultimos.every(p=>p.valor===ultimos[0].valor))return {estado:'indisponível',valor:null};
  const valor=ultimos[0].valor;
  return {estado:(m.sentido==='maior'?valor>=m.alvo:valor<=m.alvo)?'atingida':'em acompanhamento',valor};
}
module.exports={compromisso,meta,somarDias,recorrencia,situacao,progresso,indicadores};

},
"preferencias/identidade-visual.cjs":function(module,exports,require){
// @ts-check
'use strict';
// Evolu Design System 1.0: equivalente da paleta clara de public/app.css para PDF vetorial.
// O documento continua independente do tema do navegador e não altera dados ou classificações.
const COR_RELATORIO='#355507';
const tintaPdf=Object.freeze({
  texto:'0.071 0.094 0.078',
  fundo:'0.957 0.965 0.957',
  elemento:'0.973 0.980 0.973',
  secao:'0.933 0.949 0.933',
  borda:'0.773 0.816 0.784',
  separador:'0.882 0.906 0.886',
  sucesso:'0.082 0.502 0.239',
  alerta:'0.706 0.325 0.035'
});
module.exports={COR_RELATORIO,tintaPdf};

},
"preferencias/profissional.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {exigir,objetoDados}=require("nucleo/contratos.cjs");
const {COR_RELATORIO}=require("preferencias/identidade-visual.cjs");
/** Valida perfil do relatório, aceitando registros legados com apenas profissional.
 * Campos opcionais não são inventados em backups antigos e continuam cifrados.
 * @param {unknown} dados */
function validarProfissional(dados){
  exigir(objetoDados(dados),'REGISTRO','Preferências inválidas.');
  const limites={profissional:160,cref:40,estabelecimento:120,contato:120};
  exigir(typeof dados.profissional==='string','REGISTRO','Nome profissional inválido.');
  for(const [k,v] of Object.entries(dados)){const max=limites[/** @type {keyof typeof limites} */(k)];exigir(Object.hasOwn(limites,k)&&typeof v==='string'&&v.length<=max,'REGISTRO','Campo profissional inválido.');}
  return dados;
}
/** Transforma configuração local em dados de cabeçalho para o motor HOM35.
 * @param {any} dados */
function perfilPdf(dados){return {nome:typeof dados?.profissional==='string'?dados.profissional:'',cref:dados?.cref||'',estabelecimento:dados?.estabelecimento||'EVOLUFORCE',contato:dados?.contato||'',cor:COR_RELATORIO,logo:''};}
module.exports={validarProfissional,perfilPdf};

},
"privacidade/exportacao.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {validarRegistros}=require("armazenamento/repositorio.cjs");
const {exigir,idValido,copiar}=require("nucleo/contratos.cjs");
/** Seleciona somente a pessoa, suas sessões (inclusive histórico) e os instrumentos referenciados.
 * O pacote permanece restaurável sem incluir outros avaliados ou preferências do profissional.
 * @param {unknown[]} registros @param {string} avaliadoId */
function dadosDoAvaliado(registros,avaliadoId){
  exigir(idValido(avaliadoId),'IDENTIDADE','Identidade inválida.');
  const base=validarRegistros(registros),p=base.get(avaliadoId);
  exigir(p&&p.tipo==='avaliado'&&!p.excluido,'IDENTIDADE','Avaliado não encontrado.');
  const sessoes=[...base.values()].filter(r=>r.tipo==='sessao'&&!r.excluido&&r.dados.avaliadoId===avaliadoId);
  const referencias=new Set();for(const r of sessoes){if(r.dados.equipamentoId)referencias.add(r.dados.equipamentoId);for(const t of r.dados.muscular??[])if(t.equipamentoId)referencias.add(t.equipamentoId);}
  const planejamento=[...base.values()].filter(r=>['compromisso','meta','treino'].includes(r.tipo)&&!r.excluido&&r.dados.avaliadoId===avaliadoId);
  const selecionados=[p,...sessoes,...planejamento,...[...referencias].map(id=>base.get(id))];
  validarRegistros(selecionados);return copiar(selecionados);
}
module.exports={dadosDoAvaliado};

},
"relatorios/pdf.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {dataBr,rotuloPeriodo}=require("nucleo/usabilidade.cjs");
const {conferir,atipicos}=require("funcional/conferencia.cjs");
const {hojeCivil}=require("nucleo/data-coleta.cjs");
const {TESTES}=require("funcional/protocolos.cjs");
const {vo2Cooper}=require("cientifico/motor.cjs");
const {idadeEm,exigir}=require("nucleo/contratos.cjs");
const {resumo}=require("muscular/preensao.cjs");
const {analisar}=require("longitudinal/motor.cjs");
const {gerar}=require("relatorios/render-pdf.cjs");
const {COR_RELATORIO}=require("preferencias/identidade-visual.cjs");
const {testesDoModelo,rotuloModelo}=require("sessoes/modelos.cjs");
const {classificarResultado,FONTE_SFT,FONTE_COOPER}=require("funcional/classificacao.cjs");
/** Compõe conteúdo do relatório diretamente da sessão e pessoa.
 * @param {{id?:string,dados:ReturnType<typeof import("../avaliados/cadastro.cjs").cadastro>}} pessoa @param {{id:string,dados:ReturnType<typeof import("../sessoes/contrato.cjs").sessao>}} sessao @param {boolean} executivo @param {string} profissional @param {boolean} [superada] */
function linhasRelatorio(pessoa,sessao,executivo,profissional='',superada=false){
  const s=sessao.dados,p=pessoa.dados;
  // Impede a composição de um PDF com identificação de outra pessoa.
  exigir(pessoa.id===undefined||pessoa.id===s.avaliadoId,'VINCULO','O avaliado não corresponde à sessão.');
  const idadeCadastro=p.nascimento&&p.nascimento<=s.data?idadeEm(p.nascimento,s.data):null,idade=s.classificacaoReferencia?s.classificacaoReferencia.idade:idadeCadastro,categoria=s.classificacaoReferencia?s.classificacaoReferencia.categoria:p.categoria;
  const linhas=['EVOLUFORCE 2.0 | Relatório '+(executivo?'executivo':'completo'),'', 'Avaliado: '+p.nome,'Data: '+dataBr(s.data)+' | Idade: '+(idade===null?'Não informada':idade+' anos'),'Avaliador: '+(profissional||'Não informado'),'Estado: '+(superada?'superada — registro histórico, não vigente':s.data>hojeCivil()?'data futura — registro legado, fora da evolução':({concluida:'Concluída',rascunho:'Rascunho',anulada:'Anulada',descartada:'Descartada'}[/** @type {'concluida'|'rascunho'|'anulada'|'descartada'} */(s.estado)]||s.estado)),'Identificação do avaliado: '+s.avaliadoId,'Nascimento: '+dataBr(p.nascimento),'Tipo de avaliação: '+(rotuloModelo(s.modelo)),''];
  for(const t of testesDoModelo(s.modelo)){
    const v=s.resultados[t.id];
    if(executivo&&(v===null||v===undefined))continue;
    const classe=v==null||conferir(t.id,v)?null:classificarResultado(t.id,v,idade,categoria);
    linhas.push(t.nome+': '+(v===null||v===undefined?'Não informado':v.toLocaleString('pt-BR',{maximumFractionDigits:20})+' '+t.unidade)+' | Classificação: '+(classe||'Não disponível'));
    if(!executivo&&conferir(t.id,v))linhas.push('Conferência de digitação: '+(s.atipicosConfirmados?.includes(t.id)?'valor confirmado.':'valor atípico não confirmado no registro.'));
  }
  if(testesDoModelo(s.modelo).some(t=>t.id.startsWith('sft-')&&s.resultados[t.id]!=null))linhas.push(FONTE_SFT,'Referência SFT pressupõe execução padronizada (flexão de antebraço: 5 lb mulheres, 8 lb homens; caminhada em percurso padrão).');
  if(s.resultados['cooper-12min-v1']!=null)linhas.push(FONTE_COOPER);
  if(!s.classificacaoReferencia&&testesDoModelo(s.modelo).some(t=>s.resultados[t.id]!=null))linhas.push('Registro anterior: referência calculada com a idade na data e categoria do cadastro disponível.');
  const estimativa=vo2Cooper(s.resultados['cooper-12min-v1']??null);
  if(estimativa&&!conferir('cooper-12min-v1',s.resultados['cooper-12min-v1']))linhas.push('VO2máx estimado: '+estimativa.valor.toFixed(2).replace('.',',')+' '+estimativa.unidade,'Estimativa indireta, dependente do protocolo.');
  for(const t of s.muscular??[]){
    const r=resumo(t),fmt=(/** @type {number|null} */ v)=>v===null?'Não informado':v.toFixed(1).replace('.',',')+' kg (visor)';
    linhas.push((t.tipo==='suspensao'?'Força inferior — ':'Preensão palmar — ')+t.lado,t.naoRealizado?'Estado do teste: Não realizado — sem resultado válido.':'Pico: '+fmt(r.pico)+' | Média: '+fmt(r.media)+' | n: '+r.n,'Equipamento: '+(t.equipamento?t.equipamento.nome+' / '+t.equipamento.modelo+' / '+t.equipamento.edicao:'Não informado'),(t.tipo==='suspensao'?'Ajuste do aparelho: ':'Ajuste: ')+(t.ajuste||'Não informado')+' | Posição: '+(t.posicao||'Não informado'));
    if(t.tipo==='suspensao')linhas.push('Movimento: '+(t.movimento||'Não informado')+' | Grupo muscular: '+(t.grupo||'Não informado'));
    else linhas.push('Dominância: '+({'direita':'Direita','esquerda':'Esquerda','ambidestra':'Ambidestra','nao-informada':'Não informada'}[String(t.dominancia)]||'Não informada'));
    if(!executivo)for(const [i,a] of t.tentativas.entries())linhas.push('Tentativa '+(i+1)+': '+fmt(a.valor)+(a.interrompida?' (interrompida; excluída do cálculo)':'')+' | Descanso: '+(a.descanso===null?'Não informado':a.descanso+' s')+' | Desconforto: '+(a.desconforto||'Não informado'));
  }
  if(s.muscular?.some(t=>t.naoRealizado))linhas.push('Avaliação muscular parcial: os testes não realizados não entram nos cálculos nem na evolução.');
  if(atipicos(s.resultados).length)linhas.push('Atenção: há medidas fora da faixa de conferência de digitação; não se trata de classificação clínica.');
  linhas.push('','Observações: '+(s.observacoes||'Não informado'),'Parecer: '+(s.parecer||'Não informado'));
  if(s.muscular?.length)linhas.push('Medidas de força apresentadas como resultados registrados, sem interpretação diagnóstica.');
  if(s.revisaoDe)linhas.push('Revisão de: '+s.revisaoDe,'Motivo da revisão: '+s.motivoRevisao);
  if(!executivo){if(s.equipamento)linhas.push('Equipamento: '+s.equipamento.nome,'Edição do equipamento: '+s.equipamento.edicao);linhas.push('Sessão: '+sessao.id);}
  return linhas;
}
/** Compõe o relatório de período a partir da mesma série usada em Resultados.
 * @param {{dados:{nome:string}}} pessoa @param {{nome:string,unidade:string}} indicador
 * @param {{data:string,valor:number,origem:string}[]} pontos
 * @param {string} inicio @param {string} fim @param {string} profissional */
function relatorioPeriodo(pessoa,indicador,pontos,inicio,fim,profissional){
  const a=analisar(pontos),fmt=(/** @type {number|null} */ v)=>v===null?'Não disponível':v.toLocaleString('pt-BR',{maximumFractionDigits:2});
  const linhas=['Relatório de evolução e estatística','Avaliado: '+pessoa.dados.nome,'Avaliador: '+(profissional||'Não informado'),'Indicador: '+indicador.nome.replace(/ experimental/gi,'')+' ('+indicador.unidade+')','Período: '+rotuloPeriodo(inicio,fim),'n: '+a.n,'Diferença: '+fmt(a.diferenca)+' | Percentual: '+fmt(a.percentual)+(a.percentual===null?'':'%'),'Média: '+fmt(a.media)+' | Mediana: '+fmt(a.mediana)+' | Mínimo: '+fmt(a.min)+' | Máximo: '+fmt(a.max),...(a.comparavel?[]:['Métodos incompatíveis; agregação bloqueada.']),...pontos.map(p=>p.data+' | '+fmt(p.valor)+' '+indicador.unidade)];
  return {linhas,grafico:a.comparavel?{pontos,unidade:indicador.unidade}:undefined};
}
/** Adapta o conteúdo Beta.1 ao estilo aprovado HOM35, sem transportar fórmulas antigas.
 * @param {string[]} linhas @param {{pontos:{data:string,valor:number}[],unidade:string}} [grafico] */
function modeloRelatorio(linhas,grafico){
  /** @type {import('./render-pdf.cjs').SecaoPdf[]} */ const secoes=[];
  const sessao=linhas[0]?.startsWith('EVOLUFORCE 2.0 | Relatório ');
  const periodo=linhas[0]==='Relatório de evolução e estatística';
  const nome=linhas.find(l=>l.startsWith('Avaliado: '))?.slice(10)||'';
  const profissional=linhas.find(l=>l.startsWith('Avaliador: '))?.slice(11)||linhas.find(l=>l.startsWith('Profissional: '))?.slice(14)||'';
  const identificacao=linhas.filter(l=>/^(Data: |Estado: |Nascimento: |Tipo de avaliação: |Indicador: |Período: )/.test(l));
  const tipo=linhas.find(l=>l.startsWith('Tipo de avaliação: '))?.slice(19).toLowerCase()||'física';
  const titulo=sessao?('Relatório de avaliação '+tipo+(linhas[0].endsWith('executivo')?' — Executivo':' — Técnico')):periodo?'Relatório de evolução e estatística':'Relatório EvoluForce';
  if(identificacao.length)secoes.push({titulo:'Identificação da avaliação',linhas:identificacao});
  /** @type {string[]} */ let grupo=[];
  /** @type {string[][]} */ let tabela=[];
  let secao='Resultados da avaliação';
  /** Finaliza somente seções com conteúdo, ordenando resultados como no HOM35. */
  function fechar(){
    if(grupo.length||tabela.length)secoes.push({titulo:secao,linhas:grupo,...(tabela.length?{tabela:{cabecalho:['Teste / Informação','Resultado','Classificação'],pesos:[.49,.23,.28],linhas:tabela}}:{})});
    grupo=[];tabela=[];
  }
  if(periodo){
    const detalhes=linhas.filter(l=>/^(n: |Diferença: |Média: |Métodos incompatíveis)/.test(l));
    secoes.push({titulo:'Indicadores de evolução',linhas:detalhes,...(grafico?{serieTemporal:grafico}:{})});
    const resultados=linhas.filter(l=>/^\d{4}-\d{2}-\d{2} \| /.test(l)).map(l=>l.split(' | '));
    if(resultados.length)secoes.push({titulo:'Histórico de resultados',linhas:[],tabela:{cabecalho:['Data','Resultado'],pesos:[.45,.55],linhas:resultados}});
  }else if(sessao){
    for(const l of linhas.slice(1)){
      if(!l||/^(Avaliado: |Data: |Nascimento: |Tipo de avaliação: |Avaliador: |Profissional: |Estado: |Identificação do avaliado: |Sessão: )/.test(l)) continue;
      const teste=TESTES.find(t=>l.startsWith(t.nome+': '));
      if(teste){if(secao!=='Resultados funcionais'){fechar();secao='Resultados funcionais';}{const [valor,classe]=l.slice(teste.nome.length+2).split(' | Classificação: ');tabela.push([teste.nome,valor,classe||'Não disponível']);};continue;}
      if(l.startsWith('Protocolo: ')&&tabela.length){tabela[tabela.length-1][0]+='\n'+l;continue;}
      if(/^(Preensão palmar — |Força inferior — )/.test(l)){fechar();secao=l;continue;}
      if(l.startsWith('Observações: ')){fechar();secao='Observações e parecer';}
      if(l.startsWith('Revisão de: ')){fechar();secao='Histórico da edição';}
      grupo.push(l);
    }
    fechar();
    const rastreio=linhas.filter(l=>/^(Identificação do avaliado: |Sessão: )/.test(l));
    if(rastreio.length)secoes.push({titulo:'Rastreabilidade',linhas:rastreio});
  }else secoes.push({titulo:'Informações',linhas});
  return {titulo,subtitulo:nome||'EvoluForce 2.0',compacto:true,rodape:'EvoluForce',secoes,profissional};
}
/** Renderiza o mesmo modelo de seções usado na visualização, com rastreabilidade no PDF.
 * @param {string[]} linhas @param {{pontos:{data:string,valor:number}[],unidade:string}} [grafico] @param {ReturnType<typeof import('../preferencias/profissional.cjs').perfilPdf>} [perfil] */
function gerarPdf(linhas,grafico,perfil){
  const {profissional,...modelo}=modeloRelatorio(linhas,grafico);
  return gerar(modelo,perfil||{nome:profissional,cref:'',estabelecimento:'EVOLUFORCE',contato:'',cor:COR_RELATORIO,logo:''});
}
/** CSV com escape de aspas e proteção contra fórmulas em planilhas.
 * @param {string[]} linhas */
function csv(linhas){return '\ufeff'+linhas.map(l=>'"'+(/^[=+\-@\t\r]/.test(l)?"'"+l:l).replaceAll('"','""')+'"').join('\r\n');}
/** CSV tabular: números permanecem numéricos; textos externos são protegidos contra fórmulas.
 * @param {{id?:string,dados:{nome:string}}} pessoa @param {{id:string,dados:ReturnType<typeof import('../sessoes/contrato.cjs').sessao>}} registro @param {string} [estado] */
function csvSessao(pessoa,registro,estado=registro.dados.estado){
  const s=registro.dados;exigir(!pessoa.id||pessoa.id===s.avaliadoId,'VINCULO','O avaliado não corresponde à sessão.');
  /** @type {(string|number|null)[][]} */ const linhas=[['Avaliado','ID da avaliação','Data','Tipo','Teste','Lado','Tentativa','Valor','Unidade','Estado','Equipamento','Interrompida','Observações']];
  /** @param {string} teste @param {string} lado @param {number|null} tentativa @param {number|null} valor @param {string} unidade @param {string} eq @param {string} interrupcao */
  function linha(teste,lado,tentativa,valor,unidade,eq,interrupcao){linhas.push([pessoa.dados.nome,registro.id,s.data,s.modelo,teste,lado,tentativa,valor,unidade,estado,eq,interrupcao,s.observacoes]);}
  for(const t of TESTES){const v=s.resultados[t.id];if(typeof v==='number')linha(t.nome,'',null,v,t.unidade,s.equipamento?.nome||'Não informado','');}
  for(const t of s.muscular??[]){
    const nome=t.tipo==='preensao'?'Preensão palmar':'Força inferior';
    if(t.naoRealizado)linha(nome+' — Não realizado',t.lado,null,null,'kg (visor)',t.equipamento?.nome||'Não informado','');
    for(const [i,a] of t.tentativas.entries())if(a.valor!==null)linha(nome+(t.naoRealizado?' — Não realizado':''),t.lado,i+1,a.valor,'kg (visor)',t.equipamento?.nome||'Não informado',a.interrompida?'Sim':'Não');
  }
  if(linhas.length===1)linha('Observação','',null,null,'','','');
  // Ponto e vírgula e decimal com vírgula são adequados a planilhas PT-BR.
  return '\ufeff'+linhas.map(l=>l.map(v=>typeof v==='number'?String(v).replace('.',','):'"'+String(v??'').replace(/^(?=\s*[=+\-@]|[\t\r\n])/,"'").replaceAll('"','""')+'"').join(';')).join('\r\n');
}
/** Exporta o histórico individual em tabela, incluindo situação de cada registro.
 * @param {{id?:string,dados:{nome:string}}} pessoa @param {{id:string,dados:ReturnType<typeof import('../sessoes/contrato.cjs').sessao>}[]} registros */
function csvHistorico(pessoa,registros){
  if(!registros.length)return '';
  const superadas=require("longitudinal/motor.cjs").superadas(registros.map(r=>({...r,excluido:false})));
  return registros.map((r,i)=>{const c=csvSessao(pessoa,r,superadas.has(r.id)?'superada':r.dados.estado);return i?c.slice(c.indexOf('\r\n')+2):c;}).join('\r\n');
}
module.exports={linhasRelatorio,relatorioPeriodo,modeloRelatorio,gerarPdf,csv,csvSessao,csvHistorico};

},
"relatorios/periodo.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {dataBr,rotuloPeriodo}=require("nucleo/usabilidade.cjs");
const {lerSerie,medida,resumoRecente,resumoAcumulado}=require("longitudinal/leitura.cjs");
const {indicadorExperimental}=require("sessoes/liberacao.cjs");
const {gerar}=require("relatorios/render-pdf.cjs");
const LIMITE_LINHAS_PDF=10000;
/** @typedef {{id?:string,nome:string,unidade:string,pontos:Parameters<typeof lerSerie>[0],semMedida:number,total:number}} IndicadorPeriodo */

/** Prepara seções únicas para a prévia e o PDF; cada série conserva a própria unidade.
 * @param {string} nome @param {string} inicio @param {string} fim @param {IndicadorPeriodo[]} blocos
 * @param {boolean} executivo @param {string} profissional @param {{id:string,nascimento:string}} [identidade] */
function planoPeriodo(nome,inicio,fim,blocos,executivo,profissional,identidade){
  const totalLinhas=blocos.reduce((n,b)=>n+b.pontos.length,0);
  if(!executivo&&totalLinhas>LIMITE_LINHAS_PDF)throw Error('O PDF técnico excede 10.000 linhas de histórico. Reduza o período ou selecione o formato executivo. Nenhuma medição será omitida.');
  /** @type {import('./render-pdf.cjs').SecaoPdf[]} */
  const secoes=[{titulo:'Identificação e período',linhas:['Avaliado: '+nome,...(identidade?['Identificação do avaliado: '+identidade.id,'Nascimento: '+dataBr(identidade.nascimento)]:[]),'Avaliador: '+(profissional||'Não informado'),
    'Período: '+rotuloPeriodo(inicio,fim)]}];
  for(const b of blocos){
    const r=lerSerie(b.pontos),f=(/** @type {number|null} */ v)=>medida(v,b.unidade);
    const linhas=['n: '+r.geral.n,'Comparação mais recente: '+resumoRecente(r,b.unidade),'Evolução acumulada: '+resumoAcumulado(r,b.unidade),
      'Cobertura: '+b.semMedida+' de '+b.total+' avaliações vigentes sem este indicador.'];
    if(indicadorExperimental(b.id))linhas.unshift('Medidas registradas pelo visor, sem interpretação diagnóstica.');
    if(b.pontos.length&&!r.geral.comparavel)linhas.push('Métodos incompatíveis no período: sem gráfico e sem agregação conjunta.');
    if(r.geral.comparavel){
      linhas.push('Mediana: '+f(r.geral.mediana));
      if(!executivo)linhas.push('Média: '+f(r.geral.media)+' | Mínimo: '+f(r.geral.min)+' | Máximo: '+f(r.geral.max),
        'Q1: '+f(r.d.q1)+' | Q3: '+f(r.d.q3)+' | Desvio-padrão: '+f(r.d.desvio)+' | Amplitude: '+f(r.d.amplitude));
    }
    // Rótulos locais distinguem a origem sem colocar UUIDs técnicos em cada linha.
    const origens=new Map();
    for(const p of b.pontos)if(!origens.has(p.origem))origens.set(p.origem,origens.size+1);
    if(!executivo){
      if(b.id)linhas.push('Indicador no catálogo: '+b.id+'.');
      if(b.pontos.length)linhas.push('Conjuntos de protocolo/equipamento/condições: '+origens.size+'.');
    }
    const tabela=!executivo&&b.pontos.length?{cabecalho:['Data','Resultado','Método'],pesos:[.30,.45,.25],
      linhas:b.pontos.map(p=>[dataBr(p.data),p.valor.toLocaleString('pt-BR',{maximumFractionDigits:20})+' '+b.unidade,'Grupo '+origens.get(p.origem)])}:undefined;
    secoes.push({titulo:b.nome.replace(/ experimental/gi,'')+' ('+b.unidade+')',linhas,
      serieTemporal:!executivo&&r.geral.comparavel?{pontos:b.pontos,unidade:b.unidade}:undefined,tabela});
  }
  secoes.push({titulo:'Leitura dos resultados',linhas:['As diferenças são descritivas, não classificação clínica.',
    ...(executivo?['O relatório técnico inclui o histórico de medições.']:['Métodos numerados são locais a cada indicador. Q1 e Q3 por interpolação linear; desvio-padrão amostral.'])]});
  return {titulo:'Evolução e Estatística · '+(executivo?'Executivo':'Técnico'),subtitulo:nome,compacto:true,rodape:'EvoluForce',secoes};
}

/** Exporta o plano apresentado na prévia sem recalcular sua seleção.
 * @param {ReturnType<typeof planoPeriodo>} plano @param {Parameters<typeof gerar>[1]} perfil */
function exportarPeriodo(plano,perfil){return gerar(plano,perfil);}
module.exports={planoPeriodo,exportarPeriodo,LIMITE_LINHAS_PDF};

},
"relatorios/recurso-fonte.cjs":function(module,exports,require){
// @ts-check
'use strict';
// Representação compacta e sem perdas do recurso original Beta.1-r03.
// Expande intervalos contíguos; preserva todos os IDs e métricas.
// A fonte TTF resultante é idêntica byte a byte à original.
const glifos=/** @type {Record<string,number>} */({});
for(const [a,b,g] of [[32,126,1],[160,591,96],[880,887,553],[890,895,561],[900,906,567],[908,908,574],[910,929,575],[931,1317,595],[8304,8305,993],[8308,8334,995],[8336,8348,1022],[8352,8373,1035],[8376,8378,1057],[8381,8381,1060],[8592,8959,1061],[9472,9599,1451],[10003,10003,1579],[10007,10007,1580]])for(let cp=a;cp<=b;cp++)glifos[String(cp)]=g+cp-a;
const larguras=Object.assign({}, [600,318,401,460,838,636,950,780,275,390,390,500,838,318,361,318,337,636,636,636,636,636,636,636,636,636,636,337,337,838,838,838,531,1000,684,686,698,770,632,575,775,752,295,295,656,557,863,748,787,603,787,695,635,611,732,684,989,685,611,685,390,337,390,838,500,500,613,635,550,635,615,352,635,634,278,278,579,278,974,634,612,635,635,411,521,392,634,592,818,592,592,525,636,337,636,838,318,401,636,636,636,636,337,500,500,1000,471,612,838,361,1000,500,500,838,401,401,500,636,636,318,500,401,471,612,969,969,969,531,684,684,684,684,684,684,974,698,632,632,632,632,295,295,295,295,775,748,787,787,787,787,787,838,787,732,732,732,732,611,605,630,613,613,613,613,613,613,982,550,615,615,615,615,278,278,278,278,612,634,612,612,612,612,612,838,612,634,634,634,634,592,635,592,684,613,684,613,684,613,698,550,698,550,698,550,698,550,770,635,775,635,632,615,632,615,632,615,632,615,632,615,775,635,775,635,775,635,775,635,752,634,916,695,295,278,295,278,295,278,295,278,295,278,590,556,295,278,656,579,579,557,278,557,278,557,375,557,342,562,284,748,634,748,634,748,634,813,748,634,787,612,787,612,787,612,1070,1023,695,411,695,411,695,411,635,521,635,521,635,521,635,521,611,392,611,392,611,392,732,634,732,634,732,634,732,634,732,634,732,634,989,818,611,592,611,685,525,685,525,685,525,352,635,735,686,635,686,635,703,698,550,775,819,686,635,612,632,787,614,575,352,775,687,984,354,295,746,579,278,592,974,748,634,787,913,612,949,759,652,635,695,635,521,632,336,392,611,392,611,858,634,764,721,744,730,685,525,666,666,578,525,636,666,578,510,635,295,492,459,295,1422,1299,1154,835,787,457,931,924,797,684,613,295,278,787,612,732,634,732,634,732,634,732,634,732,634,615,684,613,684,613,974,982,775,635,775,635,656,579,787,612,787,612,666,578,278,1422,1299,1154,775,635,1113,682,748,634,684,613,974,982,787,612,684,613,684,613,632,615,632,615,295,278,295,278,787,612,787,612,695,411,695,411,732,634,732,634,635,521,611,392,627,521,752,634,735,838,698,610,685,525,684,613,632,615,787,612,787,612,787,612,787,612,611,592,475,843,477,278,998,998,684,698,550,557,611,521,525,603,479,686,732,684,632,615,295,278,781,635,695,411,611,592,549,615,278,612,578,404,318,500,500,500,500,500,500,500,500,166,373,444,0,0,0,0,0,0,0,654,568,862,647,278,278,748,650,500,549,550,549,337,295,500,500,692,318,746,871,408,812,825,826,338,684,686,557,684,632,685,752,787,295,656,684,863,748,632,787,752,603,632,611,611,787,685,787,764,295,611,659,541,634,338,579,659,638,592,612,541,544,634,612,338,589,592,636,559,558,612,602,635,587,634,602,579,660,578,660,837,338,579,612,579,837,656,614,619,699,842,699,660,837,664,787,612,648,587,575,458,660,660,865,627,934,837,758,659,792,615,687,607,768,625,699,612,611,536,664,635,550,278,787,615,615,605,635,698,863,651,635,703,698,703,632,632,786,610,698,635,295,295,295,1094,1045,786,710,748,609,752,684,686,686,610,781,632,1077,641,748,748,710,752,863,752,787,752,603,698,611,609,861,685,776,686,1069,1094,833,882,686,698,1080,695,613,617,589,525,691,615,901,532,650,650,604,639,754,654,612,654,635,550,583,592,855,592,681,591,915,942,707,790,589,549,842,602,615,615,625,525,549,521,278,278,278,902,898,652,604,650,592,654,934,837,771,672,942,749,879,783,1160,1001,787,612,1027,824,636,541,856,876,787,612,781,665,781,665,992,904,953,758,1180,1028,934,837,698,550,502,0,0,0,0,0,418,418,772,677,686,589,603,635,610,525,675,590,624,530,1077,901,641,532,710,604,710,604,710,604,856,832,752,661,1014,877,1081,916,878,693,698,550,611,583,611,592,611,592,685,592,934,807,686,591,686,591,686,634,941,728,941,728,295,1077,901,656,604,776,670,752,661,776,681,686,591,888,774,278,684,613,684,613,974,982,632,615,787,615,787,615,1077,901,641,532,666,578,748,650,748,650,787,612,787,612,787,612,698,549,609,592,609,592,609,592,686,591,610,525,882,790,675,590,685,592,685,592,686,589,1006,897,975,869,679,588,1072,957,1113,967,775,660,773,711,614,541,752,639,1169,994,894,864,1032,986,787,635,989,818,710,604,1081,905,1081,912,793,683,392,417,417,426,623,414,428,295,318,590,167,401,179,401,401,401,401,401,401,528,528,528,246,246,398,401,401,401,401,401,401,401,401,401,401,528,528,528,246,246,392,417,414,444,417,404,426,166,623,398,428,373,295,877,636,636,636,636,974,636,1272,1074,989,784,636,636,636,636,1272,636,636,636,636,774,636,636,636,636,636,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,684,636,517,632,632,871,669,669,871,871,718,871,871,718,636,757,757,674,838,838,838,337,637,838,626,626,637,637,637,714,833,838,896,896,838,500,500,500,500,732,732,732,732,521,789,1057,521,789,1057,521,521,521,636,636,260,636,838,838,838,838,838,838,838,838,375,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,839,839,1000,1000,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,1047,1047,464,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,732,732,732,838,838,838,838,780,780,838,838,838,838,838,838,838,838,838,838,838,838,838,871,871,871,871,521,521,871,871,871,871,871,871,871,871,838,838,838,838,838,838,1000,1000,838,838,521,732,732,732,838,838,820,820,820,820,626,318,626,838,1000,1000,1000,1000,1000,838,732,732,838,838,838,838,838,838,838,838,1422,1422,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,838,1000,1000,1000,1000,1000,871,718,871,871,718,871,871,1000,871,718,871,718,871,521,521,500,500,500,500,500,500,500,500,500,500,500,500,750,750,750,750,750,750,750,521,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,602,838,838,1434,1434,1434,1434,1434,1434,1434,1434,654,568,1180,1028,612,689,630,630,967,967,0,0,0,0,0,0,0,0,0,0,0,0,748,684,684,684,684,684,684,278,837,772,677,1070,1070,953,736,1116,1495,736,1116,1495,736,736,736,1160,1160,1160,1160]);
module.exports=Object.freeze({licenca:"Fonts are (c) Bitstream (see below). DejaVu changes are in public domain. Glyphs imported from Arev fonts are (c) Tavmjung Bah (see below)\n\nBitstream Vera Fonts Copyright\n------------------------------\n\nCopyright (c) 2003 by Bitstream, Inc. All Rights Reserved. Bitstream Vera is\na trademark of Bitstream, Inc.\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof the fonts accompanying this license (\"Fonts\") and associated\ndocumentation files (the \"Font Software\"), to reproduce and distribute the\nFont Software, including without limitation the rights to use, copy, merge,\npublish, distribute, and/or sell copies of the Font Software, and to permit\npersons to whom the Font Software is furnished to do so, subject to the\nfollowing conditions:\n\nThe above copyright and trademark notices and this permission notice shall\nbe included in all copies of one or more of the Font Software typefaces.\n\nThe Font Software may be modified, altered, or added to, and in particular\nthe designs of glyphs or characters in the Fonts may be modified and\nadditional glyphs or characters may be added to the Fonts, only if the fonts\nare renamed to names not containing either the words \"Bitstream\" or the word\n\"Vera\".\n\nThis License becomes null and void to the extent applicable to Fonts or Font\nSoftware that has been modified and is distributed under the \"Bitstream\nVera\" names.\n\nThe Font Software may be sold as part of a larger software package but no\ncopy of one or more of the Font Software typefaces may be sold by itself.\n\nTHE FONT SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS\nOR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF COPYRIGHT, PATENT,\nTRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL BITSTREAM OR THE GNOME\nFOUNDATION BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, INCLUDING\nANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL DAMAGES,\nWHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF\nTHE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM OTHER DEALINGS IN THE\nFONT SOFTWARE.\n\nExcept as contained in this notice, the names of Gnome, the Gnome\nFoundation, and Bitstream Inc., shall not be used in advertising or\notherwise to promote the sale, use or other dealings in this Font Software\nwithout prior written authorization from the Gnome Foundation or Bitstream\nInc., respectively. For further information, contact: fonts at gnome dot\norg. \n\nArev Fonts Copyright\n------------------------------\n\nCopyright (c) 2006 by Tavmjong Bah. All Rights Reserved.\n\nPermission is hereby granted, free of charge, to any person obtaining\na copy of the fonts accompanying this license (\"Fonts\") and\nassociated documentation files (the \"Font Software\"), to reproduce\nand distribute the modifications to the Bitstream Vera Font Software,\nincluding without limitation the rights to use, copy, merge, publish,\ndistribute, and/or sell copies of the Font Software, and to permit\npersons to whom the Font Software is furnished to do so, subject to\nthe following conditions:\n\nThe above copyright and trademark notices and this permission notice\nshall be included in all copies of one or more of the Font Software\ntypefaces.\n\nThe Font Software may be modified, altered, or added to, and in\nparticular the designs of glyphs or characters in the Fonts may be\nmodified and additional glyphs or characters may be added to the\nFonts, only if the fonts are renamed to names not containing either\nthe words \"Tavmjong Bah\" or the word \"Arev\".\n\nThis License becomes null and void to the extent applicable to Fonts\nor Font Software that has been modified and is distributed under the \n\"Tavmjong Bah Arev\" names.\n\nThe Font Software may be sold as part of a larger software package but\nno copy of one or more of the Font Software typefaces may be sold by\nitself.\n\nTHE FONT SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND,\nEXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF\nMERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT\nOF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL\nTAVMJONG BAH BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,\nINCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL\nDAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING\nFROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM\nOTHER DEALINGS IN THE FONT SOFTWARE.\n\nExcept as contained in this notice, the name of Tavmjong Bah shall not\nbe used in advertising or otherwise to promote the sale, use or other\ndealings in this Font Software without prior written authorization\nfrom Tavmjong Bah. For further information, contact: tavmjong @ free\n. fr.\n",glifos:Object.freeze(glifos),larguras:Object.freeze(larguras),tamanhoOriginal:176256,dadosCompactados:"GhUYqG@2-8g[9FNbfnW`]:7Xjdc^uDTgi/s!>-JS!<iRY:b2a2%ap#,%5\"8@kR]0t,(qF:PGVdh78Td.U&h$`+s`BLSCn>Sr-?'G]D%qE_2#?YF69\"a5&WSspA99VLrb-sA;Y'NijkA7VDc.Ud^XA.g8e4gqbF1^I6<sonb%`R*c'<*9CkMh<idT]@i6=YGk%3IXaBCuZ\\G8-[ILq?qbH[<J'Jo12\\FetkI^G9UNbk06biD\\.!QoLn*<'pXU#g^g6egB3r3M-RJl\"[;LcV-U6&@0J$4@j@@:ZA?YS:CphoL!qWNm,]i4;d:D6;K`<5u0:9V3U>S3RHI+2O(/smH#<o?'ZUZ__s]JXG1I&!b+N3@g(?Q\\(4[pf7RNa'\"8\\GV?CUGC(5Go$6P7u)mZHb[r]me0Qa8/_SUft#>C_qqE'6p36==FWa$d!hBW%DUn4#intiOPiar<O?ShDm`pE9)4*+N?nLNGQ2JhdGA]ao)?3s^;SI93#>q]=9d59i*XA@=t#NpO2!;\\1FsR%f,suhqhcn=##3-:D+V^12Hk^Y,l:2_Ukk.D:Gs#]84c^F@)t$'bJ0h]aan#+<6gK/,g#hO9f0P%jk-OMc_Zhh,3&N#+3fQm28$c.j7u\\V^(beQ1O+?a`^sdaHlF)+GL/t$TCNFaBo)U\"9p1\\'-kE3W?lauN$MQ3Js%;N:V5(^L'k0W2PQb:qEe3=;3ZuGa\"uZLgJ4\\s/$EOqO<'kIl$Qs&I17E%%GWMPZdP/'5>#.1&0;T=s'#)P26@)(n,$/K5lbd`@-Mit#D+he-@TTU@j-gKiak&'2/!m22N+odj/X3O4'X!^pI7;4$er9=45!N&35d#M1-B6!NHfPSRJp)rT6:7QT'JDX#%b`-bVF+8AMG*LYf4VuMg*<cDhs:78LjluG^=T*q4Gk':hDTX$pmOWWd5D`3jWs,gpbS'?R4MN#QTFm!B8b[RkQQ&BIB]kUJ1lo#K)&9bq7V\\J_7d@5HfostiYkUi?9fU#fJ#G&:%0h.KC;[I4p0-/iV>iq6Su]?52\\V/kP[UFnem-6KH@,pH>!YeJM&dd.eI5ReAFMTK*A!ocui1h65T3Z(s`W)_#&V5i=aiQQQE..3]IWKkG%nj\\?#5if#*]up%pn[(:pFOTaP/XU4o\\[m[n;=]5A#Vdcr^tSa5hS)\\MdInmAlCT&%`kk8(M/3%DX$F@M`oUVQI1aB8qS3SNB[r=?7on@\\fajQ_0pH^'FBr_V5qHplVdmO,5=*Q-]]>jZX\\+t1%:mmB/;j0g4)kYZ<pA?/J&1Cl^Zea7=sPH?R/L)K\"p-[\\bcJ\\.KNn@S0_pr:(V_InS[4PB!X,P:]eCk]Xi4st/_h]onfIIE$DmGAMueVZeAlk+\\/*q@GZaFcZ+FU]@lEut&&D%$31!ni@P59VX3\"m9MK-KmL<RuE(PL_8fl?SO'\\l$CtkhT]Lmn>emP$usM9V4eq&a*8g;Mr68F(q1[NnY+e,=>glKV!EJ2T`+$4K`Wb\";88g,(oKV.V09uno`#r;IKc4DPd<1-!O'SFBE5aWdGo:\\lD]:-`I5fXm\"^o/>KB>\"8LH''FMaPC-VPtNHTV0%\"l.jg\\1rq;(iWdJ%?B4-U;qf((#N$F^jfEU\\j&=9D^+$DT7>92>]s@llUcF:Z9aLg_U]f5ZhlbXa:H0o3C:4:-g*d#dUU1YIfG)96H5\"Pj\"P^UcsHam3jS#F@s7jIbYQm#,1CSC2RRT&H)YfnSF4baaq4@eg.L0aZ(?I:]?7S1hYClSW?.]qr%']>g_e1ILk%7lU)\\5V@F$:q]c$bVolX[qjNgeSSl0\"SAusaekC?(nlg[Ac](M1[B#s4nkPrJJ(:bM]E6%'5qDt8_SjL>WHO=<r@pBRjl8W_fq5>n!SNnXi9OjkR)U@NmE2)n\\6tJl>T\"mia=u]?9l[tE9XCW.f;SNHLFl<^&-r3+[D%bhIZ(:_P7(to:C(.@bOUFVW<+_:fj?hs7`D-#3`UCH.`GKa,`Gb%)MQ?$JMG)BQUf>ne+sp@506AB0,WHQg,&C-3X/nHP+$IrDO/P?dcCegD$b[TIh4`_]Iu7L1a.el%@jd_Ff+]=T#'i)fLhfU:*<_uH3et3upRp+fo:\"NS(O`+B/*(l!'Xa&nctdsbZd_IjAVGFO']7C40j@L%FO='pl3EP\"A/*YgB@)NO\\o7P#Z1$]*7J)bS^Z)8,h9S3YZq\">7k6Wt<bTU^Vra(9lI6IWp;G1]%U<lHK.*.6\"<BK8r4DG[krA2ti4DZZXU3&72f28k)M_\"1[C<LJP&\"',tmaCJrbid.A8+[]c`+2^Y$I4iL!krlXN6Q\\7Y\"R8&i;K[VIM>!/WY\\5AG$mF'SW0h_qC(*'\\s'n(.,>+YlV=.#4:aOB-cRsFV!:Pt3%B\"8)UG+,B<dIhRs:lUOXGh=`L,7k[''--\\3>q])rJV:#LS#WV&6jMo:Z+kj'!pe02:'aSR8%j?/VA>A=X4D6@M9W[?R;7S\\Vs^)aBBAPhN,aZq]A!B2^sslJ0Ju?`uE'`)rrsQ(b_%LN3hEBoc[,qJE%+eIK)9k\"1>W7,Is6hQ!ZXTUU0\\^UPZNK\"KmQX2g;keCK_30cHe4H1uW</Rn^7HETnK8fEC$AjS*Zq8*8!BgG=f<firkG?oCaR^\"$G=A4KXa2;<J0<8HTf&W(j0V1:uO,j#'D@NG`Obi<-kSgle`0<h<N/_Okjh-j=>#qRNd=\\V70+>W$0)U-\\GPg\\-mrkn(MR]>g_S\"nX&fejTH5#(\"k;r&Le4SRlNFWLUT;\"J8s$?t-#'<!ns17QXg.8SH@Ju&J7]NHBddqS%(lCF)UYUI/'6m>^O0]nXNOkYd>udk\"F=tNR\"aVt`7UCQPnHcQJoN/F8n\\C5T5\"[PT<OTci+0N#>^:'*PAGB;'Wa!\"\\h%ij,<fU_sJdrEIIW=a^no0l,1V@K\"%pn%:\\2\"h$[f;YkK^J(`#%,d>J\"j&MA#3LbcNq.be5%Ad&)6V2&,I8T[*h'(*SAJJoY4&f.<\"5A&*Z7;!bu,q7!1p]@+YuB7\"*Dhl\\S+_-pUH?oc)nmn87,kVB47?n2ou\"%cdHi4*ZLW)m7XoH9=^sX/ms)mD-4QrL]sq]\"ZocmV\\,9\"S-IgHBEEJ<]UG84-A^[j7=52NNZ0CSf`km''lRB_#CDcH]uIBD$FMN0*AB[h18=AA\"$7$p(n/BqXXiKLZe<CSU9i\"5C1%aI:>pl^\\VU(D6[-(QhC$/3Q-6e>\\f(\"G85Q7U]FE5IT>81qbo@.r6)SU*8I9cC.ijff0m;$c3C9N5.LVQg:BNWTI4,Gld9[Ylbn3Z&7>^676Qlq^#N;'_qhHl4,\\>'ik\">@[/iL9^\\.$XelTE^`:\\o[7Qf(UIPlZt^m6J;2t$QcJG-df5UK;9XEa@g=!\"JJi8Jm\"J)mAR1s.uEW%-EIs*_TWpN:AApUTd\\r999PWlip\\ra'[?CP_Gmd'e,*&)hp6]A@aj$P1\"5I!i(Ef.4jac(X<\"J&I*jfKj(t^.6A2*q2/iT=51V#O#XIc\\arfXa8E9!@=9<X.C!hk=bnm-J\"q?&o.Mi;Z[Oa.^=maX80O@(2TpDgBI*%D:F(>Vu\\^$g-huH@`GE5XrFO@dW\"5cpuiB`.fidB$V8\"=>-q;\\oi9O\"!c.G7(o#?K\\GkC%=9#e=dfguDB>Br8K/'\":f2Z6QUP/bs-h`Z%C&UWK<.=iE$2dlrSULVFgt/U8#HI(L+(IG#`X^`\"5DIq$.O!DciQ:Ec^q[qm*K1cLk<?[pN-,C&V,&QaCer)VfXME[/YGWk=l4^\"oXB1;Im@7?/lQ,..f=\\Q!ZP3`*L>Qh:uMB%(9TjkrOe8;0%Nou\"l90AT2pDio\"M`L.+_q_iAWXQDZu1hRe+j@O05N/X]:39\\_='UBp1aCfnpCYU]C3AqZM8:'Gpc9]4`]Z$WK;sFe&KRr?q,Gs8U^?,Tl\"a)s.&_b(V5)rL[?pmm'#4f]S5o:s&6X8,[PC%B-ShLFrEH$$Q0GAJCsC_qj]E5$+<l<:1Ln\\oS4t.qTS+qck8DfM,?=-2%\\`d-a;;7JiJla'C*#MY7:J*GX@#as]1*N<O3Y!+q(o=S2d)W,eM=S4h`F(fjLuEeDp^Dps$U+12$hc]p2lWjl,MO,i2&p`j*Q+cVQoragC+PB\\Gi9+grpdb@ZH5*A_\"1\\kk$>)A(Q'(KkXnq[f$p-e8N<Y7,2c9'=dU-cN1U-,$ha7+<\"mp3Xc+uA5\\Lq++C&Od</,Nm(.X'`irMM'W#D3ssI<iE^8'jMi$IIQngYJ57/i:[*$EkZnh9#)2!-f8&)gRhaU<KXi1W-3ir5`0hN]ti<p>JqoF,O<j.ibO4l&5b]l\"WjE`MCL)R]?.l]pAuY:JB&K7jHumHs*\"!KS_>`mG)IasJ$+KPeE>7`i**$rpaEl819Njn6GFlp/PopGht(Oc&UamPbd>WRC,48hY=T`aOsW4?*bbJc&-\"_Ghb3$[jmkW!q&^NiX7>(Wphuc%f3DW#_ge*MN:MnHn)X&o\\\\-ues7nkY8`R:Kn/n.kRi;;MOahkUPOa,S^O_D(3q;Ofig&j(q6bHr<TDtNr(815eq\\a=b:dZ/P(S6ISmU9r^XDl\\FMBN$T0Lq\"3Bs+-CW24H#Zcg?r^AM*X7=LnrgCbjebGP;Iem$2Ea%M$_YD5@IR<)8VV7;F+oJ8\\5GI\\c)ZNq\"LGXHViu`\"5JB%>!I%SFQC4))5n\"(;im+-F/Y.[Gi`cph:WU/?^G>4<GIMejHm-1V04.Yqt0mnbr5KMr?)Ll,S\"WH:$nSRN<X!cfq?Au09S\\LN[:u7,hq$t+VMr&iRDpnDMNGm2=H3[fTn[3-pQ*lHrN@/)(cL]C/0:/ljprX=PAYmCJ=S_N!J]dP*^20cC=Vf)Fg@u::?``cd\\K8m;NTYWW*'BILb82f#<#/Nt$U\"7_qg@8U]uiHscctmWbh^J*:6`*BND[!.nnb6%D@E/4n_(86.^LurX\"L\"N0kW\\fB2#c_1OSt>$dZ\\DXE6W89MLH(;sjK'NDGsY=/KYYZCOe>pdC*;d($FAmIB5%[l$?u4<Kp8a*./V`l@L&)BZ*O;4`02Q&dWji>R434s+s?&&$;Eguk(D+0=uk2?%nIInesUm*1e]SbPI0%iEXij%G-Hqe8/uj*`fA8)q:Pn?i)*Q^.<ppraTEU%.R,bY%X,]UP>(j;4c-PfUIO]F/?>d[YOTjdhc5knLopqX=u3]TisF:UT]c)K5AE9kgNq(N$ge`a?NP(Gt\"2H(37%Rm/\"[Tfd8RXZ^nZNOR-ncfO^5)LkefUHEmq2rDfNH%A%7hFus*5NP_5p>JfDGUZEKGY1mF-,j$G`LD2C-5pg(nO<t9PXbCm_Zi#qTau('Cf),'Gd<%T&*$5&4L(JH8^quJ$VuSf-j^qWhSSU00e%6^]T.j#:?8ft`[J7CH-I6;V.L.>iS`8H@[-0(n@0;V)e2`S]m,Ki7r(4Zj41ee,ijo+n;)0-I\\2B]KWoP>lG5j'@#2gTn+3474:kj$2'.k)rP=`5`r5Cg?Qf*n\\<\"YC2=<^7LW8_Ce_ZhN`cJ>*m\\t1:X.SCFE@Z?>rO>;VAfE[Cgk]i;N>m8TRa,L\"P[OU,**9\\*W+Ao'3h4k_Bq,pCoVln6XoBLBd/VRq$Y@FZ7&TPK&EVA][K58@O=H\"C8fm\\K;e\\4o*+l,$%&j`>D4jcV7aEVH`Ug?QCI:\\'MAdB*o3Kq8G$p9Kb_J&6W%uK^j;i82\\OaF`T:q#10_pZt-4aTXI#ZQSf`3kk7jSD2TPuAi=(iH<iO=%Eh^>mp4m<;<_t3,>b_#C!F(E`\\)N2#uYe`.^)CosKQ/g\")>)L(IEW6GOabm@74_tIrVo;o,>16)e*cdgG5A:Jn/58C`:6IB:ro4j]%%^fu_dlZj1G``C/R63Y0ioIqhb[WL3NrH7V$WO\"1TaT6<$+IAAeBu=@#%mA\\q'@MR(pLnn4RSt*$oNd>>qtg!M2d6(ji6,7a5>9+hRM2<fAYjPg`_uh3-4qI5(@l+VEkl+a&H+)70nkWS/In;`9oe^e2T%:c`*\",KJhiN*mJ5WJLiNA/^+s@qcks;B;?%fbd;I=)Fo6M'nY5=!;WCRj7l'B6XfaJc59_E/h/WErSu\\o[^Q\"[K^OFMb\"=$;VqL-@)eK4Ai;OIAca%V[u!em5VM%FOh!W;j[CA/IGbTt`tflF8OQlsi\"D/h)c/k3:B<WZrZH6o7caLVeoQqoG7Thn+<l:d_uFT31/S$d_1;,FJI0+_i-V2+N#190.&8^s$>RQ\\pPHbI&qtghdL%j@jO:mfU2$`cU0e*]U6q!<VMthbQFL#scc,8V:d\\9=>W!XRNI+&Nh^,9;\"5n7f\\O:RH!^7p1)[\\,?MU)>HJ&2oX!E$NF7#?m(n<DFSW'9?;%K^U_!Tn3?SYukm.L!,R@%C(ZSu5FU4q7L[A\\-g<GNW\\7B>@U?`C/%Hrd>PtIdT4hN2RKRDY5qcCWtNOmIS^nD=CdLoR!8a!8Y#!!rPX^ij6F+U3=mR]@\"D_UA!NKI1]?A1ggE9C,QfIGPDrh1EAW07KD#mE?S2W@\\V/;!H?[/cZfARW/CaK#,(!/r;c?6\"b!u!T\"78NY#n?KZN)t1W=Apb]1!<S8)#&4]$CH)Vu&,84Uf+GU6c5gnF89DIO+soJ$4e5d'\"7Wl%NbrXTeD\"hZ2Tq<BgI=^R>K<L\"Sosi4h53m>Z8]SdN+@TRS%gn%0;o$p]iei%D\\IcjYGQon+jhK>$u*\"dfdmQL>&_lj#W;#M[D:<]Zuk!)><m7g@P/!Ice3gDNM3>6)\\0^B9#cqEq._^uYR[H9a\"=<<.2(+<)^/^';`:#)3/_\\Uh!FJ^EFBbWRWjJ;sh#08\"!@gPK6P%\\s3RgM9pGCF9/Xd-I(ZFkH3LYk-K*6a(!\\oK(S$3pc/Aq!B$1r^KuI9qjRn!lG'.n0WPD9oT*!GT7.K#(rPan@?B>d7eMI\\H%.2R?/`d##YJD4p:jGUb`!RLE[cJKc^hZ57E7kL-]Ii?sCP,Mo.7:E\";r_1V>0`$,G8L6dNY7\"O7\"7B*:17!DZ.8dh1C:q\"b9[GQ`+P!kp_tI#`m[N*Jh/$MH@b*0,VXMuk)r?sf[:?_cQjUN(3/A/l$r7t[G].fo,n)E`r_%qEDm(p&,oimX8,^hdC!!85@W[^\"I`NWloPTW<)%Qgr-Sj2(cM=P):dM'bK+',q\"W\"&)LS^s-CC!3p;H@c.sAqp'S`WQt\\!O%r&Ya[2Mf%[goo2_uc^G]kEMAJX:LCreF<]<sZ'YBLRghSjfISNo+62D>qj4W!kTFWm37!'ME//3kamLp\\d%4O-5Db)HKGj!*.T,1u?.XEu\\_=M0Q*$#F/Z@`:+D\\,75n$Ma<ebe\"3tbsP0-%Ja%WLGe\">%:iV\"mqWN]efo\"67D)t$3WS&A#Q%h_26VX\\YJV@G0ZSL`YoYW44nr7m>?Ln@J:?gXZh9\\u4^uJ:XEanqB`mAVL,T,-i<JLb\"8LSh!^Mdu!')rh_i<UToX>F;A7JsH3Gp(m[.-;R9j#;FjL<B,!9eed\\BVJ_LaDl$X*iQ\"r]gHUaiF8LpAp@7++E`$A9nc4IkMDLF'ISS>Hl[1d/=aDILH!i6/O9X]+ob'676!bGAA.j%tL1S'ft0>%j9G@KthO(NG'9j`3sC\\@dLO`!.8D5A7-j:(q'm&\\a::8]A!gffae&<%Xi0^!PknI6O2A>bO*Aj\"gF,@0*0#-pQL.#7\"qk=&&@K@`8D.\\cd\"eK*e<Q<OdC7.(3dWVG,\"G#`58($cT?WrY+>aZ]*j%2U$jW/atE0h\"?dHMq]bh2DT'@Sa?t;i\",Q.;&9IPR*W*\\;I`Qa65(!A+j!2KpO'k0W_9kR$cloLX&G5uW@`Mmr!.-h[3->r7Igg>W(ukQMjQ#:)Rno^+:S<UZeVR&\\hFZAG8W7]t2LPr'T0h<mNL4i,r14+jB@-BOjLe:9s&6#d;qTE/Gj_n<7%Y]YHk%+l*-Ug33'-@75keorT!PYdZh&\\L!9?A&=RZLTp]>X779]ckqur\\h!rDlt14=_@<K)O((d;8bQsU9Z/4L%$#+*<eZ5@X!6Pm_/Vmq?B*99'arL?6V4pPFWpGq^`d<YNQH2-]NaF4/<0#2oh@*B\"7lPHef$aA(f)!aiIa-X$,0;8-DTU2jDCVBi\\(LaK`Oio@$#%'bN\\qjU5&NTN\"'7d>?+bj9WNEladh]QN[MfHH7pK%n6^-f\"!%NKs'S%T0D\\;FJ`)V/j:[G!Lf1=m*?Y=$SSYhSUYGJ8jir;a!M5`EF6H%(FKreR(c$an\\?`8+Xr[r-cS>8ZZAf(0Q&mq;.e1\\C5oI(]Zs?3:#8%K!kl4F7;fq\\Sa)MU/-'o2>5X($kc4f73)dTU,?n1>IRJrrHF'!C$L9rVm29q[5T4&%pd%5CX1d\\e!]2%h9[(cTcs;PX2`5`/o#@V&XN@K?nR#YJCE\"e1TG`!-(7kSP_,!R/V:R0Gi@E*!Eu\"`^UT)E)-fDNWSBpmt!]ZE<TH>9Weh\\FpDt)\\3We[!SRT&JZjp0G$kKXQ'btp0k4:XJsZlC9V2nQ`rjS:p;!`E3WS3.Nr\\@!=jZ&@#(h@K^_pT&EPQs2Si36&J2MSZ->$0Wb[K7$bW^WG\"8<h<!'K<:L7%]a@Qs5^A]/s8\"\"/p#`<+eMq.'<`mfRY:\"p1QN4TOOKGTSn5/C5I=:P$!2\"a(#'D@ec6mKhSo(:'<0.+T11'QBIBf\\8YDZ1')*)k[Ei#T,o[_Ah,u/@#9V^*<FScq!0[`2Z*6eV]/OFTH@mM]N(-,8Pp>`hW^`;61k4&W=7nXSU+*0sMW%Lt,`35e^F[ZIWDk!W]cH#65&1GcL]uYrZe9X,F7B;h7UBElDPFG`7ab%MDBjeUrnI@GF6Q!*psq!4%G-@?'qm\"41'HIDh;BUL`\"GK2)D_V]g;\"fF?J)X:a%:BJm'7ome\"^rL-i=8>%'/!Phr7)Zl3(fMTfW`1A^bi8Z9-rH&DIF#=&\\c-?rC*[^RhD!IE!!U-1:3,^u%Qp^5n)?=;p(-6g9*jHKbXVT:PF27iuh\\(+^EWAp,X;1)s<<R95=R4k$4ced\\6j*)_kbJ[_B`kMF^fk)i\"5$>L/N@PS]sYOKm)<pO+gH4@!8MM%$TJW(XS1\"Zqe#o];>V42o[4fSeG^'\\rnBX[QARl*=Do\\cV1S;<fQV'GYR&#aW?2.J!l#<4!$-/P#'pC8f3o;B0g!2%4(->DYjW([[Ni<L(^7^h4$m9pqZF'RNo7Y3GJlPm!hKR'1S%pcSM=1.:Pj4FI_0!i?/QB%SH*2K$#Ad[0tK_r4WFI]^rrtH=2<K>qZ1ZnZPQG)XOg[lT>Y%V$d8[<&PE5XBojVMHK^?;]jY,n^hk1WXtO>Mq]#STmgD5@3ul&kl+R.FXWM@7\"1FE`1%6]urm3r\\f[0\\<2?7M3E1>KFn2^jG%YDA&H4N:=Gn%'o\"s81$lU-J@DrCU6(^oSY]a6cGo)c25n?p(?!5t\\LYjY9Xa[DZ?`426)PtZ.b$-n;KrXH\\k6Xg&JkE+j-n2:E\\*Wf)lbQHDtYeqX2_2sQTF??:gfMF4$CEAoI5gH&V!Ji6n_9Ys1fhfVdTs2pQ(jd+Zgfmn0>C\"/A6dNY_&f]d9^b8/DN`\"0^W)!EWD[buL%-$PSf\\ngbhK\\NK*rNd4ot69o1]a+?K`=c\"T2.R=Cf3t-HCPDX-\\J$?OS^'NgJmBH)WLb'!W_7m@D,f>\".2.X*).MFC^06P#.U3)]:LGPn;3QpGp_[G\"[1*sbao7cRf*;<(d&'\"Sc_15L#6Dc<m?=-c@q8'`VB%tbB\\>]*di>V@b\\OW`9+thk-$/@!$!P?>qZ3P$PD]Fi2\\k?7h5GP(I\",mr_TAr72U(XiohTU^BcSHJit[=95H?TZl&?dL4:jGSluQY/OB;:JiKt;gan-g01FZ\"$@?%_>q^gOQQ_qO6QTEkpokaD/dI`ds!G/UCL.$+=94toX:%](?k9<2b>lp,.eqaJoZMk-k97S%+cbX\"moG(ueZe#_i,0!OH4BMN#-iM,ip0dl]+.$2%_Slq]I8urHJ$Ad`/+r5^B$CK!)>Hs(MnbAD#BFJ-H+5)Lp<E\\Il9YQRiu-&ps$kWq;CkXQGg3SB5KpcgO^EO\"^Gnu%^s5-[R&be(je@@CjumZr7_]'.Y'&RYdji-GosVI+#3fo21YH3/da=/+h0+o$G].rJ;bScSp,^k*T1B3@f(pZ!8Q<845GbK^%40l]:c?5Laft*gb-O$,/f?_fNf)2[2V,K&+mRPoC%>!m\"\\gN_>qNA\"0hS'i;N^s^]DB.\"6bB+R=,58r!9ksa8srd6.k]NfZGB$r\"-C;(jYc6/&VoBh].B@8&4\"Zb^Bn84GN1BOg@9gH9QoISNrc1!T-\"jlR*h88_DK`kkl^mm3H0)a`!$,Jj#WUI@U.cfP.GcFADo.T>>s*eEg,tj>6S\\BCLW$TVp+uO$6&T3r987IV4dq^H`7t\"l`Q;m&h3):lMYUpTek%m6'Zso,-dU@f?PlZjX,:0B)q<5u1i2/q8SFE\"OtDfAPq0psdpBe(9EQQf&[H?sf6t:L$Bd%H>tud*FYTJT$[s^VuSt_VVH20<Us[q@:/dLKJX5hlj`r^`KYq<j0?:Y@7?ELlp<)_faIIf24J4#N%IJO5CHop&jm&&#`WKU@.jiFhfT]ePFQX:U$I`i%%$=!:[mu1$?mB4(@m/Y`0:6WKO+YqNmlS.D^=JUZT/thJ^=\"DM.OB\\9A09p'^fY(YIIqa>]sRU_N?r'RB+J`/n=<O+,']?]j)m73;76])3$2nJgQb%5kriR/cnM!-J'!A@d]lhF6eC$a/p7hu>s%q?(a:%rh+FFS$sQn0d;nF#/?VpK%P!J%Q$BhF!7s)u]ekh>@^dq&=J+IJDrQkjJQEquCa5_+F^5P_&E]`.N*[T]ND)%6g]K^@hSX3*u\\m/,gZJVNA_YJILH:8Q#VO#CHqb,DjT//?fu<8<URbDZJ[XKUQ%A[Z[Ej!jdDa8M[XRp60\"q\"&a[Z5T*.jqS8$)42=&</!A+_5WmC3(^S=gecA9kHR)b`]O`Rs$91P=[5O*NN!0sugOYR(%jZE'!9im6\"WRaG-HWS;0Fmj\\\\4)RI\"i(s]m=<$g4J38$fNrbnZM=P2J8W.n?kKUN^fkT:h&ZZ?!&19u/atb#fc8B>jE:q4<WJN5nI%qF+TQ'Ec3/.gE9_k,,Tf5Nh\"_?Y+GUL&nG/(i?S_\\RI!Yi,J:-9;J3!P3DSKMn>QF?j6$N=TMa,eXT+)bBcn?LRJ1^qi!2kATOoghtQ[hX-`XKK[P`lf7FU,;Z`W4@q&EF735VhgY0EZhXK>DI3F;<4D(^`Mu+lAIt$GJi2!RlQ^^lKap<<oc-Yiu/='FrF+_0>ZDi(K4W;ul6@kQ=K]Q31Ir^QT?<4,h,LOj=)r58&:&KFT1j!:XeMjJs$sZii:N'K(iFkXY]\"Lq-5XCb5X1'FXepL\"pZB!8'paelNm`eUS&c0P=,4Gg0]\\C-e2olN/@Xe\\Sp[(J1Wb1#k!<4R=?p^/5F8lh(H9?6[sb\\-t>l;GpQrH;0\"9-@q4'peDIs9DXXDqTr`#N)Lhl=WcZLgAol81@-7]+Fnp_YjVcd8SSCB)fHq\"8R%@H\"p$YS9(;qR!G75hRqh_0ZM:teEh57Y.,!irTIKFWa_4Kf]T^RJZ53j!S\\&>%>]HuFpQUiZ`n7Z:h^CRW^ikke_NJZm4_'Y&U[1Qq*lV:QWDf^Bf(a!KEkZpW[Z'msfLL5$FA&7A5g>j+$@>:?8Oci[8WdPYR)%,FK`^_g04PbhbYiVpU`S4W@^6.!oL^et9rY!H;l2\"ioT@8BPM)_tOT6>j01G&6T(>i3!R.p68G-$o@&@m8F4L`-:mOBW2(=(t;O5),Q`iP7/0m3rhp9opgL7R:H<<n]b296&R01qE>M3_?+^W=%Pa&HfnaDUYP/P9AVqo3@P/V2+n<&@i5n9N+,O<GqGpMR8hFTiX2c</1[uTN?*O<HR9kP6j@K;<-R+IrfdT1R&:M\\,XjRq+Woj9jI43Gu4CBrM-$pIZAjB5Z)[S#l!<%D4JojK?SQEYO*fd[8kY8,6!W'1neeL@*`41eIUbSG7>MleU7/ETbE(*^`LL_#ede;/&2D7<M$#M5(9<E%.57Im)5VbU1W;*d#:B%X'E9P&rXa67.G1Xl\\N5iL70-I*%)7Lqp^&;i.J9e/O80,.N^'O0ae?RYEl25?73kl7f88st1Oh&@ZW$;->K]2=`9`-01Ea6mVWDesXm\"-!t#kg[jbPA_CVT\"\"+dN?:(LmI&M,'T\\659D7uK\\&ZK8f5K\"i3QW(EHu[R%#K<VGDHBhF+5Ce]+Lus&Zm2+Nr*iLBftlR9q\"f)YcY]46D1C[DL$KQ'h\\n<3l@_`=[:30,W`*Pco,5P3M;FE-G+[sD5K_s$gM>B*[4Y<<Q>\\tRKp$/La.R<Ue';arm;M^^2?;/6WOQiETp1^or$dN_.#DOq)ao%l`5]`A`C7g)VtnoJq/tj'b`>ff>N`pcAlk%b=$J;m36&m\"Hp(1F?BH;:4G,f0l<3DaQkOr>ZCh[,pkXD^`BPD)H1_<:7nW38f^AZ_8+6X3Ze\\0bRrUm2@_:Zp9Xu_TP,\\fmOqIp!EJ]:4W+ppcWn1aD=Hn#pHck$.qY#?:9AdHh<pnYQ,&bfaZ:/'rp3Go!^?N::?<N?%n<NnEY$/5[O#1e64-O`+-;VaOE-^p/9:,A?]-R'pRJb@IL$q^XSacCBWlLsLqnKkPDpMuSe>.ufM?]5;PebR(F$5ngFdh,p[nJS^*\"KSp)OZ!OHjrb,:4qs[`n@`GYY^d#U9LlKLi=dub\\m,4_r#]hO58Q,0M8@emd4kWR)I*h9+(1-*?T:/\\\\hn9.[e2!F^IqPHCUE;:b*o2@J%3_fq.'_\\e\\'TeTLZ,H%tk#NjqVU],08I&T\"L\\.t\\k6/$U+90ag&WVC;B;fSr+F!4fOJ_E.Y7Ih-g*>UK8KoCt3'5O;HVH$H`D[6h&b`d0ZR%2Pe/WC@/IY]._A;Nkk$=@X%)mq?.o7GV)WEu.?-TH<(J'DdKDV.I#u/WgedF\"@]HF8U'Y/ZBD$ZC%^_]/@l;4[9?4\"^1u0JbBYI&7<3!nAI;D@l6qWNgef^IB*1a-T3j4G;T#2QIs4,f&m4oQ@\\E:]<WKTmaa\"NmbY.#^R@.'3maIa31Pu:Nj171\"`0<cUF\\>T2m+ng2(c-c[E_Lj9.WVMglm%>eSRnf)/ITl@?N)X=B(dt@j9ls\\o/oAlAcaY>93V.jY#`e?JY+`2O9UcD6E<3%d;%4bH_B.R.@<Ol*P.2M;K(k>2SG<Pq<28C!*23XR8\"Hj(;%8]DQ\"0;a]Hi[(!I/$bF*k]YBt][;WDA.;Or58+2D?2n3')p5^CdYebXCB]q:ZGA*-jEeF93EeBr$8rsiOS4]fEVIV/tPrqLcZN;n6.ii$9!pqp\\XQgo=N9I)jVF@'t#3$,X]Zm%Vb@4#$BQcg*0E&55D`8;%lls9^U_9%Eq>*)KULL(\\qMp<YfP-PI9[1c*=h%\"Fr1H3$o;:+2qk)QHn#il>fM0gUbVrXr0,uuOb\\(<oEQI!+_L*eV+-#TWjQH%*OUP(r*6IlMFVlk]2fIuG.B9.29=aVaf&Z#_g!Q9JfuFs&.B*b@%0*Y44(iE\"LP99>aWMgDng01L]#;fTk;eK%1H2:VcF?8+?F%Q2j.SMMk>H1C?3^?#TI`VqLO=ED\";gPjJLQI\"#*^QV0ej+P,juS!=BiZ=2phteC'@=6Ir.ajQ9(8,b#^bjgujof`C?KbF84e0Vq>Z7lP*BCO\\!$Ya9\\D8:-4lrEW]Ag?^^i:Wisfb]3L'n.WWHfZptar*ViRnmGpf\"h^6l&0A]Z7/CdVYo&>&e+^_7%0iqC8fO<2>S-,<_^65@l>\\8O$TRsUnVd8XH9_(W4/M19fWM?mj434X9VK?uMRNP=Up\"4K:E_0jggFeE`kJ/u&:7$RU^R(g*K1;2`fJZESY.JA),Y!QSM1t4^7pRSsehlo,f8A]gTl,s7S3@Y*&@$gHn`J7LfHtdV4T:/>:RL/%OW./#1?Oq\\K-gMVSIB(0>aMcIdu;a[c#Z^QFe3)dJ18DeN/.04#@RD?_Q%O1m#]#_8TpRJ.1u60'UM@6)o3chY;C%jMA>o)`JOoEV#BuEJbBm9.B2#=m5/bdo-Ua=/1F@6VG5OFZsdb\\)pQAVCsqPtOk^&E^quYVc$>m3jXHB%P\\2b+X!&mVR)O6om0$*B6-0]T+c1D9cKX=SX;tX&99sl^N3k+W0hF^$)J]G-l$&;u.9i,l%r5J#qYp;<%$6D#g-FR->3UtR$ju+t+a2Lp>uB\\F[ak)**dKs@ABL+WL,<9Jn[EKq<;=!Wr7oVh40]F$B?YEC#7p+A;I<-5ZBa1G+N1.4@HL8M,'R%u)TKj.PS(`7JHhP'5WM@F<^PZ;&aJkY@DQl99VuNTPCk1e:Cc&GRtC$`J2%TZ\\H+S;b7)<K6ZN8s4B[mkfS7_6%[FF*Mb1Thgc4]Oi_a42Fo.<s4SNlhFuMWMIjCN8jGcUSO3DJ?m-/hQ5CWOQqTMbF)h2$$FUs,seLAsMQ[HKkdnJ`L,/!Mp4n;8Se<%>!\"]=m@ftM6;pk<r+pB_7bNNe+UT5]ut6]g6X\\Pdm?/jBV,jRCbqXlK\\d/t8HY>kJkaTIE%*GBiS4oLKi3?'J-*A2V'3En(Fm;9A5:<Q4\"Ck,m/tf7*(/Hr0!%hDfJ%p\\J_gF&oGLh!)W$@4/Yd^o[\"qR.)>A^\\KH.k&A#Ph!B6*2N5j\"2E!U>7mt;K_K#%\\Wmd[&FYG6NnSXLGP^.3YinU:hEJktN4,6BSnU;rU29Jr_g0-O=<^Kh1f=;Ru,!A<N&5h\\#`HVHq4WuXcdm>pk20GgJ1m2I6_2m-@=B:>=@-q'CCO;,F/;\"CEA,'$c+`\\GmnKba!KSToO<D?q+Z?H6FM=OtF9\\FQ;VCZGFQH.D`lS7P5S;rki;D2[I*+Z9LZ\\8VF)1;!k1H_HqRcH3XYV+-aKUI)k2EtrDXc-7[MlfUkYR+rnL29BJ#ko)5$ghUt>fmY0a\"Abf?W?HSBa)ZSL'O%-ea?K85)\\\";Bts:$4J9a2f=%85\\[B??cH>s1D8)@'G3>c1[6GiZ:=W\"i\\U=4uB^Ebg)lq<8UId:bF%1MWj>\"nOH%'L7Lu3M_SomN1Gp0M(XOTufJRRCY4>K#Y#2o_DF@-Qm2p-##Z6#pi.6>Gn88%]8q35nlL\"qAj;GV+FW`5B[ci4W]'I5.p\"Ja%+5AAsG<NDu!bg^f=gJ<^?RMNV\\Ppoo$26C,q_bsWVgL\\%^Si*SCmTmM<O#4Er3`c,PqrOZGg+P\\jT`([AV`npFR/V]&j8i)68q!62MI#3S\\''RC$Ilm,c4J<%\"1Df3oFr5DO,tmadqq<-QQd4_a8ct.)`I!LFEE_6b(Gqu8o(7f0;&Bs!+URd=;6\\K`\"//@.qVt1P&e;&rCKU5K_ehZGF$Nl'_Y\\U3b&6,D4I%2<[Z3J05Pgeg4THAFNkBSkR]B\\+udBJ=(F#Y9do@hPj#JT3i`1]0g)gX_-U8CM$TmRC/hTS>k.N5A/E[q\\a.knS\\&=D[XRe[MJo\\3o-V^hX8V_C?eSlQ>0iZnH,5*S;s$YAQY'e\\>rF9MC\"J0XM'%-Eq$.Q@,H;d-^A-`L(UK1-hJZ,[r\"e3?hrQBp'VLpgPT`/N9r#Kdo6NEXB)%)Cg#i+TN\\Q3?7!aVc[;$j+]!Yr=Q0IK;m>jkLnN.BYER;P[K-:Ie57TafDTI%gF51eTQqKg&YT;Tgg6%P'-;lF]<D!E%Y-qX8!fWpHiToB8&\")`&[L.3FII6p?bLt?^6OJU*0G!=0q?lijq$6&[B<kOkb@/hn8i)&iV+BO\"jXC']+iNWE:6@IXO6_Q9!Ce#CN^T!\\m^f^7L^Bos`?M5';49He&/Bs![#&7^hP_;#/*/4e!F$4k\"_%bD5(m6YgaEj3f\\89B??6g=WWN?g?`^=k/lF@a&lt[RMp@d>E\\;D[?N#dO@Z%24E`HhVa:]_ODc/M4Qpf>B'TBRJd8`?>G9lbH8%T/69/]AU/=@rR*o)s=pGGD!V:n%K_+o/s\"$6lF0![=q&msZG_#lQU\\m0sm1.;KZN[3ntO1Y6#IkN:7)!8QPf5)q]Ir+*2S[Hu/KM%.QbHZ\"iN`nqYY,IN%R]?d18k%UT2B#OD)P\\5S4cc`#]jqq<=Lr]3'5Q34PZ;&$;iBP+`U@?3(g92C$Xf#8p=R\\o.ltnMb2uN=R=(lW:UfH\\c\\!]7K02hbC^sqr+[L,S'MG\\shD$42=@LU0f(1*N_%PS[`5YQU&+9@ph7[;[K1hrMh)X1G`]PTbFYr2#-$D+@jE]Ph%4ZD3lH?J.SN?UEUE2Q:-V\\m\"r<L#_*U7!RV0.i:nSq#ueMK1&Btqbq]-m?QfDWs[cgGT(ki5Z[B6<MZT,d'a;I>Z5g2b(BAIZLG>KUq4#$AEMF.dG*hqZe`IZi<KKZssS[mY.Pq!<o1otuB[\\jHq2<Y)2F<rI;6Xd[e4YPlt/[`]u$28mb(A%K,UK$PGLQYrEWAik;d&K(e)-'7G[5sJf):M.6il_XRP@YOT:b)?&\\F@AEX=1dsFna2dQP7c3CKG^St%h-DE/ih$raq>L0/XUPFGl2*W/bE+5I#<\"4IMtVLFRVfIZ=.*`s4q[)kKFr&3a7J8=k8)GQX@GXIsKN0q<OM1#AE9.`a2;Bnc#aO\"u;ecPPuWMA%Zu)nSYIBil#Q[hk%bImQ\\`u)uDsKm:5NR.56,9\\p%ej?`1;\\nbKpaq;hM_D5WUgpg&1F[=,#QAj,1ucosS!9)E>LJ2^g\"0Xu?,.HAITkP+FUD8oAmg6U@RLU#Rjg?5X=V*n2ckd?575'B+WG*N#G3Dj`N]:#/1/tk0X)c26gihFQ?bsl[TeVYM?e1->8#1QEL9o9h-n.F7qi/Me(NiE<g%iaQrb3\\.Dq8*E<3!a3c`OmHLK9suD]$Uf+UtK960VbFaPO-<kV66nhP\\TU3#\"YNA#\\b8#.ZZEF11mfUdR<D1BaN+NrE[C$fL54\"*[U4&mRT(df^GZV?VE,&Fo$C&ZTO=f]3gIjcmHSc:*=PB5]S+CLCqU/;1XsA2WZnFYoNAdE4a(;GmB'Sj;HsT\"GYD`;2@T\"'VS$AO!lLN\\lq=_C7J,a<=L]kTB<GCLEBtLX!Xo=[Xbbf]4/`_D',gdE8J6]RRNBXhOcb[B>%@BT_q=E7/8cEZY!!u1:3qa%iphDiSaShf(_Y'>5ZLoYg-Ylf9J>*IipUf#'m<Dgh+j:ZdlEWL?I<(#8mS+.)Eq>,aRZ>5ct3qKH4C8iP?.m-`Rc&\"k'';0.aZ>*)Y]NDGI>WXd%KU9tm#Mkk7*l<c&87`]?i+Xn4XRC+ntap6Beu45T;Rimt6b.L&&?<NTXd?r8@lZWPiD90\"?gB/<.<1F[krM%jE^*Vpfd0'K#<fqgCI>GoZ8ls_/E/bll7i\"rP%eP9i'0hW\\5eHT]d>&P_d_+5?WlE]-fItP1#S#F$&jan/>_c`A_,3DpIA1<9\\)0=l@AqcW]W'P!qT]=gi,7ep^:`/VO\\b5gIN>&st4@hM>hH7?jp9Z4i>NV8ZcZbEkL!`Uo_s)-$/oO1Ud\"aNkL3AD!#55?%*B<<emnoZ*V3Vpf'P\"Ss05p&TU*u0kWNe72P[KfpK6*!3eb3jo3M,i$Zbn$qZ.G>+!Wjr3<6lk%2p..C<2Oh6%qIEk5l^tF>CEf,<Q3+9[@NIj\\Fr:][RM4]B!G\\6R:1&HfduNNG+3b5a(q0iZ[!M4-ZnXjQEW=#Rqt[^Q=%@pVL>J8e\\9BoNH#9-1t?<BmIW-q86]YoA6'k]d`B?V=Y8*\\Kp3POOAM=EPDZKE4j!AKiP\\=PgQO#.X$QOOj\\ksR>(U/6ctn8^1f/B4D3r1SqE^B@InQMST_7=Jk4D2@>_c;3asogpK4@^dGJ=ouMHh`#+3$XlS_b-=$opo\\9sQ6<[BY(0Nt$A%cO-UB\"Fjlo&#Vpt8\")rVa!qUJBUe;Dm@?4^k5(\"\\VS.h3(21J=c-Q@@c,Ut*%,_q7Fe]tRM8?>=^\"Y&)ATK)r$r5PO.`r%I.$e7\\R>8LP9+_D!O3[DKUS\"Jb$B8:Y^\\L&+P9lF?:TCQs2`?m=..rS%UmB00`\\(/=BnS<@R3G@,ZAf6gA]C4&07op-;M07f5sZnW\"Rt\\K/[_ILJ_WM)TI(TjXNtj`r1)bGSHc\"\"%o:(QTtb$3P%gK+B.<;LfnO>/;SGJ'@G&[d1`YUI%:AZ6L*-4Cq+'Nooe1biq-0uWEsVFY!br9DnXlu3PtWe@k!@^nj[heB1Sg/pXimk?T9\\#LH]'\"<6#C;c?%n\"%-7\"N@-eJ6U\"K*]bOD:0(-d&a<>2XcUV(^\"u\"l&4r*iFa&$nHbeXO$8<UHu1AaXA&[RER\"R,dXJ\\fcY8ZfJZopH]WIdZPk#PD$K5G_IZ,W(8QjoEg8HHLF&\\Ip(V+b$JN+4O`4!WfiR`!Gai3>=@7`bef8,$Db)bsPf?:)%AV/]V9+J6k.-YIbUhP=\"nO-CS&ZDIS*I<ohUU97eB^+q1r;3jO`(`U@EZ0A^/4rIi`%d-:rhk*nSA9-F&\\WJ8t0cf3F?CZp[6X2_TPKIqcDT#QDDQidEXFu>o]9c;,T6+W\";p*R6_1B)]7@MVp'9+)R$nQHt6?j6%t4Nj@j502);P)=r@N:)2=!26\"MC-C-cT-p:U57l_aAc\"4bfa<&R\\\"@8#-N(7T*aE*lo&bU2Emd7VRe@BC'WjfA,ka]BR;,Mn=YG-T2H>`OGW>UOQC?:d9+f+t#4YKD]lLeC>9=^7II7d9sD\\BA&9j-MDTVH$l5:\"Uk2\\opb/.aCYO[T\\ge^%R(Z`*0Ji(<fscdpCU+MX:gVLOCh!^95[)cd=P02`5RZ+R=jEj04r2Ot:WL1V61A5-@`D1(!nMc=uh>%JO`%ql9+.?U`:-%s,-0Z?2<oMCm3;/6t;,CW&D^+P-9P4/p/bIl9N,gADE307@oDI$7r)]B<cMPWCj@g22uhZ[,_:R>6R*\\Q>.uV^;DnG_C>FH_IMM%+Y^lX43aI%CRKB9oZ3<8q;@E=+rVPf?8k<oLY+kf8Q-dIM3T1F0WcS$9$60PJm?jC#Ai?NQHLt>>V7s>,K\"!:?%g1V)O+Tqp&^dFPNtO`MUY89hf\\/-=8D&k*UO:4=43A7HJ]W6[kVa3A=:<2tJbZ=QNAMk9GRl].;:,#dtb5*Dac=HMQS0dqcZPhFo)H.B)eGZ7l#/+3BT@b:s^K@\\d*IVoBWaNNo@:YQh1[e<75(\"t7CNiQ=^[l0<B.@Weq!]Vg4#kO1!/N(3&%=:q:eHDjh-kF&SNT=O_oRouL=T4FQJ.[s=\"6^s^31LJl!2tq0+!1T))VgO5>rk_`Xp.4Sompo.\\1)9d::7g'&]5dJO1W@6]H!7#Jn1^V/174p-n?D%e93A^jbK+n8cbb2P]:;4r@o.n[%l7G,K+1d337,!l+jd,jFkc\"&;\"kF(0l\\M5]C*.o`uYG_Wpe'JMm42YAnQ@Jp_rO8E*(SeT*\"fbs7;1)/l%pp@\"7,_[iT_heb(#Cgb@mEQeFCPbsB*<**Y1?lb9HsA$;G6rdP@S>$6'V@=sC]qXt:-XEAOG`U=H!5C]itoXE]t(EQE9i-WL^`$2DALJs%:)]5N5do1BXE@7b,Vdd$(]2<`=GG<\"Yp-O=5S/N:<;^3M).o2/;aV7K.7#u;>c/^]mRT>hM4h:I_Ke!+#Icj]+*RmINcR\\!<;^%l,%8:C^Vpis?fe'#\\Gg84p,_n+mg^%Wd)98LGY.qbmKpG,N4c-je\\9GCU.W6rfM//`<&E`PH_Gf2!J%Y05Fp1Y1]ljQFGBdhAE@IM[p54#r]>/0eBIoit\"/O?tB:LMn41@l<Q/0FZHjC>rUZPfngI^aP84!&Q\\]I/0rKm/>C)$BtLNlPM8oCKti8aVIDG\\Ft).aD9IA@uG8?#1c/68bof2,r+#\\,)O@S'ITS>%i>>LRZ[3U(hbH)6e[S[tg=dQi)N1588+mk\\,gXUJ8Y)AgjH[0Gu)m!/#le>E.G0tYN@rhB<MK!rFA92nO5K#k/^Uf98'q7I?9.S-=TOP.R)bSIN!`5I]Z<0:nRl\\[dQ>1))\"A8Q3R=ed/A=c?C>fjo4'g;@AB&)0,=D`p]*'E<-6IFpa=kE2?VIo@XnOj'c#bRS]:,oXo!C$B?.^,a$b<dIVWDK_J\\97s%lPlBf%o2o^Y1esI39Jkp)3D-6$9G.uQX<M<h;PFTC1RQ6/S'>\")%-#\",Y;+C=o8JbUPmB7a&7LMQ7@Rd<&Y9T+.8ghN/12kQ`Wi<[Q=e\\Nc^*(D[?:)B8SO2YgYD!L3__3M03Xp<:=!ej;S+g:1ILHRHcpi%1c<O>AkY.[S'rr6Tnfo$-pCOX9,Xjl2N0J))FmpX==8>gPHst*H%n*)1t.WT\\O^&g\\_ZjgO]llBM6/4:;(YNf68uV2r]-auck*WMet=aQHq+0JJaIocG^]Cl$I<[k*jSCM.h(l%2D[EAdKHo+'4.ZiS3dSi0,-6=mH4&g$WE60]%*i[W\"D4)Ya%?Kcfp'd\"u;WX\"\">R\"AWiI^bR8p3],)o^a<k2'_q=I:>(f9[[9'a'?VA-$*t'B[h35jE:Z\\8U(ZPIY`D&K#06C6=QbuKp7)L<!7p(nY\\L:lcaWNY[\";6>Y%j[28^&O0sfLh#Fq+/V*Js68C[?R2E;fN^;80*p)`dZ>tdK7PQa+AQG3L84R%9XqD1h0n88+B:E.^OB-_0(;?HK:!#-!PPt]^unk==RmHrJ'.bEH(g_3\"FQ`Y.;hc^#1`),P:+f6p@3;^t;b1R8gLP5ng.dB)OlIl?^-e_u=UFqtQSjdg6C@\";kmHSodt@Xc4Z]>E!+_j$?/(-/Og/)]P8L>4FMjp6I>D].npK1_-sQjJ.YI/?:=Nm\\=sqP)Vm?PB4lEq=+\\cnUe(Gb5%kE#3RY)kIFsKG>io$Xd_AbjNVG5[$fdkrffW?`eS2Uq@9Ih0*1]1>';r(IjKJD5NWZ8[#kN.;e`4cnZr0IbC9\"6/g:J%\"EACuren7qW)d$7rYekN`Dm^^W8maOIBh-%Vi>V,Ko/t\\4Y*T$hlqC:IP)pqVkF&f9)f?i^,h#)0\"-5NdU9330>FGLpV+mQA[/n+I$8SB&)71\\1ZC2b12mFr^O03le7mR$gQqY!.K\"kM>&/OQK!*:Tfdq!MG\\(2YU4p`Rg(m6Coc\\0AXI!e`VuT71\"7`\\CK<MX6fj_+3\\Q##kAtWWsVhsf6%qOOKagTC\\hc%%G(-V>s6s2`IPk!@JQDcHG0FM'Ym85[HR;<!o*/j*VN]\\(C0S]9]ir[+Mr[(Fpm'#jNZq!dth\\3:WWlRBYhb*l1^r']iKQEp7F0QkKoJm%ZQeA'Q/A!E][j-oRm@qaD^6oP$&=*m!&<RNl:p!lj1Xm<)%!P0#,G!@_6W:m#_c%dX,?(Y>`b!.a%F#7'$I=UNMO[jeDHpLQBj=d%UQl?i5*-PG(7l;((7?&+)4h_.)*'Ef@edltM3.h\"^$SF0#UMVr*K>I5ZrfA.A]pmc96M*d2;:'<bGk%;9\\R!)D.i$\\#C?;S.OAYbm5++gNZ)cX-fo\"55.\"r%6-\"X]FmJ21`Kc\"S4eQO19ZMb=[#m/+n$[P1FpIffp*pDU'M&^(WrT28$u2cnT8@db_h/ofL!m4f#s6VQ-ALW9E@eHe9aXqD`0/%L\"L-B8@JTiuNUu=O'I\\I?anoRD=&b\\2qgOab];>:$2fG8hUlO]Q[=-alr8#sdI1mC6`\"1f$9kZ5BRQ6\"7)Oi@+:@jijhJJU'q\\P+L3/7aHp3A:3<d(8/36ikrf`/H+2B]iEi/,9kKCa[0<i*T)EZ`J)F!&TqS*a7PIW4Z+#H96-]stdh3GOj@9^T,T:>SmLf(Ch3Y1K\\=+!&UtAtI5_RRD]XX@ho3p\"<S\\\"mmX4TA>BE[V$1VKY!V2;CfAsnm&-]>)A(HaZAu0=lKi[=/G6''Rj$m_\"jFnU*f>i4&o-tC>A^Ja2-K,9jj\"MP^<:6Z73IGCVbu)gS21>lXnJVX9g#mLOpu()3$]71sJ!cn_MERh,^sC@(2oP3]eV>=#0Ujklo2foj!<e_B\\K@qV<`C]m7<WHCIs1=_MD\\?KgRGV4gL;C;u]6c$Yua/%#iV`ctF!o3`K\\#\"sSs#7$`E%MAV.qE:W4_S)p(kaWUQ$\"\\hA1V3i3n'h%&f<i0DEE8k$)D`(!l_cDlm4%_nESu*?qV,c9ArW1GH*_.kDiQC&Z#(fZ+&=0<\"4Q,Vh&2s>R+8]LAQcC];r))P]FAC*.7Oh$93WJMh97&Q>?l1#;u`s!*;E'-b)mnYf2$u3`VZr/LL/CiI8bRcHq!9Qm)%@S4\\$eG$-/4s(%cp:`G9+1(DL]?YPKeA*RHaW/=rKYDRW^F[U=pB<UKmf/Q<`:HrQareE!\"ZmC1i.muEAWMVDdtmBo/,1cCGSelJfg&b0*8r=,jO(lmBjR=fZhIusf%W&_+p?Hji;aPS=Efn36]'`[5>^1Mf=_Y*42k,^5a[/7PGFQfs7j+f]7(QSC\"XR+DUKoM\"dV`qY=q30j*0E8+Zdr'koI8IQ<rf:CRgBZ8jGZiju:LA)QZj2:R\\k[0lpq2Hn-W@?6m7#SpAqn0sSHt*)otA',ngWQ=ZM:D\"6=H=dI^C)+GHKLMITroZ+Z[5Lgpik+]6?46@/-F*d^o!NUm7u]*`uL8V>?F[m$I\\ZfK2L>7]S`LX2.ul!$.0YVgX`FN&%egpjVj)R5dU=4oA`rU7Z#]Y=fB@iK'N&+A_[@78h)NXfFXUKtO@<1W1ITaRar4OJV<AIFe.07[p-\\pL$H@[C#1Nhe;A$oEnjT!9UOJmA]e9H`#UVO&+k/V/*fQ+1A70YcU+RljF&bpKjRp^ZFTr3G(/o^!uiO'?bg2W:J$X81boJZFo_28!Z(3L!?[(A2a9UEDd7BQEdKD3nZJd)Q?DrAgm*d(J)*Z,3)kK+jMM_$TB$)o/KmC;V!T_XTNg:FU\"Iq3dHaSD-4ps)=mSmAZ+LciI^#A?HW;29B@:9r[<dKonq6?[:cr_o5j^cl*\\t1j1A<`Z@V@gq;(Tn;H3HNOS=msWpQNLP*\"hb0@QF42Pp!-NhqWudM=[9qYXXYU<4#SO/YT3S?]*3'];DpW57)S'cOoHK(fH&$tT)f)V%g!d47(\"!4aFK5O0^J.ri6b9hDm8=$LL8p?2'CLe`rTN1LuZLVFp\"?\\tqA2SgMADb[:$jWjZpFkLDek718DIUMosiRo/n%imZC_sZ@*$:^)%O3\\Y%if@ll>$!?negde,Zg=Hpj]QWX[f1]p<Vd%*n>6DNqoZYQlmk\"EI:Yp;mq9A_PMY<r?[)t@FZGA9lGN9kj,[$sXmUAZDJP@o$?UN8i\"\"Z-T(m;s1TFU9=;n580MF/q0MO5sY`,tbn<i,o_/\"X>Jpj^F0<d:[rqI\";*r?E(Y_?<<b?;&\\bCWXSd-d.tWr9g$r6!7t-Z8qYamiTY[84.Bm5@:U@mk&Rek\":##_qZL6BMbMFp;$F_]mF[Cd6enMH&5#:Pr/P#MY4WPo7t`Ei$_C_IV4RjrlVMdc%Ho@bC,)%k@ma;.VbmWI11McEC,-Yb.uW`.rnI?X%)I;rfetG^nYc:q`lCL&.Z=ZE@HeYp\\,rNu-<,_Qc7]`E228C\"U>Ah5%\"5@<GM_X\\./>ci<l<QV$^*=I^E)\\rV^X^YQc54Guo1$t^7/\\s<hg2\"Xn+,^o*faN?SB]iTIe@u>]OP5KTpnE4R?h[#,59_GP-_KS!+V[eq-_N$DJ.LKc,N*>L+ArEFRm^'>sm\\@3cO,hpjA'L*`VYSLC&2dK^dA+%VNkn1\\KCOFGpZ@$$'mouMbh9=pCe`?R:!tpk>F(#0[M0'3'IZ$WKX-re;AKG9AOe;]Zm$V8<#/=H&HNVD/%,eZ;AZ!`pCXS)'@a(-0DF>'ki5EbqO<moP,8D2mdn0]+\"sH^3ghd:c7IlKY+MmLBi$;IeV+LE2KY8`KUFGc7pT=eeHS@-OtH0:4Z\\Y<45q9llFQ9XB_lE>kkaLc52_&B<2qiVQYt'PA_>Jl;A3!BBtcER8uPotXfL#S)_<s9+[pBS:.OVa\")Xi.Zq.gmGhPl=Qip,3,HW)*H<O>&R^C=RHdf-o3K\\!!7q\\Y>At(k4p$gV]lUMta]PcPaD$>nprpoU?e$k[YIHs$8Aj7k1^#P%FbNkOIUT(6Q`^rPr`q5hfFrsLTIP!X.d[9\"4!E2VX4c_g[rPNXfU[eNa32-n=+Z-KVM*;?ln:XW5eY+-UX'`4N0m+Vo8>[l`.NX?.1jr+Z9ed$-()]/Q&:9I@&MmYr=3:1IY<7+$ir5Abp2ToQ9s&coNS:f'^SnG4YTI',7hL$68B?r'M5Qqg_R)T::Y=t*Lb.5$UC_u+ZJu[kVlZdHR8N7VaSn5t:0)FpAks-ri)*1=Suo1<nGJG.hM(.O/(DDd>PIK0m/XQZqVGl-B3q>D.2io=GEsBan[]G\"XIe>MLXd%X<_o7&C-N'2%,eBLY;Sjf[Z/2][8FL1Io-&/l(K9MHj]2AWi7l*(?tlGi#?BD%FK+7e+$*C@!tH^itJ^a2XF04B#4W#71H)K1.CO@:(g/a$(OCZ@Z#k[:_)[9o9_Q)>cpb&!Z&[RoI=GZ]99cJg^i#ald-MQbrl+LJ_R/0oF>I<]:D%%5/eNU?5GdAg4XoPh,A@Oe$'OPSsH;RcBP_qUS#*2(QD5t)LuW\\6@/EFBdc&Ld122gC?Y1i4#m4(dLMk[M09GkiUC>hlsXC\\qV(.t@Dq15PmAgklAQAoh>al\\&P?mk'h?6J8_S\"J:hhC_Um8;cW%%(XD6\\7-[?)ulY!@'5JurKtW1DEJG+81.Fb5%6HA=]1-Er_hjqo,>'m(AdVRKJV3f]&0h1Aj@e(OEH%ZsG=BKm/<PIMl%+G;R#>/)[mT1A&u3C4e<,#Uel,\"?#K'l0j(:btp0:kpoaGSWrN@V-$1Q5e!`$b'fhBufOOJm!%N24pJbb\\-*[oD+*/>BP#ZMi:<E'\"ENs9eU-[UY2d/<q98gEaa[!9!_.%<4?%<KC-Fnm9i$27W\"uG1QSiorioC`1*4j30cgH&i;r3DrA=+&H^Hn=5:ml%5A,A#HCd=B]ZSf@:)P\"MdrZ7EQ<cdWKU)IjaY]Pn;ZHKp5Pb3.p%##QI/h)3BPfjucc<fPpX5,0bXZHE&)'H&cl1<J!E'MfXceX2ApF6n16@*pR6oA?7Q%ScN>CM4SJEdpN>X=867pMK7R0%o;EpiaToU`9;q)].X=2XDH`gYrenB5K18/nu&i]6p*En3F`\\VdT:tq?$TcMHQi$W9_[7fINAgtJs]90Wo]9CpcD!)nkDUok^LRI=m-i#-sHaOnHc*1jlki-;<CY-Mjdc_emd%ouTL>FVFc=M@n=F2#G%&Jm76(24CaY4%i<GE.0JM#h-nKgMYAs0=LYfO$g<Z)s4g\\@]*!WJJF]]!p!Riqln]nR^l.Ep?uZfKm!O\\b%>jB\"Nr0?SKf!n1Nq;qCejlPm'7*^U=2ioE0Dej&grbQ9,%-FdA#^^HCH$qto1!AGD9-=ATro`fs(N!?Y-ok(RH$Oo.V#]sklIF>&UJ\\s@Q)RNWN'4]IIOms7/W9[n^?)MqmP<i:;/EREX]M=rYrPjtVL\\r%q=FnrJL,c<Q+<$CPfnQ3SdFqHPadU?*q:Zb))T,U.712p>cplJ%FX@@#;^*Hl%]rH<e&NEf9d,UMc<DCNA(-*19gG2B9@8M'l,Ih/c^]naAMt98_JClBN\\3iZbE-A\\1PO*PJHR8kU*W9,2di=kOERj:W,\\b-162NIi#$2k?-F\"Xko#PZB7a^sg4\\MZPDk]!`TD2C:<h>71X7eAR9'^<NQY&^^k8*QFnb4R):f\\WR<E=[Fg_'O`a,GD\\c_f,NDH%(REq?e2n,2fUT%ca<>Nd&--CXNl_nZED7tA9\\1GDM8\"mA4hd*d.8G+rS<6I2rFu5<p&S(J_RRdm49SsW#Df)j]$AHCU\"FZXPBF#HRW1.peZXRGmW'OKqLGWU$rh8Vf&C\\N>24,<)ZT>puF4+s\"Mr<(Gd!7r[LBhT+)6<kU\"F?4b>uq6RW,fJ..:Zur<Ot'!kB-,%b3(kMq5km?\\sClG?0c=(lqkm'>7]*^J@<#d!olNi<si%VolQVg3\\I(^([VMif&rr^m]Zm8L9GCZLTSl-oGT<N''B<&>1Q=!JBp)<CLRBj&J>P\\&fdtC+,Wj/T'FDMdbKXi#K.-TntHVpH\"$IL3^]gMKH4cfeA+1FQD-04I-r\\4c8b\\!G51cdqY&`egYq&d%GY&@A`9B*,o^4G]^>96gD=e.XM&e&l_]LXIspZ,Qi!K4^M]Qt*fZ9qi))*-8X#I,+aBT3dtnls9\"HHF@c`Uki=^UY.AgUqTgm2p#2F3EPMk$F>pb=!dD0nW%1Xc#mPZ(D59KC)ipA(KGcl:<Z@r>L?Ma`07@?E*k?sOB-9<>?)3mlP/F%c@FBk&t9kA,bj.[\"fN^JbaN\\VI!d7I)fTP27<abpp/*l\"DIi4#V%J#H_hLMhV,[t<4(2Z:5a+h-d2a*rGM_PXH%YLQZk>.jgGbM08D*Ic(Y9(r;l+B]>NkgfhdZeK?QX\\T(s6kT=5M&0>J1lJOfP=0M\\Tcj>kl@L$rp]kr'rH-nS[k<&1a7?)t9.)nZ\"95c/b6l6Z91ocD4^JsgYRa+KCql+A]J+Y.55@/>a4nf'.=a;fp-G<&R?`$o'3]s\"!6mj'Gb?R!#ngiGipT\\&kUh0GOdJS3P`M7Q'W];Hr/FTA<SL%(o-%^iPKi=,UqjN^kNr(_oF1Qi0%;4->CI:V\\^/@c0ZiYkZnqYgN7>fbB*0JD@Y:\\7#BXF_klH3b/PaoZi:YU?D+O6MJL8dE1\\$FCPpB[N^4=,^<T+F/h.!.R,dsZC*=aLfgfRqid5aUOaeR\\qYsb*tcEbI/;$XQO3'`><*Z,0@ed^lYDIiS;34eMSE]A0s^%=_9Qh:epdefV-9;c\"fZK\\&-M93DX\"o<&&A>.I61CcKO14JlbCXGF4K=qKETM4qJE<<3G(@>P\"TP*tMD6>IbI]j>#1cjKG_#QUWV>R2;ZoAd:a@tsOE$>899]B.q-N\"l&<=]sI&,K-m[159=:`ue1[]AhZ`5Ik)/J?UOW\"BR4h6n0Oa=F3,/`,W6hYHKf^>%>Pj(W4g?MJ2tS8mTqr6(sU+oC0L+fQ07APOp4OJ%eaV4k99D.gF+JrkcY-g3/<YdMqpJdL6OXT(19LDgg)m11T0JV?ZkZ%Y>aGC\"kkj4)F)3\\@/,PZ4ZG>F_;MWH<m6937S01D.bs2HaQ$P*>D;q%>@QkkF;G8Si(CK3(D0*B]/a%Yjb?&eUWQb&n8XfG^MHTN@]!oDLpH0_I)CT's\"qDsue9cei_+&-rKd=.[`D/EJOQqWOIbO$@g.*P:RNrMB)`50Nd;<9Bl(WPLjXI-(8(QM-U[pNjUFHmk(#hc6ps=2g`B+%&CZ(<trTp*+I-\\\"t:21<5eWPgL2#haEZ9&<)ji+;C7Uh[;ViE#.8b2N;BP9Be<'RZ0,NG)JlnF1E%0L)r^mQCZ:L/eLUC2.QAioq<C`jr,&r?aJjTKHbOn\\B&,uTc_h.5.0+OflYTJfCY5_%ABO\\A5!Y8c)I\"6A\"HetJ&$*On>,T1Gh?iN?9W*,Cj$)t.(46)DKrdcfdP0/,F?6[j5`6LaJWBtX5Jk6nsek79B4qOpl:jLhcZ6;kUL=LlTj`'lg[u9Ag'LXaSXpnZu+>A&GQoHIUWIKl8_I%9=m2&\"bQ!P<MB5%iU(=/;Elr;^S8\\+[B2*qTD3s0\"'_T!N,Uf_*!tRD`XmGMBR!@Grc[e5AFXO8>PVKd$Sp(Q@E+b_9p7qK-ffE>i6tBH-cP6PPNW<U\"c+\"#_13(hBSI.?:E7=,itdL'3?du$pXY@lTNE6C#a$V;\"VDrV5XCJK\"`$NdJB;`Z-bY/h5ug!7UY\"J)Jq!$80BfmEl'>&WDS?#IGiOSR:7]rhYNa`6]-^;*f\":j?bHAU_R5Um;T6CeUh+8^R5.UQHqeNc;ks#\"GC?pFIW-Igm8s?JqfBgTuZ?n3c*]fOIJ4dkA-spOj^9`40VB0\"n#2QU5!=e'ZC_<5XM.A4[`dUGH1Z1Csc3!>`##.RFEqEfo#G=2iJNRj`n\"X!YP/'RIP\\Oa^$+P:4m<@Bn%EXPHU,'09X+1pa\"^AeLdi^\\0E@;5qHL@<9inQOh4F?cQTV3;2cX4$I!='f36braOf_8XchG*spVXuhamb'GlXRcjF2s#u^pXXnD_klT9DI@1QL9h:%0/\\mU'LXF9d$rU)s8&jR?c!ApM3.N+Nq\"?S,SFj%_fLV/9f;8_kd]#`W(nB9G!LMmK%k3NYX&2)`t%o(jYPtAh\"tYsBj\"SQl'M/$pJpIbBr+a$^NupLT#03ZSpjXB=ZBepdDskBIm!?(p:Z1Ddbf99OKU<>YRl5;m#GA56_EP+QBluJce>Qp9;bQ=SbD0YpO>'&[.L9(Ic#4-m5aH+W_2dYpq^<dn=\\I9KGWl:,[r27Uk.c.<[o2!]G@D9I0I9M7I[e%AQJ-nh\"dB:ZM\"[PQ?;%AGf:qgJuNAM2Wf0qdVX_\\ZnIlPEgDA6X4SNXB`A[FBYXAD&n\"4S6P?O*@u\\i<*K8?]];^*>Ff`!<3a19\\o<^A::7XAYA4aN@\"qKHEkiEWBk'_I\"(d%I5Wd#7Y02!#`\")I>'H'\"FL,q5h9j#M:\"^h@HCjuX4^>0]Sa^a,[bhZ0\\(\\T8L$Q`_glV5oJskpfjYg8d9J:30F^kjb-CA)Ig5<Lu,`C+(+o%iu]IC@j'rdpNcgjVR.t)TA#.r!QX(VES`B(Z4pG\\'BIJ3bsL1HH`D%0`_^N,'QUZhO*A&nrN@&Vr7QZE.@L)@HtL]W@LDB\\3n\\\"].(PC%L>&a'%qCD)R4o#-G?%Ue=l15ku&dsf)BSq\".0SqU_al!\\;QkCK`_Z;cO:,PaW!.rX?Q)(39,BfIjSaJTWBirUG0G*05\"sZZJdfT\"7f):R`+0]S0i6%qFG]TP>JGP2!nC0BuqTt1#>:TLj2/_'mnAl^sSWhQd?gj05IjR(+ofR7Y`3KUcO_qi$LPJ^-C7UX&lE,3+6:lZ(pp5S--@+HY.,eTfIgfZK4%\"13<G.K?5q1k'k3<'[0^gU85XWN#_]i?co\\8h=Nrhlke=mF;OX`2!c)5;r<.Eagak!*WFP!\"]*90Whf:nqsu_QIS\\Ecke?-AM?c>ebal1$K%'QJDTu_8'RI(69u?1OHOE=7kQn.$eQJYQ7Y0QQ$]BoZ/fH;nmF&[p6Zl+/4hGB)n`U,a7ZX]SgS9,)3t(M(\\ZVeJa.Kg#?C4!%aiT\"Ie%<F$)Q;P11_BQm]jTH4,2k@&dAZ7bqUbfO\"/#KG5T$UFOoS3G?@>4J%IZF]n%F/])j*dmh,GC$i#O/@JCPWSIl58$Ka\\-DQVHBnoo&7Dag/khN5FDtDF>Ji-,e%d'>NlUZ.H,k]rU]\\N_H#u1BdIq(N^\">KH/LZ6`ikA$K/k5j*RpK1@kFW/P\"ohHI9_o(OCGE*i4R#P*8sm4SR[G?G7%A]ph<)Uu!>(#=G9u#!9>rnQtol0A?r&28=1HGV8lB:#;$KB*C3Fh*LRK%!.Mb3nT7V'#hg.dD=r\\Kk!q&%;rO!g^%A>X&/YlZX8&CDfnq'AHN]!?Z^WdC$Db+VPf`@)7h/=oARebR:X4e];k8,(%1kE7DhUM?BF'VYJj@Q[Odt0W!pe\\Q-?`0fSDa+(%m?nn/qHn@??QCn&V^!jN?QhcrWa!''<sTdeU[L.:@:Dkr=^Sk\\4]bEAa=ICb5W7r@X'u,NqUBZ+[rVfJ4B\\k7A%)eU.[=XGGQf\\2UB<l$O-\"a`%f<6E4k4q.T_Z2;;m3P62_q-Z*PfTWtB</MkO.V9:0T[WTZWD2/Tu)dE%!kNVWn*-%a27un]KWq@TgK$]:p6bKf-\"=/mj0lMTM*+]9N1_rZ@3hprY6H^YfkM&Q\"B48ZgiZI0\\9s&rLDg^rGO8]S+p>U#PSG0M-dA+pPlX.8]&QYhRn0hR11_5DP@K73e=><rY+BI\\M),3E&]S(S5!+5t:af+1*LB$D_B/)eiCm]<SP)s[W\"cZC3IhN2'2(gh#q9n[E\\g.a.k`ao#>JGIB8Q59XHd/F,pV[Ad;,>c:c1;_J3Kf008kpF4f$Ka$lE]OgG)K,*Mjm2n\"n)LRn^<K:.3)&C=b`?CO(LR;(ZS*^G;jsLpN>r4IRItNR;%RHX^)^:a!sG-_(<G9R#mik?#h)hi,<W!p_PS>><K]9J?IZ%gT@q&4G3]':;LO/L<'ZCKA,FC+\\UliLD+$Bs8<aR;#e2?X6.]3I2=rb)>E5kV`qfdg8W8\\q]<7sn)!rnm3S>F)jql:a1)&J6*J[NFB>m6Lq_\">]H3WuK#\"]o3L6Bgjsl@NF?Di?3p3b8\\=V7!jS7:6O9NKF/IrZFTE6.kq(7D3=`/8-hu),eM>\\cph_:_9]`Be/?-pFd+abI(M+O\"+a3(6V&>ddHCB)r;#1g21`E0=r`#r._n/D(Z=l285jQS>]C]MuR$ei?#GBWh37eHQ\")m@<')=g,j)6u\\0ctI\"ci`V/t>_&b3JH+J:IBE0Qnqd@5jGMEj&B#r1J-REHr'?Od',SH1%MCW<d:udX`nC+)+2>33;<M%#dr$a(KHi_f7f`LdihC<FZ^>%B/`rCG=Nm![1$G0r?Q?,,:OF[eI.52.E[OZNSTXCQ;0?HHYKs3J@d'VEiLmu-NG$R8kBG7dB>VTV7],?6UQ!3H\":+G*=b7b&N=4&A?r\"K`2_\"4QTmVDhDW\\K\\\\/^<IXMM\"\"]1B$F!6is\"*mpFQd@,cbVQEU/94h$qNFX!!m'C7K1GQ:-7;GPYg(jdi*OZY!JAl%a[F*8tH\\\"pp,Og>,dQ\"qnTQbb<7^L.+Ljg#]*fo&`p7(u+ZVbWrq0ck=hi%Lee@SEZ%K2#eP?;VI4QQ)Z-?u%EYMWaHN(uP!\"sm$*M(>iUr(2]#6u8lJ!Ae2B]GaXBB&rt4n`:RC\"&m5Gn/.'XCg_cH)-c'JnbPlVUO!oBk:TL^2p='10s!.5n>o/_l<EO\\PH;esJ69bsoYXd-&1-V2*]L&`RP;\">@+#P\\)Wd;5p?f>eo$2Xeq34U1!p:mH9Ua>C@,aTM^KY\"9W3j^@Q$`8]=gU$Qp[odcSAJH8IL%.d-:CXFUcc!:BJPHWPK@JlRuD[k=!:d@lY=\\K<icI?c$V,AX?g>39a3are,i+t.$$f4[%VO`T*-5d3hqZ3Aur?cLNVdiGfAoq%5tXfeiDl(i\\GS_rdOALo4Il+q^K,]4#*2!+j4s_FJ(FDcYdm+@EX('YO-b!\\mrF$*1i'X0]U2^00\\65N>BnSWg&k.n8Ygg;XfhQb@*?8ogoEH=is$QM*Fb$Ep*#m*Qf0Hj^a4CEkk>TUk`K_.MYEA.nHIf7Ud[W,V\"_e%fl)6dWW3B:HF-8NK`(AA'4[!j_Zb&0-g3b=71pgJPZS3/`=8!(-,?(,.X[N6W.\\\"7$ga[!cJ(k=%I#($d=`\\U?8]*J7d,*CXhl:FBKKF+jS&;C<ZsD!*7#Ob)LQ1MS]>[9EI&=)4\"0KmOIrc2n__f8%V:#8&**Sa0\\@l@m6_LV*1Y:V*ANRAND-/15jV#0Xr%RNg6)713mWUqhK,DHlbHqc]a:KZ86.=_.*5mIn*u*fo(t(GO!+Ypm%AR\\b0<lk]^TgfdoHN1/u[F'4LsC8IQaHeq,0pl:k/I#79$.@iACfRLPCamTeV`6hpe[*02s07jQ:mT4l7jbSr2^;DBbi7V`d&Ra*tJ+4d*RL9SE8m.4kC7DCe*`EY,IHA+biYgq.XGRYgBhU1kff,Kdm(dtH$!P=hH$^%^kV30KfMG8@T3g?&g`;IjI`hqtUM@Fkj[R'B%)Z8F0#$n1HW\"]pK!__i9fKXq\")&`iqHXlYgIT*,<a!Dh]cY'\\]RmG7[L6^^@$pg6g+hLt(KkH^nflHdapo`Cf.6Ij]0dG'&\\LZSu3I:ol\"4+*2Zf*o4Nm$0`@DCqE5_J8l(\\\"r!TAY\\fFQmPj,-KR[(A-8g9R8BISuE/;C?)c+2g\"H82;RC+I>Q(A8j\\ufH[/\\5QKW@F>tON6;2)q:Sg,k2ip2KdKuh65WD#pV!%-GJ\\AnF/gLpCbfp@#NpbbLk8YF!_+3_%9o#snC$WL;rH<-p.YX:Xn4<cHmGo8^#+X*9b@[psnP5DJ$gL;Q*6m4b4*,j*e[r;*h1b($PU3F.*'WN33)Mb!BF*YY%nfsoeEDZ+mb>\\,\\@4&Fq+:Z,[W\"o!udJt8V>&e$0j5j+iMh=ks%R2i8m5aa`,fk3)n5C\"JC*CEEA;00EPj)DX69CP.mng_`.4:AE>P1O0!kc*\"Cd+cK-9@E?U!t+uXY#[hSiZ)@iO*>OG\"oG;Y0f/\"/&N^F]J]dtV$&oCHhUS0?&>_!%n>+P46S3*NO9Zl/bLo%X0\\9P1]o<^Y/$^LYQ/[]dkD]%gd33J2(\"+1;;di0:r;4uU4LD:8/UZ\\ZZ7<(q5h5Kf?T-_NVN0bQS*\\8+([d@IsJQ8)TMs==G^ZM)km_PUi<f)?dEZq+(3OWWZCU=f(9/m]6-Jb]uH/lo7o.h8k@kQKG6/DRim;,N5X8p,ej6E\"U0cViR0KaaPUHNE3u4@F/rh\\9q7&!KhSHVl5qkP>#*7NLBFYElS\\IEIXMhBF;\\=iQ`mm%[st2tUi32]B[V:sI,C.CPPd]g%N2N$i&TTmi;Jr\\nKWGC]DqK=VtB[M^&-t5/Gn1WdK;jp2tUIi][,rDAJ:Zh0&1fo4V,3Jh!sg1=2,:rb;.)5#Ne6-l^=)Fc3&n0e#*n=l^-A(AkLT0$$.TIhg9c%RWoHl_j-uG/4:/tJc9-[cq/UN0I,cjdU[3:Y-RhPX?npD'qnBhg=<&?8BU\\;dI.aqpU3+epO!ufMSAKrq-nPd4qlD2(qna1<7b2al^!Fog8e*fV&\"9ESgnk%SJposO:&Re;RPoDnQb]-DKK/L1'YAE\\d!;)AhRAl9[n[HM#R,KP,9A6+N'F\\b$_*#&QM.6o8Au9kiBqhr?*[$#^$OI2&\\a+_h#=4qZ@UQf\\\"s,i,NnCme076h-bVqn\"HlX\\i'ZuHKGDl'+!ZFpn5_=\"@M(>@-X%.,Rl4G!D6IBfr/)N,@XIo(=F/*[,_n.D'fSN:r8Mh5f_StQZ1Pq[rD(\\7Q;rAOh+0@V!_-8'JAfOgpOXrEVJIOipcnPmLQL`2G8CnA('\\k#LXFPkF.W3!\".*0.PMX*fLQsDlQb\"6!fOQWL.0*NVR!@9h9*<qAQ3cRkZ6*E,%F@!2;Qi*?^$U;!_&?@&/D<#2JOM31:T'EM/HBEF3!7'lZP0'#7e@bhj7/QGsU?[o%\\G%c2(iI;nn>4qXLGHrtQLIo[(SGPaEk6)ic=tiQ7qejkhGXH8dq_BR88FbEaf2oh]uX<13)PK;?l$h]XYhTgreM#:c5`fL.\\Z&nOFrA.^9Z&(]XFI.>J(brk+'j_,7\\'9h4o,$&H7OW%U[WI]=X+5unHhEd+U6*;2!Pl9>L!3gG#Hd_Ou`/ZDnjbmWlgHJ!d;opW+=)Nl0`Jbe?;]*'R+&S\"AEm*p:>H0Q2:/Dfgic^?<S.VR6OAm-#'au?7-`3t;:/3XJ8kr&c'hUoE#=GJa5Y<.V23a>qj@(8OcfZlR%0Zi*I\\0\\4:8CV+FG!fH@,Km;IQf>#ZKV6NB5.FsAJ7e.hI7A?=e%H27Y*1L*k\"$j6ZKe9:0H,Jp^CUDe6heB)r;D>EE/*\\3W#XmJM,g/Ul=AnPdE]b@(/sYC/1EM0[Vi,O5oQKPEu!0pm37/\"3H+Y?k<pee=74P+_=JXZ>[$uL2Vg]$<4hkC*gQN\\Be6q\\Be5ZWiT4/<VD^GQ(G\"/W^JBo/Pk)iIP!^9je`kN&N0i&,re^%#8&NtZ(XE2b7S]tFA_2=[&4h&5.oujNooakjXYi\\L\\s$:?+0B!h]onpLTZuH<5F]Gq%J(T=oA'eM9e@IZ18#+DN_bZ[S8pfF5)/!\\L^s/gWZWk>8H$U\"\"a[&Op;Z;d<P=]$\"-8Fodq=[Tbs%>10f+2d`\"/2@U`PuQ\\<5<p5\"0i)uVr$B@!`eqmr7&Z1V[M(Ob0.$F*UrMNPJX/u]f5JVLiAnVSIf$$_.%PZ^E@Oue[Oftb?NmU$AKlt3VN%1DW8!(L`N.*W+a*'s0,6PV`rl\\_[fIn'HAIj^&$MggsD5>hB?TGE<im:USu-WI8<MNm\"pCXAO^Ifid)&2Z5^fAF@Y,+^K>[j7#+'.o51>nr',Ak.&uRrX4_UQAH;$4FF>ZB][S-^=DggWS!m>/aIG<ADl=<Vf^MQ1e5J<UM?BUoM(-^/b04UoNLUPUa'-*d-!;%_;:V]@JQi\\]O@JP>gXqEpIP[;6C%[#tMNYZ.?H9A\\[ii'Q]MJ<,F@iq`BiKH]]jG`GYfJHXP]n?73A5k4IR-N,<>+S:93'>A^E^EhN7*BmU&cTDieQNr8:PZ@)oBb@lCkZ1QPHmuC_[.kU/G*tDH+IJ_*pQJqV\"XIb2:^GtfOjZ\"T_B@`bRB^U^M3a\"s!b*lN<DGn(@`_sJ3<fmL@iJ,LD;na%mhh/K'HY4A\\G%*n$6#r$0L><#.i&3S1fn[(VP4g4QG:<]X#Sf4)Z_-<ud4%%IAV3ei:X\\!9*hh#0o-f\\c1t:oB'qrLZf\"1ln+Y(klMb9?+,GHg2eN\"Wc(OAJTfMQ&H3AN-l$QGk9l@EXJ,&dVWZ#WrJK`jmj:#W4n9(ZeSC?JgRT>_pT1^p%'Kqt<(VXSb?(K\"1SXH)XU0gs!5pYdg678'0b#Zc<gTXnNn5YVVVGpoj5UuFmoUp_`%,ltiY9U@.\\@@q'`7Po:QLUogncmj;IZ\\BHsKh=?f7EPqj*b\"\\><:RI;&Mco40:Bh2l=%7VVZ$WOKEUELE!be1\\diC[@$j>:^McT&)_XYCm=CWtMp\\@gn>-n@BsbS`4an#bJ/k9c@rJ2c%7r1)E7aTYlqN#ZDK[8&g.-bF8,>3$BdPbG6uKqlb1TVi6);<ueclDt4$B8[_4.)O]W1r6Xk_/h-&h*PO(dWaFPL;&$;Z/MJ\\NKgJ2g>W6/3#QcYh?3?9LXX6-sY)>o)`K%$-=V^_TFh@nbg#C]:f2iT\"Lc28Qsl&q#XdI'W)AO8=oiOQBPO;>mY'2\\/?3UK2<h]))/eRt`.X2,m]jeJ;>lqdA:e]7\\Z\\?GV[&]J>BZG,GD[Wj_Bs%VGEs8Ihcu&;Z?/g+bt9MZ&_SaBW5_R\"_mY]hk-_8'\"pO.8ttek=2anKBi#D;X1%J.^ElKeFM]Ug:TFCjkCp?+C#V]SPsEJCR\"()Jo,AVdI%,9\"L@nuIZVpZhH@%bkc*WO;q2V\"O03.9_hQgV+Q\\uK+*NHD5oZer[Xmk48p8Tieue9_Eo@R/5(n#B?=c]nqT;iP^S_&W\\c<1I3-qDV;\"Mdo%8j9m+U1t8jf*'1gG]mgA[Hn^<$%jMJGNr-!cb/&*C]C\\\"u%9pV`:7r$Rd+[V*p=t%;fH^-:Xt/a-#(C;=4!:)oWC]2#N_\\bf!S6XmL64Z.j&WACt_QCgCOTA!LknQ(+YL#e9O1ABP\"\"98OX\"WR]YFqH>sM=#=Z;]n>jZ]ds@,oDke6#uQ'/pX0`V=hKtjZ7-sR,.^\"_C1+ORHYVGh&Jkru_O-8FQ26HQpr+%V*4Ytf<Y7,t%NP9'$NQ<j!15nhNl1<5q/Jr+*&Li6%!Jd#c;cNt_:;S]frboTSO^>GDqWXi*b10;LmbY<bU@Yjbd'_]gZ+Ya9'kd,eIA`VhKr`8l-BT8Xumi!Qp'as1q&2M;p4u71q&*[G;?VkKQ\\_XS6eW2p^kuC_r[UQ9Yf),Pt2ReL.@%m:oHI8C.qONT!n(JlquJEBSogDp]8n^_Yur<,dasJgM!e\\'>BC1\\NBH$#R$>h\"8B/jg\"d\\F&Zl(oa\\/Q4,*F+ldl*,cc?-AG*^SmKZ>)O>_asU-a=;kNHuW,&4bTc9XY4^V#@bE7hZM@Cn-'dmiZc5'87JIt\"1h)cVB28%(`_ea,/QsH!Nq)%1W/iq\"u7AMEQ)0#=2>28]X.9jqYI0N17_Q:a@\\Jk*UY<=6;8b=4*ak`2D\\0G`_Z/[>XCZ9HOPX-]h\",k8e\"ja;?K:*;Ua/ZTo<%h1)^5I6+Fq4EXA'*cr3#jnUeMtXF^51Lk.G*Y&sgu)OIU;>[EO+EVMRIB:^:.,B00L'%Y?mTu6*E56^%/nV:!/RK#L3C1k\\\"2uL8[#P>L?olHCecf]4:6en;?#a_8o:i&%',uDM/o#Yi\")Z#S0GS6XH)8'Jc0iI&u,^p9VKHr4>&5P.<N&ob<UL[Jlp)];/iNp[Gdtp>j[MO\"fWS!g+L'?(u[aVK%T`Mk=Q0/1jXB_]dfM0-hW/d3rAQ02EXMZjL7i'`4n5iGc?KrAVbV3Z(1%R!7O#b6SNeRr8!\"eU,AdS\"=.$,)73\\<^hlnI?Nbs7g30J)k[q;*$o_MF11NCquZ&u'jZlW_8L@8jFf,5WPA;#H1F;!s,%?s^+NN;BKLFPFmOYnpVgI(DlJ[e6[G<1iso1\"6G^8I%P$.$`f\")M-[g43k\"(d/mo+$O,oi*akb[Q'V=ud<dcAN7nq@!^6'/eW]nO$;R1k,1'@G/%$+H0+?G@)Vctk\"<i)KHM(&3l4I[o<t0M7ZaCjE4F^ka=4FC0o/B.`5@j>Q\\&dWC.$HMlSLd4h?@^\\o`J$GNHF,FR\"mCS\"-\"tnAWOiY%AWRM[FgIH8A9hu<jeJS`AJRKnC2b*0qul2UZ]['-'ZIZ*Vt6?F*><MkE^en6*6(IbhZK3N:H/b!YUfZs&%1.WQH!St*XbD9S/^qf1NEff,\"ZbM8-W.c`Tcnp[&f&OT+D/.j9ZZ2k(T*J1Qhk4Y1gBq4G=B3fCCmJSKt`YrR!Us>TsoND0uIKK.3,DHh!l;B1L49^[nLUNZ%`BKHB6MkplI%gLi)kYSY'X*\\]j.6Z-XAFRdqfh32iS/=+d>b(:E71E3EGG1ua1:98G]lJkXlGlp5h*C=\"n:N]DV_=<N'l[_;Qps8gDe3]rA\\N/=`5SnH4E\"\"O<m$O.#J'JE+<V1u:PF&p:F!`q2L]\"Q]Cj3D0:?mOV(l$8YA]pi\\20/Q0&39^+AAeokbnH9]-)qRm;1>0:&4p2np^A]#o[ld`Wg':ts6pn^9ln^JbWp.*Q:0XG@Tl*2+d0;a6+!Hk!@5^oF;nt/-uR-n>&%.#TJ`#@p6(WDR\"uDXUSC>k>6HQ8^g=I82FFj\\S_1HTEEYc4SYJ;Z^^,+MJUj7t^n,M5Q3aKMd=5QS9=pm&Z*ZPkf[MJOpB\\q9ooJ1]Edr<@5!N\\^HjV6rJGn*.S'CDR'lX2dl\\PHtq$[\">q/\\s`E4Ws96s5OK*Sr1:i!%[,jfm*;h[jEpV&P(hP60TeQZYYk%`B[dd$T@!&+<rSN9OgA%-i[\\T,%UX-nh%(Yjk>,AlKjIe1uT,m-31<fmC$NB7H\"k/Xn-AD8&7`d',orbqB\\FC\"O8>21$!\"[=WB47q,1X+@bh?CT.D<784:9g?JG%cC\":@r4P=R)>og1\"ARqR%3H@G]\"7-!./\\Nf\"l#]Ym<J0bj4P\"eUkK0l/r0LD/@teg$Me^:\"Fric']W0@<(kN;/;:=$@q&Yq,,*Fh<7rT1UWsK-,SG-me@nFJ`8D<i1iecM>G>YA*$I[P.N)ELa:K*sVC*e/!PZlj6@*Mm3ZFud/7+*s-m21n?r[sq!I*qXc^s2-\"Ge8!TArJA;O]@$bZ;\"uH=HESNq(fOd_qh8HhW>&8jo?Qh@JXaXAX[][f+,HUSk-$=+m/6ne)@\\J]c\"Fc-UK$b[$LfjD!3jekfH\"`Fhk:l?$+h;FG;aR1QoICo+Std=)%O`]4<j(ZPt&\\:!B^QLkFUEEr?!>WSH)kR%5=)<5Q+Y*E[Z`B%\\Z!2=M-V[LXL@pB>.]*Hk+Y:'jY>Yp!4ThRG$c1b'`=VE3HS@l\"jd;*D/g<plT8j)K,8#\"Rj4ajLjTi89h!L>$l^L8NnJQ[\\h2.?EX$M,=F$7\"<n\"K]D\\icK)$E4d-@Q#1sJ8F%_)rt.k\\6,#ki\"!k&]GF3M,nV7-eT.ncNU;9B?!e\\R_g[7Z^8ebM#8Z63L@giQ290S@<$GZ)#2ZeRsIV]K?O>7NocGl#C3ueJ(%0SC4`gAJ<2(C/s59Kab\\km'An`^!>T/ON7;;3l=H*Gg:/XIGDB\"]*qLlbc!f;YiN7E\\4i+)ikF3D(\"E8;IX'KN;e[;7h6LLjomHA6G?VW.HR[%fiK?4[fb\\pC]2OBof#<@r-LLN[(uNVAkNqV/M6s,IVM7&=g\"B/W*Zq.6\"a@k!cI9)qD(%mqO*X6?^IH`>Id[l%(p)+e;F_/6,K,A*!81+ltAu9/)BFoL9nk]2B_&rMsIEQ)Im$&1K!\"\\GTe[rVm#h6='&VR(atD[GMU)$q(GaliICmbXP=n=@737+DifVOu@WM)S2khUZbJi@%'oL>F8*uG>aqU[Y7S91BDJ]W)T:Q&1aTa5i>3q&?7pis!3OcL/:SfV+PSn\\b$dX[Fj2jcGW!q$IoAN-tu.dVe_pRI]cZdLN5O)3IQ^lAe8i+H9J,\\;e!ft<4G0DA-+e!n+\\:XSd:K*MloO]*E%[G'2U1d$qH:2UHR2XU24qqTD>7LG'Gh5S/q#?R!(u\\bmXaj4M./`Blai(i):dA9h7;b-j>tBdACjOGrF=?PL9Mf];C7i-ZpL6/C))r5-A\\$&4d9GFi-.RcHOLK,5J`(I`+<NN9JMp:E5M@P@ur\"M*[F(18BUO&^0kbSHf&c/`Rn$GhamnC[4@$-V[jr<4-=4<R[t)PBo1Sg=60.afeS[k8%-\"/j;d3WNieH4ne?b.eWc;H\\?#P@Mu80\"E`CA1rR@J\\s0T%/Eok)s3%2oAfPE@P;pBcr\\XMrI7ne!r[/Rsf^SNY4c3Ql65AaRd;J!#\"+!$sB,h2/?BWpr!1;gO;87[]\\&9;qDRZDOZ8jJQ@*oo@=GoMG+eu;F=UEJ9\\]Gidm=?4RWj:+Ke\"^)bU[F)3,5QP^dH><N@E[sko7KIm2>`FM3'`e*GN`;I-$EpD*d_/3,s:%D@T*e/_q++FeZIqJD+%ggr1`#MZQVdi6Wlb>&Ah^.X-j(:aTNL%kYZSX#<jkWFR*4Oe9*1&d6.SY_3`aa*70\"WhuMn9l`U9Zg#`7O%\"qi(=30maJH[<NIZhN`nQ@I!@\"ZWHQpf^G4BT*L7M+0:f,OCS#0dADG,#,QKm$ASM^FY@W:[)'[V7MBCDpslMSV6\"\"X]5&mYk8\"d%J?eS>*1bV'S<W<Yh0P-nMo7e_l\"g>'`iSTj%JH=KC*dmhW#X/o1OX,[#&llEO,k_H,0a85_P/jeMgknWe11WJ7mtC3cZRm![d80E9'U&E)M^_`<P*)1r1;\\&penSarmML3tto'X=2PQjWFWV^q`)-M+Q/$6faIr`W[eL4i(u+7HMGbp4`95\\t/VC_iKZA+Ln$Q^Yg7VP#mCB;q\"5Ll9PY;'l2e92aG\\K3l3e>fduWL\\[*2B]erGPt)lmi+&0%Zt5E9-n47Ipt0+ZPINcD\\(FqP,/KC9(0c73CdO1JL:.baCl4UcL&___)4IWOMN2[t=P:MZqd(0TSi;83qkop6bN_e=>k1??&12(\\N=`Jl5Ka#erf?Y8`K7)a8-FX'e4l,m7EC\\XMq:XC(t_ZOoPjqBok:r>QVk+?:jS+\\4X@]Uoi0,a>+VR+[7UcR7;%/EF:r6+Y:2H9!r;m=7fq[8q8<r-+^/s[3hHB;E\"q$]0?`6MaYi_Ahn.h&$t#%ri5L&R5YCN&R#Q(m!&&2gJ_OlT@hu#Z^hV7+ngYb'\"F.=CV1So+f=/c/f8!(/g&@!Y0Sd1@d[u(3fl$iTh7>=M!+Qfdlj1Ql$T9-uf)^/9#r<7^jU`7VfaN1t05Ze<B;+<:N\\R'M@`CZZW,\"%c3T)_6eq4&`npk7-kS#cmYA%AW)JmGmd<Jr1+kV9i&dJKIkRDjp-oU8]#RBAUU-AtOorQC(Sq18tW*o&A2N#e:f_r's9&K?04S\\L<nt1DtJ,Ncs6dYD[2'c<g)M1b'g\\/jJ];;Ts$O]ICPckhh/6Xed*2ofe-M3LWp=;17jVGB#gt,V'^\\NnM1T\"MG>7.X.bTHtRO18KuX7601:[+.#\\P,-Gg03<9MQ>jdN)T+\"Y/h7:QPn<$O89S9_mdYG4B\"bKKHouO,A>/aW*+&?BU'*mK$X^TIJcqHeCknMB(YpN;l`8B`slnUnLdb+c,Be4XT7ZV+cLo0`A\"as'bZn)PEHYPl]N3B1KW`l@5c6baPX.=WE9<!LLDW::GUtC/8r:6BKLRLbs:Tg*bL^4s/9Ue4@ajfUr@Vil*PgAH>no$\")&\"D,&r=\"PbP;24CG,L[\\SJa>3iM/hJ1pMT%`67C$@O8=*2hB=&?h!:)C,qV5^#%k:*2G7Zr\\J`0i+e1@=/ALU45%O7.K&lMj'49]_hKh6Q'ta(p_XIBqh&f+u\"\\DZ2_onl>L<-g6*\\l+:9sMpGH@9Nb@uZ0YlcI@D;\"lu>&tpu1f+7O=fG8[`48r?\\XMYS_-Ja4c`[=j-s*okNVHMji-Iif?Nu>gNi_/F8aWXZ`df,T0f3],/T1[O76sX0\"uH+fq^`ba+Eo>#UF>A-2(M2AOb&N]Z3ng^:'fh-h>_M5!%8($r$3BQhW;<+iHVeJXDsJTad::=u&_!SY()d'kgL1Z=$X`o&sds#8qoMruk[\"RK8O\"h17*0F3D*U7D?,`pAQNa^k3Q3l5Og./=WPm@81(p(1V1?nIpI/%G>m+&+$Fk!C(ebMa\\NF*>)R7m!a!T;J$Go#/=\"A8qQ*f::$,ia6B?4!^>kJ09naQP*Ri!7XVq:pC1-(mdVYntlQ/$TR/=_R.=L6ikYnSj_$u>#=NKBb\"6CectY(@j^G/Y=!7Z54<fufkdo!aT6HTMSQQ-F$>Y6O'C#C&l=-%2BP^QUJDZr\\P<Q8c,h;(6jtm=Ybh[tIO$]s>6K]$2^9se.r5gD(ZH-8e;?497)eLNKj2giR@BBJZ`$e_>s7&GY$JBHSut*CPL!E>R6.)=n6(f93bs!7!HVIPq+P]!fa@>*Y*_7m`R)7aRu^lIQX2oVma5U\"lhaJFd!pK&ZD6kD4]GPC_.Z97K@,jmX22XYk&e3H*9D;N#t8-!-$*SF\"`4!u>XFDsA.*u-ZeZXtI:d,O:Qo%U\\D?MfB%q\\:;,_;N$PCX&jAE51\".3pJR=KU,L<I$cOBH`pmC3J?qQ9O%_'8]5b=/Tu(4uoU@c$MjZQK.I@_.%n_PSo*o2\"r7hgHRR*?_bnb!0^5ULZ<YhH'5)ME6W^D0T+>DO.?,0i,40i!lGloc^i?jtgWd<Yp_ml94iM9=Hi%3V\"CO'#5hZN?p.eP0B/nQ5.2V*6gg2<Zk-\"2j20f,sWRI#2!`Wr(dm%RX*@eJ;S%]D8nAE:RsiPfo)tPMHWTre+O0DXq\"9g(ig/J\"V\\)eR63sY)6kuT(RbAnPCUq0BEYG?UCk]ej%Ue<LcRhtNHtiKeloO\"T@7TFr&!RcU!#C&9>Y4[h\"+,N4u>?_Le2d`QQnkM7=j%5C-KA<eEu;bG[UGoB#ok\"ioJ\\JPe;Ah9Ab9I;l;07I;_qJ_(FT8UgjfO]i!8bTZA&93;*tD'oE2IXYY%+oQK$sZS<^)9$<Jjmj+B92Aclog+XFeAousHbm&:TGOG&1U(*SiZZS=2.9.24V]*,`]9jku>[<b7*Pp=]B\\[.PV;#lKU3k%%h\"6osYGPZKf6\"dkYNb)FeS,F1,BX505Xqdhj0TtHR\\>XAU+P!B&M(94%/4Ge)'0F\"C*,0H(SB&X83DGiT;#B:L*p:gF_KWf=OZQk\"<>+_XTN;t?9IJjZBm$1//6H=kZ*jk8YC0\\d:1hT&Hm\\ZN$>DWPR>;cK7Y9g>q'^A5Q?-0b:fVjheP\"P);6&2T-[[!]oj,<`^1ng&G2KIiQQTXLuO-.(Y57&/i8HF9mD?W0Vgh^Udui/3l_7j_eh?j>\\ZkF@9C\\%dYFg>\\8.%pf.\\O-0Ua0M%UdNq&ctcsBElgkf(43pr62h,^_nj)CMlVJdk%.6(4AS-&!`itr;>\\h@nV7dD\"dqLfT^gC^B_pur%N!_]00S@^O-67EuM;+G;GX7B$[\"Ceq8$^Sbr:SFFHlXP/<+fTa_h?_^#VofR+!s1iKY<@k6,V\"9rq1/M/PK/bt&1P2^_UemeoS?SFNVrH-2:<(hhIesGo:I_OGEU7N/tOQ/mi^*=Q5Y@mpi@=U^2qB3dOT0E3Y-u[5)KBMgrQE@a[Q?24CDL0G\"Mg$aY[IQu1IJpcZZ:DTOJ8W+#h>U7rVjBP42ufImFO#hor=l\\mjBXTp%8pA'hF56h#R<]e01OAClAYR%?=cC)jQ/h90]EX^;9:Eds$8,(CPPlJm2SeV-0'>Z%43W\"1bW?u_T!,p/hp7]*&Rt/dsQMN7LN]\"HUp2aki/mA<YnRF\"oh,Z\\gad_A$%UO)m;au4d+qr`I`u-$>Unm,C5&8JG19sfn-b6CF*3dHc&#mD<\"i6D:DB8SS\\ITqAH'`=s@4dFQlkXqPTcoE0'oVcJ1t*-!rZ\\)L>Rgb&-^=BTZ/ja)_e\"PJGki+:/\"'27+NM5O=6LQQe'U6g!98L^GjMJI]ek`@OjV:NGXG'A7mPA4[i><dYD0CCOKu]9_=Sr)O>!oSAITV%p6Y(@BmM`\"]77&Cro%K?h^:,P\"!,E6RH8Y/OXeOCK*04J=kLNao-\"'o'GKY@XGkD=P.o&(2Q6q8i7%+%Gft\\poroB^&!,/`J$solCs_OWn8>PF,>m%er>.aiDu\":F%q=N:faK%Dmk0P=]B--JJ^f(\"daV#pp5or)-5\"'/:]$?nIR&C=7/7b&<<5Z(UM?qguY0lP(oJmq7XYpnb6*>2umPDQP`*XbF_UH\\>Tu4;P3S\\]`.pH@5n-%\\)g2;qH%(q47>QaR>]baeG3ms!3M7N&6#O3_`&'muUF'7Y5PT]qVcMl\"DLl\\H+Z&)N<g)`s-cD5jL:_\\a=rmMet/GTm<7O]13*^<j;sJ_&jC,$/1NH5lS^8oS]C--Jctprh6sr.o3f's'soA5=\"m;-)\\ksIfSkc7fJ[Ke$O`1:a.o%Nj]!`Jl?3fnLhgb@#WQ<oLttl#T/a[;\\FY6UDZS(-Ebq,Q8,Jk+XTWLU59J,Tqq4(-1;K//sbdeo+IT^m9)*]:.[+bb%f?t*&\\)gU.I$\"/NAJ]9mc]&LS5bZ&Di8Ph+\"cbr*Yh$k+++W6#0)31#5*Xen)mPPuh-')`HrbX3fth3QC7f`dO_$qHC5/(2Tb-+IprQk43pXc)%4Y,1=ND.$!=B$pX`^ABjX!,!g2kle.;oNf].WOILmR^5m3D!oJ`mZX9lh<HI0Q^\\oXkr`/s<_co>$Eok.85*I>:ql[..7U2'7^#%#u]rUs[ocHl2W;,HK-XC!6bcFScB`SF<CAWlP6*^lgQd\"1%\"HC69o*_'S!+Y&oV?6qa6lnp?,pm:_N\"o<Ietq$!Xm<n07nNlC(1(b=C]]d=m@iMQDUE-G?HSmb$VjBCZO?pI*s(NL=TF+h;SWNbTp/r\"@VS6@4i<Ro9t-p5;`/8U)P7)3'<;eH4k4EXQmOgUM4Oj2Vn9ER@b6:9Sj)!pM1$$5G]\\.3,B,hr\"G<D&WpLg(=8r184._b0T\"X*S>Mh'JrUf03IsJ?)@,$W_lR!\\l`=sRE54eP4[4.t<naJ8sZEmn2:-QC=h9L,;J#G2A>\\\\#lY8F>=W*?L[:]:C:b9%=]^DGs%q?3SEcInlKd#LS+2mXg:WJQ.'8LBq9#3ai\"icZDB_k\"_&)=*9<PrCUrJ1nM^;7:)i\"$oB7T*:R@S;GKVYK9#EN0hOr>>E;jK%[p./t-+dbeN\"YDXl#M?Y,8sf>hINU.9EMFb]d+@A>L@Qt#\\>OGlYu+A`u8\\*J#H)_X,6B'*MHP[nd>Jr;f$gc-+%?*#cPZsts5P*VQ$g]oQ:%r>+0Sa7<d*uq40$I94e00U,7\"lUjR&)eQkD38?7&5f`h0mo^+2e_kVC/r(0jJo<,@ph_Vk+]h^Vbl$i`k8rtQ;s&lO,6,<ca%;GAm(+^a.\\qL.S=iEdX><64]b6HXcd[HZ9hr!dl:3K%$a4^S5*H38hLCMZ,dU#\"[O?n-*%cjC>u[;Q.-C<jp5cD-\\J4n2:O/hp)C;*6rhMQZUH9g%Hd<,R$838g,B4_%ERYr5`LtDI'*+<BZ*7a$;)4?K1N:<2A-q#8^>EWH&t)a&4@g:eV=-]Q(u'>O#R\\Un#K!Fb\\=HJT5FIZRne3lSEi)MRp7,LaYC_6bu8nOD[C>[6=IX:;5jCTHPUIThNF6;n+)BeajQVp/d('%E-)qO'uOLHd9q\\8[>EmHT*+U85()3s\\HD_QqiqG6`1Zb0jSH4]G)il_Yl6Jk-PaetZfgH%pH9d'aa]H!bA4RL0#'\\HI,Q*Eq=nGJ]_srMO`bQ+5CQNp-SL)__LD/3IJjO,ga^pHrD('8PHLI1,Aqo1Mm7,K,755Gk_@+,Y3,uBV0@7PN/-mH)(N8$&`VAf5cqQ46hnL;Dub(aWt$hDT#bu%%.7q4n?o4(;&<j<?hiWpLL*1kT-&@Oei?91hh^`IE5@3Y;!HS9N>/jH,rF'%>/W?A;0%Juf8)gX9/9X52EdhqJ])jk'(8duKf8()TMo.EiMa_!ite3J3@'l`PJ.@hH<bd_rMq_iFY&!jlQT5NiQ]2P&T-J5L,T_\\'i>lfQQYlsSipJImlT-I%4;N(2>IP(9HP.p%Q6@RXf&C$Qo;D@K\"jI!AEeH'Lom?@ZQE\\D5WE+k=H%F4f.#@c;5AUnj43u)';U$g\"1fo`hHL$TpF>,#?DBL]GSP1IDeF$=T*\"HLF#R4dFXJ.m-'e7T%+r<LK#QUZL]?KRr&:A=rt4\\u+!^2(=So.PG(b8I>ot<W(JR9VrdU.uTJPdqYo9ZALlW#E\"q^cYH['#E]aZWRaid>`Bk%/=WRlK/Q(=qho?Q4QdVZ.SA?]\\8\\s1Ie'MmsfU/'do3qR/VIho>E>/k6lW'>[37aKI/`lJETm*#V@\"e`8F9G=ID:D56&+^a3\"Z*opfIkeJ3kVk_u]L7q'lC>FB.]D[06ZSr>Lo=a-SHu<:I(Uk21T]8WSlfA@bRY@W>K??!biSabEKPA]^KdkGm]jbWO&[q4Zi)/+XBYd3Ehtl.Vil`CnjU%nhFeL(b3$sNh]CH>-#JC/a!<)fK=@WtA-g7aO<Ga!;(*Ii-T%p`0Os/SCII#IF*\\;t1_rn*KD+((g6gY!=uCLi@q7\"W3-7b7gMnXqP8WRdSS5;iH+2EpoN?7^!/.I\"R/rA42@g?Hn<:fT<g([W0,)Jb1XJt\"Ys)f#P8V_MOhjT.K5h,Zs8&5US+:9`fDp**!/mP%A2fT'D3d+t4Tq[#L3[GXp9qZNr/+NC&u^nN3ho!f1+o==V_o_H'>m^S,@\\sa$B1a>e21_=>IBo'dA3g#XA/EV90<Prj#85RXXY-U&\\ZVM3'4IlC_BHE-\\HmpUIL_gU0(9jZ\\s6R84ip3,$J0Wf^T*u+b@qZqIY5?Wk5);]fpMge7h]\"Kkjmr(a..r^LfsWQlS9LX34Q$>s5sfmb<I,hc)a\\fFI\\[,J3$H?Khj[5'Uf'$EGIl\\qc1pGk?6'jRGhgP;<[\\0WW#)a*M$7\"+ItqY[+P5e$*[[KkeC6k]59YD9gkF[E6WV(-S>QL'P)S>u$a8CpVh>%u;;3Z)0X]nFr<^c[shpJ_D?o*Rln2m]N!cIJ<#<o$naB`g\"\\L1LH`uJ<gt\\p?7^hVTtWUS'0@BFMM?kZ1?=qEu1YHK)aPI7#p\"VChWL=iPX'\\b`t[P\"U(Ug#tY@]8oJ]RBo_bBQ^Y,b;!ED@h@5u[+ZR^;[%B?P>H;UF`<PKsqLi4gJrR[dfU:.BXOn*fc4!f27*D/:Ri/J6EmlQICht(^AcmjIlH'fm!ULLSNkHAK&>/E'3!S(J-QM&B?oH6j#/ML$*1Y/OE<aA'CH+Bt(N5AD0[jF-a&dM0?EpEenY)i$Zg%:fZf+dCnVJu;ekBOI_kR;e_+TQlb(bPdL>Raj!1VE<Q6.`CTtq3CEX@/ZN!=h\"K5^/q5g:[3rQ:;ofgQ\\4SZ3SeEqG_*`?i\"9555EUr*0./IbfnL/jBg^al+o7Dsd8$0DZ)Hkk[2!0]Odcf@E=[XKUaJ*mS!AUO,.UR+l'5\"A]%@5kZ%,>B86TMeOr_b$a_mjUpOl_faHJ/L+Zl9)0q2jn(h%Q>tI(kKRAJo\"r>Gd$E`52Rb]*U\"6%dRhlJN0m)+<iI:fWVB2.,hjc`NB\\@!6*1;NsmVcdt\\j3]7FOL<F;$)egI>d)RS:I=O1\"2N32oO65&C8lFFL@RFnQ>?q(7R\"T]BI.Y+N6kg89)S)8;,t_2\"iUoCE&j]rIs+[RKb8cfKZ6oa4>)tCSUe.gamp^\"4^W?Y\".OQKHJF'^F2ZH86PK#jd=R7&$dIOLCl(@]auh2&L4O6)&$!PighIQI#V!1UHRR:]$o)lfc3KQ+4DBTTW&qu>CGq%pYd>+:We#t=6lI$o<'&YrK4:tHJtikOkp4R?;UMS%$PTTn32[s+>b+#mn>OA'U)22$H>TSRKGY5ViFa3^2TY@c1j#'7LU:rWqaQ$H*DM7li!cc^HVN*qX:HuQW5)PAbBOKF7M,dcF>t5h`kVhS^;HYg>qAu0khD_Lkh0>S]`Q$(^JX7&<fY^o(;cFHO[%/5bA&GU_@6Or7FCCs)A9ZWWBoV1ZC>YCmr;^L-sT^#h2k-,M7@oN;9[ROeZ+*;g7Bs>(5_hQ1>0Mp.4/p*YincPUFORi9&qb0C8_0&jcZ/P2,.b8IMt*-^j[mTORL7j9.Vep+1R\\f<rOS]n?l(f6\"M,DSo6&E\".XgZ_?sG,_iY7Pb?VJ2K;d_YfO-6(>=s1T%:,BYSd!VYb<j:^Blt9P<A/eT&ekg1ZD1=ZQcQjC.8;Q5$+>0e)c#QpT3oiVm@1D[i`2)UpV^qiQ/DoC:)nWid4%0;]Xl*+(//UfU%#X\\;ge<Nq/WKfLm\"R6[`f)^SC0H@>e%/*%0j#<(Hk,/k(U$A@@S?'cIYR\\\">*(JB[AIni)YhrLHgrQ]gp%d<9t8g0pnCnr-+$gri<<[U2`(.lXi=`#Ehgd3O1>J9r=l>5:+p??/dfI^`TLWb63^\\A1BUW_up=q]NJ.l4s=&W`0l=7H84U'%_CPVG]o<4R<Z\\K&h%Y,]TPei1>/YQ2Yn1+reJu9_r[?Q1$e%9AljnF\\\\P=_T7^.'1/!%j@4eg#P[D<Wiu.HfE[\\6:u%[7mE)C*1WPKtBs4'AEIR%>[Cmp%H^!/n_DeMYVQDSMG$23GkV.4Eg8!3,eP+j9N\\\\(>V3%Oj/o]SO\"a#:q=7nhT#LibOZ*;PKC6*27c2AK1B])@gD3a!DjTMKFmtjPeq?Zd^UJW&2cS&aW+Q6-ugKIGL6*bd@l$u(?;uhl@7\"7g,U;u&Q65$lYV%\\L6:6j^Y\"a`lBaiSd9&n'P;[/kKR@+f0VC+&E^_%,<7Q]C<bO.5ol&l-p*K_8L3CpUT4:,%\\<:5'rm^n8lS?a1g+CZ8dD0C%IL0qbpS5#1G*^J8T\\pR2ps'^IFbH>2Ae#?=9shan1.Sm\\:'1aQ];PdK;mY(O#)Bt_Uj\\UA(\"E^67oEE9\\6%<f<+1S[/\"KVlS7176WQlSjPd$m..G=d-0NVfV!=)a;$Y\\YK;8Tu.#*om`,.h\"p$bhVM8[<8`u-k19F.?#_gJ#ek7ed55P>aU(/ei>FJ^Zt!G3c@>s!qdLC3VgR?>'_<W\"Rt$qm`NS3\".\"VCS`?=7^f%M;6J%c8@Z(JPIPCV]%Iq$kdBm55&1?)0Cl#fhPK9uXgf_.?t<(R/hiF]:uSI7sq!SfLH@J(986/[;W8T7!UMUeqa`%u\\SRRkM(Ujd[CSqVeeg?V7\\oMFf$Um-ZZC<q`X5?t'FpER[&K*35Uh)L)97\\0j??I'gH'$doc-8Hk=>$\"5k\"J1Yc)010;HJRc(o7N9'\\]OYul1L8NkD(fA,YEW1P:2,em\"LiWao_ka]3C-WkprGHC,Z1bDFT]?7=2ONDX7[mW*#HC1#=oocLJ:VL.:ZGC[E'')-<8`4&mLp)##Q3@#&J+`r$:3.khs[)2s0oYOBbRL&K<B.[0lbIkt_<CD&\\[>Ba#PXuGeu*X,%E5=\"UMSc&;Pjia\"i'?PZJ`+2f`;M[5!=VqZ]@6>7QM1qqJ/BliJJV=DPAmpK508YEfc^sO3A\\sdPh_M?G$am0Vrn;9sg\"lK3?e$i@6MBu8#NT.cI<ZIk2[qC&gS/\\s3!s6tRn+<17O4LaRDmF.5\\blLd+R!1<aCR)moM2Y\\>aGT8jG%lng@EgRq>R$&5Y-#W92Ng\"I.-b5m?9Qc>IDdjTNY(NCK%%I0IcO5Zs6Gou]CD>,/d1Lgjm*A%m[JUZ?e<>+-naN],QWY^3&:F/&>cQkL`I8u[lhMuoA>Lt5Y#:+Dt<`P\\&j8c&k3a\\:.^.rDEU:b&8i::,H^F-*cdNnG%Q%_\"g/Zos*[KM'\\,!_,;2SqPj:4,qD7.db^HUjWF<%\\'A_OnP(:7<CcLIbRr&I([lkSJ$R;VskH:;;Pb!gHXEl-0k9l+lcK@;a2X5^PMPNqnGPds,IrendYtmXAHb[anVq[mGEP;H`Q0?+T7?1YKVjS04NLop2No?WS2e[df(ic9F#8r8+\"'^['+F-9)gQ+rg1RQc\\^4+@[]mcm9sN+k388#Xr>uJ_^.l2qGL4o#&24<*%jh*]9;`)9'@J!s%aBbi\"ckCk\\)2lNjp&/2:N5cU##9AV@mbAmcY2$Cu[L0_=\"h5eVr[tF8OA<4hK2,F#MT(,!!e:d06c;U4tQKs(gf0YXcU\\eJ6O`TD1:YHu@j&gu1VPp&G!HqtH\\obL(Y[[=<`)BuTsr+\"0e9S%E+lA#!\\oQSmjgq=4DrXrj-;P*MiHJ*fMCnMU.(G:Z43)(^gq2G3Up0Teg`@eoA>9RB8HV'ANo:/Q>S;,7p,o^`mU^>lI7CPV<Wl1(1@9;hG3q\"XHVrY#XMH$]t`T02>a<iE.'W*_Xl^*a>Z4>APf_:rl[l5MM7e%KS?N%%mC.pOCd`uBF%K?Ees(8\\XNI4\"EoJ+1@b0&5+\\*bQ&-&CQb3#5MF:#\\O_9Ns3C/iI;,d'++.-*XP^\",n#\\L/'V8@0u<.[kW\"XMh\\L>>'I#:2$<e.,g101)Eu[065FEtW[1`f9O(iq,X+-_7X$4+n7e##/6QErBq^3Y:]7M!Cf`7'C-8`XAig:cZimG+G:N_[ncH-N-F,DWKW\"<j%3=CY'3+$Q`L^hbUEH>N+c^nbcra4[!\"$DI@rHHPoSaA5>/XpS!B%%kn)G(2;=HJ3m+nUdcPE)<7&ASDo8ok/uWi.0EL*C._@%h9?ap14$U\\H::BLGhh;okQcF3`!I'$u-=c[DBX8D2*sk*5VQrVaD[Do&_#RB^0J,9KTr2f/7&B9t5RZLmJs_hYY#W4t0&0Sg[,rk[=)bIBJQ!&531_0=,ZgZ<:nN?_FpZq+qpkV;bf_.gCp$+tf&.[:*@4<d8teXd]EFi@5/$m^3]jQTo@>p@0km^DLO=*>D2Q'.J,WYh`H`3]cEdJ$jfFUGps=,tJ>\\`gTDp9)JZ\\Jh/A8M3R[WNN4$o8dB=]J:d$=puK&W_u/E=BOOf0u[W6FOVTbhqdqXMJ:P;:BRr$:Tq=:XDD_MlJ5sjomUH)eJD8QD;$dhgm49.7pjt*DYtGl4?-m)HiWA/IJUb:qXj%$\\#=O-S]Eq@0<b6TSNF%1QJ=ut1hHU4V$CI=-VdofGs;(KH-O9aZ-iBbLFjIp;_=`2_jMqug8kOmp8gBI&D\"hM-=%1H=sOI^?!&6glaM*NY[gKV'h;S/RhjRWb27M`VT/'Sa])/OEcSBrhIP>s#o5;0B%%1614sLM&:2XU5m%?%!\\o<3%2oN,[HYDArP/G0YCQ2$Vg#7MgV-C[S]O%+043;*B<.mcmF-jYl(.=<GBhTYSW<@WoQkD\"O3Tt37fVU(_u\\gokR^.G*0KVpK@q`r?1``.Q]1Y#+U\"PQ,c[iU8lEoq$DR'1#.%)T[/(1VQ;Ce`A62lQ@fiuIZ!'I7\"`Pm+U,.Lk>$)D2D,&h<h+ZYL>0a-,;\\$DsgakKa*1>@tF!jI:CJT\"9`t7QUo47/do.7pKlQYp5a*%[t-#d<<@R[.uF[j!Rk\\]/=&tk,o\\!cg`LKRu4J*)\\)?KiP-6Jn9cF_.'2cGJut=?rSe2JS<)J0nte>@gCgQ'jN7$B.[\\\"\\'+Q3-iRqO-AhU\\C[ufF3&,9LRli8,*\\fj.$Z9aV9Kg-bb(t)P=8%*/9X[<V44<:M:7s=N\\G7%3S>D4a?ig$FlZ\\PR\"qDmO*+.):-k(Ml?Lcdq8[2*?Nd8IaM\\OMQ0-/Ie)&?fDqJ@q77`tHMK(-Q#E<S0bpp]B4e&H-8F'X=M\"F.g_VGdk6[Idl7>jOU!3qbe't\\cY#[E#7eV@/:H60>lmsTE[WJs^of2\\nP%H\"qZ/U07NBIG!>pHs-Q,G3T;Nk+?@IASk@$i$R_=Oa'X`J617pb:Ea]9$K9`Te=nX<(7j9iK@pb[s?7-H*Hcs2_[UV$uk@rQI82<8>ZK7rYH'>]hs^(C=:T#-@[AHesh.@Un<o];IIfC:Weii8*O7/O,m/A>;_UkI.&b\\Go\\K8W%j1#73\"@I;G4=4LVcPO&IOrHQN._)UK)1^BU++a9Dd.TnB8@g3RU^>!m\"]\\RSU85qm8*5G7'uf3JhCj&%!AqSk(!Nd*u[jXKXu]^f*Pg=5!G\\@X%4rCt7\".7&Pc9A8iXp0,o8ialma0#B\"^LRG^Sfq\"I%:`jcEF-XU=YF$U1Ffef]4gIK(<>[YUO_dh.Q!Te0iqAt29kT;Rgfi,H\\.Tr0?,k!3M)J.A:c;6?*%MF<UgSbcHT)SHrnDMmF)U#J]j']UgI*N4UBb4!4GZO>q@4:Nhh)`ZT*L=QkV7XT:Vk2h9iu[Up[1t;@'77>V\"&gVRIToWJYn)[=Q7a#]&MrT3NcSl'Idfk;;Djra*lF#FY3P-[^G!5?=C(&R#a[:VM\\H?*bFUF)b85m-;#Pq1T5A*,$H3IDHmGG>a$W3)lIj;38HYLLR%p6C,123ql.@pHD!=*;e9P*C`,`V)(5]WF[rtiGR#NnG'q.lL'9O:m\\HW*GVk8Km)3_qBU<]pFO+_k@/OOp)a&+KA`/bnl1s]Od_M;<YD\"q%@+I%dH5^u6mK>V,_o2BWYiOF!o(.F^Q9?+)K)Mnq^oa%7k[Df1LW*`#M^-W4+JEM5['+;$`g2^B$YnHk,)$fj8arB!OK<LNf.K%&!XpQ)ZpVH\\-;SHK<e!cC?O<ZBoB/i>[d_ZZnBh%moOhS2Z3G(*b5>[uHQ,[hb/`]*jG67B++66(>sI\"UfU@sYp1!d+\\21q?N(Vd/'n3S-%8)P;f?nC\\)H8I5'KUO6%k8e\\W)tl)[2sb]\\77la^&[pO\"'RoCI-dWRYeW[:5Oi.]^A[p%))u=%bmi@a7^m7?-VbZ1pUb(=J\\6-+U_@D5>;O3n%u_*R3Au5)=e%%H\"WUejc'`qH@AP(IK;B^lf\\UC&E&o(X:_:o3i6ntgkU>\"MJ.9jQWKC%.'/6TB;U&*J$+kk)X@s`;#,R32rj7,*.:cS;\"9#_nJSmGtFs@I`L)Fhl\"`,6C'9buP+gVai\\Cp1b@-h$0I$bre\\A>o3G&lLucjJ?C;`b2`\"'SkA3&lj\\6Ota61*#Sq\">omV:h6-\\ZueRB_[9s!;6$ogjb$0udh*!uCX>iaN(Thm,<cg6@W^iPDg:1'h>?N!-6MO/GP?nn?1ZLmT'pd4s.I=u=)?d@Z?P<d\\_W#?*#0hnj(D&W3-\"jO6u7^nP*4hLEBSY#gU8IZC0sk:bEddonSrGFX'WJ@D&MTGCk!pPF,,F2^IO+h/UNLjL.=AQMWcE3Rt94&(e*Db$+g:mn6HYupcXi%$O$<d8co-@p5BIAi>kCH_$U0(DKl&G@N,/C]m6M-\"stDI[D1E,,`Kn:9!ZF/B?_+q\"K*9M=L1r*Bp7$fg0Qr(j30\\amun,nP$X,8PU*M8mGUSc75L1B+S<7`WaA=]Fl&Vd2SB-0!<N0)mEo\\X[B=c9R[1&ckL]_1e*iPV0Pf$iKMgE/;((jFec7+![b(c+TFO9TT^\"DgrP2hi19M>hjpD>3_lXlfiuh/:6O0Br)2a9$E<T5e4hJ9!OJ3d\"\"ar>CEVIQi2=FUtf@C[$gUXr@Q@(ZAk56kb?%_g+L[*B(CtomSM&PIb\\![]<,LXJ,Z7B2GN+l\"m7`pu-DeE:QQlX^O^b3:.,iFSn=c/-5HmYW7?HDq9HTaY'$ll;q&3]0A_$i`dIg:a[gVRe-,N5^',oQtK1EV(U[d\"sM0Ym%_KV*\\9I>\"J0V';nD?F,W2Bs_,L[)3Z9l5\\>VejdeKX)UYYC/StYO*$1=8n2F[P1FNK_L9E:Q7@j1OC0>/L_Be\\\\U5kd*$)^>H@%J)>4m4$&;-,cLuSf3>D;c3E0gLtfiMO7=%F(CQ.K>Pp&q,aSToW+3q=rNdfM2hH3)U6:I%PapVO(=:Yra/nRbTd,tYe`8[ZWp%:.W:r!%aLMh1XYYdY]e9]Aj--QB<)?pRK'ig,shZHgA=DZi+'l)._j2K^Y<>Yaa?\\c0dfZ4RlA)igt4C<)BVQgS+Q,6QiOB>@B3:U*H)k^kY).#LB\\mK6E,H4W:<%#:G'R)5AlnQ:C.j,WI7Cp%anP0IgJGjNWlHB:^g\"ZF9ZkBi5]G%SV0o@\"LOlsKIBgU.d'W,J0VX_^s3b47f/Z.6SAD]1@r@m0eg`Y\"pWrg#DCDKHIA1\\^c3l\\O<tFMIr!eF*,n2LYNQd$*=q%8I&'4\\BQ&W@bJR_nFGgJMI4X:GuF>\"]d5k=t.S7$%*5E>R$=-oNI('G!S372(.R_8,t%&Q%Ufb?f?;uS(H45feR>ZgMQk%FNh_$\"i,ADl%/:OA]hO\\OBre!<N5G\\c*,M0JaS>:A+.,>WEjbD#'o5Ka0#6Vbe0Oq(Mf(cd?[[*Uaj7j@9Qr$)r`kYOi!6*6<6BpY;Z,)cFf=)dU]HQ3PE`;c>h._:+deWXN^u^o,ne;'h&FVl`H$OFrV3>6)>7sI(\"sdEuilq^r^sapF@]KGgIDM(lZ+'>94mPU[0TT\"pSE>hMg(W!Zd7q4md>p0K9:un*0(G[8P8O<c*Y-\"__M3$II!d?k,96YpQ;hK4YXcS6;*.kM('+l<]1Z_*)0[0YLXkJ*\"`9F$KVFY51Z^k9',.:_J,AXB5hd!2Io])bU9ki4&2mO9ZuW7im%^/_ok/Q5N28pVqq&;odm-rK>:!J2kW8n\\>`KM.S'Md`j6,'hn56)*D*O-CEpT+8VQ7)4=H&3![`us4/][E\"3VrVl&;K,m``8$f:iXZ72M8g\"hf-a\"n_SCJHQ9#Hg(,:bgJShCst&Cg&;8>ip-j:=duF9]n0&#1fo\\fOe,2DQTR?FM,Pr$n&;2dtME`-c:g:T2?QiP7$u!$IWd,dP9CKgaodr;emAc(l-2ej`(O`OGr45T$ac#ap+rSST1n(<'5u7':;0O6'EE:BObMX5Sfn$o'%SC%Wj:EXQ3Gt2Y!7ndC<+HZbdJOGOEK!(;*PiC0TP?#CN1F\\#f?\"f$fnXlB]48H6G=%C3e!^ioS@U7M=+%IG\\R^4*YnZ0Lju3J^&DuN;&P\"J7.t:QLqUp;[\"D!Q#a7?P\"E3aAgs=QWD5V+5C@f;_2AV[/q]B\"+g\"378>)a7nF,&jDg1hf95>?\"ma5dmlh$EI0Gg87\"od:9Gp:9LPGO=`U,2_&.MjBV4t%bqiQfI0QIP[22eMFep@:],nA=:H>MsAna'&0B]X=#2#lh;(!VV8/igaQKbcY7/T^C>UlhN-,`$!(U,Xn\"b[ph*DDG(2ZJFn(;:\"!Ot_,\"qi5>_H-=.Jd[!^D,%o1.<k=Rb&`E\"6L<cSb2=>.,^dh_M[gZ8JBVpmDHmrPsuHJ+>-Ghu01pJ'sg\\s+Hh<0>Z9sTI%5VmgOKPG9\\@BRh6GAhab`^#!D;Clj89kW.)Q/BGe6sTsHZf;4+d_=NQ+l>F8d+^!6?^'lo.h[RERik$BrK!-t_o0K>LeE+HNn6CjVP=7O4,fa=,/*2]pug^uuX!!C;nT@SJos/M`!?&>?`9a/oui<O$tIYPmnk9Os)UtFJ0$giS#lK+!8Z=L#YP-\"p=@`^H9aVMgXXoHV.0gA^8`,+0mnDgCYp`<23)!3g?9\\LFIE<g-b<3Pgr.DMk!=q[uJASH[d60;rm'r]P2VO$k#f:\\C;cu[uC]-U`g)>'2cZb\\$<o4?g*hsNbWmMBaB);\\2)&\"+s:/QqXNrJhtkJ,T\\M*j&'UDS$O_4!\\!QD`3=1,F3Xu&^`KsQB-n]\\]*8@gi?]%5!VPHm\"R@#4e`<a)BKs]N\\$/F'cAr$IdOD=8iP9_4nG>+VmL3!AqWR_UmUZ8:l_EhV5#5>:9(.k-.S;rn*343Fq(<<]&oqORLs@p28U7F*t]<Q)3Z)'(R#pq3+c..OpI5GWR:<lE'q.'*?@haA_$.XOKUd6P=t)%N*CNJr\\.sDUhPHGGiZB'OLl%8#!jh4\\c)(Xfb/cY/\\P5h2(O\"GHk$\"f@5hAO\"nWT,,gRT*8bHh7'P#SUX^Y\"ADG#%/`kWY(hhH-S%kOu:d?L!\\,m0-VT8U6V1[KN)Y(8bs^Mi!a1DVNT0rO2E:U1K*1fu_bq\".F&)tPb2UM\\a0*._TBp_<%@bZ?%kp)\\R5l,6@e7$?ppYT3)kY$pPu]LGlSQQs)_C#7$=6Wu6\\cpt=,]>]CZ2/r?dgT(i*>)aK4hnFO-SJg]($P$ngD?1%!3OeFk]/*oQfbk2X9Q#6I]`Ao)^(\"/<=^6RI1<BuXM+a!-CCL'?1L(;7L[U6oIAkbn^WC5hK-j<D!\"(+fDEU]2;JqKJQ6&347%RsV+3Lq:Fn9\"B^5_JZ/s4PK82655^QZ=JP+hB!$rUATk#)*PT`sJ8O6X0U>ITU\\hQ'`(hJ:\\OMr4g:Dar=IPTJ\"VYJe(dqb?sZq:@=#^p&VJOMd/SFXtNT;k%CMA-Z>-j/q)nb_r_k]YbfJ5&];$r5md[1i+SO36XI&`t!KV!hab9!ITjXX>fB#^RK+L(BU'S+[X$)$3NpM*T/aAY7CaN$QhpbcALj'S^97ZnTgNCL./RhD)OV\\dg[=g3YgK70Ghk'jKfH%SVVNmX>/sB+D]2I<^,KlYU=8`T3Z&:U,9:[qa.[DO5^eGqB4\"Kg'0^inJa8hFh\\ArKjA4\">j+Q2Dl\"bE`hSF?VX\"]VF6mdS66,qL4aCRi2nmrqDFCq`dUQ\\T#+%FH\"58R#L]I/m!lUYA\\p,Nm5/^>(\"]iM`\"bknl!]k$QeP_SXmEMV-+JTT(BS]:DN/']kFT$bTM[R_2XMU3^CZ!OO*iHJD2paj&.-#cF8O9DkT41\\hSr2_$q=Am/r^HLiYN8Z\\FR3d78A*h#ib?W`<T8\"TC?,gCh=S(]bVhIKPEVc:7jgHfhPP4`PrTjHFS0hBfO<^B(tYjb)6'Ukns=WCE]E*(]3aq398Tu!#oM5K\\^/W]%%Y[!4j%S9J\"WXUl4@b`>4rf!R\\gga@52ZFN!P^N$m91#+$@Qs!\">pRSQc9Y];se;RkqsCiUK/3!8Ts3Pq*OhGaVhG1!CMQ71nuGd)W-aC^#T8CcRV#dU6s`8cc+bBh-\"tG3p>@i8oiR0td1*3CVPl@M^sc86CP\"b4V3'-;bot4s=;tTucU#.AtMqN[h-)Die&E6VeTEhIq_TT+3i&!sWGKs\"tf>e^TRB\"6O[DJ'uj:<EFd*!#AG)rZ/.16Q0E%\"tJskK`S\"]p2`cKPGL)b\\Oa:eSe.I5fKX7a,Tq7Lf-8:,!/tNm2g\"/EYlDYbd\"%r\\bkF8d%/ASr?%pLFcj@DM-8V2rb^PO25an%k'UW!Z9#9ZuaUcV<9S5_2'5H!3Z#cA_Z0tOfb/nsOYJu$l)8RAqn7H_g^jOk+78P*\\%9h_ZL;D$BnF#=VETgp9.abd\"^j\"<sRlOTpn<oss&a.hek]IXQ41Gl_Ma6u4(:W#9#%qgnK;r>,=]eYB?)kY.:V[.7JSiR,fnZ$/?iBb]fi$d!s6b1,%X(%g:3Kn5npk1`MC#+?Gb>hJ#4Lc'HmX0_D\\/ZKm=5@J44RV^1X3-<h>$,W`a]&(dC[\"X'DO/HN^__L+,&(H*lITDJ&(XWLQV#6^0qfj6PNADTedCaBR9XKiSdh0c=$4Y!dAnTCY)5a,J&H+<hgUiN=EXAAdc!XoP7PP\"ri!phhPEI4GU,@n))\\=K+k=Vjq/E+P`@:Sl!7=NYlHHg0u8EO.FPk4/DXI+.mObI,Z&PSB*kE@kTe1=J;7HZ\"s/1);`K*UVd)DA:ieotTVdful\"p!F)+YM:C>KZ5$Y'?P[$M^^Qj%e2C='@Vndi(ckG5M<''9%CmLJqFq.PR0Ha2OVoY(LoqrSQJk'ZGanseMKPsh[f=\\=.lSK]Z?)LeP3qFU?=O-AJn<<)*iL2V@1ralI^CB#Q,rSQgFldY5Va^5HRE\\/6E5el:-hb52C0g$tRbdCDk!F9Wucl0qcl)A9pd:F)Nk(]OJ.8Q&6M$'BFS4KLIJO2srZS'&a@XW[4!^r2DJpPk#\\AEpKAKu2khA6(.,KnT`L%;L&^k^-47O-KS4K620iXiRm8K>q#\\EaSMYt4Cs=AC(b]bl/0`4Fn-\\2gp?F=!I$AD[\".mB4hsSE]J(h&+MCZ&h3\"GYG5b$t2Sg`#nQ]75G&aL6<uEQ&ZGX/F-a_+14%.mgCe*on^EMZtE3e1J3U+&1p\\X+JgQB$'&C;@Aa+,A4[u.CY7?=E].n?#b7XH%s.pfC($@/VREpPl-dFPcjhV,XG!M1WQJ_k.[et$FO@6sn/D37<p\\ND_El*moPu54#.IsLGi8_D@_$_LXcQ@S5g./h?h1cCfq.+_o17s+]C8\"q&/et/#VL.8E05DP0jWcJi?aqU!2,f5EX'P6omghEaRWYf$$^GMPO^tF=jGTXX]*=,'ZJ%KQ@At89>MW;>C,ZT[*s?6S:XOTA:^&A\"BN>j6b7_P=sHe=l@pSciH3kq@OgtYrPR];:)ROk]=T>U+-!]Z'XJ<e-iJ%@?CrP(8INr3C;O3H]i#Xen'_tKXH,*1<RHn:e<!37Yn<7tdGm,X3_Y%e-OQ2H2d72s!)+hZ\"8h?/lT9\\Kd*7d[g4ChdAS(LM=t2$1r#TZ35__VDKT[0;?FNi]%h8KC$C.0<p.K41FLpRQaqZ!IYthou7.>VDjL(kFPgi?j0/>Ya0Ms@qioS)mgm(mPKtjJd'su;LTiS!91'n<TAKr75=$WZ@2@occ$PSgXS+&bp$PSgY7Gi!\"4*GH+mAaAp.kA*cWa_U,%@q_>e@_J5o_m9RoY\"S<([]#2UcXM%gUB8%G/@VFD``js>B)hokTJt8eHb=2(F8CY[FZQ?I1`j2KGHZ'k-EG_=+j^qBqhi>P)K3MPNZ>a;D.%U9#O8%aNtSl;OW:$J1L&%UbhQOqL&?-WN>#1/XuQ0eMB\"J?/d=`567FUr'E9.!a^Nj_s_c6R$_7Hc)),$E:B,eeJGgS^j$#r80;p1,>O?ZNR7Qseg3#UbsttUNAF/%@Pbl4PLC:\"-8pK/80KYjLa(m,7Ycm!.'gMLMAp?53.`'$Ym&OTEZYO0n\"2RZ`JVu*KE%?!ks/W8kd7H^pNPKqBcuNNGIr\"PH/QJhnZTW,F`ZA\"puO//YIujn^k($\"?NoY<lI;esnEg%u5EFP?nVAD#e+=@gGqUf5Z1'Sa89RPIn3SojIJaRu%XH)+ndYc(&V>F_^Lsb0_Ade`iUtk[nX4V?M:W8/#(8DtO$PuE/5BZ>%/Of*1m%bKPO#EGEGQinQqAVqG(YraltcBND2I@!]n\"nMD1p=`'0VJ+%-[mHW=QXf=jjYi*?$q%03N!tK>DVOS\\u3s>%H3?@.YG]/'3sGn[GH9lM^,`F/?S&8[9F0AUb3Q[73b&7f/Js&YjeR;C)*1,NdS-eHt;@=t9%,=3*hY9!HIJ<9-Mq/NkXJj;tIqOaW5&WP5$\\WL'D$m?QCnEo_CAgW6g$-Y\"dZ&I>/FqIF(kBM#Tc[?/bm)4fnD;hQk,KMtX&+-#p5jJ_-QH8K:>ac;W9Cr?HdVJ6km5$]$\\9]&k]*%:+!VcW?-MRr8F\\EdC_f$bgTfZZ(&>=bm:Zs*(Mg]^?B4Un]2mIrikI-,D8eEN=8pE2Z(o8BskWETS9*&_SGMbRE,\"XH4:)(k$`BN%t&DIf0IW,/Xt9\\)Vn=_,4:EX@]Q+r@0\".J3f%ISO\\MgEjV>KK^0.;.=>+F)!DEWCITW0kes:oKAMVV3`Bm)'cQZ`(8f@5:?U=p4+h6<AT$R.1cS[_=Si.h)m+U%/9fTJN\"p8J@Aqgkd_K9WGm2%n9tC&5c6%8-SVgcYj]B.&K-SD)U)Yb9mmI_:)_jU%Y'F+2F-*KoMj*d\"%gkdf]R--!jme&>aA6BC`^eilMsBj`K&jZip[%KDhBbl@/C<+H)n2aq54c_mEJ>9Mj;mLVX%18JkaWabH(q&E!jo;Ypjt$,[!&kB&t_U/EaDf@2ACaJL*?2]'a)?e!]CYBk/pp_rL]mP1Il3SaDPlE.^:Wdhud]fW:UV&YNJTfqFh.45CM0Y<gVpJZ5.:9)o7\\(Hf0Ae]hHm=g]`cf,!<EEY/`GRU%VC^pdauaRN&O3D%24L-NNSCtZCB$a<UFlAb-(/.hD];IkhKeS\"'jqr.=<E=_A\\[(tamZ;2SV\\q;rm:o%GIqLsfcLsiMd`1j&m*e15RN&FFZU/bTrL\"*bo+KY+TTKg#b/r46^1ot\\+65*PJYVkf)&5;jAcB?_aF*$Ni3SD#\\_YF*4\\h2.Ln+tu?Q_%R7^$jl&)b1DVdVZq\\+oQ<n(-Y*H$L@%!rG96_@:??0)NCk'Hh/=m[4.m<YRta,b*Mf]>UIq@OaC`B8(3k9#;R-:30NRjea#nL2!YQkajqjscC11?A>AfI(NCN]]@$]*CD-P+atK)LKfb102Fa\\@2]/eYkWrmGBik+M$mQAi-.9-`WYPI:p[%oP?H\\_'k]VND!Soq9a%QuM=os$C>;WP`csFDr<hB*1<\\<PE:^;aPrU>*\"#cBRpH\"KG;K:OYRaVBP&qO$-%cNmKWX\\ge5gD0I&?*Kr>WgDK!=R%#gc9-U2hQ5_.^1MR\"Yhbd]a:[n6F`md-7mt+]lK=-\\qW3^A^aI*AI]RVQ;-MX:!(_,E_9P\\D6u>F^SZXH62-s!).9\\K\"bih)6]'8;Clp>lNB;l,Ge[]7&LFom=q$^rbG67@fAq+4!3Np6m_OqrR='!.l(C,1:TYo#SkhjWl=0>`7P!0=./_RH&)=Seg:\"m&;.9K@fWjrD-JZEQ=?)do5^nV]]ciRZZ0b^ep,8K1fR!D:Xk*qGU5WAgXXQ56Bgp7Yb9f`V9?t*s-N8_)Q%3,Z+EIm1nX])]fRnuIRU\"d85\"PhHOTs'5QCZJVM&G.6)%rjaQ989Irk]+)a<3KSh[&h[r;rG#6,I+VOeZp*UXV86+/]$)<'8=\"o01q5bH070^p1r:i^jj6.X,aOH?jcZF*\"g8i]+i+W9b:$Y86P#t5gPk:)Wf)RY#rH$k(j*+%:^YKnZ:H8;o5^d>/EHBr(([1SUq0!*fckNrY('u_bNEkEs-+I\"Ses/b4KZ]^>U-Eo+HcqA^aF>[>ech6_=GR)Rd2U\"[oCX3WL*gP)Hqs2+XsGa4TpTO@JGFoq7JbH5'NlX$pVGS&?Q+8YZb$KE`\\`E]F!9NE.52@kSr?QB;qV;Z]$gfkKAN1oWE,LUj9&c\"l-Ujo36c\\GF$;lm\\Hq3GIICiD7\\bHh,F^o9D\\f!jk?%8-kU1Th]',,@*$E=M/HE'FBdW?Es@l1p<u%k<uq[3&W7\\fX3FG&MI2aErPl:94E8gik$7RZst@3B8a+;o]OKEpH$Y+r_Rs5Ym\"1W@c0'PmQ9Rh/^S67*+2PO6q@4!GI1q)=:'HdB'eO2?.+lHX_kseFq\\%`#F0m9O:K>5@hC,9Qro:$)Ig@(Y<c*'.^:]D7kn\"X,Ih:fcc+n`dAj)CAu/FG:H%UnZtse6NMgFeU/>l=jVi;I7A,/):)nN4BNSS9DlFhulu%D'+<g0?k&oDUCdh<V?WU]#()<AfbF/H$+\\WY+Ug%+F3rBn<q!1m)Gg,*rIZI)?'[2BCVV$p[%NF.E%X(-HP!^6d2GG7OBl&>5fZ/C;rKiKa;!&mDrB2&s*5T6S/0mO9?'H3Q\"/*40WQ&6n_B3L^;^Ltf,2GkdT<F'k4%dMGp6,jbW]+Y>EUO[l]A`3N5E8Q6oZcLr6i.f?m)K\\FN:q/'\\Z..K$\"5kl)\"BK'XHP4<=?1siS3W!D_+bqh56Qu';%bGq;gqYV2!1:Mg(=W.P2p:$mC\"@3Oe0$r?ib-R=O:tB4n5:;</*Afq.Sp'j1#WXOiM+;YLrClr)o0F_\"LYL`aD3ToFZ['jREQm,@_Jt3Z4L;H6SroJluH>7#R\\Teo!OCr#dr:abUe<NW)]7M/X00KgVmUSg[Z>\"MVjRPsk@9[s(]k?<pO%<jkhVMs,da)aqOcWfslTKu(jQ][9a$q&L<f:?B+PpE')tKaePdc^t-QeFmJt$D%\"j#?ib9!Y7IOJah`0Dr1:[hk%K&iURS=kA:^AI2+;ZoG$<31c66\"mD%:&P`BL0PS>i4:Eu>\\Zk-eEo#Td8/W%GMNR'T+KVkLBqP]:;9Ob9G?=H\"I;C&JmMAmJPg8&+f:/Eu[86+2V[08E?8Rsl(*]nO96%2kVP#\\OicQ5)FZuY9hf=J=>.-NIV3P-mtE6@Apk@]k2]&Hk;)?.3g':]B[]nj-ECAfB[<ucYO*Ntq+0`<>3N>Af_*.fI8G]`$@Gn$h\\N3(TH2)Er?YpQq,(RH$,GFCrg4;RK\\Roq-sCFd<(V)J0P(_6BR(d!?.>TU)[X!E>90d_c68S4df1+\"!<-/d89lQN#h1,7oY/4\\Z;U-YNuk!QpX;k3XpZ5kr+_]`U`&6aVBNu.oBT_p3B,k]4:*/!;X6f\\O=^tQ*udnjKn?0d.+/qX7]dl+,c\"1n*q+QG6D93so/#:p1OB>VH^8@W>>LP9hbr=?+9IY!eOfue;6\"?Q\"k8;gku)?n:!$_48sQ0pM4$s]XPUb?mh,n\\1&Te4J_jUsl[euI9'eg_n99BU^fIJM864eF^>r4sOHQTnZ#`#1dgiU?E=^f*aLG;1h=l<B[f%\"=Bm$nSEN3RIp`H@'YL[sTAcQtblob-K!O-d\"?\\@*ltO-aRo$KNMT>O`0LsFV/Q,<\\LeE->g#?f^-(f:EgQ\"[BX8h2DHF^b.qB<0H%/*)++g,-c#7*SR1p<fs7qkXZ?=m*\"Qu!>=?mAIf`sOmS2>p%M*plp><flIL>EDambJY-%1pmYq9e32',[7=uY0P]I5+';^/L.]V&En=(Gr.M6G3>nm6>o[dh%AZGan79X1n>E%9KYGT+[NV6K+Af$[*A+B@=R!#p`%_Vt>8+9md)\"SdFSTR6XHa@]W%h[ZG*^%+%V=8(V5dIE0g&ufbT'B]^@OdFumXO:\\):EhdnF`fPH3e[Z6BI(1]PWpWHeh<:6+`=hF8Teh\"*:=LU*G(6tqB\\m69?2CKKf)F5X=9pNZQ+/#N%G<4@5:sl?u#_J>os1!O,qQf2u[Lj'Juq`75$.%Yj6@Vo\\JJ-g@a@4AnW%6bKOQ[bh2F8d2DGtldqJ_]l[sIe*?]S!5=$9%_lD*5;\"PFo\"`!SRnqFpF]:1UL@pehcEh3fZRoF$k$b(9C.o023310>(<[Y,W+(0cZ+VDF7]aTBM6M?d]cjJ1_sZ/8V#Gm2U<6mXjVXE=Qe',7B[L<QJH](-^Nfb&cYp_%ci\\2fQ@kE'RG!'P<OQX1fnf\"#c;R$[Nj%B:qKhoJ3\".D^Xm(%S%!4d^2O'rG!SeE3;l$kA;@us\\A_(6kY54[BPD;1rh?\\Ea5\"^um[;mUd3L]LVIF^)d*LDAo=R2snGZTo,4\"GVKoU>!)UY4%oJ7j[Ld3]Iin@1_Bh8*:UpoL,RNFh^*$uC3tjhMmb(+)Jr)?LuH4rm$=N,:RGEqXgJPIeZhT7&Td./hAjcN7U#O1%_p9SIQ(iWlkGhN9Bf\\u7oIS]u`jbCEL[6me]jRSMfC.=)m%=;$pNPWp+M]STU#YLk%(k-Z=(0N_iEA219ua3lJ.`=rDi7?TgF=DK=iD:BY#+rQ'PDb8`Mdf#\\#6aEX'bJQl,iiqU\"Y!;OMW`;ie+frHBb`Oo6\"p7]KB?lW\"]nZYCUc34G'49MrImud#76!s%rg#,hJus545!6%6K*;e;=\"rGP?LRt.\"Gj3A2giMQ@4e3fjE^-o,`=3lMTK?PANie,>%M*Y]#71WC/+tk:X*=B`\"[jHkQlO??mpjI'h4#N\\T+Vad3IZ2(tsso:q#-'@j]-)TQ;<bl--Wjcj+Q\\?Xm:_h.qB[[U&k.DI7h9QE_N]`U'b+piokJ0*%Xk]L3:cp$oe'-f!oiL&q0X-]E?sH]ELk]3-l3D3M*<T$c372B\\Bu:(l/]`-Sb$X;KZm+DBi2G:J$@R(rW>l\\rm(I?5J=%H9F;_Oo!hkoCW_!?rbRMm-6mQuF\\Xjj@Rbm*`l.lqs-1\"9.J?fRB<@p6itUAPJT_FXijd:Q4Wr\").49p`JU<i9SL)Bfja6G3gmq9p*ebmHQR>`CQmu8%BJK;a^'>CCa@&aJ:T8BQQ-B;^TnVC1<!:M]7uHf#<=>-jCZL&TQn;5/.pd.tNoq&Vhm2'cIn4.+PJ`R)lA-W8DU]==%Vkg/V0SDI3ga(G8om#V$1J/e*H>_:nC2([.&!03l\"X@OVPm*_Mf2f.Jr)''^:A(b(]sfF@;pe&a5bWA2L-/)(?)WBH=m!Arl-S6@[K,NX,M`+]&q$#/`\\6m`+\\9/5KR@[*Q\"U/!':+aW#:\"c@N&THL0!piL%[s*>@\"X/7UQk08Z;kKj%aK/<*8e8(0NZTdA?9Z5L6>EiC!/W12eX@C4])b;s,;6@Mmfe+Wh4KL%_*m*a5RVDo9CD;3&i!V2pVgPb'nR><P#O7c6YE+%[(mWimA+JUIitd]'jFbL.2qhL*h<01bB>>_\\&=:%K'0HNW>-_j]F-Z[i-f?/ppZMKdM@mZ7+B`Z#O@^09a'(;(A4*j]Zc5?p@+O8ua^1a[mkc7^_Q?7-KKD\"c:?gkq<8rB_+!.RcX9YsGN]_R_e>u-o+XUka6uP*Wd=$1j)B/1.J-G?a%2um`JB:=:/<S(9U:&],EX\\4dR<EI*B%C\"0Ysh`q[?ui^NCbkDd;d,;a-'C<,NdW&NcV5R.udjn\"]Ds8Z:fAlNKrNre'c]#i``^&[A[@acl'R(HG\\O/N/Z>%l0507]`Zr!4._q;e]PL/-?I3.Zf$US!hIoW3_uZ_mtqmW?FV*<_1m9EL87&o4;J.+`G?K>7Q07ILfJ2/D*+:GP;3!&(supjG6>ig2@'\"?lHa9$*!r2DZl7P:L?D\\<^r,)O\\;jmr^/Ec>.sVNE+OL4Yk84Y(Yl\\):bkMZl@7iE47Z_Yu7L:,nN.ekP'[TB%0B)DfU@=>L_ZB7/g`V5X=2ODV^'Q%bB>lgRm/\"-^Br4Z+UEe!:\"oL?3^e\\A\\)GX(Na&nEXbBVCrPP.q<#;OKiCt]n&%k'LujZHWL0)tjk+9)Q3^k$\"/kNKg%T81$V\\TWN:\\jrs'Va#nX_7IGZE#;gjH@m^:Y:!9FZoK3fmA@#c=n=1Pd6e_e[Hn:f,0Gq4cN=dm!WJ8?a[Af+4kkT+ain,i@$2rZk54E,$*>^2Jd6c%HI)NFj$4Pc%GpdM$(Rp:Qag,`qWn=:+'sN!^mI?*e-kt:>5T\\H\"3*1=2$-XJEo_D7`(ZtJ8]e,9YqB[R*9e/!#*mf1RN/ECMR@+HbI+mu8NRoocnRO.ZEU)Y+jFXMksuF#OaO,DX-*+06[(Z5CD*rf[\";*SU5]=(O<HbQe\\He4(cVk^onEme6e62s\\peW)eid1lrgCgPm<Z;.Ur:2C&$<VAf]#Ki8,kHVpqcA]St+QKgR8!;q*gjd4]jiAcIfRhkc`quB>8e1jeS3&Vo)C;/9Q%UZZkl*1&DK49cjGcp*KP(SaAr*\\`o/KST=SY?VaIcqT)!bG[ro\"SA/kJr!BFpE!W(hfK_PVaQjPr::oj`bd5HVP;WfC*pF*=^um$Am?5EM@UH?\"et$3W$^D$_Cb00k&qVWS'!I*qQ*ON@V]Bq\\aC7m$NgEA5//9AET;+O<2`SPHo/5IKH*3,%kc6S5(PA6WV`%nL5'u@@eRnk9_Op(9WXZ0Eal\"))9[dC,@L)gH`N=!8Hc1guoZ<ZF?5IS:&`r!XVp=Xl$l&#Jk$]?+D/Cm3a\\]^m&lW5'J2Yf&/;grQlEOUPEK-m-1Ut&XUa!cMU*V=]XueK.l'W2[S=D;'o&[#QVN`r7>@'M)&L;?ZjV<5hj0(C\"D0cfXl+0(el*W%SSM#<s\\q)CT>QP6@.Z5g%?$K$i[(%_h#g8-B3i6@fM6Sg6ZbosU;Skhq0k\"gR;&^!:Ht/q\\%!qU/rc?*g!kegLY,H\"mD\"u`1T3epB8Uq,7-9ceU=Q01'o?Yj!J,Q(JJ_p?<h$5SHe\"mlT%6=jd<0#QU)@\\T+@NHKQG/^ZlWo6g%'(,1;UHp/PXEXN>MC>7Y=A3.&b16?',!giYe_i&l2h>+3Z[oHhR,/s*s7+kLb>/!#mkMQ?aig/S[`Wo2hRTuak#>@RSN<$AI.2P$W8;f-l%ZiE_pe>OToVDnA]_Pg?RRCOl786X9W-.S>olCsrrHZ8X_0R;Y1aCfBosm\\?mn0?(7Q$\\!Z4A@:JE)S?VQb3moG?.<S1Y&&[J]@*B_ecag9CJOn\"R.a^>SdpV]H[]=%)>#P9g<b_#k?G%.Z!c3\"7eO'OZJe&\\ZiHDO%uk:`4XX[Vu+Deb3/aQV1qq`cq\"_V2FM=(X6o2qdlln<aK*N6NYOH-U+u$VPuYVL6S0et1/+HFNU,)8;nWNmlB&3IqAq9l,(K2I5%GmuYsH2L0YcPl<WZdgsj/T)/V&nSkQk##J%@CK!B!ML(!=8HF0-9Qhn4Vh%22oUF3'+$DSn`l)/<`d#@<[OQM*KE99AQX>LIJRMb8JJLK\"*=&cu?b]^Jjk5DYYKuL@F7T3DfDYR!@<Ck-Id8,\"N$8%fL?LE/XY1moqk'qKjoW2kWU-S0ItTc==*0e\\7u\\G\"qSiG2f'<#OX)In9XO\"Nc;q@3<:;L:D\"HS,mmn\\FRet?=W>,<#Fh\"&A[]=+5]?Q[5nauBdf0_YsoicLgf<-KelkeA=52483D`W:\\9\\/hQWi*ZO6KMKdr\\HsSepmdq4e/^&A$>V6PZ(7EY4EjK+CMp=V.=_WV2Mo-07RkA,]/mfL'.i,3!gq;L,4iD%3ROsU\\=j=1_'sI2n9/>e/?=,%cZ'IBjhjEhUmL71NmkbF@q2><Qkq`U(#3A3DDN2U()\"Jsd6`NkcCf_EpC>tf\\UWP]4TjRMWimUtTC[t8MTiA/g:8EE_j5Z0P>7Z@MYA_6$]f87Ze2Q--/0O\"!CTTJHJG(JURdV'#26p5?l/%b1-$5sZNA<^6tO4sJBs1s?s2Gk%HB:U?j1p[i1/Q13B<p;'c52SL`n+?m>XJc+etfO!N2qu#31ZJfJKDL[\"P%[D/14IAFZt[+<?=-^YhVo?<R40.%f\\Wd;-tG):*_MZuX==W=Q[@3IuO-T%A$R6#;ufhS8.ucl[XXiGG,<EIXLof67GB^7.(]h.)@p+@GKd1nnZRNW]uH,Js5r+W#'19U:$/YL>.QgS:%A`BtjdOnS*J1osk@s'a8mm&35+7d#c`4_X>2?brsTK/YtYE\"J@10Bu]/T9]-@bCQ-9^YE?rY:\"@<rL`98ia1ta(?&TdJ80cJ_%G,eUQ*mHaHW*8B`qRWd\"l.JDCp#\\&q?40f!63dfhcB6jGo(+*HAJ!i(ZuoaW\\V\\mt_(O8'\\uDn:0s#=`te_D:4sqgpfpHpK[c#P7B<7==a,#H<LN!RXgtVBE[;.V]#!QMXf0:_lB1gN23'M+(j>Uc$sR`=RTnC2GgaK'QK2[7Y582`%:t%2uH-=dgWV9s)XsbL:75>H0D((hB'WPiO=s-`VV46Gkg-DQ70HU3fWLT,fG9b*SYj6eqC\\T=Z8SYU1K4(e#H>&\"\\<Nrg#BKQE'PZ!D_/.8McV,T\\3jMjm,fRX-tE-\"7Z(s_FE)Cjf!b:-$.W!.)EGGN#@bJ#k^kRRg_?D+rqn8[`cr2\\8P>TWLR$8Z[qPnXd?l+.X/W?2`X-QPYBr-9dGXp]0UDJAnb[<a%_#>I9K3(lSg(hQD2Obo\"FOT@MiXJimE\"@n1AtrqUc`hkOemJPp7!fXhBKcE_a?5D&t+/;?22?8V/&^o9al6[0&*jOTp)p$YmUd.[$0]u,qDct&=sS'Q3GB\"gb:%1QE#u*A7F!2LO]E_)W$oHV-hP49C\\bZ,O&;\"USghFBD0#J&C:L\\T:lM2Y<,+teMYP2gD7q5g-o'%G\\AB98L@hM.-ip_GYXn*MHU&D2sPW(gJR..=<g;M<P#ef%:+&oRLpD%9gR+%OHti?\"0XB_Vl:ffL)*>J$E_imJY^b/mq]4L@((o6]jb]o7W_dT%o!SjE6W?mi3gtJaOgZo2?C0m1-muK:[\"e..1Hdg5/a7HkD.-3I1e(3&\"J5EcGCkT\\P(9YY1uV2U7i6JJ*5_!,S<cF+B\"mB<'RS;Pck[$SNn'TWNUUja=O\\,<N.hqj&>639LG['6)R`GU.g*dLd-f2kW]I7cbh>P9B/R/J-^skF+bXd]a0,Y,Bg@04FMDYEr_4&476MFa:S\"a@?32*OR>1?\"R@#sN(g8)JKQ[<EZc,.)r;'0K+\\*<R'fX`_clo=mn5!gBQ>(V.%<B3%,>TH+@=fknsaKC!aSE+QPS!e9s9a#nuF%,D/U(ebj\"?iV[*RXKBs&!E33C6X'CuJ]U.F](/Rfq?b`j=q1eH7?1op_]Bh2H\\i`hbPljgCE_Esbdpme$dKrjp/c\"GMWVgbtlQ7Y_j#gV3mgk^_6\\^kqe/)uF9i=!m*56nO7ICdh:5S`]pf:>IQWp8+3g2mS[\\,^/q[Z'/o!VQ$ikJCF6udQEs.VDX4f<?i=A<t*7<45BfKiA-3dd>U+'U@dHk+OVq(.4D%SnTH5cO:52>75rhkLAo0iS:bVtt/sN^^:GGQP$1$O<u<\"#n$@UL-_mMXWpup2,@#0\"J%lk$Pls0%;_`J0u%M<H]Hf-kKX&`*`Cf[GeE_P,qF8M$PrO7e*-2/3\\?_e$)cccfEQXF&G*95)51JEAeTYU+cCT;igke999(i%a#P?m:\\RD(\"e,o.q9R-\"Et8K(n0fOi=]qaD7CZO%Z3M9?p9&Pl)9*gYVT/Lhq2iI!KhC$`O0)8Qi\\<5gRl*\"%\"A(Hfe;ip&oGH]Rj!U4HdepG\\X,Fdk&1S9BFM[*U_\"XW(D<_PLJt!R&UNB`nW<rd,Zb:CR3I$5]iO(?'tSW3B-gD(,]?7pZUf/*=gF9K]-!+=P4!SC&]#]sZXLcWE8>(IZfoHA5_M)b_VUpoGdkEX24%P[W!_<s>F#=sUPH\\$k0Lg?lLWVX[(86d,mO%=-quQ;QAim1dqc6Kbl[!I+NE@!8=qDq?`U+@%cGfOp1h.T0H\\8s,e\\MeHV<oF<9Od&>_!4iOUc.8'NJ/\\O&r<U!a02)?gld1F0cUk@5ORZ^AJrj_8@_A7#R;u4TnQTPo&ss7b#O4PL6DY/Eq,Mo2uL-d:Y)m$ojY%SUds&B&'!?KZ[JZIe@+_$>&@)^O\\<)R7?18PJ<\"]Bi_4/)*6Lh<u>6C5X\"_jaE;%kYf@$ZB/audM/-?qK5U/9<+\\`u[I>)o/FV$NI9OWZirj?JhO$bQdBc$.0%9rmIT0C>l?95OL;lpUKe<eW$sdE]%\"q9fP76?Z\\!TM802`E9:c;je)]W&(.CNj]/fUkRR@PTOb^,n`d)mP1idB<RHG%Zg,<a4::,1TS1]l5on6NW>Z?8W%\"F]f(r<;Kh5H%f'mX>UknJ6,2rniu]4G4IXkBUj)e_J/[VHkO,cRCmlQdP)>KTUR[ZJf?+)5\"01[[S]NSk46S29Do=3W:5?F'72%7$^XuOTH?`k@);F#M`[N0V2EH<d+5<Z8/km\"rcH)?'@?%!c@-(&:WdTZsaIpq!$XE%lC+.FA<o(\"LuRS(H=5f/T;RUX,%8fmJr7^!3(n(+Ben\"7gh*#!mE]36)7AsVd1P;K#DA+Sg-g<S=nE<kX-TWk-@3]9`PJs:;jr+(*aAa5[t#2#WN-p112N88%ZbOat$S-OY[=KXdH/:J7(PZaa_:e1B@#V'jYuEE/!_+&R$<YJe2*<dTlrVDUXE7!`ASKJV3WR(]^a,489CIl5Q+UFItg_&i=5[,;,KSFn-FpU7FtN]2OWtIg`M&6\\j5(6\"(;u72Wt6k'\\#;+b\"(@^/uJbc;;qU\"oDA!8'rbr)c;8tj-j?n.\"\\6h&5.QAnHWb)h\"#Tk^o]O:LK@]n=SbGIH2i`dRY0@$3F+K,gmgFnk._BgnV0.%jP'(*GB'/qT\"NX`_Y;d$g%,u7of89OX*0oO?)b6]A)8U<2mX/'1l&k[q)<#pp_q.@ASGC3X&DtVdP`is2kp;,(=YZTVRt37R4:mBQ3nP%eS8r;\\2KuHTcM8cdlt]FeNTjYRXIZk@lJ24lZ!;I\"c3:>SEDY&#,]5+-g;FdSI>>`]?s7Bkn#@j6t%B4:$BUR7afV(LtBb5-FmC5CG9Xh0X=qO?\\Z7R33efl\"N(PJat/GV?Q%]kNYLG%+_oMN_3E\"b6H!tJpV3RlOsQdLdt^rq\"i(8tTuY^gm_E20<8'?/s-Q,7BLk[WEUAQ2)Xl3JX:DKr(Crn;/.3P&61<hAJWJ6R_-dJ/M,1*cI\\K1kpi=EKbb?R(0mQ)gat>q(WJ&c%/>h?tJUaU/$C+iO>JHpc;1$/SU:hc:dhL6CQ:6.]/7_d(iKcO4D@*7XJnn^^nF#gV&[/liDpcnEVSTs239[&(%M3<:Ne].uDj8d/cbj$V@j.#j.<WI9+L=HZAg'_YAX3`Oa_3Lf0*^E'(og3;^'o=I/Z.F]5+NItG0(7[pLQ#h/@bUYHG\\mO#cZoBG'a,YbRBB&*^e+-NRV\\$TOS51j;)m`E\"cf(72kQP;c9*3/\"q'Z=r8]\\_eL]\\eo8>o;fkV`#sKm,G\"D#4,D,uC-Sf[DFc+MhYd*s.cK8PoQbWFco%D2fY?jC#:V]j^'Qc;B3e/CC%=$k`qm*X+e>]cTle,47Wibrg\"!dt#qKTf\\HF3i]642=oi$HEp^FAro;Y->,2%<$WO$[kC,W+h-$0Mn^aOCSg\\013HI4Md(C*KP$[D2SYQC;ANTnt`j]'Yu#Et/fiNPcG;N%Pe'\"!S=.3!&j]mF1M]nqB'nQ1R.^a!tdop'c=Yjp*l3W\"*4_=aJNh)dkILFSdumbai9ug,,_KOBZ0[:V.I7996VW'1)(%F>US@JB8oSk;gL?9)8s>&)FGS0=D49/]2%()7d$i_CRJ-FK\\h&qC$GqFZi.chTC`>GTC('2Q1DC(F?Pi/jWN-F%U]\\IS+9ne-2SG>XUY^`6`Yb!^#,V'N25tgM?=VU=#s*OUPm>`+lB0P<,bU?t4GW=fJERLSVoI=4pa72XEmd=-NrkjRqh3</R7Fq]S*QUu?HE0^rZ*#LrpJcWq.skZVGF[:Be+dqs1t[u'][31k2o*h=UHK5sSS_5144*-FYNK:+ab&2JjtEjH8Kq60GX=+?km3%UfP-t?Y/.tb]hN9HdY67)sc3%Z&kKM7K_C.'Pi\"Q=ct]h[T_dltH@`$S%-52'Yaf*'LbHgIYUCk<ccOI..+]/tc>VG3`>0dK#`fHZ6Z/g;f5\\7)T@L5E4nJ:BIR(XE1>Z:9`0j2a!d>m'YY!>dLQ5if1Ccb]/@7CWYaa,]DB%GqMlBWPgAWjMFg;a0NY7)A%98TahBp;RhnOpoVieeo^Dj'?Y@,$Cu%3jheeZ.:`i(ro\\b9nD)e(P,kpN2\"R<:Xq'J/6l4[]<ne]C&L0CTgNR@\"=Z;nFN=U2=&j7Rn&^78(&/f&SZ>dI,qbcN#JpPkOU.A07_]T'mV/E+g2[\"O0\\4CW,g*)D3Y:UV&#Rt*L%gFX>+:T+CXHU_XgYr+@ZtnW8P@hM,Xb=dW]QLO+<`AD9q7\\D(B@e4XU\"7Ol1I781Y=O`JH@Bc05MC$%6ho]/ha*`VsbDJc\\@d8qU*o=P3I[O<C+!+i\\0UaaDa%OG*,Kf,'hWIR7,We]L8/*i,[\"EP+IPh3ClWSA1s3+[Z'hL;1>X*Wo-NR,'>:]VbSMiAfum:`$fVr\\G3.A#>\\OSBf&tQfMDop!rZX@-0PjKca=^K<a'`1.jOG44&>N5A'lj>q\"u2'::u?f*!-RA\"g2VK>O6Ua^Ola=H7P)aXVSS%G2\\bU5K!lJB<EKTJ4o>mZK\"K,8.:dC24A'&/18%XXWZf=eWWDD_\":U*/k0%p=+\\kfPb9KRKeO],m`1.E4`2qin5$/gnJ&Y-gQWF'VSE7Ppf,LsBhM(4rrhK2/6juS`/$/+6Wc4EB?u#Geis'%A*1!iF'mRRCM\"9b\")Kh77eVE6o!,l)Ms0dE>7)jL=:Ib<Hf,W^gkPY6ZnKne2(fO?)35%/>7H0]/e'Vk)8T]0[6%?giFL;M-oFsr2A9XT[G57LBK06:Rb>VmGal.Z-Qe&7ND,d+hqkT2If>'29Y1osWAZ8@a@/p/;kF'qJd?T1ltb=g$Y,0kae5j80*KP\"d9[C`CO;cGs-LEl6*j9bm=e;*_\"CL]9Mg-E(;G:YD-2/m<5Y,rJEuR3^i-Rd%LD^%ZTa$]^`sp*Wp'E>c+n6llH>>%]@8q(KU/@VfOAqS8>fOSSEqt!d48LO:IPY,WNClCkDr;j>P7*4?3>r48),#c'Ugn)SI/>k+lT&QL($Cuo_VEH\"6#7=V'ER:NS[e6_Q)d+RU<^R@CMff-^=9fq<]AP<7q$bHOm_nDoB]B*\\hL-VW%@-;;mY@LP9SnG''EEI2J+KfaXLb2I\\7;d[WKCgC\"(Z&bp_o;*N@H&[h//C+jgSNAcNGBQ(eFp5bUf?lqHC\\6=*0NaTo`h8(YGJ!(gR^P\"$E!atLuV#:6X+<eV$bmi2oq:Fh@\"tBR!V#4`9^YJO,b!5mcFekD(;>F9JamW=1/-#('ruc;$4[NquJV1eJ+2N6#Ni7WX0/.q%quCV\"j6;QC1CoI8dAuh\\JjqCMebkKl96nHDRO\\;>+iRg+pHIB@.t,#2/flq57FtK8_5SYmZ-LUGrSRWWR4QsNGcU^dm6Lu(V3X%C4kKM^\"^e;YoD^=JFVCtS;.'MI5pr?\"_m:)^b)b[5dl5W-aodLmjneuAU)/t]:\\7huV)4)<`f0]p.r^KK?VA<PVN0BA@(.`)9of)7+b\"q!%I=;F\"s;^X6*l.=^F:-05\".208i;kjcNr6PMA7uDIrD]uL!\"9&Ral&Tj+?e0Emk%`_,6H<%sgdL>#M)g>_f_;&U6nZCMO3RI>cL;;O&6qpYo'rZ:DHA)XR#1lp;OAF\"Z*aJ/tPr)Bd_Fr51oi9;40q=AWU9$e]CTSO-fOE(ZGfg>$1ZaK5SpPc_g5YtZ.sO#*-dO0qj6s0!mu**<DW9DF;FW@@\\AMV/ap:a//4)Mo.UV6!l`@IDnWMq<N`F-[>_rVH3=#;+9l2uX)s%_dKhq<?+@g:I1*h-<!R9OEm<PBoNMhIH&XN9Q<qR@hmIftLqtB:-m+Xb\"(>B@+$?.kC`r>KNg.MBn7JO@0^>;bD>R-l@L^UjuDqXHXgckt5K_Pl@5=_A:_c@'\\Fh!O7=e]R+Ujg(Kbs\"[DCf&m]6/CFUc+4tmA=+DBhtZ%?eVR_!O>SG)S'2jTpr4U)DN:E(f&hCU+$-J!c8721XTdN+Xf3-eIlS'3=S70WI.CdA5D_:o@O[g.E<h4`1:^PPVhq^V2OJ^FdMbk[_(.Zjm58I;5CCVauJF8qe55Ig(;^mr$K6^a4F:7>_1+,C)!M@Qb[(W]LR(6#P$`.Fu,(/3sW>;5t%jUp]ZN=2X:*_gcFgnH[b(,i1X=7=5:aG`\\D#WfSBP*dgh$P5r'Po<T#_-F!3;:7(RV\\n_Q`0B69Wg^iLq;cmu\\?prR3Y#i]?U454o&]M`=*F&h`LPZ_ZSs</N5ErPQO(sbY:SqR8_4WXYu0>_;\"7l*/WZ(>S/r\\bX.$SPes%c:CF_EHOl/XKO?]&`0$:,[a-T#E'.0;S*q9#WM$tj=oH#^k4eJ,KZgiRqOR;cf0\\sdMjTO8b?\"9UbeO\"4)]adu'EMYk#Lg!CIm@$rPD7s;X^dcLIJm&Z3kNs4<A$fd1H:55oqME,YMU<'+3+q!s%2URH&*S,Qp+r1^DLDu`huWTVCcJl^;Sa<EDjYjI?r&sI:;7uIqu,qr3SnQHQL@Q%6:;tCg)Q<SQ\"<Dp1H6T_=+5842Gn5%r8rkBhJXp$E0`u(.O/o$BZO@k<0KV6S.X8M'++6A`:d/1j1lYX?T3U@oO$>D'c\"rXTIpZ15E=qlW&_?d1[lL)RldB\"c:;(S9=E&>ja+=8:66m7d2jIJPqNk&[C/s;>9c$*Pr4.AQ<5@7TTE,n!q?!5Kn'*4E%0MfK)(m#]aPDJYJJ+MjIe58r2BHLi2?'ECL5kCG6bVd'15LfE6-uVl!i+e\";eX!.T[o*2$NT2^C;re8W_=u*Yf)=HLf+CS,Y[n(_mB57cB/3P9?W'`4&QqN#nsgae[)@EfV,Lo\\^i:\\VgCo;.9lq&8QPA'ofRLZdg4TI>(3[O[q\"INsT:Gh]c]>ZBe[g\"]1(5rpXBfOkgk.No\\;CU*jH/_\\-_HU7cX$<XM]sS/JDi^J\\D+`u+&H%Qo(41KaM<j0tY*@e8o7k$Mo>+kV,NI,ptmfAVeJ^u6k;m%F$*o@m&YK6Pl&I%Tr]rVEYEWKA[)1sO<B?a!5&(M&ZrDU3B]oiKW.(!E4%@TIMIOgrj#[qJEWDf^B-_K,)gdW.MERrnE:Bm\"1[1#67_3\\-4NWlZaO*7;B)gU_ItRI(2>4n+$a_M52I2B7>Yn-acJchop0=/Km1r/H<6mN`%n$p*<1IV=[QLd3%%KS`W+3I2=Aj=S;qOR\\![jj![$4V3;lKoLQe;7IY6:R9Vnc3osJOq=IPOkLSGL)j:W?rX*`\\l=n/\"\\p<MS;;MCKTs!*&EC^?>eI)2915cVm#=ei5b.*c\\9Z^DAe?p/?Vr[CKk75ehP6Hn_DM\\0jH5$c_N&KH@Uu'9k&dm?:?g#T0g?@s,kco=;Q:2XQNC#B<GIL]k9>mpE&Zb&R+)Zm#S)d[Wt$TJQ/>BXJl-&T==M/J_;\\g!d-<F:0`dg4`NJ2TE&(m)K%#<bfr:.?9-n/V-D[;3+_*SW@lYM\\<fiF3ULIF@N/%rJ+'`cdWoAj_2O-1qhB.6%k<[;YgYU[&Ug&!_U\"^ZSNhNd9+a[\\0@S^AY0q&L8BuJ0hSVX*21\"D.@<]+#(kE.%@QYJm69.2,iMH#qWO%Bh9PHisG-`ch4mLFJ9$/:Ysoes>&1/<kU&n>/uln4(@`G/t8'f5<ZZF%XYKp'XRJ6HMeS]^n,PL\"l8eMp?jDYIN$S1e4HYOrEgjRgOn=e>H`a5Q(]qo=fBoO's2!@rPVS=V,SlM$LpGU.G879c:P;0&*SQX4Hd_SR(tXr!?A=0kZq)+7Ds2TuF\"3dk2NAP.9p!*df+8NPO;f\\En^N_=\\#UOs2^\"gb8F*+3K&@'TmK_4F8B^ojlUhA)EZ3\\Zi8Z/:aoND<0N&P1euBI1r5`hNo[1-0He[8O!\\Ch-0j`f46&5kGT8E$7)6<C/[>%k30iPS'&PYT?dZ$(Sd?!;rK(%TP?Kh[Z=^K/C=PQuk:&W`NRg<_=tgZA@FVP!i&c*&D+_BoLQM`$f>2E`;$9lu*#2X/[d?D'ba2(/C8[O#/82fL[.jjD,*(22'[\"m6,Gg)pB6$_X$CF4P_WL9hF$Dn8oQGrV9j]U5r*&IMc>#iENGr0m=-HMo(LD-FMOJP>rV)j.3Fq0k^K'<3-+\"_cFco6P^j%>`!@1=LXuu@[#jBNJ'Y@l9'15XYC]L8+0`1Q#MhDWhnGaCdS+s&em#sPhQ9SDkmWIM?<^Js+WbTlW*G$puB+,qV$C#$Z#!_^bu&3?)mpqc455XmZE(g+d(5Gm_Otn8d=1*@<h$)h7\"-Nl;#^PSQPX`n%]1+j%j4!qS>od<q2_*\"U9aamEJ+n1.F#3XgQ8A^oY>D<E8ZnOP>.NNN!ehOWg^!3DWmbp1>Ob]Jm`AcDr0XWn-g\"$?.\"R2'\".@*]h\\h3Pb=7LkF?&%P!uPk-[7f9h)2,Cb\\d*QU*<[;(a0s,MZ>O*\\n-%\"F>/\"ik;aT.>ug=[4peZY'7j\\h8Ncf.)tKZ1DX-t3[H`Z<fYW\"#s/Bn@?NW5b_`qPL.MS^=L_lu(c<<'%&i'<+7Qjl!lfk./H-/smf=6Td5?m?\\S[[E@2mBfQEi'G.T2UE5uCZ^m#%`t85ld$0;q9TBOZfF<h_;sC2@_9(h41PeAT9N(/2%^VE?TP(`m1Ya#)Eh^6uNU$Y]+Fs53kR^l*PPn!uK%bflJ2B212@ciLq4%AL+':TOj>Qus4SPcqT?]#kM<F)%)SYO^2Nj^ipnT$EVn)!=22N.1\"TpcTJofrATZSl:iYi\\S(PK^W&cOm[nQQ>!!n,O3Y^c_\\&M$8<VeH</02CkK,=[%CYRid#p^('n\"`:L\\i5L;Bt6:J'*b+\\3;IFMs8AZ%/]jQn2DU9[Q*?&ff=#_\\9BL)tZ,JO?isO`,Nd#!F`*\\0[ggRInEAm>LNeYI4r?>IcH7Vr--a&S.=Fc?AHkS!R@Rpr&WL.@HF^)=9S>P%'$r?!pW7CkZ#rckT&m1E+23\"9g!?gM?aNFT\"i'e%iq8YLc]@Ko<jJmR3s^hR5oB\"(EFa6Bj@)VN6doF\\7fRHGT5;Ljc7t\"/L0U\"/,YN0G!If>!cCL)Kk6VO$des&/>a\"FiW.8UcO#%_lo`B6SE:\\#?Tf%u$Ss]Xma-:KG(_T[!odE^7%XtlhHF&\"Zc;D!+W04&I&fjZ5E)-lDu0cfhDCPSm^9\\_Er=!BQ/*IK9*W+DadN`4Vr[JrX5GXR^@&tQq=+@]?gY\"qT=9/^\\3d)LAqq3t^5AkR_?8i]_I&nV)[4N74F)p.`E]r,/VuK$$LKllo:k1i\"aO$B>D!I5Z\"_P>+*]!d&$1F7^Tn$2e=j1q*'NUsd-1%Qd+L@jW!o@\\(033RH(MOTGYf\\=Wob!K>a8oR(_@u#TrLa?8%Ph4?+>d<9-i.s\"/3i,?SGu.T0pH*ishlga5\\N]F<@.Q=\\;-6g2ip&iQS!`F1L>FL.Eo#Pk6W_e@9T5`\\UI22a#$GJrgr[P4$W\\QOEA-Q/kSR`eF7WS(:$m@e-r.H.eS$l#G/=@/'.C#4')2?\\72=?&EI*ACe`<s-u^gZjdR5SapF@\\CDhR7)NZ#;@J=5-!>sj<sekB\\)>>pYj>'Y?-C2&=S*X_=`SN(h4[cQCWu$JJ:n5(hrBs;M]`Ia4CWb_B^!!.F3R>,6jh0$5N0N[k9`C_2\"?=Q`#Gj+R'0ahj9%J]Jt(K\"<G8,%4h%o#Ok.#D](4Lr;D\"u(DCDaC=.R>gA7bE?$m#u1D^;F[hYFu&E!rJf43B_5@Mb6b?TQQ6d]-f'J<X5r%M\"2NelBtiF^[\\j'B\\q)Rb4\"3?9Ji@\"H0n&PHrkV-2.;AmWHZ+o^qKc_p!^L)fLn`<grf7luuj\"RV.GYL!U*^.M0k=MsYJO(a7T^ba5t74N#'VXBGV:9IDZ1(\"*)YKT9SPPu`%'-BJgUM+'XIaf@*<04uD&ld@*1\\esj`cfoO`PqId?ZEgcI1ps^_RQ_a0n\"pW=!)kYW*^BU$[iRW*%;UN[RHAmc?3$UP?[`'GJ`]nBc_hlcrqfXh(#\\93]2o;CTqh28]t$Hf9YQJhAW!-i*X<mcoM2&R.udCu1Z.mCf]JOGC\\k!8XK:ufVKq91I.PVC+F4@f5Bu/b!H@>>q$W5+9UTD\"i)(_U7o\\bIj\\]!9-QNG31lEQ,AtE[bKE72L*YOg)^K6iKloH!WHCHJrs*=&'j`>n]pJh?NL@bl\\%91I_I\\+/\\`S@(!A4fo89RqJuT0Bq/PfES-Kb8'rD\\snUId5F+\\2R*YEYZ=#C#=F>]5LVu^K0dg/(Z9$S+cgT5Pm@<Q/_``qe($4't[Ltn,5*nNVs4^!.O^r9,a't,,PS%K*Y6cosVo0O*UqA09f&fmZ'7?D`obDRCVj7qWI$Sg#FA6Fk>-GC7-@H`I@WXqS+Em\"GZdK>Y'B^<GU2e!\\QduitiV)$7-\"/?AJqsX&n8oZH>*9XrQUT;[!<&AA4n*NMgBTi]EQ5+ks<2mf$\"/f>qJ0\\I@B=f$sY=GOJ`04dmH#g?qL9,aHMShMQK'-74`0L,BoD.\\?jJ,&'+W!IJd!)*V@$So_\\.r&n-9p7B&R,b2f3k1p;X!Z7Wl)5S^R%/13WDZnoc1+FFq0?be5g0ms89h+A7rK7573@/iOF^.(l(n)0h-Cjeej*+I.la'/);G/=qPj8jLP>3MM+sN-,@;s6mnD4Wd1Bb'C1G),UrjUa2YPf5Ec'n#1^pFIkHicd!1o6qV^D#IW=&s-[*YUY;M$f#g(8_S(pXcEJi_B<3BFa)_>GLJZZr%q#5[\\X1G!F+2X,'SA/<AF#YrdP)TLG;3ktKie\\jUA'h@<b^W>/<u%NdfTf[/DT-_R)5J%P2TI1+.uW\\toY$e3IiHhlaX3R7@!NaU5ID*N*(3CoO5`$Ea(b@EJ5Fl^tBR#C&b.rL[1>]Or.:#T$id0a'\"FNJ;baV*R]CZV`sT_3C\"X0uhn&b/:GLgI2\\*LoP-iWioi$5**\\00BQc11*a@E):jWE.Gr0-J[h$AP[#j9J#9PLB`O6Knn1AUL(J%'P`8Pp#6tqS._t\\jhhVFEVq[`=6`HFbi?#p\\$pVKQ8Rt4/mJIP\\]uiR%aqI7Fm4nBH'NdomcVVf;M7Z,$LNJ*!EQ`15JKCiML?<9DV_^al0se_BF2U+*77-ST)+_a%\"Fbjm+b$\\^Flh$>ce)cg:OXFg1XEl.9?#k`RWo.\\Y(TH!KjVY(O0`DQeOM##$4lX<P\"nb')BS4oT/<W,Ej@g7gHjiX>=F_L/<TRA=Sdt/+5m<)t*ak2t4_.3A$WjG.2rAD0O0!qPS6XDm[.T6f.6s?/*)n?=NI63*cBc62\\J$F=<eDG:7.\\mRk,8rNj<8*rW5uT&S+'<JC-b@;).d)37TN^,7l_Ll\"EUS]MeFj+'nAR::]cb\\:Qr[)Npj#E0FXR:4<C`i,=!g_7#O)Hmr?s1!mJ(4lB-Gc,+lm1Z^4/C=!\"LTqBgTC3hUmf4;2H=^GXhA,sdn2^,+&I@E'HgV1o)SH3%X^*c)XB<pp3p>kC'mWmN+8TdA.S'pBI*Nn'JU#s@@b4D7ENs*jQ)F3SW-f;9@h_8sDJMT)MF\"U@qnK$263A-cIC$Bm#]0%pJ.<U2GR3+(?RUG6&S-=#?'Gah6Q,ZPKi4rQ_g/e!*u#P)d6Rfo(Du!?U^uE&j<8o'2R3(J9E4#]KutP7A/SWT2RQ4Qceck8EEGqY:Zn?8n];H0Q1M/rN#,f6g^+1OF@h#;'&r,YiPeZ>n5s!<<bIT>l@LbJ^PF`l(4?c*j@QdH\",Y'-9!aC-,)@VPUXi5s]_\"5tT?ju!YPD3/G!#lcgjV2Z1<0,_X%,,[ES'?srF0hqf8N_!SKB5N=R,\"9WPg^20kf@)jZZS$S\\pTPU4cgF40U?SN9RWsk0q4Q*b:a]5j4M:[A0X0pTfu1]8\\8<`pRI0m0ARDc[5[ijh/`]fS(m7B^r,08]g)>UV+g2UD70T1PO$L6%ZH0K\\H>@*kOWj/?]<2lBiQs-U)?a8ogn00@54$YmU\\*J^H($>\\6gf%eP)\")a<IS.EE*-,ffMhBF3e\"i(\\OZ(?]#4%!7,6LDa+=&%2EFab8L'('*F'5-2,WX.^6?9^\\[R=l:qAJgS;I_f8oQf!-&k@Zgj/(lJ2+]4TDZkEkgA42&lK20S/)<'-6`fMNn`At2RblBHVFH(,f6!dOl_[\"1=3GP,U2q?*:8_/<?Z*nnHB45h!!-n\"/[PLq5ASn>FQeNnL>9MY,(#(%@N12f+B,DSbfl<;^mR];Y\"Hn@\\u5E\"B4`%$B&.a`K]V2)Gc^1q'!7>ql3oB)P\\`(qu@\\p1KQf<W;aKlc_#O0GD5TL$Lp9ap%JMbjl#TP/qRC]jf.b2CpO?D(sMe>E>t+9?ilEsd_r3'<iF_3%.REPmCj(7<j4nS\\GkS@lMnYFRg=dh!If]Ll\"Vg#:V5_nV!,\\R&<;QXnnRV\"VmTfEVSo/_q[Al4M6]beeqjU])=m`gZW`s/j=s1CAK?4P&gC#C\\=78EALuD*6*5Cso%I_r\"URh1^JIBLb]M/53qVfW.CX93#P2=3;&1M\"qaTO6su,ksr8U8%0B2$,S2@d20WYYKJ!gr-S28IG9#m3/o!7`5@U:M<t>?l%\"i<XD-Y\"NTog=S*gm@7H5_]VhLR=?q#H1E/Hog82)#Rb/%5iB12P-!llg!jF(u=oT\"_.o3W(p&^@c&RLlqE/?BCa-.%lN\"PGC`X,1BjS8hmg!',Y1'n$&H3!,1-\"A\"0GdGj5QDD)GBBDnMkm<pi%+\\qjX7ej'o^BQc>UDT8B'1mq;X!0@KD%MN'HLhSB%dUcE^QpG0!u<J.>.j4:\\?I92!e<L1GYY6IH^);9l>;SVRX_d'DQ9I-MR*'XULBV-$XZ7.rChQK@?6GO.E%%V$R4:3_R2Mq8U^U>^/P&]i,]RZd\"P6hVB9'o_0V.;5T&ZH9?)7G/OWo<+(;,e^=L>3-E3:+13tS/&,Z'.;je?l09]Lg2.8_mk+q%JB]co_S<N;G\"u89S\\p31ci6?jrp4@'!k&pG1\"Fe\\MaHT6(L%l6Q2SR#J=/!d!ZVjAIN:Xs\\CeF6%<O?GWm<NO%gb#(6UdmA<+(k]$Bl+'@*>rDYYYKs-GGJt/.cP;2Hn?i^E0EpT+%@nTpVghAMeJXpm,f951'2>^Zp#/-_2R-$NkOPC$PtYfILoSU5e_gB-0Y.!EAE3)0?1n:[*(PoZHITjIZ+Bk`?$;kNe&eki$<\"_8Ni8tUca?;'>ir^.<ZjA(Q?\"E2[KuC@C<Bc1fGp(iAJ\"D4H1$*\\SP:$H.j=K-j`(-m+fX_9#LtV=ne;;#t^s+\"2[)#/PQ-JKesp:OWpa\"P+9U:;#*TU0\\D+VUSZ@O^5_.qh/;cbkcmdEKO'3Z_0l$f[>F^pd1,ERgFlA\"@M?\\Q/c6^GY>d/k*uC-V=AjLOk*0g1i;1oc5Yk)F\"PSP/MiOVcWTl<>kg*oE_J/pr:\\7NdCQ.gsE=!SN0g.0Ye\"tC#RLqoRN6@(0L1F\"!*]p3Fc\\^e;WZJF_7u`PPId[S)I!BDCfY`4*SG1IuoZZSV20mAPaVp9Ui2_c2l5?)HheZ+^3b=@7R_74#DHcb_.k=,fUl:gL]r]tE'?BJB6aW;D6TVV3^_duZ>59lY41#qT0.l]Y(cZ6Mji'm,3]K<J7^lCDDX*]NBu67oS`9L*/Luf$s3e507J0On]84VHl6T/>:YHa(63-X,S/1JObpgO(fPhH&9qXLu/re4HO3AKKiR:fG:QLK2.=8YAPcp.n8dt*O><*sUG&D\\)WNf6DBRJtq6)p=IoGHnOhVgHsqF.L\"\\nNj^*u,mW)eeH2%d@`Td%+4oX=I[bi,e$u0,VHNDGOV>biGc=[c7./]eZI$*qR7P,oRXOdjTC^<-!i0X#a5I1\\1A-NNjek'B03rA4OT3YNYoi<X-D9@aK`W&5Rm!Hn&fld7Pu9g8i(3mATqa'(W71^5X/ld+5D$c-K0t\"+&O\"0=>dt3B\"NkA<I'd2BNgrCH+HrQe3S%.i12Pp<9CP>e\"apH(Y&SH/FY8'm@U:euEBeT-7B@b5;h*AppL<WqQ.'#9N(S>-k\"jHAZH^I'#%\\2Ib^sA=3<XAkgM8G5EL5Z[g5pQ',%OCe@`SMY?!H9$4C5nki^6FA+T5cnQt@$gESUM@;N]0G8kQHRF6c<QBW-65n&pS1u0hU-c2K=)g@&NE>W_S7mrXTXrUeHNj>'_F\\kQ#J^#jKAGDe-(s<^2=(E?YsX@@+)o&R(#qROA%.OYd.WUt)ZG!g9@M/k\\%jWc_CapQ+9hAp1LQg1cM0JFd$#ILZ$RXM.fifsZA,D(FrAL)4D]9RkG&f$@*;`7(YIVmdpCsa\"'$L(ZR`70<KP.T5`#EEQY*uS!/od&cY4t)'RUR&,j@e0gA)Er7Q3B3d;_o;M3S!&Z*]!c2:=KUUjNiiGmh7lkM?9260DHk)X03-#lE'Qks.35CiFhTN&XBn!fb0r<,o<DluV?&;s<=$R8S>'43)P;QY2hl!j+TU)@9'qh002480jS*$Kg$Y5e0W*c.6OH+XhTS\\VD=5^ZVp0e;3:f\\-?+d7Ese)r(?'fSE.k)`9OBgMidiNC96A9)QTS?dB\\U094;?d*srB'*hCq^&Q*j/M$fAQPCl,dfBClf5J:;p!iVk?R91V)C/mb\\net,f:;gem2=b%]^Voc2I2,I-=Gdk2_0JoAQ4MB[!j(llr@YZ$RiS81BdDq.E_qt2*'QX1CAjt!5jp%2Op6&ZgbmW<\"Yt9q@N9>\\I4TnN+A:4%$Y40P6jk%E$\\ct$2FJm_9Dat92r;/uD3<.h3GJc/dX_b(&D_seHPku^h$&J])m<V[FFBo#4s0rVLh*):qEt%_QU*L3%BETa)K9(%%qsn)h2\"k>]N[u.Mkg$[HOcQ[h+dd:4\"!@\\oS<UK<6r`:]g<:SLoQ4iO=Fujre[$R*t$:khXMu/+rh%\\Lcp;jG-AChf0gR\\Eakk(JCk_C[,$iIE\"Alq,eX\\lWJo4gMWeHIfdAa->TH9;`@5^=C$&jq3Pp/[J_1K?*ZcT/V4s$lCBHWJZC:pHa-#`\\6GP5uNei^D)?\\9`iFQuG]87,Pj\"*VkG]5e1\\Po.?kl'4>TQN.h\"8+^qlrbj2g^NqkInF<[YfK!V)q^N&6/u%^rl`>:1P\"iMB:jSQT7da67qJMUEh]<^^C*M^aj[sFgiI\\C%/TA1qt;U2QmpCf3Jjl8@]0F0_PTq]eV;%821m;`c\"Y_B<$K2\\q6nP7iasPij,PF6SA^P+6mA3GRb3/[<FKZpH/I8/JDcVg<5;^D:+@0WegFp3^H4V0!#2=ZEB#_,naXOO:lK6<P(;.T'QlWDQg'Qd%dmG#TO?ds,i<,@%&r%;p?g!M*QR9*-GM:CI)>Y-'4t!ms/k%u%&NPbXP$HUjA3+-Knj`4[i&Z4?a47mk*Ek?jV'sI;NGu1#cubfC:4imNZO/hJcakFd\\RR+*qOE'b`^$=#i7[3\\*F`SSX\\!@5.4[-/3FE5]3YBPbTOiQqiNK;kMV8+6KE^l^dr[ii%BS!O=lZ)7s?m$,l]+2,XNnop8El`+8e:PL(-97DY7%VX$D[SIn)7?$U4aUOQrs/$)^/-E!UGapou*iap4`4\\D-QPPpSNp*$Sk6&#'D>&n_f;o$*4-^Ki0/FMg.Xq&?KI8CA\\9F#lqN`6)UB]atE-`YnH*OU8&bYt?(BFu*D:!4`\"L=h<o[kW!jNNqo)LfNsY'&D`c,PD\"KKW.?dmcSK)HTF>:k\"O?!6D5%2'Y1lA^qW)n2l\"]\\_9[s<VGnh->'a?t91]:^u+V7\"FE)730bXZe%^jHXh?j,CV(VQm>WY!qTZL]!n=4Q1e_Wh:NYj'^+j6>HmJ\"C2mqf!;*$lpFF4Wh9%@rUq;8C[&1Y%4\"d%La&mb0hSLUWR>*c($#B/;4!pQEHJon_n997'a-dRu\\DiYX%WZ@-=1G&DjaBFGFtR'Y;e*D:Z!]+MP)G+nX>pY>lk]Z#hu]#p\\Pb<,/n]<b2WF4`?GYn>FpWLNjVi)WeUMp%/jf$/4P\"rMuu+!pCcCH4O7u>qbi,O>hgYcBU^LG_-jm*[&'RZJ.jupXmQtW/coLCkC%,aLf;IMsR&Jj[IX.Z@dUt]Sg;#ZIf:fF9D.bi/d)\\F.EpeT\\5Go4JR>h>58c#%CK63EXMmgepju5P3<'%$/j584!!Ikro9qDi+GmoTEpPSg&/3T2,GDFA&k?0mm^l_>>dh=g*Hs%s3;3*VP=8:5h\"!rWNku=0\\[fQ@!c@%66uM8&kt_1Zp8`b__0aL4p'1Q`/0'5>]K6!G!'NM#R=Q*>Q2TIF%D]`Kq@3+Y:B;ApJf-)-\\MFYEW/$0GiB+PMW8&c!>Jc?gDS`VU\"jpq-(?XTTfrM[2*CgI@Qiui6'P=nM8QmcAl5n1FE*JeVjrfE`mQ$JDP/Al+^%j@-u#oIAQ>Z:LQ6^O$lsO!bbkM;aOG[/,gPP9UsAP+e-\\FK38%RVp&RJPW-E&L*^rMh#`.s1Mk8HOlSPY@DL?.G>Pt^#8b#rSW-C`Y)0o\"M;3Lp3WNIE^TR%liLc`ERYJ><J0WR>^)smG-:5Ot8;4oo%m<h71/XEQd\"5aIsbSD:fn$Y@tk-dDshU/]fglq2\\1a$$KB&h)RcZ;GHRuu@=B<<!!-Vs?O+(>\"<Zko87G.F!S(mAflQt0_bH!\\uUPAIY&p26Uj)3sW-43RV[W<#OrFfGEOAeVG9+!':]6S1l!Xj!Mg\"5VMpEnGHJOn-b6D/,6WhYk+6qJW0PYNH(&WQbS\"]:QMiUsD7<qOB@(5%c'+HuP_4,)1e\",9fHV2sKLh5//cCq)k[pZUka3ij8Yu!Tr2nZ^i(^P*Wf9@%Jak\"K2dGl%CjMGYKN0IHg8S'r^s\\`l^kFKn*h<e`ILE>p8<?)iCR09?es&2#FK.dmDmYn7cbF##]XOe`#b,kii,/GoGj5$MSk8#jl*W:#tOXUmu6/]^#L6FlkqUQhaHIS'75]COL0[1)W:GBuUBiYN'S6]Tc$)C3#(S^atHJ1:qLV]4PteL::7$d0#5<i2R-VM1HY?.]g+(*Chu39N?!DAL,uffc>;+k/\\8UKoD-I`1D:-oG$gV,bq&u3&+,.;M%>%6j\\5D(eeMnr.=l7Kqgja$a9kdGkad.-iO-MJ')h%-m$thS'[n_rlEBXFY0+tQM/@OTV>fMg[M+u_4G_bk,mgiB%Dr'Jr^9O,l\"l'R-JQVE;0S5P7p:qP]O^0U!akqcd?1mD4Jr8It4Bo;<#fi]Q`:0;[7Tn'\\@\\>l%.o]38scdL;`\\-RG`?)&6p#:.n33!Eo:\\J-XU!(6(nlW#Fu`n`,!OY]'9m0#1!!9%aKIc5S6>Q]ZT66SLoWG^pMJF_p=l:(HfnC:OB-&d.6`beAZ$)*]L9_Oj2Mg:3b8/_FY1K\\Q&@\"#1nTn`\"U)r,#!t%hG@#T2hI*.&NpQ4$J0pnO>qgm>e&27#O>g^;u#!8oOGn+M.h7d#2Xk>U>j-%r89MAkq,1EZOD:WDZriP+IKafko^<N('gMcK^(WB#3^oOa`K'MT_G:7Q%<gcAXa3;)fWa)L9$St+aO9\"^jm)JTt`Qf$b?M*L(/PCoRWoH*'0#rlFbjY*rok&(^f,E\\p#7MfXh[#V'QTVWh_\"NjXWbS^EGFE<$6@d%EdY:;I<%ulDl.ing'qChk9X*`AP_*f@or#$KdYQ=\\I*-)XQ=m]Q[0J*LLhp?=i433;CeW_RK_FOjJf2]leO**luSF\"l@;pU@kfN$'UU,',%+FZ22apTlPPu(T^7FE6]#C=JM\\\")GhAn,[Rgke#BR?A7[P/d?N;%_ViT$K=2.+@[\\S[LIW\",8b@6?'AqbeR!XK?_b+]>%*CNMrQS86B&9^o6R[%\".s6#(pT09/Vqed>.@Ios]+;Q@><67c4o@'/?^@!_Zh>T?>&3_aYlb4@H\\&>D(4NTkW[^B_@Is*3&P<\\$DH!@l`(E,gqh7Y[3H\\`eA:]sh3rVu?%EY7d,[S0u;qNOP9G<`jgrR\"<Zj8Q26heVGdt<aoQYl$=UA3g+`?f:0:RXhQhUjW*lBKMaNTF)&\\l'S8dg9;PMRmBC8?INZ:JXS(=*DB>]>6M15'PY`]Ub]3Ci#\\E<>C.32sM1`mB3QNK5=#/^+8Xk*86Yb2QHRpV*g&AW$E]MRL$'^2q=e(pLoR:C3?$*;q@is^MA-DH8fFAp+PE+:<<%hNg*?+k_MCX,=iublp\\njO1np^CtS6im3Bp#SQA!pbR^aTp$9)-;r2K^5\"a6B_!rcW%Q_s\"F8!6f4elL_6n4I#.ZQ/'Q#DHq5CVY`G5[Ys3tC6D''cG9FtmREq=grslE7j9KV$o=#G`ee$ZT38oE&'-egO;Y)Ul2#50\\1)AUW/eS@J\"7n1#I+P_^J_rXhjo1UKB,YL:$Y:1(AZbp=N6k02)oS6]XjgTsD(fR\"^c*Y6[HV44r<NR+jU,l%2oBIcH*4]?1_'boGQ=T<t:I6AT1J\"i=)0U(-;GI.*:rIVp\\qD^Mq-@kPO]!#7m3N4o-C8FnF*plg)D=AlND5Yi^@WSlCV`Z3G?r[(X3faDOR!7L2HL&EOnB+[Zf0SFT_nV^sEM\"A^^Cp32B,i3rV)A<r*3\\c]&*Y;182Dt[<J@L]?DBY$f#[\\GaJfC?1lDA%fGC9roRG75bk\\^d)um&KQM0bD]^mtaK:IP6P<NZqTW)&(J0rH.`5E'DF+BDGe]Y=G.St'17gX0>XuaX_&$.Y<6ufWWp%mB==d63@dhOb60lu's:.N-Co8NG0'f4[7$LV(f0!s\\DAkkk0\"]ed!iI5.XpuN<W,Eqs,81CYt1=XY\\6>]*N.0J=t=<H6.iaZX,iBI=0VR!Gt(/=K2<O^riXi0SiVnGT428,]s%KoF8D0MfGACp<3Ogr\\GhF$ktVV)[B\"B[g=2HUkcP3Ls>BE;F(D*s+Ck`cQEm%[4lZ]^i[57UqV94Pc?nHMui)a\">M-C53.%&1ENc)\"5dalXP^.YIDf!IC/3:P.\\u'Dn(+;:[5H[=4V?om3]$,n)O8&5-GuiP,pR>G]8U4=W.r[QK$+ibe1=F76d?5*uULs8!PEkPTpl\\P[be]_TgX$q'f&:%Tg\"5C<+DgWk-.m]HB%\"2V%0bore;0f4<([5u*!:%d&#j[F\\hGqqo83Q_/gA/g06U!X-HfRgFV=YI%BDubH-cK=;?mjE%F3Hods@H%\"1h_ng9*]e&.V%\\F[c93uNM\\j]nMru\\s4jUdur8W?6ps9:^Sr$jFBL<uKDeP5ldd(]M+lpF0La4QB_d,pcl=uRLAKf3nmiI?mjc:GO(5%peOd.uN1XP[^&JsVTma3aAS0K1Lr([CS'UqcC71`9nXU_aggX5(s^HoCoKF2PBS\\jbY,e5%Y.qPCKT7EkTa*@-Z'(`^+BRW_6p*4i355h;N+X!f,c7mkV1M.Gu?-ktpRR\\Pn\\JmPZ8[S<iKs2K/,XB\\.?nnGjk/)Rr[IVe_!CB?/?tG3TleHI\\]_&9lGh4U\\NFo1Ch\\hTbb%`4g?B\\^nSM#\\lJoC-]p,sSK.h3t]h<;q:%;A!r,F&C&4#YuHRht&s4Jqq)G0N\\T_/Gb=d(d9h>#+XuKNJk%.W!3-nAuWOl`\\'%Qdg9ko.O1\\WKB`%f*f1n=,:$&``5M.4J?M^&GH;aFj\"ps\\_Gg$$!o.K$ljbSkF__plmPJH>W@cg3I$6]-#Q_a%KOUGZrO?fEh.l4%?h,1F!>V0!&+_k\"m9%I8//-NOGA[T'c:$Z6pk1Q4-NPcf^W,RR0Ing?uCm.m0'N!^h7iWGQuYMKD12(/H@o#,2gEd3^;K6HIZWjX&!5HgH/afFeOFA:4fGsIu)%bL_T>$17uas<_S69.:XTJARHdu7DS(a8C92U48rd\"=/qaUN=5nD0^^'rIIJA8(3/&LW,h>ddAV6DhJ(`[=sj]Lqsd09og^0/UuW6,8kXl3mVrDUe9^KkJQaMDphSZI*ne/#4oN+$48ldd-[Z19=DKjJFEi8@)\"Gu`F6q16Fr^4<[DS<\\[$kI&9#T$l,4m(X=Q3j7`9\\$D=GW/#:@fh9Fhr?[,_@%dN%<nGA>/%nr:1e*59)oHPA0OFcL'umnF[<FGVA^-r5mgt8L(ouc&S\"ec9XcR(qQO4b_N0s8%WlFg\\rf^M,@YIiKr`9SN+4HBbDD?fOau;FZN,9S(nU&N-r'qX[`&1jLu-KciNPQ\\ka^Jq.LUIE:<q/^`=/8Q#NT#bW;d*k_pjFBME,?!>@V=osQLS\"(+1jm.+F7UUlBAjY+-A[s\\Wk359j%gTKt51E87.p+gI6#^)R^@\\\".*:>3\"ff7Ipjf^eCeAYL't)dj63fs^CJ/V@h,4#h$l#BC!n,G\"!ip#`G:Bn@T&@1iZO5-_8<#j7YF8R@rkF]bcqJ/FCE[$6H`->HY/=*d<$2Z1gVO&s!Yp3'MV9tU2LNuDA6ZRg#Q-'9Fb9a\"L2kCAXBBnXE\\3)ujdYi6KY%8nG1<Z2+AT`_A_*0n9%61PAGfA7b\\+!Z&dbnJ@-Y)W$::%C^#F4mi:OJo0Wb4S50(o%W'dNbt6?5,E1_6I\"/#_,jSCR(gjU#ECA1\"hK7'B;3V)fiHj!<8@tU'9O$Zum>W4cZb@73CM>Oq:#\\,ML'bjjFug:a@P#isaS+0A;tB6D1AOh4P*ji!mWg01'fM2^UF?Mai.fO0R^%;cX=NpF'0-U&#g'<4@\"C@(>Go;$N@Y*=g1MLR@^>\\0.1.$\"bGl]XSAZab1P;bCid4ehf8lm>3_D,`WsUG!kKdoH#WTP*=N9A:lH<7'WbN(4k@P%V-p&O<gE'%X<&CRPcarXBYFEo/_$?*&V7%mThJ@/^<XJ@BjBecZjp.+QeDBXKU1*UIVjI%dkai#S!=g[UQhLhbZPPO><rADb`OHIQu?]2:R'\\M3lWKW8+eo8'OV1a2R[.kKd%1YBdgfHM6]nh5a>hp^&7cp!8X8;$g-!o>c\">k/7+[1,V4#i?'s181kuI\\ou-H_Vobr7[d8=P7\"s+`6ia_$p#^W;.,U7TaDknL\"\"M@]@rK)ka6P3TOU:*$O7\\NN>u/AR\\JQnTbQ\\t`SiOkHq^\"?j.iG2H&rrZPLsslr?dNO#f4]s,).<$=TtDRO4Hp(bj2s<B@b5^%I_&3s6P;/0I;5(Hn\"Yfb-Y;[#hGZD[6%]AEQ6(VisS[JcDU!l+*iU(\\S]LZ8^dP4TPuDd$W_+s46H-n'*<[Y\"[%g/cjB.`M(>*R6CSiqFJqBR@f0fO7O7\\=-8oE\\hJPqL^+:0:;`7c(0A!1^H5_:$R>J(f6LH[S]HD3B%FheH,X``Xlp#1-PkjoFZ\\Am[*YS38hQ2Err<F*=0G*XR$ce:!<WmWoo>Y?Dqe#TI?Fpn8\"Vqjh9G=E)0nRXdaZO8qc:>]aK9Va>*JjY0+gd:ILXa=@EaBbSB\\Y3_S&n**1cE1]iYg3<MPj6'hKIu$[dAh\\ZQIcBR8^G$p8jOSO1qjYjd12(E\"kSl*upuD&HjSrXD>I:#iZU?)kDjBeal?*9sNQE5<jJfOIBGH;_qrBR$;?\"[%u\\GF:3J])./i(<]ClO**\\f=k;unO?8h]da5s5b^_bd/]^0?gbrf=2[=\\144g1<(q'E$?_M,&7k#%n`Zc@.Gi?;Luj1?oD,BJp@f8h^!g`QntJo&0F/ujY==:e0r=P8J>-/!/Kf/:?Q7l9YfG'Fd5&aek]bYtSDO]MF8c\\IIL0;@N\"X:l_mPZ'_4&X\\V1?2W.0,te`s/W3t^C%7A(LFE5T[b[W1UJ2^q`S!)4!mlHu0GK^FYGX:`J74_=p$]UfEa';gMaGpnOcJ>d.,)p/q!5\\N]VF_(kkh:s5IBaL-rEnjBGeBDMj@[C0q2,2T5ArAp-!ciG&CN5ro#*tki^%Gr0P10EqQK:Y$Uo2<OmpgU[Fm;^lVBh]FP6L*(;^U2E?HR=UFpoWk<Wf+2;U8UdpE&.a\\d)E'D05?@f,t6IY-ApGMg.7pWM+;N.g?9+Lap_//ZIEZ%m$93Jg?o(H&reJ2:i5/`!r;m7RoTO[sG#9?a%*'<AO')thf5JHoRN%bEbb(b5eTCPK^<FnlH6fCQ)9B8`&Lrl!JNI5FZkmP?n,00`d5RoT)WF4:30/7B\"^&V#85q=nuYE10.$=AKliMW@n5Qi+D7IUnP#\\es1KKR+)$>\\_$6%1&WZ$m@c-`R'oCK,O5-q85?K?sCR`7,EI#ql<Pi.9FZ2o>+?,Zmb+S_q\\:o?AWo0U#<<>sY:%g$b*.D5NZ28dKl>!c&&rO.QRe5+rM9lh?X.N%6uU\\MQCCB@\";u<ih[R3[Kd_]!TS7AVU\\#\\U)Uf[<bTH^Ybi^P6,]Fs!#t6In?1*,hI(r:,a,m8THgO9A6lB@e/I-!]0[%(leR0Pamo\"]Y%#^=_pR:5+>$%//Z(bi3DOq?Ur*%N)\\!Q_GlF>[;`2n'o\\b)+S-U1q\"a!4OMO;U>W-E^='%VR^Hh(:OIhL/ru+4-+s;k@+/[L%E8MS\\+.BaDP8sV\"^I+c0$j+$YJM!e2&6iGd3gaZ>+o]c$Ol#@qce;q&_@L.22D#]feD_[ZJAUH2#tW,FcPrI;32/+_1+IcTrMY*:>'serW8Yii8VnZ],UKa%]#G0tSDQ3l\\[Z*kE_?B&b&6%X#::ate_R=;:\\6t<:CPK=ru`gM-76;?q2;16!eL4^!]La1)`1-h9^Plp*Aq,1C/R/SL_7\"`E8(#S5.tOIb`'7T%ui3oFDu?<1d]fkJk:dpUCaUbdmkbjprWdMg6!3jZMhn6+[]ne&r6nW:+6fH?^.\":.(kkK@ubQX\"G&r4G<hlL4WK^'4V_oH.-7>Bo;1q=81t/2p]]e0F,Vt$W`(nRmom`l\\AanV=JiLM3:tIE1>g2t>1`N0RJeG4EA%&i1^>r02\"ABDdDesp6lgr-!c/jEQT&qo8Rc.<67G^^3$<mt=\"[k2Z>Achke5+%]f#\":ih_>WL-$'Hn5Yod-Vl9f9Lq]*SN*orQS+hSqT5St-2d$`5VHCmY/]YOg7b4'C_A=&<We\"d's1hl_[Beug<ak_I$kbRXurnNe+if6,YU=D<Me#A%NS_.IK'/iEs=h5K[o$mEm,A?m7^;_L%\\K@gO?!f1F(E_k$Jha/4V\"%.>iSHl)g90oIH`5\"I5LmcVS]%P4@b<bG8[?=H\\B0H&1?emYE0Qcne`oa`h2c&M!T0C$U,NA3,&&)L:HMZ\"+8hVO9R<UKB8QQ2F$BmWp!dNmSrDP+Pu*+ItLs[\\8k2mUtBHchO/rT>csrD&$G'1C9='M^=QaaVn(JDm<hDgB2a4]`OI((JFUuP&$lSL0)L;UuVogA3PUc5gNA%BYu'5h=NfsT494CB=(tk5N3=<Q<:EuEJ45MR0_+pCc/3TF74EGaaI5^Ru2)1-+CRZfgp$IogFZ`=Q]R6M*]I8M+c2d_gCXCgi`/sG$q#.'GeTn7'KW';:=chg;&(rm.^\\h^Ap!-i[[A$*uY)R;q!hgNsqo33Npe\\c?jXlB-M\"_9*83u&$2)(qL1I!@%Vd+rFjl)ptBaJD)i)Ddrp7)_e5W*Acg73#QjPqRREqODLWRg`+Y,FrfCe31$B2m00DL\\\"mVI(]m>FJOOu\"ZRgkrh0>(1FmcG1V+mKkqHY(.0cqC,pIXF)9C?t;(.Thj(VtTHdcWYX75>*jKqZHNC1-;s_.k/0[^H\\8H=rk?R#IX880H!R[jCH%K8&XbbnE0\\ObU!_Q>2'@]fI:V5NlA8J\\l)L$RT3=ROC5mW6I@d*LX%Khl3Qpe9Z\";kWQ!n84TR4Q(ViG#<dh$Uq!,_CIk<9uIXBM'R>P)e#g&$3^@#]l#tOXR#BjN(5^gCrf1J]oL[ZY'<B!.4.Ge2aL?7bo`To29ZiiA[[;]jjgc^:d5O@54jtMM7flXCg=A-iVB!@L?D28)Wn?p\"\"6]f\\3]j69I*fk7pMJl_C6r_*k1<n;<>(IK)BaYsMLhM87m12FoI^dA+@>!2(fNJS^_^E5(cj\\7Qm3$bnL(0u0qenmTl^^,PE4%pA`Oj!qCe5K'?YGM@)-rQ;>&OpoS]35F(c52\\2qc\"U/i@.t1F#AZ4P=dL_%V_rV8YQ.0.<iHq96sko/@XKH%r;EVVdK`EI47Wfs7B:;NcCHp&ofIRt(I)Z\\[JGVs_bmk@tQ_K\\@i-ksGrYi5>?nA$PVf0PNBkUR!WJ\"HS$WOdZ_GO?\\:'SBbqZF;AgOpPnfVkCE-g&*NY\\+8A,!5\\nf7jlS<OIt[Ok>IH5bcHk`WkNCB\"WeCt*/G`J^AIJF^7iu/fA_S5tO,1M*\\\"162iX$0hF+mH0_RhlOKZPM'iB/+nJ;.'s.+Xh<Gh#fFe\\=5SC\"$#=97G0\\k$QDa,L)-9#7Wm)-GgSq9n0//Xg*eU/DZN#B>^!Yb8U3fgbl+/VKcD@P:uiUC\"+)c?FmAsV$McLkGQTKOU(I.OGF+dh.qca/XA-/#N`rRU2*is3ZK2iZr<lb,AdMkr`u+&>PG_V#jOXLb6/6MAs/7WYDAkb+fI1PZ*=@fO^]LLSPBajr[6c#Z![sp>[+h.I[e%Dp:tfN[kE@)J9%_rd]9tBf^WMd`iW?-nKlp_gV<PtdYYe-%i)6Q4+:tr\\c%$5/0*7VTlbcAi1Fbp.07V`)t.%T?+YRWR5^lC2_I7%%M&FBN7:`^9Y+/ej=!>A66%]LfPV[g(lR'XeetRMP+WtN01PlIE#K0N?[tsV@Q#+NVq8hE]-TB^d@-jmps8'_N8h'1]D_suJ+#;nVOi3Ks*cpl$u?8dNSM;KqlhAmk?r\\X.ctYoQi(Ze^VR1F=cTZp)k<,Vk5dYo5'4:uc(C'<?J9RXqis.7L*?n5;CIgb,K!oF6?e$L/7U</-#J0Ngj'=Bd`=T;FLK\"$F9>\":NSJ.T]FJkt9d'JPQ'UI'$]#\"nT`)\\ADCAAu^;E.Q0g_g78W8a=l=lu-V:t@A)\\E$?#'sL_8G/5rAXqh=:[js;UOfg]?k7CEX\\IRb[_B(D8mIUSZS>L_PVIVN.V[MU=H,]p<Vbm3WRrhX`6>:F;B4lFWA?<V5F\"8sV'@(dbHg\\DMNDQBrpTTHpJ\\fM]Usd77m:Ui,KID>5Q$:QPB?Rq&D@)ZOSqr^qA&`hMpPc9psQmu,6KFVe,<o/AgqAlAuTEW.KZJ9b_hp%Qk_L%3&>l,9SKGi^0X\\jXnSf]ebdq@li$,IlP9*8H<%Yi?LqDiI:U$b5-!IA+'fse+'WZ`mo82T^.WlZIFk%[.;3>j.&BP.884mG..)i[WS5H+3.3Xq#.DGm0aR%+cj)4:;2R)3c)Gq#=O7:1??+X-@iHc^]GO67Z9!K.!SS9\\8V^)3?JIQ?@I0AFAcILO3aK\"n\"5mI#>pk`b4T6Tbr`VbLq7!AV&r_qZ6.KmZ/?D)E)MeGg[4X2^R&I%i!(?JndX6(dU7E#Rh%re\\#hOG#1d1lRcK2hO$g;)M3D3.d@n+m(fGhW:Cn<G7rn*W4s(`[U,llK4Lk-J_XKtqJVaVD^)ISH-85+gA&i[/cF5`r;EoFu157R^nGD@luJ6d=[r,p>eRqq`C]&d`2Dsj$=CX(_(LeE4!1OSninYAOH^]^YED);ik`o6RrHP#4!&MoXs%Go-^q`>DmM?I=GjjL5^Tom9X7b/?@YS(4#[QhV`UeGY0+*n,F]L6:$Ssk0W*`e.dH?*q'cfF9/%BPTSQ'=CYltC1\\`:,u\\-d.c1?\"D:Fbb+rq.SLltnCL7Bmtl]g@us`61o.eY_Nup,pl\\L\"qN1(-ZCZIKQO`;K?lgD(;^g/LTgeS#G-PKVq!ODTD5S!.%*S8`)-uo$i=Y<M3r=%lN:lqokp#.r7VDR]D&%=P\\sWpa0.``3c&1#IJ3Trd=H,HpS^O5W6dnpg7OA>\\IGa7Q_@2P1\"<,.g=[js![T1Wjs'*a<odc@%SX5]^']pWuf>PgB;7_n'ZHJ,t@Q$;S=DS@>%h)c%1N3)r$0B.dHIoRmNq2pG\"=a6\\;b95qqcRC-@_llA/CS:%kInVDp37?]s%1:GN/I/Zm@@LkA_(<p5ua$?:@=K,Q/b>/HYr\"Ha/ZBH(9X2_B4-V99IKK>25[/fJn_[[_9coLYJA$ZAS!)m\\b\"7-Dnio!cJF,?>70LFSW\\&0qTJ]V=]n=k%o=f@s'bX7L\\5=+;.,uSQYLO9e/H`[$N5*!We_l=[!6de>`jt7FD\"-;h3OB4cF;@5N[X0'5ek0l+Z6CkiWr!a!ISL8%]Vd`;E*YS84(32Br3o*&k't.1UU-8<EhJc%pC$BWliIQ!s6<+;!id_kA.[RH53oKARFDs&5_n!bcute.Lq%B-jEd0WUT[L0H!i#KTZVG862Pd>6\"9L6\\j6A]tU4WG\"Lr*n^E5)p!9Q<;%ot,b[:D\"YZ\\;emGAIpYR/MR1G9i+fW^[$LsEP.RadU>c(\\3Q'A.EB\\SO[#)\"'A10QR$]n5K,8o/KSo[^G;>,Rq^F4;nS?Fn!BdP=]7pOJmea[\\HjH?o\",f1Iuu^qq\"(GD!cFYbA3a'+`G-hg?-idcLqGOI9Jh8@.L=3WUnI$O/nh$iX`E'qW!W$XsSIED!cZY%@/h-@53du,ERcCd7<6G=L6So95lS\";3NKNcI$;n+^)4/%32kt>+!QT^[A;n05[.:p[a:\"J1gV.ka[%,2uStN7.R<%F.94ss\"Y>g#es=\\UA%1[#Bm58qSZ*4YWU2,IVe@p+,n@F0'_Fth7[@`R[h*a,URq\\CJ\\%hlC<:l$9OS\"CZpBCr.lAo;VHD?Be5ji_X%:$@ZJ7L/NP_.ih<*`U4TZ3-S)BPX%s_-=BnZ*f7C3?(F]4[K;\\HUpEA,BqC?0fd8;`J!47:bY(I,taM(WQ]DF0#(#?H^q(&]DI/BL,-`5o(<\\EOV@'t\\]dt#E4!;;a[($:pNSG0R0p*tFT+\"Ytf9gqGKAb8;?HJFAo&%$qM+H:VVTq73c>?\"`7<\\i%\">$6>*gbhb5/Cr^h*kdm3lI!;sj]cX6lB>.h)f?_LLNf>pdZceAi+B-r\\pA$ap!Q^Vd=M8nXFO6bZ>E1T#C?-7>MV@U*sTe_leeGfnL;'_HhdsF4U/#0/tS+l%ea*d\"n\"SP_be;4#D:NaR-!5ML$-2U&Tfg6$D4*2pWU:\\G43XZi&bUBS:AeAZT`TAJfp/*8CAHbnL82TkA-`@(c';`dRB8;]@15H\"5l\\pn6oNOUq8Ui?R.ksL`bUir%GfJDu`')ncK+,@\"B(::ein<=_p.\\6e.^\"I<\\A]]R$t7`TC[*D*CO5Oq1ceCm38:&\"n0MNgF2!23L+kPYF_-\\^\\ZTP\"MO53qTk6;`Z\\1]J@q_B4r2;/Ap&4V:f.%9K?cS!VIp091]?!'@Jo`nl#&cVN*\"L236-eJ.>?USYR7,Xnmm&YI2DH<V34VHt32UM?;^)1cc?+D%*O*<,S@lWHLf@UPJYUd9-a3NmP(mLR.Uf(3G4qF[O@3r%;S(0p*3AM(]!IWp\\U0<H5M,JuX1\"RI%J2<I!dRio[h/9C^kXQ-uK1EIE'M:`Ni_rP'X2ciOmC4XM\\O$PukBeCoP'%oN)_6@:\"U\\*Yh:h.m(74^b[qXp5=s6uqPIs#8FrRpi@XbT^YA+XX5fDNt>e?$22kf:#9e>:pOi6%/aD7-6ie.&@QmKgG;t?n\"]ZV358m@1p9kT>=06<i2O?e;*^,lhlta-XB2?MR\"Z7!Um3g;#YqCIW_Tps,#;b\\Z\\]hj\"'kh,H,0[`JAq8Gn,g(9SW7(o7jH-QS>e]_NfN=KR]OZd@l=jpsu-raX=et6L&Ma$'SBQ4`OpbVgbWICN7*LqR@oo:K;?WktA93Ij#Io6%/E%\\0k2q8Z+o8;NWKQQ(Tk3YfU\\oBlQWEr=?TrJO&S^$.ODTr#L@BN<t_4XIDJH=_Q=d11&aWnST)C,/_DX-QTnh<P\\i`!&:DAn,\\YN.Tas1MM<VbXB<]5+>Fs+B$joClV'm8@rDHRRFU6J>K)iBf/l*u_s[FL@'FT]mRPo2Z^b+55]YK'rqRB;RWlQ)2Z6mof0f/8)G!5'@#)csGjh=nHOis<IO*GO0JBkoF^'erK16%f,=SA;$sGRdr75`12EW2QaIp`(/_EA0_u6>1O,\"2_0OX5qfOFU7;Re@W^2(+7H7ebooJ-k\\\"3t&)DW)l;#'nrdk\"*b,Y--7hIM\\1u.P&Wo8\")N44^O6s,YBXKBbGp;ScpoJe-d8k[kY./\\ts1?N]&Anqp9ltA,G@j1S],.NJ8-PSeu=o7V&?SmPhR^i6^o()[KHZ6\\AF7dH2\\`bNouZ)&Zr/*7cX^B[CHM!R\\o_!SJ5eA7SZKh=,QuCK:O&:^/*lf8*7,@k7i>T5IKD?P,\\i2t2AB9'h=BA\\/*W8#KldBT:Dr>qP<3;[c._cDXEPScE53'S6^Z-\\@,c5m-BNh&&bJ-$qn?0fhRpd2@m7]nU*%@ka.8_[u)=RJ)'16%*Nl/WRW&0#@l8J8qN7ml83]8(9c=]g9D,\\oo'%l!PM!2Dhr;ULdAX\\,gUFOdNMYKaT##\"Yd\"IX8q8eMZm\\U=sH_/#B3bp4f=nNmTpVFrrE\"C]#.oAK>ctW<.Gil_TMELet[d/7c2#n4MW)dUW=RW-W%X*$n-i;/N5.f\\':VgCN2(VJA`eM,[q<=\":-Ke)p`06rZ>N5l0k-g1nAhR^iS4f;Z9d[a(,8(MA!Go-%-:9\"MP7iU:-VDDN79qiOab:?C:NrQl46R7s!8>7`u[*&AW$FoE'HE*Eo*`WE[0]%1PK*F&,JmR(g$%8(XPIKC*hChD6%i3;/1LL\"SA12$Wdc@;]3Cb]((!#\\sNrNdZ(/\"SW-52L_lW:LZP'eJiNN),JkhreSt\"#kE_r0R9WnWEbND35fY!j:(NJnjZQA\"\"io7]HJL-\\?+MdjsQMmqOq*Y&4>n7DtqGf(2t-o\\btaRj>k/G7I,)IRrIVo5MGL@YfK<G007/g_1O?E,)uj2;:JIYV)0>hS`/KMo]uU0V,p[Q`?BM1IrMZ60</Fg6n@DhK\\bou\"CtiYYC[LLI:,'aha>M0E@#ci=VYTd6,ao3afZi(qCQ7C'AY5%&FL$f`-d+aBsDDAdk`j-0ePXBhUF,;da?t&bMX/G'c<`DUKO`+$=n&/\"1@ZiBD'?9Ra<K/d,\"LQR9Gjq&t0B)QH;th$V4@%,'nKr:L[<3dDED]F2r7W?r&1g81'PBQ)LZYAt*!oW9BN%bnR?MbUY;#-+,+A)n-WX$OtMJ($Gf['+YN9P`V?\"fcr)D1O9sV4BuD&_ML,Nfg<5L5f=q'J0o9RclpoKO]Xf'oO9b]Duh@c,663>ND_BE&:nR,ieds'<qkm%6NB%j<#;8A?<??5Tds0\"E!fG9a;\"&[hf_p5+lK)jJ3ZW?h)'6f<K%:7Nj(.3BVRiG1iFp35o`&D]f'bF=@%ZB*\\M[[oFgWV)_45Y>.Z4Z:iTG5p2)oE1,/)on]2:0H?]b,\"ZR9\\84ioY^_Ccsot]cD1n-pm>jJKC]&pEkMPX^GbXH>N;RA/^().Z4PB\"adW#/H\\;R@n$T\\s@VckL2OQatJ.q>:$1,!),!@lm+I.9N\"^cW?0\"HoOPo7&S[(;l9n#il0p,l=cSj/sH1O)e2i^F[/oB(I'o40e(Ui9(9JE._u!/O+(V'atBqc)7h1@3J0kc6i;0j83Uq57Cdb'XE.1S]rQ>&#3@JI@EFpT^uF=cZb!tGme.5Ol-e_PG&fMJ,Js!_?t+4k/[/tl+/`Q1_%QV1ZbUKAbSUH.XujNn@0':Ak.D37[5OUZ#N&C1oAef5kflH4P^L\"@#hBe]Pm^@4`ssup7:9'[/ETIKL]u]jH>BVWQ5^hiQQE$[o,2<0lm=[,NaUXCgE\"ep2;p.5MSo6L/)3Pf[iP*\\\\&A3#gHoh<(#SS$C+D8[#QJs)#5YQn*5ULmq6KB@5(L<r]]G<g%2SY;pI!6,lr?Od=2R_9>o:Ue(<8N=@90uF]g`Cc'tk=mG4QBX!j(,W@T0FT)(A<R@qrV99kUs^s+L0A_O8jR219(F;1*sY4$,6Ji0g9a2Oi)Z2nE%NP\\%2!Q0'GA,UDQ>:7JquG].bLPJLYNZAf]-MuX]L!*CfSd#NPDW8[H#BE\\ChC4joGb8Yb>@\")^2[_4g8\\5g1pd>]To_ai@bN/7.Kce_m]*f(LB35iVHU/Le16lY8YFHftS]iFlcS(2PuCK&$nSM1(j2Cp[B]58)9LRTEXHk@6UQlY3>`a'^SkG)p^c)U<fB=DBNJTk>eHWER9%=k\"NSjT&HOGd19\\cAq+n/2*O4H:4TSE#Z6`WpRkM2%3J<^Mo_EImaQpP*jlK/]R%krt46G7S7t)ksWtFrNor=I>J;O>LQ[jlE>*:S1oH-7JtXP`<j-5.nDPeQLRP$]BcNcSf7#gh&J\\cCV^cna&8G7\\lb;7us&oHSMBNJo`<IN4U=OC&L+iYW1t&%m5FMH_Lji,D)h$p@RHB9s,ImiCPSB[@A7kODoEX+d.hc_B\"Mb)3#\\2*?bD=]+?-@2ZcG\\%G*k\\B].!!`tJK:VZsh,o99B9Bd[_%/k6^*^IA=.NgCm9c&mRr[XZX/]hWar%'@bGeujk02*-0i;6.7g<Vco6Nh\\Zma75g_`m$B)k#dZ(;/8iGg;nJSNig3+Ej\"PX]h1<Z74XecoF8F:)dt^'>iW(c6+.sG[t6$T>j=+2e&T*P4s]JpR$[2bQu]Z?U9T#=fSq\"Gjbf;^GZo\\V;^[<>V'>,F*UlnjIh+ROFu4Sa9+9C6+[J?L0$<lUbSFn];geHHBu&>?*a1_T2)nk5A%P4[c++O087!E2\\b<Bc#b*&n,866PNR_E]pZ\"stK:k)3?=#osAqIauXc4fKgWeo%j[p2E6s=h8.:Gr,Y$KF6$P>JhcJ:tIF95b<!B(l)Y7f_9cT<KD*@q\\1[Z%uCil]@ad,`d2$N4fB'A?^6gD`'S'e\\eL'lAO<pP(@/$;iBT'ZF^BRo55MQR_X8R43fC(jc)PRs$!ZZaTtsd]MB=.;2i*&6OI5)(kucF6bf>*n54UD(],WN>mJh'D3[RL<u7eK,-$I$mJ'9(i'Jg<K@4#ND*b\"7<TaGS(I%\\L]>mo\\TErmD[ICS\\,b!:njha1G=8cb7)Nh/Zf)TeSS@gmT(pPYr/E+9j4V_@6Ni$0B8FC2PRr88YY\\LXFdYIacW=(rq]PS=3l$#[re^aGP@@tf/>c@n/JpqV>Z(%EB2o`Q/LqUgd:2aY$8!@]e61:KD^71(Z'fS?&e2N(GDV4^%D\"tZ'u@[VT':OE<BV0ZSD4^ETGS`Q)@Udj<'WGp6NE*.RsN`Cgc,#7+9rU5JY,r8+)Kjg9!KRtW!Nt.OO[\"3M:&`XVs2=%?8_ZY$\"l%W#31s/C=V!j0n+rhp7NhB6VqTs\"9>U084KEYCh-mj^#253[C-RKTS'<#0NV8!WCZsCr'hZh-Ml>o,-k^+\\uMQ@$@Aih@8\\<9'h_`VZcAqbclF7q/8hgG>]`D'lYtG?6DO2T`h:H`I$L$B\"M_(FMM$qJ62K34;c'NHe:=3JR=YH!?Qoa]-)a8d]g^j-X[l\\'kJghY\")MMV<`D&U=\"mE1MqhfST*Q)7W8_0%Ek\"B0BX\"]-!N/=R&ZSkTfM%6n1]id2YE++\"4bd.@5cm)Ih<boggW'*8[SM1'I9\"Y&8:[!3#Y'=b#;7dAURW<)mB*0g7lcU[1(,)B7a\\>6@Z?k@)oZ2\\_,G3C&q)3XhdSu%)Tf:%!@IO7>4VG\\fAd7IP'a9WHP5/pQa*i]$PXMg!fL2-0j)Z`PF;C*rTm/)<%XJ)^j4@R262:Y,:I>Q7XSQY#!-/C)GE,lT+5,)-',5D*sZkq]!6Mnh0Y,[KfDiL#Xt;<\"hP*-mFLL!ffVd+5Ubddet_l*Wi)mcqKhJ,'S<%^O#GG.k^RJpCG^D8l.2WRk5raGZ\"tJPKARKV`I\"2<n@BqQq/pU-F]S(VB6D?WJU_9,E/EcD_u_u+r88@@`Hs8bK!<$>e7<]?7>7$Qo4O6,F4Rn1(_agh[)e,sgcGi4hWs)QfHi=uSIC]Iecq3'+*<)nnR[KJK33N3c2ce/FsQ,i\"s_NF@.$2H,HkKaIS\"]<6>^=Y$W\\;>']K$XXe:k`W\"jc1:JaW7\\[]A9n1_$Dfm<e4Fe,Q/&bW8QOX)*+d7'ib0F)J\\<3WjbgH;C(?lZ2d:,)l_'fkS*Fa/oc!O9[5;H(646t5g?I`I-f7LeKIHQ,_@krF@fF6RKEp(W-o0klWAciH(U3OhF[5ADFiLkgS$@4)jJ,**B&iS;RZ#%>EBO%_YJ3UfAF!kfdU#1EZ,?rA-NLB,kZ%HF<_QOn!haSoB/]b050]XJqQ?6gH\"V+_J+/h$Q-17.b:_Q+UDrJY1!pD0Y!5(/'\"Tp@e6!?qdm/nq._TiRL(+it6VXCM!4%0/@12u\"6h%V2ZRojKjkJHLC0f#-D(mjit(EsZdc#Q+aK6/8[ITq0M&>ub;,;@W]nqT5$fniSuQaPcNh%p=0<.U_cO\"@[eC7BR\"*5YR=E+B3l.`6Y*C2O\".]bkdUo5:b,E$WQ%F:dGkLcuti#8%g%X:E2n/#Rl58n+]#4LiG`%bp<=q'\\a*$Q*=SV&=BBuEG?I%$FU\"FqnauT(BG7M/\\u9Vm\"2D?!.R$Jgr1\\X`TVf),7K0*iBC(;^=A-23#EKD+O^SuB]b7WK>gAbiVXZWcF[gUn,2*+^$E>`7M1%WfBg^5hn#)P_NgmYB1#[\"U+1Sj5WhbN`1#%.B*Oq3JD!=t_,]kOLK3G_k\\dnm:[&EO\"Fb[RH0]A0T;]oLo((A,W0PVLM\":l79ZCCqlM&XnKc(]0?e)l*'kranG7oSbXJ?(\\G+:t<)1rGq_IXkV,c[@4mUkcS&,]+BWub]rTm!NB&dZ`jZK'ZDNu0@N1B6p,):9c:hB`Wd7A#$sp,)d6l/h%!6VJ,j*.J5<?#UT2`^S(a)Nl6f7<lmAik#e%K]XtbE.\\4sKLQ,SF_LG1]I^LL-qBW_AfQRk&_QMd)GX]BKZ:9I[u+OE`\\m\"(_$pI,CFt0)Yi%gMSc>)6rKs!p*fj8_B$\\r^c9'(=7jAkl<alk4Zoo6mS1YPn<'`=rXo.+4Ztu64U:f\"uf-[jeb?]bnhC=V1FdNJ:#O\\qN7GR59n11^6fEp?gQ8gSDF\"/]c2agUeEjd+_*L^sp1,-ef&c7Q<*T=lS27gUl`g78)2p>_:H_Gdr)L*uKCdZiJABaH6ZIk[.X^)Q8*G0WFK!#KN179s'O+K]/jEl,SBM,S4a-LVV'2h/.r0]>]$:$%PoT%?^A*9Kr\"dlG\"$B(JW\\,-Dc72tiWd:'impC@V:V'LhNKS1_KfRe_A+i0c)i\"3OVlr9oNo\\i91?3q^,L$4d/Ki0#@DFYQpmO10U*@5=TY`d>o2j-U7dUB=+b01J=TA.q*cfWok[@rkbc*M\\:mGCa8=KHcQ1&*r(j];!h+KAN%(sm((5JRiBo<RNbE!G*,a%=Fl'>SfgQh5:$PG5sbTGeOU!AE29#l)52S%T:3dJJ)lPPb8RW(,BFYA3RT!i&IP=R0#O0!rNMT&U;^9nfa]^%B3[/;(X?1qPJ\"H=70k@]:UmIZ(%c1$pZ<A,Q\\q_&gg[DX>X8-ih<G$GQc'\\GCjFWSjYlA#Kt_:rD(>,\"=5ccunZtf7QUQ?+rV6n=0-9H%\\6G.>/N6F,3.@oEe`:W$InKM89*+0G%iK1[IB2#!?_d\"]p:3i!`l$K!;G\"LjchjZ'lMg2uoJCV'WVDFnEZko]DU.(ARk9YQSRUCc$XDmWSdDAMrGd\"MQ7tlZfRd%</3'<p>P13oo/\"Mq-3Alt>=2,Jtu:\"3q9ld$Oi^$>>r:lumhsD%40kc\"G<45GWdNj<6uo\".$@Qgh&P$nP#+&H,c<j&;l<[U_LsXTkLu9:pE!^(qOb7Q&i(>kZWM><Tn`=>mJaL3k@L?f6)32(&-^dn'QpJcp\\aLDc1=\"PZ4V_^59([PL#1C.9V;ZhfOI2-h6M#P64--dAKmCJPU(I;qZn`lHis$lZT\"P_a;li%G=Ob[_b8mT>2Z?bQee>%^8,-0>f./HhhsQJ;k6!#O;P[%H\\WhR#8hRb+)P/$(]7gg6*fFj/++b&D_`]0<s11Y<>f@UMRg;q*f!PIZaS(op])E\"j#k1K!Scg%aT;mlu+]S[r`'!ZfB/Fd:&ds^2[cNp&T13LDR'6HDKl#Lu0_DbZP5klP>$`j_5V&4XZ7,F5uJ+0s0V\"f3nsl7nYIXSYIS2Vc/I+mTN8R*AlNecU_H@0!t\"WfC9W`E*s>hr0#!373#Tc?Gr2\\/<MW\"4^sNJ\\B[)_bT8ZNqf_`@.,PM;3[ri*T\"=kAr,t/H*EQHC,$%rLL=<X0m$n7^5Vm0:KskU-Qog1/k_qtV)MQg,0Mk?I7&MUr\"Y/'M`.]-U@H+PDBe0h>F.tDB9X1+0bgb_hIETsSh'_)@QCbIj_Od#Pi<)pMf#_E:`s)=5s/+t'^b>;6\"#)j+RI'!.nXF\\a&#)PS!KbomlTTCQLdfACEk(^7Bt1/1Zg<gXJE:1UR8R2R:X\":Pd%+B!^$rlc)q2ii(D/Jt\\=61>D(V]9bIFmso.8^p5Z/$.Yme'&P]0a6g8*/.,ZBQ_RT(.r[X\\Zl#!Eo)dEC`$\\-9NU-FF8A:uZ,KAK:P#/7JB7J,+ieh6M[Hhg,dW^oS#_i/*.0V[nEnN`3a[4O$T@T\"`'R[f\":=78F$NAOOiFLn8q/IL.[<>!l7G:/r'H`n&h[g8bCP-!C8'\\G(N7U3P_<pR0^J]C`^?)?`BQO;\\ap:]_UgKH;S9L76J9!!/ps<!?u6,\"+hX-UNcLJ:J4C&Q&!&M?m>\"!f.C&&X1tks-_QRb9[9Bn,%S5\\_Q#tcHPm-T4_c-.6I,pQ^,bFOo9$m@MJ\\nN%F,Cl^\"[:C@dPe+LtciXm\".A[L!tkYS5caHdCf[ZLT`rp95VISIKqA0\\s:((`H<O%cT#`j(Oqto0hW,#hid'CPl,=Ql@H'\\Y1fIZgIW]Ye$_d3h!BlgEq9bYQbQn&3+Pe/uSAJ=M&a*bC,([Qd6\\&]M_LB@rac6X_dT<[o1\"P%2l/*EdZ5FeoU(f+4unjNZObBbi4\\s/kB4-+6:g_6)9leh8ttW#qk#K@)oE6qiZ@.oq3oW?tn64p8C\\u3gRg^:&>,)Cq3bJEq`^eSh6O[p:9rgT<4hgX`&hL+@5]3%)A%+/Vk2nj-:E<[Aoe=raIEDLY3'Sr*!$7R2:j(Wg2\\\\]:\\1L9Wb$b+_k44B9<aA%AjD;iu&$Sdl`M1:`,6='#(%q]*(LpX4PIgW)h3P6EQ((#)u7@ZcGkClj$K?3:c#XWYPG1fKE37Nf1?qeB652R9Y_T+e5aqNeg5`8^IT10\\A0-CJgeufGCLA1cW;$l<$eo`hZ>DbgPS\"GCR;cHHe^__K/Ft!@jCZYisF*MHDLG:P-U`,cPd2'/?.r5i/8;*;idf4SG-t'ruj^$FBOGaEdRhBoe+2#%]W8dNP-FRN4>*-H',2[n(f8k9[.kD<:_CHOY&r>$R<qrPEecJNY>kZk99:O@XLRiiW%p(O<L3h%KFKZ--L4%<M\"*71qJ>6q\\fa-\"Ya2E4emZ,E[rASlk#=1@R*Uc5d9.]@tQ$2Lf3+DiSs(r_],`A1.OCF6OB\";kB[V;<E*UTF2J&JKFF)Hoa]a@X-[<]%8F;$?%ONGbI:Y&\"Z$;!WkoTD`HI6I'j?q?2?GS>j\\W*s1Xr#b/N[\\\"Q>-;>TaK@Mr[\"cca$Wp,;MeF_U':0E'b?T;Td(+4.;3<BLja*1?/&WcLZ##&ciJ]kjANF/883O)QIH#q?hemG$)uNg+d;1g<W4AIL!*t?kD_(@`J=,ZVN@7\\#95mI7Cj;Es=F\"Bm]nNlFnIJ%lV3+Jb!Sck)Jjoa`p:ep,E`C`8/H9hm,n!F\"eN6!j)<WSLIBILGDC]NBLmQ]H&F6Y2[\\'E=XTR?R)He@a%<@'eG\\,Y\\`iB:O>oGhAqVJ;,Go4?pug@'C1lBncnF/(NpP/Y.guupaEosAC7#bs+K.NJm\\<!/9(L4[7Iq4FJ=QT&L9P/>,_E2n+;A9e4s@.)sB489=]uPo(,H__d)R,e?ajRHC0Wq`J_f*o()Fg9:8C!0R7)b+A0_ce&O$=_9KOB*U\\d1(`*;Fi'Y'?mWRsq\\MYKDbL>6TIiY2m%5UJP/c\"'\"S@W^;J#p:QGfn?tEoC`ar>b!KHBmAX/ROZiO>#$(0YdC.8-p``\\_g*fe/oH-EIu.k-[a_Z\"rmLSM;QK$k:b\"R9MTIplZ_ffSD:JHPP-Ri:L>kbaH58Z3[_D9?ahZfh:8rOqYXnY^'\"l/h+(3(Qq!YU$Z-R5B3(0IBAB)1BfTT6bnE1uYJhfh'XJih.A%`a-o>lpKdj,FL7=*`(cUs\"Z0<<,kfXrDQWt$\"ca-A;'u,r8Z6hq28i-&0qV6A>`?f%pK22F]g>+%[gd/a0,o3:Ql'/JFl&<Sf&guX,.%A?pg$-%GniTDEm9hef*Bk:uJ\\3]rF=nS&p]'A8Fn-gOIf@+kfi,U[NtR>FAM!Uil27f,pgSs:'uF&%U]Zd=rDb)r%UR2_/)D0#-O!s]OFARk$$R@&#M@!\"]nPY888qBI)j_0_%u]c%[NGD-.Lc36Fdq)8X$6/g+3?#J7m5iF<[X[9aV@V7%Uif,.]KKBb$Fm:iQ7m[PU)\\;(bijb8:N'A<A#_m@BZlCPf.?U/\\Uj%C(D=Ba6\"OA#.^mOkZ:lK+[mL[NX8[:N.D2.&fAM&,$TWe+/@<7`sI%\"7dUquCVVs=]VE<q$(bT\\[DJN<1L%OdC,V?:ckLd@6beG]D@t:*rce.^iuTkVIID[#`^Y%X-eI$IXQ8o*>;9Il=Vm60W6bFULj=usr-Um1HZchg,1_Hc_%87KjT+a.#na[i,%tp@r&1+nRi>kt\"2ZPs#U)>&.rL?b%Oc22\\hLlMK>!hZFsi^MF%9QqjI[EQd*Zc*OpIEe6]&Tde5>_E3BnU%)B.X[Pn7)pa7i.+a>aag!P85onCmW\"L+\\SB;S8=cm>9F!]I3#gPp84LOXp5#_RH/!^e:$0kdp>)?!6eM>q.\"c;*+fK98?pH#A(Q&T3:\"/8%GCir`#>gHJ9dm.Q]oA:N:1pJ$to$l8IT4iiKdu4K%@;\\c?ZbfMWQ-P^Ue/bM13pcs;YqPp:#K1dloZ.\"4Q*AK+;(m>aAP=4n.oG^OCd&&8#onLbmqGQjs/IP(A*f=I;mY1lB#S/i!FOJLYlHhNKrOW+I^2E9<9\\FHo9ct3hCm97!jj`S37./ENHdYhY7+7XFu74m$cIUYdE45F]A'f3tRaU*??58kJU0LYI5N4&qnR^PFF04:?IGpcPFMG*cf.o4Dql*k>%Bq^!lSZo?db!grd3E@aJdmh;%7QW5YFZ2mpqf1><*\\MZ!`$5a46phsY[a@!9$<sH;EN\\o,c@nF`QdrY%a6HpW9!.rY:k[W9B:&%W;Db>d,MPq]PaUi=l)%fgk=LkacWK&(6,u_T%1WQLC67:0#)2?h2D'VU_nHE@qS\\i8aaL;XYj3Vm$0aQt93uM5<S_,%S3D7(VeCS2'Y^e.l7usnH8O>.>m!uKktu/f2\"Eh5,-:f8[YP11MV[4u0rZdN<I&#Ehqos\"QS#4<,KjJ$#[;CQ;[E%&&diY\\bS<\\E)_FLbUD6#QCH,>&#(C+q/nO\"?UV<lu[&/-UOX<\\!V&@]DC!#7ImQYIW6(.rcM>2#CrGUtMOT+>GW;[A$U3edH$%J-Js\"[@kP!OO-bTpUIj@5M.M7hm.e9N0?d\\o.>XHQ^OKCIQgWKo%i8unZ&_Z>b([-VH]%qtReOS$H4#L`qP9Pi(kPb6fR!@e(:lJ!4iNgc=qdA#H\\n\"M@OL:!A2(RC>8kYQS+=Dmk$0?<:CQcrTd\\EQn4UWdFV->$Fh.)2UH&\\0gZ1SH[\"j_L%OXGgj38!B-8i\\7j4W\"HC&'Gd%+F0d7L%)P)pl=%NKTN7,\"/4lJL+o2]42DIAnQ(\"[7HadkAJa5=oh171FH_\\WW8,p)u-)rW=\\hosgnU(Z.55>LYh7h-!bSjcG$BkOj4-mIrW$B7M(O\\\\QM2[E/EZ!hY3J)j8NH#\"!8;`7$aUNi*NA^E)0+r;a>iEFB^$Cf1+pB7$Mt]_%(>8P[PM;gZ^!Hrs5>h>d.F@5'Q9LVDb+G0`P_%q#fi.g<Pi0#J)$le+8dsqEMufu(N:O(p`f&9c0O=ZEco;N97EBKB<9:J29q7NhSI=V<0u`oa*[a8U+PLXn?P./#\"_jHH8KK7j/UU0PHO[bLIs@u\\cCT`rB?STIrf.&)J^ID44nlPfV3V7RYuc0+L+H<T:OFrDN8JYCr/If>7M*gIA,M6/rb#D^@b&=U&3b2iZcY_*^jW)3jp4Z<\\)o_,7/,H0>TEY'n4@CXN<[-L6i-6i_1/T[;Y[H>=)#O@4Z^$9.5A3peq[T^\">@BudB=cdefa,iX/LpG_IndJm;-TDr.WP%Ae*MRLI8MXPD6h4G/UQ_r0PfP%KAj1qK?^e+@KqsZ,`>^]&=s#nIdiuLF*4TH;89udG,Za+(M,9H),^C&cE:M8kBRUE&]f1imDW-]s>bI*\\]KjE;$W%AfYT&/$+-](hkgTqLnKA\"1IjWSDJ,[i48dk4lcN?bf03AmCk3!51nP^,VG6L@3<YW+.Q_=/j<V8A+liue,.mj(Z`6?!5<tV^nSmO<f]ZO>XgJ],`0GiKP*V><30le#i?D^)!\"k.*#K5Tins%KTnP$26Ya(or\":kr8F81pX^RSQ-A-4Xc^AcA,:9P_Q4<!$6Se$1j9l66!ai2;DAaC3N=V&I'i&f/ib<dF4S`u-#;(/+B(+GOOOGrUe^=/%f^.4uOP\\q?F6g`V1q#0PCL=_l^n+0Y1D=09>i(JB6m@h>NF);>#e4eN]eETh.naG6@^]f&01Nr2\"U^P2#]@PAgE!8j3&\\5aAp&pfoDh@05o\"5\"SYD]:S)-TT`o,7E.iYZd[Z!JRSX&J]5BK/]?E8dSN*M*^@pDWR6rHF#MOTj/<D_nY3\\flOpNRplFr@@&2TP4`b9jG8@+2jQ#!,$qhH&g^PM()^LA`>/6I5`pbMI(8]pT'L#Wb&=&I)\\dJp8AmX5RM,=o<o+'eWkRs+/8h/\\bX]Ch\"D:p*i`*&=mI7^Yp#p'T^\\;%`DGQ;_@iY>l95:34f%klT\\<,di'_aj+*A:4[Yf]I'ds8FgrFI&D-L.@/S73NfbrYhc29Ym3EXC>Sjp`?TD=qr)9U<N2r1?*3hWCe\"c65/lN?c>lDL7^,fm.q9AHlQo2#GJj'iN)cCH@63[(F:Tom*+XS`J5oO)t4@a]ka3UpjFL3d!4^<-g%b??\";B&i27Wk0OP8Zno_&V_\\<\\LXJo=RUS0@W)0RMmM1oFnsL'?!T'\\XSp*kAD&>1^@=G*WL)BD#Nf,HZV,RSr-BuBiXUc@h)l9][:U)EFhIZ)_WXB@`l[`3-T^YFT8&&(TY.KE`F*lf$'7mBjP-KBC\",[m6L&ZnQbB94-hb-YMlj2:LBmIU*KL5cg7=BICf,@?if^S'*bG4#MWpE+[,rfhUJ2:@?f#:SNaobSK^+-%kcYg^StoX0%q<8e5]KMN[MCH::L*n3;ftK;LckB!7+-MT*`<Hs\"!#_\"?g\"KIjZ>.s(@KpGL+O`Kh5.sK::@oLek\"u=,>K*$E/f;,k7T$)M7nBq[=7fAZ.;+IClpB)R-\\Ie=1Y%N%I-bA1-_e[R/3<IjppY`qB#T3T2\\aZ4\\2lL`]5sFH!:H7FOQh4-g,HTbbS`!4JGH$Sa>s]u7Wshm+&+$otr+BY@tidIV;9gQ1\\LH<s]N<3H-*>(II#)q3j^kEA-4b4;u.e5b=qRe$P\\K(FPeW7Q,fqhEA46=nfdmeYL,aW0flJ:>UKhWulUae<.f)RXM@L^18&nFR2`mYAWH.CFQ>PND;lL)8pT#44J^.S,O@`8.^08o.ff\\3l&J@C1e0<kh\"W_$/'s[=J&%JjCF32[FI_Y6_fW5EuHp#*-0s#k4Mne<V9hl9BfkHBn5>24!?uIi8Uibm*%1Mr#t(h7'Bhbd%)[hL\"'3_A20J/KFZ&q^]PFGkI.>Ib>UA*oc-HdX0\"srMP`n9VA#8n2p!&p+7jP)l57P-P1Za0bW_bT(7p*5:]N$:NHlc;s]gN0=\"mS'R^QW7S;_dG-kgi\"$,hn`J]`>6,<T_a/2R\\95OG54BBU4?B%di5TsrH9d$;&SNFg2GNtDh@^ig\\f\",EY6-Z*NT7\\8(#Sc;$$dT9[.kC\"c\"RaJs/g8<tV\\D5*(S$2N4I)M/rEOM@HHYhup$*:9H$mX_FF-<1?1'BjXlHWo.n347?ajorMqf,XcCF\\CYC<\",dT'p[_+:*O`be0Kj[C;?pFRn.5@,-?l-IZl4\\sX=WRn*djpNZQDH-Dt,Gd\"*&.S275dqcj-Rb'Fj99ZO>[VO^+d$HG+qZaH480cP`mhI#\"f2]eK+$s8=8J+\\\"gLO!XV\"$<SC-UG;%!!&L-WH0L>;Sf9@HTGW5ZJ(`;`/QS;g;/S06or#n5o'/gK.NZ4hP31BeuP*ZC_]eq8oZlX2c57P-nN</O1-hF[\"s7O_/Ys)n/O:?:7EBja>_o<q3GFfSB/OGsn`KZ/@ZgRsg`8/Dtc8\"8_hM%eXQC\"&rs0C7./m:+P>U:\\>QRlZ#FUI3e62G$J)hQC.WX[2-dK0)#rI@N@,<NEACk(>*kdF!e%+,2)mlHkFA_`OYurEK/eV[OM)I;GhBG&<\\/rCT6%.QV>@i>GLffCnXG[^Soc!CFMHDK7&\\kA7Z.POo4LD2ZJMds(;sPi`uB#,\\ckO>1]^=D!JW]eroo>.'_TRCs'o4hG>ib\"b9L7^jNYlm.GPRh4K\"Pt>?IA*=-b,pn^,Q\"c\\WU3Tk>FE!.8GcNY(<e+kPP;?Z]XbI:#eSLQl2__u9Ybm%#7lP5q*$A1[Q#i=BU.7Q)q@,b1LGV\\]MAT6lf'o99*UD;f%e]?#X\"!m2EG2I,@lr,m(?slH8]dm9P\\9LbeCQM&hdA>Gq\"so4Rq1rl9(A)Hpt=1(g69V-e,3Gr1J>F'qgJ\"c#^t#2(IP8h8;XiAAWZ'BL;keC.!aTFb1PM*luUg+<*_i\"6d&?!,=M7aW3c11=(BrY=%\\.j=#NUfjQZ&G+=:7^jp-.k5NdENs+uN\\:?U1\\Q08a\\8KGEH/B3h6T:h$S.Lm*>#!VeSq($dJ=ucPXldZJ%AAP-5+d+FI#/@0V:EoZVf,&>i`@f'FaimGidI$XCIF_h.qNUqJT+-/b,3ocO4`h;6Udo5%>R57TPGd*cdm+5kUguAj$;SQiQRGje\\PF?q#@#6&EcgE8cH#3jJRlPghT+3'jAD=3ScghK,+obebXA:u,4d*LoJ=B8`]Obc&LlE^7sUNuGub6!IF6;$2hRTX6WE,RN+S:QQ@Bb`l%*\\T&no0[LQ*(]+h>XBB\"*Y*MB+$*86%@3[`4%aaae>p49Qo!/YIh\\\"ipPfcCduX.Iq,%BM8UTM>!#WJHk(47\\dlJhBmnc9`fm$GFeqnpRs0o;TPH9ZdhM&YC=POCIhftB.B74:l/r,O0:%5OQ7odKZ`<,Q,(Q5gdd#VMO\"VKasC=(`R#*YgZ@sj5nN92p4c,acd7ji[pi@nJ5_(jin0aieM-YU3O*Dr,ET_cLQY\\Qo((o7CF<B!4kICm[g@Mt4C(OZ_#/*gJgSVB3O2;HFHu[4A41V,UdiAQni+k]+Inl%JuJ4Hj#CmQG#D(Y0^\"^;@8kgc%u=p=nbf3BZ76kXLT1!T:/3E'8R\"%#^1>D7lJ6=B]as%(=RE[f$AIh*C,#EU25E4Zm0dqTL_:k3pPE%P=Q(g`X=[`9N`@0N,\\fTn/mXnULjF^h='Xnn=k^<l\"Gop,J#BZ?[U/dlgT+PfGJ_,^>H`MQc'>CaV0+7^B\\Dq`I.CRdeC9fAZ%OVZdE6hcePn0Cf<bVmN(MDV#)L8_H&NR^)R3/(E=a7&hd\"RkX89O&&U8\\e_sXgSTa7H(l^#2)JsCbV%;':kHBdG!aEf,4BQEHGhrfpkGf#8CG9.W&1c=E4T8c9d]\\'Z!U=/!#<lmhYGpb4N$&m79X77o(`XmOX@fdDC<06>PUpW6rduq,_6:5*e3YCY]3@@oIUr#'gp>024ClnSG:'cWs[NEQV?.%nj.@bj4^)/!YoOF$uD=S,rJ`)b*Y9_*FB+-O*<f`??OZqQDr.+FmGOY5235CR%(o.]0D=$=f4)s3K>UB6+&Uu-2c$BFU<t-gg>_!YM!N7W>ZhVs+C`,(D_\\U.`=m@G.BC8<GL2>O\"\\?9-X796?Yh0./:'De`Xm*L3nrA*#/I@+.sJUOu4BIiu!r`Q<!=i^$*R9!O6M;2WAgfZiH*ac/*llL96a%!kP60]UKs2c;Qi@B'16n14Rn$.L-hlX<H)uIn#MH9ZF9&Vjndu\"kk[3&jb3]XC`Jl3`('MC.kT.&*%P]B>hNHuN<e0kf5q6]BIr8jD,,dUmcdl*Fi42jgI<43G$Kn=TKR./Un=6?V\\G:$=!mHr3P>;.ZKV&Nk#U)n$JZ>=41XcMe*[WXSF(WmgcgQWj=iBHF6gmD5!T<5q!b[ZMj9O37J<2_+g(^Gpb`eXA'r8[('=-$;/N0cUm$sSu)hlGXo2`d3Y`hfWTN0ds\"HP2c(Ud?(kW;VnXCM;Suh*-PQfZ20no%6s:W@65p31hj&l-2fuo[7^c98<KU=9=FIeR=AqUN-3N,B<Kd8d^lS'J)2o?lB\\+S)CA/@n;\"<rQmU5*4$lr=`WY\\0a#&^:1_?%q@Id6=hJ._2'AO<pR\\h.qkm5ON6n(%`QQtam+5:qG_F#pSZ\"7<74_Ye$4?ODW)i28/hI\\*RIVDTGcnY!oq4DP^XCl9B$PE`i`oVRhlTj;.acV49YD;@c^DAgUs[)W_j(r(<b++RcEN/J-,VF<=n195G`4<dXpRnZ.^W'V>MN[:,$_0kg^\\F]md/@Uo`.!-E+]E#P4`W!^T#i%LeUU])f.S%ZS<,m1Qh'VH>a;\\\"8uQ2T7j&Gm+g[=\\a93+M`*59fm\\N9((1SL(!VAmk6e]6f-C,mK'0u/6+eohX*tDJkc7tO?+/5,WlF8rJJ@S0#[MVVfqH\\:D[bNk%D1/[OedR)C'1bDboF05\"RANl7B39-;!=\"fJ@sCA?K6Zl+$`+ClhS&=j19)]Y92G!FGpZdL#$h;S(DL1H<p/AMpN_\\n1>4(@?Vj2MFi[0jW^1kr_>R`%@c]d7<;n&4IduC5(q1m9r'.[5!c!e8ZbRI&h$,1'GGlq0YV$3Rga(gL\\eVFr&3RaQuj8_%2l>#bDStW8`?]m,<.ou1?[&Fk@l:0@LH<q>_;cfTjo]\\%.hf_iTGAK7D<1pA7`\"fcGQ_2G<Q$8WY.unlR%8'*R?@,l$/eZLA>qr@kQZW!LJo=Mbi_hNjVg^SS&>%f_HdsH6,DZZ37RAJm*\"TZ1^,BdN/&!k)ZR#nj^$.`c?/YUA\\RU:a,Bs_3F%\\<lBWpgom'`3-;5ReIk>6(57db,)kVa3%g8iEc</Kb,je:`KOLPllmF'NY&XDs46E>^/tE`IpQ]EIU30;T7:kK$n1K>aNc[sPFSdlqMb*VhjhO.c2Zl`7.+S,?)_K.Yi%LdPl6.'ce\"QhTn!J*`G-Qt?bA6W0$.J$5/=d7naq&4)X(5g?$8YLatEX<($>J-Looi6BeR;%h9m$=$Du/MRBj#?_Ok*SG6Lp,:.m5hfArWQKiLf7Ua-_%ntnBE4+8>:6Fl5<Eg#6`^AJ,A3Js.E*\\qO\\[Cl]/-]UEt@RK\\6j[4d5;6`_k8lA'/k'gVfMT;<_'QokuQ4=jSGc@I*g.l&5pZBSa2@LP1Hti,*(!dja_>+#oe)`0HCW`Pg13c;;8nZJJG,TKV6BkKj8%4fl*:`d#fr)Y3Q@4pT;C>/C:I.kuk=5RhNJ/fto`fQ]#.>,`BRg8]6tGq`c6uOS+YS]sH09MQ7%,6TorZa$N=f@sGph.eA0#:c6-'>#$V$/[fP6eZJZR].A(X7o6YCLCN7Y5+6*,oHiT'S:k=XH#$N<c6?5>)!GJ*t'neEZ3/MB1JP\\YQ^#&(5MKq\"gE6/Z$71diR'\\PM%;qZ8.eF[#He1/6q&q'/Y[:$jG6aDres\\attC5L:AHB22G(<UIRbeg5q&Y_R\\I:(#3bH\"=)3Ynah4ph9HOh:Ql6dsD$</f!H-I(C98ZScbV+j,NK)h(B4[pao'Z&nEtb.\\=Zg0']QLrN)td#*%M-0?e7CRjKKKe_jYP6s\\67Ce2^bM8n>d%le\"pR0I%$iaiYnu^s;#R#8S-FRN7iAqt;\\es!^^gk:LPZ-Q>Kh?Gh)h_tG@K'QQ16)7aM#.C&=S8`@:NDCO,428QC'[&)02J--4&h]U\"&n_!A#j-Y\"jaaji)s?/=5h6[Wl]RX?^:P5>G)j;h%ItsU_K_:$+ImB[uR:[LQUqWl)E2bgH=0YK@CceVl,iI4/n]ZjnH.(GBgMX;/fP)r[Z]R][\\PA%Fe-1jg1PD(5[dum5]>Ol$#?jq!PQVfC3.k[IJRPK$UIN'MtaUAA30M;CXn/(oW&$cFH^S?,-qOJ_\\#)aXc_<O6dBJT6f`7:N'2\\kinY-oTY9$Zp0^U;)Z<e;oD'uGp_)k05]g2P>@i50/5!:`VD*q07f=kQitfnC[j7dV17-g.!)mW2;S3Uh_^I*GFYmqWEt^aEi_ZWj3.ZgD.[tn5s+XTq,QN0,oT:HM0sHHUq7_Mm$Wkm_pRF\\hH(0FDI-!O\\\"+]7K.jM7GO+)prs*1:>dE/sE,3D5-MTN?`%?/]FU]E[2TrG54NNh\\NJm,RIG_t_qmq!0M\\F_&-M$IifcrsM2KRuca(C>OOc@sK+'Z0ok$oW+4NY%aq0@F4aDhlH@\\HEAI,Fi<@GjR8c1*?Arc_i@g!J^X')qnOjb#:Tqn5RX9*nAh\\&p)5W/b!ja)(;AYLUr/4#!3d>C9J8!>#\\>8Y@0IPZd9d)#Z)qdaKBX?1?`m_$M*`O8j\\0:.ig&qu#?&VSL91Ig]A%!VX<85_@LFqf.)#;nqDn+9rpS0kjPbUrbc:1[?u7[/]A:Ds](NQX[@nSC)E;`2urR2JLZ[>.Z0>H#(ON#>Y<nN3PqH`MnTph-i&7IPLC8`03jH+_]btI5Zt2eeHiE6VX9E-trPA^D*rpT#1KqYh,TC48fQ]%!W#'Ze+(8q7l)=J!prm<n-E:`IFjKUaB6;0&UYmm9e!lDJAW=Ep*JHKVeT*'?8eJIquWaE?Y@qaU5IXWp`F%mn/6ZL:^Z0CW>:0ftXW'd^o&V\\Ppm@/Lr?6c!*ftP6X4Cjj@7N/rl-mBMC6e`3>XHX:oSHk_1]Wq1OhAZr6uJ-Jj>;CeK/7pl(#1>-[`SIQ#rr2U$pGD#J/e#NHfM39ek\\4Cf4ddmIa=f[9FLEa)<*PaYf.2V^_,%FW_NFP>$N0$7d\"<Q!rjA:nEU%7K1rW`8<rR8\\B,aQXaVc[;Qil1`>4FiJfO8u8nth5l>`o.`_:q.0/GZGO\"(:IG4honLb,mK,7Iff[%A#:4J@j[b7)QIn@]R0DZ>q+>>b%seZ\\KHA#7L@e<#.Y/1/]EB(<o/12<?UWBfZfq5BcZ_`_9k5EA&6\"K\\gr/j5I&Mo4+8=sZ5G.@fFCHn2.LcX&U9=:@[F$oFgenGHS`Z,0eZP`\"*EA5j\\>=AGXTB&'c51<m>>+=GWdG=(rE6W[&e:DL8I#*[)6U)$kafm\\+QLtfbao3E=9.MV/g[J!k,WWfa_U/UYtIt>@26Lhpe`aAK4q<7(^%`#WEbO3K@E_)+%Hg?-H:)0ZS<lVXI$u,8!T^1QjM0=B9V:M(<s+h(V]q+NO#1TO;5h><A(&P#iWU7QE7nie\\G3U3@a6*2i&H[j&\\t\"DGW]kq,eLi-d,dZOlqhY*?_mOTESO[%_btn'!Q:p/u3/#lbn@;L/kH>hFHXS@dk,oP`j\"XI9Vo0A\"6'XiF#Aa:r%8k#O<c&V?H/T%<9c3?jkU^jL\"4/3[5qp@/eTkF][6OGjO_,_PR&1F&OhtGAiafJeaJ=\"a('GoScS*Dp`mf\\GY%7#-CQn>rcTQm/1kp>.;<%4];Pa\"p)$(XU+*JjFXdW5Y?&j[!pl/fT2i!9ctt/.@.l//#.X8fWrXJ^]n\"6UVDL[=%lDCiRmBbbo$^f4@g)59cVo!'-Hg23\"AosWd2OgP?=hSp)qidJZtLOEGW,U\\1dtR3*OBNeD!(\\ZA%kOi].tnO2%N!^*R*Ia\"`k8a^>73%4-3>eY^eTM6WGn9Vcam8#4flg:2fRa25am$7.&&\"c0R3I$Ga[?c-M#,Eh.ZD39g`XnU08=+5KQdAfAKOP&a*m5ogcf@3Fd\"?<]bp$A+$PP4?KE-oX#M='%Dp=fN#.t*nqn)0[d+]Ii>j@28NNG5b%a^YT!_juaJ\\;LqSV0RY)*-a04&MVqc$Q8d0WBP*T4+la!9oorPMlf\\XrVZ6[hg.5h_WIH#)*Onl`$3j-nUO\\igYOHch6Ru[:@6^JHS)SIo*m:*?;6SAT8MdcC6a#u9kR%V6#07*\"U._hpo(q\\-n&J1WkT2h,o_?deQh+?J.H(,ThS9^[ce/g'P:&RkqhcHl#@0%#]<gAi98^kg_;7A,iRl[gT>cgmTT=>CW!1.Y2%O9XB%p0q\\<.K-S/'a[]O!tXE)crHJ#VO[[M<S's-9#\\ThPgHm^R4Z_D9!kFqfK?\\I,>:;ORj&M\"q!M2g^$1LIk](?5o+NWu;S?YHK9<je(QZ(Lu)dVeHn*(W,h#MZ[iogu2\\2j2n)*[6goe>muOnHH&XBL'nskrHd#G5Nmq,XH])Hd&][H!aN./n5UBGK;_@e@Fl\";rk6'Y4:.ObD]`,7MV)K$YmU/ZC!1,V+(bM)TrPM#r`bQ0rg10bu/DJ_;!RKTb_J4c.W;VO2\"9'TDSgXLm7^u/[H.o*I/Z\"dkA#UYJVMkE9MH<WD`VnUTD$(/[XPE:\"eL2E;@E\"+7<cL;5euP%$ZEY0d@q\\,[(7[A,o>2BC-RFm9bVq5?r?P+-qVe_q\\lS[$/6VCQA%DZq+@G09?u`42*k:0Fc7ab=WVfY)U@*=i<qJ(X25)?jqN0U5L9;G1/9AiVsBj/BL_@Hg/&>Hg/>[d`&P*Bc=mVImFb$6a\"8]GZ?:6r6&rb+Apr2$<#^\"r?T2.coPLMGD>6*:iGQBYE+'P(]SfdDX\\EG0agana]WE`??_#>Z`qhMSd!\\0jH&`7<4fX`K'aa/L'^4k`#,DZP8&k#ZBTsOT.k(Iq:>cg8)kR*[]hG(!`rPU$e.M+;7_;MQjQ41%PWQQ-ca1WPX[s7O5YOTq6P&lb=51l&4G%4lm)tnriPB:#r7iM/P`*VEbgh/T#?iYll?n`8k=[enq_40Igc'bW.gSsHfTWPZs['X,<+')6W$OM:,hfa>\\O'fHj<_*QXsGL)3psH>\"m9c)LA@2ai`1dYl)p\\(<5XLm0O-[O&c0snbCuo)lIoVG&?>\\s,qB?2%oH'QF@50OsjK3+]4t2AE8$'dAA^Y5L5dX3\\X1_c;q7gp^3n(KoX>5at9\"lJ\"C;4:\\9G;.#ARm*sj;K\"e7Queou\"aKjd0)Ea32a@4HZD@b>EM?!N8hRjWB\"p_L>p8?L\\a5+Y/XO'TnIm3q$$IT&I/4$pKVNc.e(DFP#>?6-L_i..PUA:lq7rHdt[T`a4CSl`sHZc6N=ore0_o+i5;Jc-B:Gg\"LncscDEn+R=F?-a$6+G.4#\"P0@SXiDY5VmQa[c3`er0k24F*+UcC%1sDtL4r%u\"ti`mOnC:]lIKgGN[O/#=`V1J4STpVFQakEQ$V3B>-Ot*5^PtYk)\\#7gp1_Ejn;(1Yrh=H_hSf=s%n&DPTH!AYP!^Un7GQL.8A2jR7;/mJP>mA\\CbcMJ;&HE1#4,f4@);k&)*ARA5eet,fa,\"A@,0;O:r!+p+KUB2C$8iG0E!lJ<f'cM%e)&n\"eZhF2d\\!'r?c,'eI#fjL.\\U7#=Xd\\>&!YXl,jkPi\"gQ\\@Bt>lq-l=i!QNOY>gsh/N@*X>\\th_OqVR<Zr]m2*WS!&2q.P2*<gZhV/<)W/gfn02\\O*hSNT^*'WhPU?h1N*>BI8sD)'DOEl)nk[1ek\\agM?T=p-fgd,W[mW:o32KbGsa\"N,2e/U.?^>^KH+<;7$a$f!#Hje+?Mbt4Zgb_SoL$C$72`d+eE^U^8^7G89arA85]Sg+^2,m>PkrKt>-9'l87'%,YWK#Vc-f#Vl1W3(T3GFUf(.:r7\\:)oN9gg\\U7[<pl=Sa]d)an4,!d-BuNCbaa_&;g+d`]I>`]eC%.Y*0cL3Z#I5<*;D_IsJV+dAbPY?;Kau[-g+1Po&%P]>h\"m_j9#eYI[)Zc5MNsk.K_(NbHp9S`Vtr;nbNSGI4>O^$8ie_S4#ds!\"o*cCUfT:4'LQ5e2rU+G<^>k=T*;E`!B`_qoGd74i+Y(W']E9IXG[89=-IgoIgSaDG34D`=3YF@%m/=<WB`dT9/-;B]3YR0kI$;K_d;84lc:=L:L'JW_3-(Khi8SW8CucG^%B@K^rW)uA(PkMU=DX65$ul%`F)q=90<\"NANDBTQ\\to`YO9?kXRHYd6OInc?I`5[-u+00%;34h(;;21i\"KJC*n(l'\"3$?t'uU>:\\877.=c^I)uUO_m+2Q6,>!Z*J$(M>=;k`K*,UnN&%1GN'RaIG?0c1?%eO4oCB*=P[L-GD.n3=n]jL[:0\\YE[I8R`(>*\"NbDMqgfT>\\9ZU9/G.qtIm[C^>2-#*$rVTp@A?.l[Q7H`83qe#KWo3X%O\\dkm%M@0'\\$HSYMUgUYV-ob%(N7!#3'91HV(o55BKU3=R(m@m-09j>?&?qN^hYWc/@ugO:_d(cOmCfo@e`I`2IiQR*^C1%fXr5t$GC?2p_GD=c.nTK<l5,HFm#6Gdd.EX9]5;+O=(j@8rqYq;5G.huq,:cF)nS/\\A2FQ_h]S^Ch0#R;6)\"))=1.(%h&9^a]BApD1cG(`)5`F16r#c1:!E(PhM\"CX=9^Xg+\"s\\P)PUF5@95DA(YIDRGdW&CFPJ'Me;`\"`YuG2+4miiX:,_idJ6sq0aj`<91@4+-*$(P3lsu%qH'0nV444=knf;-=oS7k2c3%+cnpKh5)s\\Hs*A4CrX]a&B7?P:deOS^_*4C!arR2>lm0bCBMQ'/8oE?.L`-0lu\\Tl39amRV+E);Q)eqs6$'#\"W+67et4['NXm6[.FF=g:$aa-#bs'nAY`:\"h?\\Vk^\\rDWmSs>A0>O\\le6R`I@K/:V.Z#f(IQH8WuBA[)hWA13]mcIP>t(82EW`o<)V^fM5;5,PZEmjmQ>RXD)_4h*+]?f6=]FiN\"SFC8>clk<QE!m_>VJlgA!(oGu\\h>l>IP.Man(>7X->#$#!XPc/*&PBK=6;NdnnXLt3_S,Ks$'>2;SUVE2.9<lECc&^g(FX(3@nkWI+?VpK(gj2Q*6G%gCMDJJ/A\"EmC)gd'\"=gJb6RZ5hlFsd]Aga:(11YDuM5H0BTSCM<3b;0ksIRrG`1uVr?90+5%''=Fsh;NJ70\"YnO2?W\"R,p^F+rq,SQ[Y%c5eE2;+`AW_D>bq62?3Q6CI1RX3.3,KjK<A3aYUW8/B0TB2GTpMnSp#R4lb\\SF4&:u7*&hMJ*=QqgR1F*[a'(/cSSEqX^Y&pGi4P%t0X.Y3YO#OVqo8=M3<MW57R!Fha7IC\"Wc:_;J0p#r.>jaL&n?b!)Y5t7q>/\\.n=J?]1%!tfJrC1iPQaOBL:tQ$j'ZVnI\"GWOc\"u[#qff?(XB=tsInpioXenk0nWmZpGra\\WhG,,mlk:<ThfY/uhdi2._YA$EhXY^O-8;3[36\\YM5g*Ic]R6p8@$m^CQa\\bS2%#L8US-[IVGIjlajFQgQAQMmEr)-[1_qLOKa.m#-YF_aZk71>C?&bp!:'Uir43Dilsd7rmBh'4nuch(nsqOCUTM^sj_Mte28,C=%7qqXq<M&r\\t#ZZIB\"&HjlWS.>N?oV=ndD]f%o6+6p&QD!r\\)$+D>Uls0ldscRV-=^A7RM[gQ+n$id[i?221Z@k8#3WX[0iY#&m>&$tD3IJh!DiScReeN'&rEI<i$jP$rdWZb+rZgdA<B-2!dj=XJS(\\]_D$5MKYl/l+D\"b!jo1RX'`CV4T\\T>!&R@?,cH/cRoq^83J5K-'77QbJe>qG/N3104hBAb?'fF?-CWq9a><dN>LcdZlW!L[71j/)?cas)W0\"U\\!:K732?NU'EJBDXq^Wm4DUE0#,/?/76fTf3:FFk)0BsnpYbU2=mjaGsSs'Mr4k\"s1uN;b\"Xk:d]gg!]OEahm+7,BRCE*`<ohe+A7%'%%nW[=s/a;^P%`Z1Yuu9F*:9Am4m,XJ1bN8selMH<]G:QMGa,n-T24LY!8T2R'=3t@2fTn#/65)p=\\7^!&)jg^49(9Oc@<ft',N/KVMYI`?KBXuB:gL%G_ltaJ6=jtq%ccnJfh8AB8Gq>Pmd?(gadFZnol^PPsN&F4ODJ2ot%>O5JWU?T4ED<5@aNl0AuSO2.\"!p>8UqMUE%Z&f2c\\o1t3ttQLd]Z-u&UK/7Nbhaq6]C^nLKD-IG`O\"JK-AD>X3GgI8M-b-Ba>:LLg=p/(4q-Sr&F.J7J1p_c3<@k8rR.Al<_KYkPhD3N^Vc*;`^l?[W>P\\rl/oiOpD_miC8)IOi/\\ZIemo1iih:PuWC)>@&e/h?lFHD.@E%PFbl4>\\>+GbeNA3bX7fNK>bBa_^XZ-;'M)+STRKJXuV\\0lXkl\\3ZaB.jQ17qE'%-^#f#X9*`\"`L@Q3592sltUW-kh\\S%0o(4ZOS$%d_u?5,\\O8WZ#`mA^\">X7M=oDE(s7rE''CJW=]-`6s;X<H'4O.=jm:X1osB4>VI0F6)dPOO%?;M*K32^._PQYV=+\"9LkZdl'=oH[^[o\\AdBM#cW#IY(l1Ro'IQME3L[_Z9`D$!o/W+teVhWn47QP5-G2qU\\Y)XW5%+2s7VG;4O-4l+V)g`9*rRI\\.q51P5BnLk]CEdtbPpjJe71r_b+be/T\"uI/MItRjo^42q1io1):_Dqhj.*`>>dW[MUkq2cL8i)K1'VYd:uiqqL=./8CPOY73A#XtO(KE\"4So+\\fhXUKR]AB+1VS-PCZ24@Ruh4_Em$4%/WO0GdUp5;ENq6<8VuCTaa?S#Cc%5r/aDF;R+.Cd[;#lPqkO<SFijO>Xk'fOl8@Q1mgO%`_n-pZ_OJJJ]uJJZVK+4=!3nX<YZSh#U,L80TioW%j?O1JbJ)\"E)kXjRDKFs=_QBlQ1M.!qmN@m^6?KS$#lB-ua((lpGlpDjd4G.\\+CEH0+YP!!p(LO=bascVc/$k[aZ]CC]bQ-h6XU2Im#[;U3%,t*cmThB6IM*/3[(m`b17SHX&c='/':nR]H<9I&b_=uoa^:OZK&P>[iNUPX*7)?**UN]5qg$$aO4YKB(7_4R7(@B0_t6elkcUOH:Hla^0?;;cJ5MS\"&X-=[Xo7f*+tGTZFc/h:k\"UePCK5k4GY=QT^DT6N8(a5\"9`,J\";,$uYjd/Ckg'T4Zk+Llca_=nNeHI<\\V57j,Gu2gGtcL+/:T%_VMA\"t'j7XTXL*[%8]%riGgg@<V7+k0S3R#e.0;3B\"BPqM3gfW@PX5@k^<q7[Y_`Y4>*1Gb6M39hjaS+US@X9+<I@CQ_,!Jg<d/_i2]&8lJ)?l!Xs0AXT=iNG[r]8^&'j1<6Vd/J5e2c&4I&*Yl$U$><>&/b.AN8o:e^nHeF%q\"$(IQj9S)SIa?@O-j^%d_[I[0c7\\M3'd$9EsM-X,'Hp<^Y-lA[4\\a0h5+WmatYuM+a<OT^Y@=fQ:iYGr(.k&$/'qi\\phup1,U0Ju9#]:nm&TeZI2gOq8Ol/\\]6p4%8A%HZl8oM3`<'m9K5V8>*dpc.;3sfF:9l!`QJIsB*cm.a\":b\\tQ=;)DIjJ+ua%+:5r;hE3Dmh4R[Q,5+VG^qQSlt9YJi.O/mEB5.Jh/M%9!@%_HMI=gV\\4H,3/LmbE.Q=!Y-OoXO!6X=pYA7.n'l7jnUB#=Bkuo[LW6BR.1]hV&CmEG\\_CZM]/co4\"@g&Q*#J--^a#t34'GZ>=/XE5RXIn<A#\"J3'Xs2K=AT4&_<*<-n73QZjFfr'&',a>@.nfI.W_naN2*:KP,J$-@_qe4Y]<:i(TdK%[\\ZqbL#Mp9K=CL):nc.:U<4h.Hg_@`96,\"b4np#&%X2M;CN[6I#),91^LMI>`b/>Oq%*[')Q<ra;h]J0m`/?\\iF[dre?Vr?/0l$B5'<M>aNM>N`mWo1[b$@#J(%rhhg!:D`[]1rcr%!UWN/SE_TOn8d^U/$gCR7t=@;.i/,pUcN.^[(7.:uTs2bB3=e%B;NOD8Ar:5ZQ!.,DB@6gkeo&kXd9r\"h\"(%nEU%,HVCQ*D0$nRLO[)8iQ0U.!7=WFP7Su6uXs1OD\"g8eX+YR:bspJV%u]eX4[l>Qrt`47LaA&0bZF%=<ZI0)I50O3a]Qg3%^db3j'Q5UpqFn&3N[DH8HE10ROHN4tWeplGEV5lm'!dmKiL^n\"gs=?&)rt^8SJFO(B8@2mD`?,FmJ0f(+]M.3M^Q\\grJ5X&W%WO]UUl'cr\\+GuUD(=*91s<]a%J/skP!(7&9K\"V\\R34sWFI.tKL[*g\"7ZXm[+Jk85[VZ)A'iI:ZHB73mf>X,1`_S\\-coA6,Tc+#ch-kU'1s7=F6SbH)1`&teehFL,3i'q33kTXl]eDK`r=ha=]jQ)g/br\\mEK<VaO*>@fn_SkFPX9XS-41o+$!RkNn0jD40]Tk$'GBK^/DVkSB@@;9/(P-S.CQE*M-&aY)`PC82[SMArHcZB6UlZfP5&+/CBOpJ%SROTL^mNGYl>CI4qUBNfT`MMRn[2<;:)<JVHd&pZUJ>7d#fP'po6RH<^Z&gYt%oU?e8K1gs?0<HDm1+6H7_Elk.\\q(fV095`0#]BTiG_7$b9LC1S]Gh3;:1SndAgm(\"][umI\\<_[@WXJiQ\\o$6](?3h)5jY3Sr^B=,0hfa\"0EA6%jR1aep;\\u?N\\0IV7',DJ5/A_a>cJK\"6$6m&M%7&`J2jtV`(@b=?)dF)@5E#Xc^9ID<0uak[\\BWd6!Aa+WOOC3nj.FJGRV3!=uYL2Znbgi>JaZXVk2>LJCcf%N@-odi?7]Nj\\]D@u>\\),g6U[USZRr6&*:ObG>NE00ook<gMeKf*-T+[$BL=mdK#@nQ,^le?m%8Ljl`[3$P(^Tg]-E.RrP]cH\"p3h^_ol,tJ@)ZsA)n06_!;qU*U&Zqq$?U7UhJd!</P-,QCWL$-$Jpp>?A>q$K+n)phn^&?=n,YF#uUXC*O7&=qaAf-]d40a)JQ\"oU$!j@psd=-DPpH3`W@+0h\\>^]4]K#*^=d0?nFk,9f,:c0msq+gmRh@PB4,U[o!kD1'EY)ai7W3kELg(\\lu!i)M2(<'QsI5EON>R/Sa/a%89kGqq@\\:8lB#HI#bfEA[\\%oYL>$@nQXYnh$R2&5Bl`L1MQ7F?Edgo?0P]YHg_PRdBTf)P8\\06=dIZViITHF`(TT=WFR^uq;HF4!ptq!cco0>3$@.q`fi=`e4s7@DX]gfZ<]&TJ'B;QS1#WEg<dQ^22!$!n#kg<%6A_H\\&$]+H@dKR\"6N\"kubBZ6Ze/oWA>-$g=&9&B1EDJ\"jB8hSQaJ_ecbl^`\\kSb0'dsjuq[*m5>QM`Rgsrq5e#GTE/jXbUV8aj3N&RD2B$6+0B=(V6A<'6j:B-!JBre'qhr*StK\"&WsY6KoR_<9^t8+5NTh&G%r=hRY5CQf?oAnC$@)1jjrs+n=Fa;q3)Ro^5p?`!5:\\4!bQ9m2gjQ#>-q$@q;@`kfGc4i6R%G11\\&FePN2)];^D;s:lLRH_O-kjTN@[>\\*0Rs-IN:YLZJN/dA)*ptaV3D#,2t8Y15ADXjnHsP@*k9u.7mD6`fRaV6sQF]\\C/<j>[1kSN3()kT<;-ES.R[KT[0DJ=.PRtA*06BjC*Y.50p3&AieU*-So'+!h@.QWq?pCR'N/rK8;6]VV>X[Hb4_N6]>1PqtgZ`Fi?pC%,C7q'Vu>,1UOEmM\\7:-a-D+2V`7d85o^\"Y=nR2+''KjUq#23,+>0=i`Q&d0ghseN4=Gg+@s`hiV>EY=C781q4DUE$!(S.[h:ojA&JhQ2U()Rp2oX=*$^!^N[JZ>RVd,D=CFk'Ca6VuF#/qNeL[E%uW9ZFW'RqWQ*R*\\/Cl!\"J^#s+<pt)tLeMIN%3VMYdn$$akW2=d`J6<8'I3%/r>#+]f6;N(qVlkfiea++=iT\"8qgbZM@Z_p0T94i7i`)'*7B^cc1lg`^1hSD($]E?$pr\\ZX,q3EU.Y#hZ(7NLB4cl,\"inqAJfhjQE<>J/3h\"WR3,%M;3NTD#\"\"1Gj1]h]a*GajYY*h!\"s2LQ0qKi^pe<SCPR?8JD\\s$qd,-P:s,K1iL[kqV/YW*ZgKdBJS`?1YrhP,Lp<YVqSd4+[BTgEsJ&7gP+dm^&(H@Ec7r><-.>/VE>BOkiQ)+O,/$>#AC$%#<GX2pK2H[[d/lm]7)+&Bs.LQ>05\\jgQV:%(eTNtBKZdZ[AP0Dq1\";<>_gjV\"n7/bn':W/JoLHt8'q^SffEA&l)VKe:ClG4RE^PS6h\\VE)1Fq9LDkMcp,!\\nRRf>$,EY.f,VXMb5'!6UR:?bFIQG;m3W[Y*qY<^s5/'4+8F5flgUt3^4[$Hj]t=rcVqZ'@d:b9`R#tVaQ\">BabL9jp`7L'n.qJ@uoCK\",o35OH86B+7nr/0T1Y8/;\\*J<P>2VNJrQbYM4ER.AmSXNJH+s.O!U[OD^'G6MHfY1*A8,\\hB:6p14u8MSR$FKikajYIXBS9c(!!D6CsXuVj4`.jGFpUTASD.Mr_uFJZ\"%EXl--JGiJ>RC0o@re/cl=r'c-q2'!+\"a+$92BK!D2upGP(;(rti>3Q\\P`\\KEnh]8=MIYqD2eH&Up:5GOb3ese;HmA-HALjBorf\\n0@2W!RjZRusAZ.i!>SJoJeq@u&Y^#DqfIMDTWj`=iJoc9Fj<&O7-8b+b7:i3@_Y3'/opX-F@Ob^KfU1_tWp['4(Lo`Yu@4W\"#bq-VE.TIOPRS']!JalGQe<3.MZ\"2FD%PpYt[;&i+-CGl5:S/,7IdXT=k./rCFM4I$He&R/0Dhl1%o1\"4H7.Z`_PNali&$\"4_a_V=UuFN35dOSVTKb;0%-PqMitCn1<'\"djNBrb_&\">@jcJqDA%D\"9B<;TFSs-bmF01a9m\\of%d_NsPk?*]cKe9B9Pd`H4jJc3#dCBp?26\\bgc?<HaPnLHOWNrT(#??RGO0eo*2+`6\\5hoBZJGm.d6=FSfq,5jcaOA]rH#cWi@q\"i&Q[JaYLAN\"gVN4_rli)boGrEkgQ<^ujP\\k2%&0h4W$8'4]f(:,l\\\"Ica)O>LAY/5<)uGWD8ELOELGcLkYqQ60ITVKM')J_?(MJD$LJS683D?ru%-/E=kfGQS#?2VVT]b*ie1:.asse-q<1TG*X>WT@4C)28-u=5h#%KK1HNDc?m]9!#I$\"T)J6e#:2D>`i`9GJ+3'GO8;K+77bTaB!8a\\d)lLq#piQ0A*bG9u$L\\:&=,.LF972%-YF%nM<n2=LWHVkGIU!q@u(%bu$Q^,tY?d_e:LTArW(7*fA'$,/bkQAFY[6#BYkiMfC<,(k.iNn`/7V<05):a7?5pWOYD(H/;B<s.G]cj4#.a&m4G$\"S8aKKQu<!]\"UhP_C`>Y'pf0p+,[aNA9V_2524DBq[3dU+51![1+j@Ag3q$RYUO)+aAn8?oJ?JQe`5K;2V\"okAgDi#Je5-@\"n;dh25FP:95'b.C^T_@OA.&?jD!gYZN;dQ]np.q:%VH-]YlbiE6oQ<c[/1f(#WbDZ!1gfTpbR'&'YVj*P*BC*3)7>g^b87oA'gq(CfWpDslf0s4Y4p*`eTq`;%V!%N:5-CF[jXVV(fue%d5UHCIT?g#'8C&;R0Wj5>=_]O(8mQUoG,4:_3!Nf+3?U8CCZ-rE?!\\e&R?HUh-VlHBh/f1k@HVm9@6'P)/*pID$6dQh#-j0[b@VL%CO5Z>pR*`=#2.6>Zt1:CD^$9]D&i1CLQXl.Pe;6NGn@#<D&E4n3SddocEk^ta-7l3t8rB;C`qh.$ibr6=*?cutC1K0f6*qQ#8rnMUo?kBlHj_hh:EBP(I:3S'S>ap&j;cG++\\sCHdCK]]-/tKRrMFM^<$K5Hj*k%`QBg*kb:e6,Ylljn7Qm+j[l9ocQEt_6g,mlq/XmfDsLV(JdpA$s``'M/,@@BT.;XYEWn&MH(I5b<!EpQ!NSe\\gR/eME2cPBU55l#kSZh0rB5B$8&;2NHn\"RC;*,)uG<`[6=&>:L6*H,[8j&`nV3&UW3n,>4XGL^C@5-!N9qcT*V7h2Vb%?Kt_XgS\\h\\V9bh6LEr(:SRD@PPnuBcUbj\"j>+eZ`6!XkN[2A#E=q&O8N+'O>26'B2ZpX[hPK7>R#/eM9AXHm59Hj>\\FVE=Cbha1aZQZ5AZ.Z$M.2PaM3[K?G/)Oe^b$C6B^<Ju@>elX28+NK3:b%rqR>Xq,4/XqHkK6<m4Wk@tHZRK<i%3p3k!\\8\\mL,gG&(_AH)b;*.JJaPDdRY]&#G[-2TB$6\"UcQk)C(,hJNfZ`8Pl9KX;XUi;&ifTZNk6^kV:s?+>==S+O'95VJ>8'2n\"[2]BW.mebRE,5$H`c3ApT,eK:T5:fpqs8a7=9=AqGMOF)gWX'5a+%)htQ=BYsu,0HMk7^Ld,=;j1`XS9E%\\@$EVO,$7(e/h'Yf$DBMLf;R^M?$G`#bii*tc%@8>_X#JnU\\dHf<16>PH6kC)jNKH9LA?'A5%;T^b`&\"a7SU&tRU0U4!22fTPdHY4s/r6b)'f:e8cB8Q7:Qk+4nP$9_DZ*Im#h!l0C#(%c7/%K$CtCrW;>JX9g<ZhK*esbWI1bZM/lBI8<;FdAP\"&A7[Y*Pk&\\R\"`?)),VbphWii=g]UVLF$i>'>EReSck0*9uc0*J[o?47ap*YOb@CK-fY9&4scm#%>q=\"*gqh4gW9aI]hcnj=<fNDoopZ==2%ZEAm&]L$o7%kge\"rm-.)SY2.^/GW5N+^Bo#i<BdV-3g@n;K]UeGuhW_Sjc*7/jfM50pFUeW7YCO;5+aBUVr!++3sKrft5jTo1[L.<NESXL?.JGboV4Z:8K5rCq`A153c/5CWnV$VW97b2Aab\\3l.Y??\\-T@?^53n'f,UUE-E8]-PTE8&L<5hSY?j57hp.?>j0\\^MD#pF>f<r&koK\"%,,;-<f[F-J``4UP:*WcH!-<L_DE`JP\\bIo5diU;_MaZAT8lcmg:Q6^^E*>K4,G*Wob3d)RBHL:=2?HQc-]\"N&VQHhqQ$@k?i.]m0Ct&-sKHJL,]Q?f=ZV2YT46'A@M_2et[1J/5Cb`Ej>49Rmh]B,Sb7#.a92;qFiWk7oFGNe/'<*]Nm\\)Z701G8mo`HS!l3%0!=bY$:iC,Oo38)7,aliQBQ$p=eI@FLa)]Pi4m8H2%>:e)P%K9hhYe9`XYKM\"1(71B*)T,*lc'2n%P9rqX81V$o@$;*f?P,%]$SeI;SIDi%Mh*$e1!L6+JJcg9/g8ncBduI'b:>)sbVY9B4U&6:E\\RuGUUC6Qr$'R2PRioh'ksHQC^0Em+#h54^[fA>UfKK?^Dl*V,t&&>^6Q@,(,d6Sc;T?>is=B\"j_[1oo4[/AfkZl)C+hU5;Y0&6q\"lnWaEoWOGk*8\\'/$,QNX'&n>a54g6F.=<p*>H<[drgBD#?B2#>UXf%a6G1iQqYE1C!a_KIA/:Qo^7m*$ZE<r\"30)[/=34*E6tuq7G)$m4=G3V_DsD*)>a4q035Z79XuQ46lQ!h]\\].lsjBecF<eo_]8:46:^WA,3<D/S?^-L-(`fSO81CI5%h'cSRK-);1H7;dI?SW.adn/G*enh*\"Ta5F.PP`T(Qdl`u>jI$DWTtBO2T7!9&hKH5M)aI>dN9e5o].4!YK[,Gll4gYl:YJsDjk-d%\"-nmus-@Pb-PJuYEmmQ,EW]]T1k(N7n$?V!YppL(0Ha,S]S%G,J=/Gq2@hn=AX[>R7(2j'UZh6blUCDaj.dkH<@`3ENkhs4.P+(lEuYjd9\\[1KZqa29CgK^k[1CQIMN7rbVME'S@R@\\,;cbf&ih[0>'1Q!&BXF1)=\"c#gQ8puJBd(M<\"rRb;9UA2eACrhu%6Ae^2>MK0.F4L.&8N\"(Xa\\*)5`H*_7jk0BHG6=Js=(G9%N4t\"kM6?'P6CGo]Nekg\"BN?N/ZY$!P1&M9'HKR\\&N]CB5Lf^=o%*%B0eY:;<,'o4fgif.-6KfmM#0I.1;bh4&ujaPg]IUB3XNc6rEhm;3_S]HkHCMIlkc32eo2k#&Dfd_I;NZ+[nD)HT7*TU*8RAu:todD8`TOa_`rdR/>]s<BVreZA$m6Egh\\D^Gef]DbPW_J$?rBJI,j[[OG8B8Ed3FNn(-aWK%S-N]F^W_suA5V(dAs6gbY%'@i4glB*i1D\"D/l)i=4i/^ohLL3U7^5&2g\"fM`VPL\\=m<*!iPdaKr(tNFu]/coNce0;4h)!2%bp/AL?b'-SE=TS_hDpM[]ehJ\">^HAFHb3#rG.B`Fh5ou[\\',/5?a%6=qFTM?I\"iL6dI\"(/1XALEhKO'gE5g5l;:V4`c68C.H4H#tkNc[@qRi0$M;o#32h!RDN4KnUQY5r7'?9A5oh<kR_-*JPkLPYcKT9F55tsN^qL/qAca0Rq`#&..jSUd?s*W$:?()*>\"7KMGG\"HaM8E2?5no[N&r<_o?586S)d_0dobk7P`7lc5^.mKtPD:COgl_T(XbWArJC7mEP%!l`S*%MBOf)m`**``pM?t#`+SpJ[,\"5>?bfn_RgTX:!_fQW?\\7kX[6p(f5fbh\\2K4faPn)p<\\a3qO<d%+H`<,?hrW*mp].4Kb83/],Tad=CB>aQ`$3/BL!+.G\"/%R6ggBB&$fXN@e9fg[\\E]_[g^<YM3[6rX(M&JJ$8C)F>0&NAr($o\"9B@?(j/S=58?cfKj0Y3JR;.$>%K7&9nLF2#QiE)n)\"P`5W8@mX^aT+S/#<nY3GOf,t7U0C>3!-:lUhWS;jSm95W=TSIu5O9/gSe/is<;l&*p1hj$J=rJV[7soHa\\Tn=m';Tl#-0!G\\N\"I\\M_`6,A>^T>2EhqZ-?5qhYcI*tsh[$F>8e^\\/0(j84aq_[3n2gm(bf%hDN9U-K\\0ehtp-DG0Ok2Qd1C7Q4*5aMU^Z3rIYJt\"^9Pb9WOjb/[k1\"E>MW$mrE255q5GqnZ&P.*s`XBiZPEG`]&QY/lDa>Zc&P^9sGeD51k$m,fJl2[@k.X^K;`W<'8c4j'M)ef=+6KLiYht*/Ktk9+GC:_ZIe`UarqQ9p9os=97oOBZf8P0=fAF\\p?ae*XM9#^PV@j`7)k,f\"$U\\]d(qLWsicQnA0Ds$Nj9XK;m4%]nXXG4<](M3&8'[\\a6#&<(>0_AlfnA>5-V=!.O.%n/ioc@pU+[k(Y)#X;quuj>j)_(lP'eVeT/N9&1_BC<*^hb#Q\\p>/T*#.Z.1!!70u0KF/d%0`$#ONRmS?kuM5]-\"K;<0p,JI>S4/H#_B30nm[aI?e[?D*\\X1`UKq>b[9.DF6++/PTk_QWb\"/D\\3F([qJZW@M)e.WpAGLm,D;+s]cDTafYM$tt\\Z[25W)-`K%HK5ORokQ-+-9ZVm93,BW9K;>3&\"^07Z(^`X,OcYR_a_Ve'A#((]#?Z^g)U+KoJ0\"\")FLVF&8i$`!T$hH7NOcDmjO-sPR3YF$PMp&\\[\"KtQ$`/7A'R<=):6ptfdS\"*g=XNMY/'&(^A[7W'Q$/=<K!LO@;BY?R]>uU=%sa*\"PmYW^E^4r7]LP^fDj-CGRe.Z36-?%-WD(\"$44K>BQ5h`O`dekB:\"t2PVU8.HV-Raf#c*+;?jNN;ku]che*1r[VfV&ALnOA'4G]dPkpD4\\YL$>nL@1pc+I4(F8\"hR6KRO8hd*Log:nO>UB;#>Z6-t^[+DA\\P/+@F@InJ\"WCiR3#=QVnt<dn9T2ICj?'q`>?dr@a(*#b#LpV5dXE_T_(7`iEe^Cd?mU8M]D?;6LhQ'mM(r_9ZF@J%&BW=4o)P%dNAC882X5/i`0,!Vek^S8md:O.s_8+FNE99lC8=ns,l5[2=YBiC0bH]]=@J%5r(U\"G0,^.3s@6B#98m).>lj>].Ohnq;6PXsM-8L%RK.c2GA+3@5N_(jaj%(1I$?Pl6[E)_YA/5O;n9guWa)FSG`UD@]tmmpUu0fN\"!@`T4'9o^0(CPGa3&[Je%EKqn*LUtn#ZkqT`:Zl0Q@<@a^LeaVlkUcY&7\\<(Zg%`7NY,3/&r\\RF-MXe1)!kMT-;mPrF>Ojq)+]Xcm!(qBp(=V<\"o7-C*V&%Z5CA)H>4`Y26^R<4UH3:QYMrU.RUEt`n/p/SUn/%3]q!s[P0MT&^.*'INrkJ00\"ZWOI%0,L^HT+S?\"HXl?*XMl<J3_0X8;IUf\"<i;[2i,t;;SYPLLi'%^LE_B'lBl=G#`8uZ!Q^4o-.CEM5t#COZ&Q1-;G15LdLHEp+)&^NIcn=e2]Is3!.coVrFc0-m5b2,pHS]<S?nQg`6Pg_S?_bt]?mhM/\"J!5j^r-BXs<?2H/B6]N'.3M^#-r=Vh/O6F6j'R\\\\/*VS[+S\"T7BtpX6k8\\@]d>[Y-tg4miD*pp+AF?^LQ`?p[`^H4p7EGg5#'jd.J*[[@Q!\\TDOXk3]MuC3mGcg?rcCj=_B;XSdp`l;m.Jah&VjrJ*NO(5AI^nB=RpDgp3plK1WRRiJKWnrtAJW\\eVjuj=C\">3I#2dNAC%(ruR:n`cV]m]hu@p4b(ZIWHt3Go,2?KH$+peT#H$\\M5QR+ArC,aZdsGf,tZ$:ae'o0KtN:j%Ju*^A26fF7>QFl16<el=>H@lNj8%,o;]3goc7/@P#?K9-^%i[OsS%*P:)Q4+g36m&S3\"25K8lHeE%oYjZ8\\l^q8YEDSJh>]rZuLb%9Y`7#to)\"n=1_gF5@EGQu@[,(>Ar4Lo7Np#H/=E%h\"mo#]rO;4fW;YaHe$QLpiY*3\\)AndOLl?OghcTZfun'X7U-=i.f:fdo?Z4I>0=;W^p;<@gojc=ZmS`)Ylh=khR(!^)1E&+]--Ln?HT^7I+G>n(KQqGtpP&!krtGq%Kc,/9VT%XA7oQb2*\"Iu>UoLlW-$,<k5/!;S#7=,MhKY/f1#FPgS/mN*lV7S9hJL,U0I\\kn@k9<k*<1,Ya<][qhFL\":t;Rbb*A7p>@+YA[SdWb^%_<*JdC55\"-C.,:l^/<Na/n)^68(V-B8RRkU+H0>`eRp5(Li7/W4g-mF<QeQ:%`Z7<KYJf?gqUIOh;aRnS:.DQ*NNfjbA^d6g\\D]WaHMod>FiM&D[oDe^qeiG,RIBI$X7BN'C71C8rJ,Bs#/2WKdiD[\"[nWgF[CpddN0\\DpI8Y]b.;@RY\\39e&+t9NDj;G@\"F_T>m6X6h,YT>p!W4A;!L2:aen[6pR6WoQIT^jVi&\")%4T!!pgI?ZD&3-$SY/b`kMH;fROGMRQ@0;kfJJqq`lMM]%)M::R'jBC!Am^t)PKXnMiF>JP2^L,b%%FkVtc(.W`K6MH;'\\:YE2;ZJTho'ikY2@RG<cSM\\i4g23?e_$p8nO)?CStr>GP-/3(:M:cY*C?Z)<H\"<$l5m-:Z^\"X0jBorifIkd&$b8=YoDI6`5mRKFOd[m3`m2O-%l(g/`*nl9!]ko0mEtr57[\\1Q+LG8?f_#IZmL#I1o#%#2Q)2:7gjuk0T=7o0>&M=NK;;uc0X?51>3CLo/\"Z_hRpNK8ujhsZN]NL8oFl8DWFW$F3[skMpAk&)Dl*3l8.mmR(MN!9;/k'+F&JRYAA(m(5_b&j<p[&,]=\\1,t-I`\\?ecrYc1!n$\"'TYbb^c)LsWGKO34YR?`Ua$1IurS?#s!5eMc)Xf6aQ>mFNm3dT^F0go>P6N*\"HEDf+XKIpGDeREna<q\\o:7Y2L6cjB9BCB;*j>X:1Ar'mm'm)_JT7[5sd.N/jLY7?XX.jC\\A$gacLaYQA-G[L,6'C?V'I3-W\\Qee2i4Fq:-MZa8$u1L<fJ'<fIjM=KA\\VjrHAXg7Y*S7d80H#q=.^@L+I)m.Daec3tPWE&-To@dPWW',c\\oD5*(=4)<W54JsR)7=?e[$dWX*r/K57=(e2c0*W2qH&3*m.]HT\\GqJq6U%R,_?G15'p]<s43-Mc8oBaaOs[l=O7\\\\Gacn@@0A/*G#\"buY8\\Pn[?l:.UV%AbN9T!DWN0:Gd]hFMZ1/4Xh%%/PUEkAE7+3R9e;c_\"T\\P\"F6IX+2-/e:R>4=of/]f[L\"ap*,bSrq:'7CL?[o\"8e*(Z\\$\\L$Xnfj]0t_]4AD;OZ-jd]IaBMIJI-^<20;jZV\"&\"<*.UKV5c^oTINoBLaAnE43\\bZ#?fF2r1W8e+<0@^&-l^e'Hb>Y,r$68J+7#Rg!U(7)^)CJ.G#>Fba!>gB:d%MXSK(h!@T\"!*\\8<cmNL!j@im1k0`FDL$oTMscEP2?8UrCM,n]hf.7pbc.-UfFN0UQMc1R5.qb3)hYgF`\\%QdCK*jF1:km;^]O;->`VPM(HA^Usp],fp6!U<Aup43tI`&LeKqS8Q#Z)6:[b(*JB0tR6je$cLG,LGgT:]g!p!FpNdPQgr%Kg+Xh=$Kg^H\"aK(p?`%l^Pk7g$;-#KGJYE55lG-]h6>$C:^/KN-MW%O%1g)\\3unGM_%Z:TP+RA9j\\&E$O/3;=BDdo$mrXlhn5+^YLR5RPG?%op#N\"_pnaKX1GTYI+#/P?_V'EWS-jf/Gpb3;/X5`T4'PnhO:Ye:)I^SEALOSpDY;,[MT71WE^\\[3H=N7C+b+jE3ZlM<pVaoe2dJ!3G4?_DL*plLZG+qJ[UIRDheY!$o!@>mrTHsBD$[peFhhak@VIMmIA/qP[N!CZXlTOJ)Sh^nB7,Oo`A5K:\"!VMVTTJT,*Dam)97RLNP6TUtcK@,d;=BG_7(uJuRp\\gi!*`&tH`bb4hj.QDB\"=QPob*0V:K+\\b$cbM0&6!]jrfo1agN/8U3M=!&0g%PQTI1c!(:jr_nO^E[fjO`r8Y_e`h7SGifArtMoEZ$fgj>BadUM#\\$%a&>kq;_u]T'QXBb<AaRr!&B=^BG'YK_a[\\:`eXJL*mLeaR;A]V%-HQmt(o.O.\\i8'<%!ifL>'kq2E9:q$STR%Y=34DkLNZ*)nI:6,ed^59n_))\"\"$N.7AfG;fQigC9Q=na/aIC%]Y.dTfT36^a>*?N8kV;UlqO@dHkL&Vl4-k/9.]%l4.\\U4&2WN'M2k`a/NCF(N>g8P:KXOeQW56inLNJWiu%mkpftnX\"9M^,?00C++/SW!,h?N?KJ+*8Q3/L(FA3cjTnkZ$KNZo=:LRseIXT+Y#.R::aoi8>fP\"PXB)CP;S\\K[f;brfX,L$(Wb6mlWGTH>WV<(9!HgXsWIsIY,`ep7)\"hlk>cq!IWXhttOnqU<X-;hEn/#G@cEVhu18QeQZ2QG]1b_F[\"I:YmQQpR;\"r>@D\\Uj<U_&(=\"$>rVLY*qSY!gmV+2_56!6Y=0I3@H<aPR$9jU-M/IiQKATbMp=C\"`gEOb`l)N%kO\"k95c>9,gXIO=gl-<+*BoYVc_tO92_V(Ukr0NRPWmYBiutO[&c8Bko2d\">cQkMP)gn2:Hkb\"P2X>VB5N?8JdlbH&DM9h/m]aDM\\aSK8Euq,\\Vh`(4PR25=>G76f><Krc76;(>#j,SF!BI($\\TBCRfll0Qo,YUD.1sm3Gu702JJfWl[3!2#O<OpS]9-h>-7m?c7k].MoNsr)Vh\\u=@pL5Rs@A22Q-[aMgX.#7*Q_$bWa:ae''er>gpnPc2?\"[a0kgdUu`VYQ9To,]Ecl*!2Q#cR[L\"?;jo_CjTG9GbJ-;GNf*Wocc8;>\\YeEj8BXLG/K]VPHn+:AR@c#$o5[>]i%Z\\c4BBFQRiKr%50^ahWfu]NDXpQ'7$S$q1/9XW1ilAIf/0g-1VYb&9/EKQb!`mWePGi?cW787F%WK!k1m\\n;gI:JRl'_-,D1lhM\\YU)4ORuS)@esZSGuY(e-,8tC*NF`2&Z>hl3H8AWdDSN;a1A65Wo+];/HFpfr(6^RMi#kELOG8R9pm3De%(d=dqf&%Xd2`mH9=C'+=6mDk?l=K\\7nRhRRe!U<];'p?Cg2cMD<uR<+WBK6?QPfaqI%V-(jN,LS>q=#.M0q6&XuN:1fBCRhRFI#Mt\\c]\"@jO,ERFTk011W'9fIZoY24%-#U/)o]-B?Q;Cc9T[HP8^*fd]%0I^i?f0\"?$CX0E:b[Y=Y9.4PSS(4gS<Zp[9tXLe!9$5!l?psO%/4eUHU>J^fI/MJ*mEQ4OQ&\"X8<o>c.aEI?]i6^h]Za6W`3oRiub35<iVF%'j;p7\"Da=2^fk?PYjSdI>1M2Fepcq`Nn&tI9b5akoLM,BcfUiJDe&cm-gkC?E2=E?b`^XggXZ!r&nCC;pI_MC`L2`$hTR2+Ik@V'qq;p2Q<e#;g[je-p-Ns=`(N0&)]d\\k405d>m#9.qHZ:)^B?An-M+#HK&s6B?O^$Frgg^r,%2$-@.<eE0\\W)jN0'&UsglETPGS<*XH'33PZ1A[kej?O.kU2A42R2Y?;/InqdBrQcI&!\\67t*&+Si8UWo/\"Y`r,e`IoP%CIPkq8s:*=uuGaaD[!hKnW%X;X10&MW?;r1'GGb5?75P),*]7D#6T8U?GCEYp+ns6rsp]_8D#!C)H]7FnmnE[lr4hM$pgE(eGpa-O?\"V/&pR0)4,\\9^27J`h?()Xqr54<8YfE.dh0)SI/LX!tDuX=3C;Lapp.ju3Mi9J'(_D2\"ssVLhm:>&1/8)\\fof;stY:q`&R\"n3@Ls3WJg7`'-t%K^sMo]GS/o_t/B`H$DMlY(mgfD4YJ=?OT*1^A~>"});

},
"relatorios/render-pdf.cjs":function(module,exports,require){

// @ts-check
'use strict';
const {indicesGrafico}=require("longitudinal/amostragem.cjs");
const {COR_RELATORIO,tintaPdf}=require("preferencias/identidade-visual.cjs");

const fonteUnicode=require("relatorios/recurso-fonte.cjs");
// PDF 1.4 com fontes padrão e codificação WinAnsi. O conteúdo é gerado localmente.
// As coordenadas são em pontos A4 e cada página recebe cabeçalho e rodapé.
// WinAnsi tem lacunas. Símbolos científicos conhecidos recebem equivalentes legíveis;
// caracteres sem glifo recebem notação explícita, nunca interrogação silenciosa.
const extras=new Map([['€',128],['‚',130],['ƒ',131],['„',132],['…',133],['†',134],['‡',135],['ˆ',136],['‰',137],['Š',138],['‹',139],['Œ',140],['Ž',142],['‘',145],['’',146],['“',147],['”',148],['•',149],['–',150],['—',151],['˜',152],['™',153],['š',154],['›',155],['œ',156],['ž',158],['Ÿ',159]]);
const substitutos=new Map([['→','->'],['←','<-'],['₂','2'],['₀','0'],['≤','<='],['≥','>='],['−','-'],['×','x'],['✓','OK'],['\t',' ']]);
/** Normaliza antes de medir a largura; fallback explícito para Unicode não suportado. @param {string} texto */
function textoImprimivel(texto){return Array.from(texto.normalize('NFC').replace(/\r\n?|\u2028|\u2029/g,'\n'),c=>{
  if(substitutos.has(c))return substitutos.get(c);
  const n=c.codePointAt(0)||0;
  if(extras.has(c)||(n>=32&&n<=126)||(n>=160&&n<=255)||c==='\n'||c==='\r')return c;
  return '[U+'+n.toString(16).toUpperCase().padStart(4,'0')+']';
}).join('');}
/** Escapa texto para strings PDF WinAnsi. @param {string} texto */
function escapar(texto){return Array.from(textoImprimivel(texto),c=>{
    const n=extras.get(c)??c.codePointAt(0)??63;
    if(n===40||n===41||n===92)return '\\'+String.fromCharCode(n);
    if(n<32||n>126)return '\\'+n.toString(8).padStart(3,'0');
    return String.fromCharCode(n);
  }).join('');}
/** Quebra linhas longas inclusive palavras sem espaços. @param {string} texto @param {number} limite */
function quebrar(texto,limite){
  const linhas=[];
  for(const par of texto.split(/\r?\n/)){
    let restante=par;
    while(restante.length>limite){let n=restante.lastIndexOf(' ',limite);if(n<limite/2)n=limite;
      linhas.push(restante.slice(0,n));restante=restante.slice(n).trimStart();}
    linhas.push(restante);
  }
  return linhas;
}
/** Estima a largura de cada caractere em Helvetica com margem conservadora.
 * A normalização permite tratar caracteres portugueses como sua letra base.
 * @param {string} c */
function larguraGlifo(c){
  const base=c.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  if(/^\s$/.test(base))return .4;
  if(/^[ilI.,:;!|'`-]$/.test(base))return .42;
  if(/^[MWmw@%]$/.test(base))return 1.1;
  if(/^[A-Z]$/.test(base))return .85;
  if(/^[a-z0-9]$/.test(base))return .7;
  return 1.1;
}
// Métricas padrão WinAnsi de Helvetica/Helvetica-Bold (milésimos de em).
// A medida conservadora considera também o fallback Unicode e uma margem de segurança.
const METRICAS_HELVETICA=Object.freeze([
  1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,
  278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,
  1015,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,
  333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,350,
  556,350,278,556,500,1000,556,556,333,1000,667,333,1000,350,611,350,350,278,278,500,500,350,556,1000,333,1000,556,333,944,350,500,667,
  278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,
  722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,
  556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556]);
/** @param {string} c */
function larguraCompacta(c){
  const n=extras.get(c)??c.codePointAt(0)??0;
  const glifo=(/** @type {Record<string,number>} */(fonteUnicode.glifos))[String(c.codePointAt(0))];
  const cid=fonteUnicode.larguras[glifo]??0;
  return Math.max((METRICAS_HELVETICA[n]??1000)/1000,cid/1000)*1.05;
}
/** Quebra pela largura dos glifos visíveis, mantendo cada caractere original
 * junto do seu equivalente visual (inclusive tokens [U+...]).
 * @param {string} texto @param {number} pontos @param {number} tamanho @param {boolean} [compacto] */
function quebrarOriginal(texto,pontos,tamanho,compacto=false){
  const linhas=[];
  for(const par of texto.normalize('NFC').replace(/\r\n?|\u2028|\u2029/g,'\n').split('\n')){
    const chars=Array.from(par);let inicio=0;
    while(inicio<chars.length){
      let largura=0,n=inicio,espaco=-1;
      while(n<chars.length){
        const w=Array.from(textoImprimivel(chars[n])).reduce((a,c)=>a+(compacto?larguraCompacta(c):larguraGlifo(c))*tamanho,0);
        if(n>inicio&&largura+w>pontos)break;
        largura+=w;if(chars[n]===' ')espaco=n;n++;
      }
      if(n<chars.length&&espaco>inicio+(n-inicio)/2)n=espaco;
      linhas.push(chars.slice(inicio,n).join(''));inicio=n;while(chars[inicio]===' ')inicio++;
    }
    if(!par)linhas.push('');
  }
  return linhas;
}
/** Versão pública de medição, preserva a apresentação WinAnsi. @param {string} texto @param {number} pontos @param {number} tamanho */
function quebrarPontos(texto,pontos,tamanho){return quebrarOriginal(texto,pontos,tamanho).map(textoImprimivel);}
/** Codifica texto original em UTF-16BE para /ActualText. Não incorpora fontes.
 * @param {string} texto */
function textoRealHex(texto){let hex='FEFF';for(let i=0;i<texto.length;i++)hex+=texto.charCodeAt(i).toString(16).padStart(4,'0').toUpperCase();return hex;}
/** @typedef {{cabecalho:string[],linhas:string[][],pesos?:number[],alinhar?:number[],barras?:Array<number|null>,colunaEstado?:number,estados?:Array<'bom'|'atencao'|'neutro'>}} TabelaPdf */
/** @typedef {{titulo:string,linhas:string[],serieTemporal?:{pontos:{data:string,valor:number}[],unidade:string},barras?:Array<{rotulo:string,valor:number}>,tabela?:TabelaPdf,destaque?:boolean}} SecaoPdf */
/** Gera bytes de um PDF imprimível a partir de seções e gráficos opcionais.
 * @param {{titulo:string,subtitulo:string,indicadores?:Array<{rotulo:string,valor:string}>,compacto?:boolean,rodape?:string,secoes:SecaoPdf[]}} dados
 * @param {{nome:string,cref:string,estabelecimento:string,contato:string,cor:string,logo:string}} profissional
 */
function gerar(dados,profissional){
  /** @type {string[][]} */ const paginas=[];
  /** @type {string[]} */ let comandos=[];let y=0;
  /** @type {Map<number,number>} */ const glifosUsados=new Map();
  /** @param {string} texto @param {number} largura @param {number} tamanho */
  const quebrarRel=(texto,largura,tamanho)=>quebrarOriginal(texto,largura,tamanho,!!dados.compacto);
  const cor=/^#[0-9a-fA-F]{6}$/.test(profissional.cor)?profissional.cor:COR_RELATORIO;
  const rgb=[1,3,5].map(i=>parseInt(cor.slice(i,i+2),16)/255).join(' ');
  /** @param {string} t @param {number} x @param {number} pos @param {number} tamanho @param {boolean} [negrito] @param {string} [tinta] */
  function escrever(t,x,pos,tamanho,negrito=false,tinta=tintaPdf.texto){
    // Fonte local CID preserva visualmente símbolos fora do WinAnsi.
    // Um caractere ausente continua com o fallback explícito já existente.
    if(textoImprimivel(t)!==t&&Array.from(t).every(c=>Object.hasOwn(fonteUnicode.glifos,String(c.codePointAt(0))))){
      const codigos=Array.from(t,c=>{const cp=c.codePointAt(0)||0,gid=(/** @type {Record<string,number>} */(fonteUnicode.glifos))[String(cp)];glifosUsados.set(gid,cp);return gid.toString(16).padStart(4,'0');}).join('').toUpperCase();
      comandos.push(`BT /F3 ${tamanho} Tf ${tinta} rg 1 0 0 1 ${x} ${pos} Tm <${codigos}> Tj ET`);
      return;
    }
    const comando=`BT /F${negrito?2:1} ${tamanho} Tf ${tinta} rg 1 0 0 1 ${x} ${pos} Tm (${escapar(t)}) Tj ET`;
    // A aparência continua legível com fontes padrão; leitores compatíveis extraem o Unicode original.
    comandos.push(textoImprimivel(t)!==t?`/Span << /ActualText <${textoRealHex(t)}> >> BDC ${comando} EMC`:comando);
  }
  /** Evita que cabeçalhos extremos ocupem toda a área útil. @param {string[]} linhas @param {number} max */
  function limitarCabecalho(linhas,max){return linhas.length>max?[...linhas.slice(0,max-1),'[Cabeçalho abreviado]']:linhas;}
  // Cabeçalho institucional e faixa de identificação: composição vetorial offline,
  // inspirada no padrão EvoluFísico2, sem dependência de impressão do navegador.
  function pagina(){
    if(comandos.length)paginas.push(comandos);
    comandos=[`${rgb} rg 36 786 523 4 re f`];y=765;
    if(dados.compacto&&paginas.length){
      escrever('EvoluForce · Continuação',36,y,10,true);y-=16;
      for(const l of limitarCabecalho(quebrarRel(dados.subtitulo,455,9),3)){escrever(l,36,y,9);y-=12;}
      y=Math.min(y-10,profissional.logo?730:765);return;
    }
    const largura=profissional.logo?455:515;
    for(const l of limitarCabecalho(quebrarRel(profissional.estabelecimento||'EVOLUFORCE',largura,11),3)){escrever(l,36,y,11,true);y-=15;}
    for(const l of limitarCabecalho(quebrarRel([profissional.nome?'Avaliador: '+profissional.nome:'',profissional.cref,profissional.contato].filter(Boolean).join(' · '),largura,9),12)){if(l){escrever(l,36,y,9);y-=12;}}
    y=Math.min(y-8,profissional.logo?730:765);
    for(const l of limitarCabecalho(quebrarRel(dados.titulo,515,16),3)){escrever(l,36,y,16,true);y-=21;}
    const identificacao=limitarCabecalho(quebrarRel(dados.subtitulo,499,10),8),h=identificacao.length*14+12;
    comandos.push(`${tintaPdf.fundo} rg 36 ${y-h} 523 ${h} re f`,`${rgb} rg 36 ${y-h} 3 ${h} re f`);
    identificacao.forEach((l,i)=>escrever(l,46,y-14-i*14,10,true));y-=h+18;
  }
  /** @param {number} h */
  function espaco(h){if(y-h<55)pagina();}
  pagina();
  // Indicadores textuais mantêm a unidade e a ausência explícitas, sem cores clínicas inventadas.
  const indicadores=dados.indicadores||[];
  for(let i=0;i<indicadores.length;i+=3){
    const cards=indicadores.slice(i,i+3),w=(523-16)/3;
    const linhas=cards.map(c=>({r:quebrarRel(c.rotulo,w-20,9),v:quebrarRel(c.valor,w-20,14)}));
    const h=Math.max(58,...linhas.map(c=>c.r.length*12+c.v.length*18+20));espaco(h+8);
    linhas.forEach((c,j)=>{const x=36+j*(w+8);comandos.push(`${tintaPdf.elemento} rg ${x} ${y-h} ${w} ${h} re f`,`${tintaPdf.borda} RG ${x} ${y-h} ${w} ${h} re S`,`${rgb} rg ${x} ${y-h} 3 ${h} re f`);c.r.forEach((l,k)=>escrever(l,x+10,y-15-k*12,9));c.v.forEach((l,k)=>escrever(l,x+10,y-20-c.r.length*12-k*18,14,true));});y-=h+14;
  }
  for(const s of dados.secoes){
    const titulos=quebrarRel(s.titulo,515,12);
    espaco(Math.min(150,titulos.length*17+36));
    for(const titulo of titulos){espaco(22);comandos.push(`${tintaPdf.secao} rg 36 ${y-17} 523 22 re f`,`${rgb} rg 36 ${y-17} 3 22 re f`);escrever(titulo,45,y-9,12,true);y-=22;}
    y-=10;
    const partesDestaque=s.destaque?s.linhas.flatMap(l=>quebrarRel(l,499,10)):[];
    if(s.destaque&&partesDestaque.length<=22){
      const h=partesDestaque.length*13+16;espaco(h);
      comandos.push(`${tintaPdf.fundo} rg 36 ${y-h} 523 ${h} re f`,`${rgb} rg 36 ${y-h} 3 ${h} re f`);
      partesDestaque.forEach((l,i)=>escrever(l,46,y-13-i*13,10));y-=h;
    }
    for(const l of (s.destaque&&partesDestaque.length<=22?[]:s.linhas))for(const parte of quebrarRel(l,515,10)){
      if(y-13<55){pagina();for(const cab of limitarCabecalho(quebrarRel('Continuação · '+s.titulo,515,10),3)){escrever(cab,36,y,10,true);y-=13;}y-=5;}
      escrever(parte,38,y,10);y-=13;
    }
    // Mantém o painel gráfico HOM35, usando datas reais e não ordem de registro.
    if(s.serieTemporal?.pontos.length){
      const {pontos,unidade}=s.serieTemporal;
      espaco(150);
      const valores=pontos.map(p=>p.valor),datas=pontos.map(p=>Date.parse(p.data));
      let min=Infinity,max=-Infinity,a=Infinity,b=-Infinity;
      for(let i=0;i<pontos.length;i++){min=Math.min(min,valores[i]);max=Math.max(max,valores[i]);a=Math.min(a,datas[i]);b=Math.max(b,datas[i]);}
      const indices=indicesGrafico(pontos);
      const x=(/** @type {number} */ i)=>a===b?297:86+(datas[i]-a)/(b-a)*451;
      const escala=Math.max(Math.abs(min),Math.abs(max),1);
      const yv=(/** @type {number} */ v)=>max===min?y-66:y-105+(v/escala-min/escala)/(max/escala-min/escala)*75;
      comandos.push(`${tintaPdf.elemento} rg 36 ${y-132} 523 142 re f`,`${tintaPdf.borda} RG 36 ${y-132} 523 142 re S`);
      escrever('Série temporal ('+unidade+')',46,y-8,10,true);
      for(const dy of [30,68,105])comandos.push(`${tintaPdf.separador} RG 86 ${y-dy} m 537 ${y-dy} l S`);
      // Não conecta pontos que compartilham a mesma data; preserva a regra de comparação.
      if(new Set(datas).size===datas.length&&pontos.length>1)comandos.push(`${rgb} RG `+indices.map((i,j)=>x(i).toFixed(2)+' '+yv(pontos[i].valor).toFixed(2)+' '+(j?'l':'m')).join(' ')+' S');
      indices.forEach(i=>{comandos.push(`${rgb} rg ${(x(i)-2).toFixed(2)} ${(yv(pontos[i].valor)-2).toFixed(2)} 4 4 re f`);});
      if(indices.length<pontos.length)escrever('Amostra visual: '+indices.length+' / '+pontos.length,378,y-8,8);
      escrever(String(max),42,yv(max)+2,8);
      if(min!==max)escrever(String(min),42,yv(min)+2,8);
      escrever(pontos[0].data,86,y-121,8);
      if(a!==b)escrever(pontos[pontos.length-1].data,490,y-121,8);
      y-=150;
    }
    // Tabelas com quebra por largura real, sem truncar células. Repetir cabeçalho ao paginar.
    if(s.tabela&&s.tabela.cabecalho.length>=2&&s.tabela.cabecalho.length<=6){
      const tabela=s.tabela,cols=tabela.cabecalho.length, pesos=tabela.pesos?.length===cols&&tabela.pesos.every(p=>p>0)&&Math.abs(tabela.pesos.reduce((a,b)=>a+b,0)-1)<.0001?tabela.pesos:cols===2?[.65,.35]:cols===3?[.46,.27,.27]:cols===4?[.36,.22,.22,.20]:cols===5?[.32,.17,.17,.17,.17]:[.25,.15,.15,.15,.15,.15];
      const larguras=pesos.map(p=>523*p),xs=larguras.map((_,i)=>36+larguras.slice(0,i).reduce((a,b)=>a+b,0));
      const cab=tabela.cabecalho.map((t,i)=>quebrarRel(t,larguras[i]-12,9));
      const alturaCab=Math.max(...cab.map(l=>l.length))*12+10;
      function cabecalho(){
        espaco(alturaCab+18);
        comandos.push(`${tintaPdf.secao} rg 36 ${y-alturaCab} 523 ${alturaCab} re f`);
        cab.forEach((ls,i)=>ls.forEach((l,j)=>escrever(l,xs[i]+6,y-12-j*12,9,true)));
        y-=alturaCab;
      }
      cabecalho();
      for(const [ri,linha] of s.tabela.linhas.entries()){
        const celulas=cab.map((_,i)=>quebrarRel(linha[i]??'',larguras[i]-12,9));
        const total=Math.max(...celulas.map(l=>l.length));
        // Linhas comuns não separam o nome do teste de seus valores entre páginas.
        const percentual=tabela.barras?.[ri];
        const temBarra=typeof percentual==='number'&&Number.isFinite(percentual)&&percentual>=0&&percentual<=100;
        const reserva=temBarra&&total<2?10:0;
        const estado=tabela.estados?.[ri],tinta=estado==='bom'?tintaPdf.sucesso:estado==='atencao'?tintaPdf.alerta:tintaPdf.texto;
        const alturaTotal=total*12+8+reserva;
        if(alturaTotal<=360&&y-alturaTotal<55){pagina();cabecalho();}
        let inicio=0;
        while(inicio<total){
          if(y-22-reserva<55){pagina();cabecalho();}
          const quantidade=Math.min(total-inicio,Math.max(1,Math.floor((y-65-reserva)/12)));
          const altura=quantidade*12+8+(inicio+quantidade===total?reserva:0);
          if(ri%2===1)comandos.push(`${tintaPdf.elemento} rg 36 ${y-altura} 523 ${altura} re f`);
          celulas.forEach((ls,i)=>ls.slice(inicio,inicio+quantidade).forEach((l,j)=>{
            const medida=Array.from(textoImprimivel(l)).reduce((a,c)=>a+(dados.compacto?larguraCompacta(c):larguraGlifo(c))*9,0);
            const x=tabela.alinhar?.includes(i)?Math.max(xs[i]+6,xs[i]+larguras[i]-6-medida):xs[i]+6;
            escrever(l,x,y-12-j*12,9,i===tabela.colunaEstado,i===tabela.colunaEstado?tinta:undefined);
          }));
          if(temBarra&&inicio+quantidade===total){const bx=xs[cols-1]+6,bw=larguras[cols-1]-12,by=inicio===0?Math.max(y-altura+4,y-25):y-altura+4;comandos.push(`${tintaPdf.secao} rg ${bx} ${by} ${bw} 5 re f`,`${estado==='neutro'?rgb:tinta} rg ${bx} ${by} ${(bw*percentual/100).toFixed(2)} 5 re f`);}
          comandos.push(`${tintaPdf.borda} RG 36 ${y-altura} m 559 ${y-altura} l S`);
          y-=altura;inicio+=quantidade;
          if(inicio<total){pagina();cabecalho();}
        }
      }
      y-=8;
    }
    // Barras independentes: não ligamos testes de unidades diferentes por uma linha.
    for(const barra of s.barras||[]){
      if(!Number.isFinite(barra.valor)||barra.valor<0||barra.valor>100)continue;
      const rotulos=quebrarRel(barra.rotulo,515,9);espaco(rotulos.length*12+22);
      for(const rotulo of rotulos){espaco(12);escrever(rotulo,38,y,9);y-=12;}espaco(22);
      comandos.push(`${tintaPdf.secao} rg 38 ${y-8} 440 8 re f`);
      comandos.push(`${rgb} rg 38 ${y-8} ${(440*barra.valor/100).toFixed(2)} 8 re f`);
      escrever(barra.valor.toLocaleString('pt-BR')+'%',488,y-7,9,true);y-=20;
    }
    y-=10;
  }
  if(comandos.length)paginas.push(comandos);
  paginas.forEach((p,i)=>{comandos=p;comandos.push(`${tintaPdf.borda} RG 36 44 m 559 44 l S`);escrever(dados.rodape?(quebrarRel(dados.rodape,405,9)[0]+(quebrarRel(dados.rodape,405,9).length>1?'…':'')):'EvoluForce',36,28,9);escrever('Página '+(i+1)+' de '+paginas.length,478,28,9);});
  const objetos=['','', '/Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding',
    '/Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding'];
  let fonteId=0;
  if(glifosUsados.size){
    // A fonte é compactada na geração do recurso, não a cada PDF.
    // ASCII85 mantém os offsets do PDF em bytes ASCII; FlateDecode recupera o TTF original.
    const compactado=fonteUnicode.dadosCompactados;
    const arquivo=objetos.length+1;
    objetos.push(`<< /Length ${compactado.length} /Length1 ${fonteUnicode.tamanhoOriginal} /Filter [/ASCII85Decode /FlateDecode] >>\nstream\n${compactado}\nendstream`);
    const descriptor=objetos.length+1;
    objetos.push(`<< /Type /FontDescriptor /FontName /EvoluForceUnicode /Flags 32 /FontBBox [-1021 -463 1793 1233] /ItalicAngle 0 /Ascent 928 /Descent -236 /CapHeight 729 /StemV 80 /FontFile2 ${arquivo} 0 R >>`);
    const cid=objetos.length+1;
    const larguras=[...glifosUsados.keys()].sort((a,b)=>a-b).map(g=>`${g} [${fonteUnicode.larguras[g]??1000}]`).join(' ');
    objetos.push(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /EvoluForceUnicode /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${descriptor} 0 R /CIDToGIDMap /Identity /DW 1000 /W [${larguras}] >>`);
    const cmap=objetos.length+1,pares=[...glifosUsados].sort((a,b)=>a[0]-b[0]);
    const grupos=[];for(let i=0;i<pares.length;i+=100){const parte=pares.slice(i,i+100);grupos.push(`${parte.length} beginbfchar\n${parte.map(([g,cp])=>`<${g.toString(16).padStart(4,'0')}> <${String.fromCodePoint(cp).split('').map(c=>c.charCodeAt(0).toString(16).padStart(4,'0')).join('')}>`).join('\n')}\nendbfchar`);}
    const mapa=`/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /EvoluForceUnicode def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${grupos.join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`;
    objetos.push(`<< /Length ${mapa.length} >>\nstream\n${mapa}\nendstream`);
    fonteId=objetos.length+1;
    objetos.push(`<< /Type /Font /Subtype /Type0 /BaseFont /EvoluForceUnicode /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${cmap} 0 R >>`);
  }
  let imagemId=0;
  if(profissional.logo && /^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(profissional.logo)){
    const hex=Array.from(atob(profissional.logo),c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('')+'>';
    imagemId=objetos.length+1;
    objetos.push(`<< /Type /XObject /Subtype /Image /Width 160 /Height 80 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${hex.length} >>\nstream\n${hex}\nendstream`);
  }
  const refs=[];
  for(const p of paginas){
    if(imagemId)p.push('q 48 0 0 24 510 750 cm /Im1 Do Q');
    const stream=p.join('\n')+'\n',sid=objetos.length+1;
    objetos.push(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
    const pid=objetos.length+1;refs.push(pid);
    objetos.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R ${fonteId?'/F3 '+fonteId+' 0 R':''} >> ${imagemId?'/XObject << /Im1 '+imagemId+' 0 R >>':''} >> /Contents ${sid} 0 R >>`);
  }
  objetos[0]='<< /Type /Catalog /Pages 2 0 R >>';
  objetos[1]=`<< /Type /Pages /Count ${refs.length} /Kids [${refs.map(n=>n+' 0 R').join(' ')}] >>`;
  // Todos os objetos são ASCII após o escape, portanto offsets equivalem a bytes.
  // O PDF leva consigo o aviso da licença da fonte incorporada.
  const avisoFonte=fonteId?fonteUnicode.licenca.split('\n').map(l=>'% '+l.replace(/[^\x20-\x7E]/g,' ')).join('\n')+'\n':'';
  let saida='%PDF-1.4\n'+avisoFonte;const offsets=[0];
  objetos.forEach((o,i)=>{offsets.push(saida.length);saida+=`${i+1} 0 obj\n${o.startsWith('<<')?o:'<< '+o+' >>'}\nendobj\n`;});
  const inicio=saida.length;saida+=`xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  for(const off of offsets.slice(1))saida+=String(off).padStart(10,'0')+' 00000 n \n';
  saida+=`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${inicio}\n%%EOF\n`;
  return new TextEncoder().encode(saida);
}
module.exports={gerar,quebrar,quebrarPontos,escapar,textoImprimivel,quebrarOriginal,textoRealHex};

},
"seguranca/cofre.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {exigir, ErroDominio} = require("nucleo/contratos.cjs");
const enc = new TextEncoder(), dec = new TextDecoder('utf-8', {fatal:true});
const ITERACOES = 600000;
const VERSAO = 1;

/** Codificação portátil de bytes, sem dependência de Buffer.
 * @param {Uint8Array} bytes */
function base64(bytes) {
  let resultado = '';
  for (let i=0;i<bytes.length;i+=8192) resultado += String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(resultado);
}
/** Decodifica base64 e verifica a representação canônica.
 * @param {string} valor */
function bytes64(valor) {
  exigir(typeof valor === 'string' && valor.length <= 100000000, 'FORMATO', 'Envelope inválido.');
  const binario=atob(valor);
  exigir(btoa(binario)===valor,'FORMATO','Envelope inválido.');
  const bytes=new Uint8Array(binario.length);
  for(let i=0;i<binario.length;i++)bytes[i]=binario.charCodeAt(i);
  return bytes;
}
/** Gera sal aleatório exclusivo de cada cofre. */
function novoSal() { return base64(crypto.getRandomValues(new Uint8Array(16))); }

/** Deriva uma chave AES não exportável; senha nunca é persistida.
 * @param {string} senha @param {string} sal */
async function derivar(senha, sal) {
  exigir(typeof senha === 'string' && senha.length >= 12 && senha.length <= 1024, 'SENHA', 'Use uma senha de pelo menos 12 caracteres.');
  const s = bytes64(sal);
  exigir(s.length===16, 'FORMATO', 'Sal inválido.');
  const material = enc.encode(senha);
  try {
    const base = await crypto.subtle.importKey('raw', material, 'PBKDF2', false, ['deriveKey']);
    return await crypto.subtle.deriveKey({name:'PBKDF2', salt:s, iterations:ITERACOES, hash:'SHA-256'}, base, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
  } finally { material.fill(0); }
}
/** Autentica contexto estável, evitando a troca de envelopes entre registros.
 * @param {string} contexto */
function aad(contexto) { return enc.encode(JSON.stringify(['evoluforce-2', VERSAO, contexto])); }

/** Cifra JSON com IV independente de 96 bits.
 * @param {CryptoKey} chave @param {unknown} valor @param {string} contexto */
async function cifrar(chave, valor, contexto) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const dados = enc.encode(JSON.stringify(valor));
  try {
    const cifra = await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(contexto),tagLength:128},chave,dados);
    return {v:VERSAO, iv:base64(iv), cifra:base64(new Uint8Array(cifra))};
  } finally { dados.fill(0); }
}
/** Autentica antes de decodificar ou interpretar JSON.
 * @param {CryptoKey} chave @param {{v:number,iv:string,cifra:string}} envelope @param {string} contexto */
async function abrir(chave, envelope, contexto) {
  let claro;
  try {
    exigir(envelope?.v===VERSAO&&Object.keys(envelope).length===3&&Object.hasOwn(envelope,'iv')&&Object.hasOwn(envelope,'cifra'), 'FORMATO', 'Envelope inválido.');
    const iv=bytes64(envelope.iv), cifra=bytes64(envelope.cifra);
    exigir(iv.length===12 && cifra.length>=16, 'FORMATO', 'Envelope inválido.');
    claro = new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad(contexto),tagLength:128},chave,cifra));
    return JSON.parse(dec.decode(claro));
  } catch { throw new ErroDominio('COFRE', 'Não foi possível autenticar os dados. Confira a senha e a integridade do arquivo.'); }
  finally { claro?.fill(0); }
}

module.exports={ITERACOES,novoSal,derivar,cifrar,abrir};

},
"sessoes/autosave.cjs":function(module,exports,require){
// @ts-check
'use strict';
/** Controla debounce, invalida agendamentos antigos e permite cancelar antes do commit.
 * @param {number} [atraso] */
function criarAutosave(atraso=1200){
  /** @type {ReturnType<typeof setTimeout>|undefined} */ let timer;
  function cancelar(){clearTimeout(timer);timer=undefined;}
  /** @param {()=>void} tarefa */
  function agendar(tarefa){cancelar();timer=setTimeout(()=>{timer=undefined;tarefa();},atraso);}
  return {agendar,cancelar};
}
module.exports={criarAutosave};

},
"sessoes/contrato.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {exigir,idValido,dataCivil,texto,objetoDados}=require("nucleo/contratos.cjs");
const {TESTES,resultado}=require("funcional/protocolos.cjs");
const {equipamento}=require("equipamentos/contrato.cjs");
const {muscular,resumo,pendenciasMusculares}=require("muscular/preensao.cjs");
const {atipicos}=require("funcional/conferencia.cjs");
const {motivoBloqueioConclusao}=require("sessoes/liberacao.cjs");
const {MODELOS,testesDoModelo,modeloEtario,temMuscular}=require("sessoes/modelos.cjs");
/** Normaliza sessão de avaliação e valida campos antes da persistência.
 * Registra leituras de visor experimentais sem conversões.
 * @param {any} entrada */
function sessao(entrada){
  exigir(Boolean(objetoDados(entrada)),'REGISTRO','Sessão inválida.');
  exigir(Boolean(entrada.resultados===undefined||objetoDados(entrada.resultados)),'REGISTRO','Resultados inválidos.');
  exigir(Boolean(entrada.testeIds===undefined||objetoDados(entrada.testeIds)),'REGISTRO','Identidades de teste inválidas.');
  exigir(idValido(entrada.avaliadoId),'IDENTIDADE','Selecione um avaliado.');
  const data=dataCivil(entrada.data);
  exigir(MODELOS.some(m=>m[0]===entrada.modelo),'MODELO','Modelo desconhecido.');
  exigir(['rascunho','concluida','anulada','descartada'].includes(entrada.estado),'ESTADO','Estado desconhecido.');
  /** @type {Record<string,number|null>} */ const valores={};
  for(const id of Object.keys(entrada.resultados??{})){
    exigir(TESTES.some(t=>t.id===id),'PROTOCOLO','Protocolo inválido.');
    valores[id]=resultado(id,entrada.resultados[id]);
  }
  /** @type {Record<string,string>} */ const testeIds={};
  for(const [id,uuid] of Object.entries(entrada.testeIds??{})){
    exigir(TESTES.some(t=>t.id===id)&&idValido(uuid),'IDENTIDADE','Identidade de teste inválida.');
    testeIds[id]=String(uuid);
  }
  exigir(new Set(Object.values(testeIds)).size===Object.keys(testeIds).length,'IDENTIDADE','Identidade de teste duplicada.');
  for(const [id,valor] of Object.entries(valores))if(valor!==null)exigir(testeIds[id],'IDENTIDADE','Teste sem identidade.');
  const observacoes=texto(entrada.observacoes??'',4000),parecer=texto(entrada.parecer??'',4000);
  const equipamentoId=entrada.equipamentoId||null;
  exigir(equipamentoId===null||idValido(equipamentoId),'EQUIPAMENTO','Equipamento inválido.');
  const testesMusculares=entrada.muscular===undefined?undefined:muscular(entrada.muscular);
  exigir(temMuscular(entrada.modelo)||!testesMusculares?.length,'MODELO','Este modelo não recebe testes musculares.');
  if(entrada.estado==='concluida'){
    if(temMuscular(entrada.modelo)){
      exigir(testesMusculares?.length,'PENDENCIA','Adicione um teste muscular. Registre uma leitura válida ou identifique o teste não realizado.');
      const pendencias=(testesMusculares??[]).flatMap(t=>pendenciasMusculares(t).map(p=>(t.tipo==='suspensao'?'Força inferior':'Preensão palmar')+' '+t.lado+': '+p.mensagem));
      exigir(!pendencias.length,'PENDENCIA',pendencias.join(' '));
      if(entrada.modelo==='muscular')exigir(testesMusculares?.some(t=>resumo(t).n>0),'PENDENCIA','Registre ao menos uma tentativa muscular válida para concluir. Se nenhum teste foi realizado, salve como rascunho.');
    }
    if(entrada.modelo==='combinada')exigir(testesMusculares?.some(t=>t.tipo==='preensao')&&Object.values(valores).some(v=>v!==null),'PENDENCIA','Adicione preensão palmar (ou marque Não realizado) e registre ao menos um teste funcional.');
    if(entrada.modelo==='completa'||modeloEtario(entrada.modelo))exigir(testesMusculares?.some(t=>t.tipo==='preensao')&&testesMusculares?.some(t=>t.tipo==='suspensao')&&Object.values(valores).some(v=>v!==null),'PENDENCIA','Adicione preensão palmar e força inferior (marque Não realizado quando aplicável) e registre ao menos um teste funcional.');
    const bloqueio=motivoBloqueioConclusao(entrada.modelo,Boolean(testesMusculares?.some(t=>t.tipo==='suspensao')));
    exigir(!bloqueio,'MODELO',bloqueio);
    if(entrada.modelo==='funcional') exigir(Object.values(valores).some(v=>v!==null),'PENDENCIA','Registre ao menos um teste funcional.');
    if(entrada.modelo==='observacional') exigir(observacoes.length>0,'PENDENCIA','Informe uma observação.');
  }
  const permitidos=new Set(testesDoModelo(entrada.modelo).map(t=>t.id));
  exigir(Object.entries(valores).every(([id,v])=>v===null||permitidos.has(id)),'MODELO','Há medidas de outro tipo de avaliação; limpe-as ou mantenha o modelo anterior.');
  if(entrada.estado==='concluida'&&modeloEtario(entrada.modelo)){exigir(testesMusculares?.some(t=>t.tipo==='preensao')&&testesMusculares?.some(t=>t.tipo==='suspensao'),'PENDENCIA','Adicione preensão palmar e força inferior; identifique os testes não realizados.');exigir(testesDoModelo(entrada.modelo).every(t=>valores[t.id]!==null&&valores[t.id]!==undefined),'PENDENCIA','Preencha todos os testes funcionais da bateria selecionada.');}
  let snapshot=null;
  if(entrada.equipamento!==null&&entrada.equipamento!==undefined){
    exigir(equipamentoId&&Number.isSafeInteger(entrada.equipamento.rev)&&entrada.equipamento.rev>=1,'EQUIPAMENTO','Edição de equipamento inválida.');
    snapshot={...equipamento(entrada.equipamento),rev:entrada.equipamento.rev};
  }
  exigir(Boolean(equipamentoId)===Boolean(snapshot),'EQUIPAMENTO','Equipamento sem edição histórica.');
  let sftReferencia;
  if(entrada.sftReferencia!==undefined){
    if(entrada.sftReferencia===null)sftReferencia=null;
    else{
      const r=entrada.sftReferencia;
      exigir(['funcional','combinada','completa'].includes(entrada.modelo)&&r.versao==='udesc-pdf-v1-experimental'&&r.data===data&&Number.isInteger(r.idade)&&r.idade>=0&&r.idade<=150&&['feminina','masculina','nao-informada'].includes(r.categoria),'PROTOCOLO','Referência SFT experimental inválida.');
      sftReferencia={versao:r.versao,data:r.data,idade:r.idade,categoria:r.categoria};
    }
  }
  let classificacaoReferencia;
  if(entrada.classificacaoReferencia!==undefined){
    const r=entrada.classificacaoReferencia;
    exigir(r&&r.versao==='cooper1982-sft2002-v1'&&r.data===data&&(r.idade===null||(Number.isInteger(r.idade)&&r.idade>=0&&r.idade<=150))&&['feminina','masculina','nao-informada'].includes(r.categoria),'PROTOCOLO','Referência de classificação inválida.');
    classificacaoReferencia={versao:r.versao,data:r.data,idade:r.idade,categoria:r.categoria};
  }
  const revisao=entrada.revisaoDe===undefined?{}:{
    revisaoDe:entrada.revisaoDe,motivoRevisao:texto(entrada.motivoRevisao??'',600,entrada.estado==='concluida'||entrada.estado==='anulada')
  };
  exigir(entrada.revisaoDe===undefined||idValido(entrada.revisaoDe),'IDENTIDADE','Sessão de origem inválida.');
  // Campos opcionais mantém compatibilidade com backups anteriores; só confirma o conjunto calculado.
  const confirmados=entrada.atipicosConfirmados;
  exigir(confirmados===undefined||(Array.isArray(confirmados)&&JSON.stringify(confirmados)===JSON.stringify(atipicos(valores))&&entrada.estado!=='rascunho'),'MEDIDA','Confirmação de medidas atípicas inválida.');
  return {avaliadoId:entrada.avaliadoId,data,modelo:entrada.modelo,estado:entrada.estado,resultados:valores,testeIds,observacoes,parecer,equipamentoId,equipamento:snapshot,...(testesMusculares===undefined?{}:{muscular:testesMusculares}),...revisao,...(confirmados===undefined?{}:{atipicosConfirmados:confirmados}),...(sftReferencia===undefined?{}:{sftReferencia}),...(classificacaoReferencia===undefined?{}:{classificacaoReferencia})};
}
module.exports={sessao};


},
"sessoes/liberacao.cjs":function(module,exports,require){
// @ts-check
'use strict';

/** Restrição de escopo: a combinada contém preensão e funcional, não suspensão.
 * @param {string} modelo @param {boolean} incluiSuspensao */
function motivoBloqueioConclusao(modelo,incluiSuspensao){
  return modelo==='combinada'&&incluiSuspensao?'A avaliação combinada não inclui força inferior. Selecione Completa para registrar os três componentes.':'';
}
/** Aviso de interpretação: concluir o registro não certifica o instrumento ou o método.
 * @param {string} modelo @param {boolean} incluiSuspensao */
function avisoCientificoConclusao(modelo,incluiSuspensao){
  return modelo==='completa'||modelo==='adulto-18-59'||modelo==='senior-60-mais'||incluiSuspensao?'Força inferior: leitura experimental do visor. Instrumento e método não validados; sem classificação normativa.':'';
}
/** Identifica a presença de força inferior no registro sem mudar seu estado administrativo.
 * Não confunde uma avaliação funcional ou de preensão com o teste experimental.
 * @param {{muscular?:{tipo:string,naoRealizado?:boolean}[]}|null|undefined} dados */
function temForcaInferiorExperimental(dados){return Boolean(dados?.muscular?.some(t=>t.tipo==='suspensao'&&!t.naoRealizado));}

/** Indica se a série longitudinal pertence à família de leituras não validadas.
 * @param {string|undefined} id */
function indicadorExperimental(id){return /^suspensao-(direito|esquerdo|bilateral)-(pico|media)-v1$/.test(id||'');}

const ROTULO_EXPERIMENTAL='Força inferior experimental';
const AVISO_EXPERIMENTAL='Força inferior experimental: leitura do visor. Instrumento e método não validados; sem classificação normativa.';
module.exports={motivoBloqueioConclusao,avisoCientificoConclusao,temForcaInferiorExperimental,indicadorExperimental,ROTULO_EXPERIMENTAL,AVISO_EXPERIMENTAL};

},
"sessoes/modelos.cjs":function(module,exports,require){
// @ts-check
'use strict';
const {TESTES}=require("funcional/protocolos.cjs");
/** Mesmo catálogo para seleção, validação e relatório; manter os modelos legados. */
const MODELOS=Object.freeze([
 ['adulto-18-59','18–59 anos — Cooper + Força'],
 ['senior-60-mais','60+ anos — Senior Fitness Test + Força'],
 ['funcional','Funcional'],['combinada','Combinada (Preensão + Funcional)'],['muscular','Muscular'],['observacional','Observacional'],['completa','Completa']
]);
/** @param {string} modelo */ function testesDoModelo(modelo){
 if(modelo==='adulto-18-59')return TESTES.filter(t=>t.id==='cooper-12min-v1');
 if(modelo==='senior-60-mais')return TESTES.filter(t=>t.id.startsWith('sft-'));
 return ['funcional','combinada','completa'].includes(modelo)?TESTES:[];
}
/** @param {string} modelo */ function modeloEtario(modelo){return modelo==='adulto-18-59'||modelo==='senior-60-mais';}
/** @param {string} modelo */ function temMuscular(modelo){return modeloEtario(modelo)||['muscular','combinada','completa'].includes(modelo);}
/** @param {string} modelo */ function rotuloModelo(modelo){return MODELOS.find(x=>x[0]===modelo)?.[1]||'Avaliação';}
/** @param {number|null} idade */ function modeloSugerido(idade){return idade===null||idade<18?'funcional':idade>=60?'senior-60-mais':'adulto-18-59';}
/** @param {string} modelo @param {number|null} idade */ function idadeCompativel(modelo,idade){return idade===null||!modeloEtario(modelo)||(modelo==='adulto-18-59'?idade>=18&&idade<=59:idade>=60);}
module.exports={MODELOS,testesDoModelo,modeloEtario,temMuscular,rotuloModelo,modeloSugerido,idadeCompativel};

}};const cache={};function req(id){if(cache[id])return cache[id].exports;const m={exports:{}};cache[id]=m;mods[id](m,m.exports,req);return m.exports;}req("interface/app.cjs");})();
