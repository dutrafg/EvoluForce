// @ts-check
'use strict';
const {cadastro}=require('../avaliados/cadastro.cjs');
const {novoId}=require('../nucleo/contratos.cjs');
const {sessao}=require('../sessoes/contrato.cjs');
const {resultado}=require('../funcional/protocolos.cjs');
const {conferir,atipicos}=require('../funcional/conferencia.cjs');
const {rotuloPeriodo}=require('../nucleo/usabilidade.cjs');
const {linhasRelatorio}=require('../relatorios/pdf.cjs');
const {sandbox}=require('./sandbox.cjs');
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
