// @ts-check
'use strict';
const {el,botao}=require('./componentes.cjs');
const {vincular}=require('./ciclo.cjs');
const {Cronometro}=require('../funcional/cronometro.cjs');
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
