// @ts-check
'use strict';
const {vincular}=require('./ciclo.cjs');
const {el,card,botao,campo,vazio}=require('./componentes.cjs');
const {Cronometro}=require('../funcional/cronometro.cjs');
const {decimal}=require('../nucleo/contratos.cjs');
const {vo2Cooper}=require('../cientifico/motor.cjs');
/** Ferramentas auxiliares independentes: nenhum valor é associado a um avaliado ou gravado. */
function ferramentas(){
  const cronometro=new Cronometro(),visor=el('output',{class:'num','aria-label':'Tempo decorrido'},'0,00 s'),painel=el('div',{class:'pilha'});let timer=0;
  function parar(){window.clearInterval(timer);timer=0;}
  function atualizar(){if(!painel.isConnected){parar();return;}visor.textContent=cronometro.segundos().toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+' s';}
  painel.append(visor,el('div',{class:'linha'},botao('Iniciar',()=>{cronometro.iniciar();if(!timer)timer=window.setInterval(atualizar,50);}),botao('Pausar',()=>{cronometro.pausar();parar();atualizar();}),botao('Zerar',()=>{cronometro.zerar();parar();atualizar();})));
  vincular(painel,parar);
  let n=0;const contagem=el('output',{class:'num','aria-label':'Repetições'},'0');
  /** @param {number} delta */function contar(delta){n=Math.max(0,Math.min(99999,n+delta));contagem.textContent=String(n);}
  const distancia=campo('distancia','Distância em 12 minutos (m)'),controle=distancia.querySelector('input'),res=el('p',{role:'status'},'Informe a distância para estimar o VO₂máx.');
  if(controle)controle.inputMode='decimal';
  distancia.addEventListener('input',()=>{try{const v=decimal(controle?.value||''),r=vo2Cooper(v);res.textContent=r?'Estimativa: '+r.valor.toLocaleString('pt-BR',{maximumFractionDigits:2})+' '+r.unidade:'Estimativa indisponível para a distância informada.';}catch{res.textContent='Distância inválida.';}});
  return el('div',{class:'pilha'},vazio('Uso auxiliar, sem salvar resultados ou substituir o protocolo de avaliação.'),el('div',{class:'grade'},card('Cronômetro',painel),card('Contador de repetições',contagem,el('div',{class:'linha'},botao('−1',()=>contar(-1)),botao('+1',()=>contar(1),'primario'),botao('Zerar contagem',()=>contar(-n)))),card('Teste de Cooper',distancia,res,vazio('Estimativa matemática, não medição direta nem classificação clínica.'))));
}
module.exports={ferramentas};
