// @ts-check
'use strict';
const {temForcaInferiorExperimental}=require('../sessoes/liberacao.cjs');
const {exigir,idValido,novoId,copiar,objetoDados,idadeEm}=require('../nucleo/contratos.cjs');
const {validarDataColeta}=require('../nucleo/data-coleta.cjs');
const cofre=require('../seguranca/cofre.cjs');
const idb=require('./indexeddb.cjs');
const {cadastro}=require('../avaliados/cadastro.cjs');
const {sessao}=require('../sessoes/contrato.cjs');
const {idadeCompativel,modeloEtario}=require('../sessoes/modelos.cjs');
const {equipamento}=require('../equipamentos/contrato.cjs');

const {validarProfissional}=require('../preferencias/profissional.cjs');
const {compromisso,meta:validarMeta}=require('../planejamento/contrato.cjs');
const {treino,reciboImportacao}=require('../estatistica/motor.cjs');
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
