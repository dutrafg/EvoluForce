// @ts-check
'use strict';
const {sinteticos}=require('./dados.cjs');
const {sandbox,SENHA}=require('./sandbox.cjs');
const {novoId}=require('../nucleo/contratos.cjs');
const {sessao}=require('../sessoes/contrato.cjs');
const {dadosDoAvaliado}=require('../privacidade/exportacao.cjs');
const {anterioresFuncionais}=require('../longitudinal/anterior.cjs');
const {analisar}=require('../longitudinal/motor.cjs');
const {indicesGrafico}=require('../longitudinal/amostragem.cjs');
const {validarProfissional,perfilPdf}=require('../preferencias/profissional.cjs');
const {gerarPdf}=require('../relatorios/pdf.cjs');
const {equipamento,estadoCalibracao}=require('../equipamentos/contrato.cjs');
const {historicoEquipamento}=require('../armazenamento/repositorio.cjs');
const {REFERENCIAS}=require('../cientifico/referencias.cjs');
const {TESTES}=require('../funcional/protocolos.cjs');
const backup=require('../backup/arquivo.cjs');
const {criarDestinoExterno}=require('../armazenamento/arquivos-externos.cjs');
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
