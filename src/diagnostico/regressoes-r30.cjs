// @ts-check
'use strict';
const {indexarOpcoes,janelaOpcoes}=require('../nucleo/selecao.cjs');
const {sessoesAtivas}=require('../longitudinal/motor.cjs');
const {sinteticos}=require('./dados.cjs');
const {sandbox}=require('./sandbox.cjs');
const {sessao}=require('../sessoes/contrato.cjs');
const {novoId}=require('../nucleo/contratos.cjs');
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
