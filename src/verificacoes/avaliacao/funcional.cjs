// @ts-check
'use strict';

const {medir,validar}=require('../../funcional/contrato.cjs');
const {criarCronometro}=require('../../funcional/cronometro.cjs');
const {razao,simetria,siri}=require('../../cientifico/motor.cjs');
const {compararSimetria}=require('../../muscular/contrato.cjs');
const {fase}=require('../../nucleo/versao.cjs');
const faseAtual=Number(fase.slice(1));
const id=(/** @type {number} */ n)=>'6349f66d-065b-4e24-a519-'+String(n).padStart(12,'0');
/** @type {import('../../funcional/contrato.cjs').Tentativa} */
const tentativa={id:id(1),distancia:'6',tempo:'3',repeticoes:'5',observacoes:'',interrupcao:'',fadiga:''};
const teste={id:id(2),protocolo:'joelho-parede-v1',modo:'sintetico',lado:'direito',condicoes:'Ensaio',auxilio:'',equipamentoId:'',tentativas:[tentativa]};
/** @param {()=>unknown} fn */
function rejeita(fn){try{fn();return false;}catch{return true;}}
/** @type {[string,string,()=>boolean][]} */
const casos=[];
if(faseAtual>=11)casos.push(
  ['FNAVA01','Assimetria normalizada, simetria e denominador zero',()=>simetria(100,75)?.assimetria===25&&simetria(100,75)?.indice===75&&simetria(0,0)?.indice===null],
  ['FNAVA02','Par muscular exige posição, protocolo e equipamento compatíveis',()=>{
    /** @type {import('../../muscular/contrato.cjs').Teste} */
    const d={id:id(51),tipo:'isometria',modo:'sintetico',campos:{equipamento:'Modelo sintético',movimento:'Flexão',
      grupo:'Braço',posicao:'Sentado',lado:'direito',unidade:'N',protocolo:'isometria-sintetica-v1'},
      tentativas:[{id:id(52),valor:'100',descanso:'',desconforto:'',interrupcao:''}]};
    const e={...d,id:id(53),campos:{...d.campos,lado:'esquerdo'},tentativas:[{...d.tentativas[0],id:id(54),valor:'75'}]};
    return compararSimetria([d,e])[0]?.diferenca===25&&compararSimetria([d,{...e,campos:{...e.campos,posicao:'Em pé'}}]).length===0;
  }],
);
if(faseAtual>=12)casos.push(['FNAVA03','Razões e Siri validam zero, infinito e underflow',()=>razao(1,0)===null&&razao(1e-320,1e99)===null&&razao(1e300,1e-300)===null&&Math.abs(siri(1.1)||0)<1e-9&&siri(1.05)!==null]);
if(faseAtual>=13)casos.push(
  ['FNAVA04','Mobilidade mantém centímetros com lateralidade',()=>validar([teste],true).length===1&&medir(tentativa,'joelho-parede-v1')===6],
  ['FNAVA05','Recusa duplicidade, modalidade real e lado ausente',()=>rejeita(()=>validar([teste,teste],false))&&rejeita(()=>validar([{...teste,modo:'real'}],false))&&rejeita(()=>validar([{...teste,lado:''}],true))],
);
if(faseAtual>=14)casos.push(
  ['FNAVA06','Marcha calcula m/s; tempo zero invalida o resultado',()=>medir(tentativa,'marcha-v1')===2&&medir({...tentativa,tempo:'0'},'marcha-v1')===null],
  ['FNAVA07','Interrupção preservada sem resultado e repetições inteiras',()=>medir({...tentativa,interrupcao:'Parou'},'tug-v1')===null&&medir({...tentativa,repeticoes:'1,5'},'sentar-levantar-30-v1')===null],
);
if(faseAtual>=15)casos.push(
  ['FNAVA08','Relógio usa tempo monotônico e exclui o intervalo de pausa',()=>{
    let ms=0;const r=criarCronometro(()=>ms);r.iniciar();ms=1200;r.pausar();ms=4000;r.iniciar();ms=4700;r.finalizar();
    return r.ler().ms===1900&&r.ler().estado==='concluido';
  }],
  ['FNAVA09','Contagem regressiva limita o tempo e permite recuperação após interrupção',()=>{
    let ms=0;const r=criarCronometro(()=>ms,2000);r.iniciar();ms=800;r.invalidar();
    if(!r.ler().interrompido||r.ler().ms!==800)return false;
    r.reiniciar();r.iniciar();ms=5500;r.invalidar();
    if(!r.ler().interrompido||r.ler().estado!=='cancelado')return false;
    r.reiniciar();r.iniciar();ms=8000;return r.ler().estado==='concluido'&&r.ler().ms===2000;
  }],
);
module.exports=casos;
