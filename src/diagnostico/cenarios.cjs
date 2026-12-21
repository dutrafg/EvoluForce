// @ts-check
'use strict';
const {sandbox,SENHA}=require('./sandbox.cjs');
const {sinteticos}=require('./dados.cjs');
const {novoId}=require('../nucleo/contratos.cjs');
const {equipamento}=require('../equipamentos/contrato.cjs');
const {sessao}=require('../sessoes/contrato.cjs');
const {historicoEquipamento}=require('../armazenamento/repositorio.cjs');
const idb=require('../armazenamento/indexeddb.cjs');
const backup=require('../backup/arquivo.cjs');
const {criarDestinoExterno}=require('../armazenamento/arquivos-externos.cjs');
const {criarAutosave}=require('../sessoes/autosave.cjs');
const {linhasRelatorio,gerarPdf}=require('../relatorios/pdf.cjs');
const {planoPeriodo,exportarPeriodo}=require('../relatorios/periodo.cjs');
const {serie,sessoesAtivas,analisar}=require('../longitudinal/motor.cjs');
const {TESTES}=require('../funcional/protocolos.cjs');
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
