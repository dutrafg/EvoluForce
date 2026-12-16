// @ts-check
'use strict';
const { criarCronometro } = require('../funcional/cronometro.cjs');
/** Cronômetro opcional de duração fixa. Nunca valida execução interrompida.
 * @param {HTMLElement} destino @param {number} segundos
 * @param {()=>void} iniciar @param {(completo:boolean)=>void} finalizar
 * @param {(limpar:()=>void)=>void} registrar
 */
function montarCronometroCampo(destino, segundos, iniciar, finalizar, registrar) {
  const doc=destino.ownerDocument, detalhes=doc.createElement('details');detalhes.className='cronometro-campo';
  const titulo=doc.createElement('summary');titulo.textContent='Cronômetro de '+segundos+' s';
  const visor=doc.createElement('output');visor.className='cronometro-visor';visor.setAttribute('aria-label','Tempo restante');visor.setAttribute('aria-live','off');
  const status=doc.createElement('p');status.setAttribute('role','status');
  const controles=doc.createElement('div');controles.className='actions';
  const botao=doc.createElement('button');botao.type='button';botao.className='cronometro-acao';botao.textContent='Iniciar contagem';
  const parar=doc.createElement('button');parar.type='button';parar.className='secundario cronometro-acao';parar.textContent='Interromper contagem';parar.disabled=true;
  controles.append(botao,parar);detalhes.append(titulo,visor,controles,status);destino.append(detalhes);
  let relogio=criarCronometro(()=>performance.now(),segundos*1000),ativo=false,encerrado=false,geracao=0,ultimoReal=0,ultimoMono=0;
  /** @type {WakeLockSentinel|null} */ let trava=null;
  function vibrar(){try{if(typeof navigator.vibrate==='function')navigator.vibrate(80);}catch{/* Suporte opcional. */}}
  function liberar(){geracao++;const atual=trava;trava=null;if(atual)void atual.release().catch(()=>{});}
  function mostrar(){const s=Math.ceil(Math.max(0,segundos*1000-relogio.ler().ms)/1000);visor.textContent=String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
  /** @param {boolean} completo */
  function concluir(completo){if(!ativo)return;ativo=false;if(!completo)relogio.invalidar();liberar();botao.disabled=false;parar.disabled=true;status.textContent=completo?'Tempo completo. Registre a medida efetivamente realizada.':'Contagem interrompida. Não gera duração válida.';mostrar();vibrar();finalizar(completo);}
  botao.onclick=()=>{
    if(ativo||encerrado||doc.hidden)return;
    relogio=criarCronometro(()=>performance.now(),segundos*1000);ultimoReal=Date.now();ultimoMono=performance.now();
    relogio.iniciar();ativo=true;botao.disabled=true;parar.disabled=false;status.textContent='Contagem em andamento. Mantenha esta tela aberta.';iniciar();mostrar();vibrar();
    const ciclo=++geracao;
    try{if(navigator.wakeLock)void navigator.wakeLock.request('screen').then(t=>{if(ativo&&ciclo===geracao)trava=t;else void t.release().catch(()=>{});}).catch(()=>{});}catch{/* API opcional, sem promessa de tela acesa. */}
  };
  parar.onclick=()=>concluir(false);
  const visibilidade=()=>{if(doc.hidden)concluir(false);};doc.addEventListener('visibilitychange',visibilidade);
  const ambiente=doc.defaultView, interromper=()=>concluir(false);ambiente?.addEventListener('pagehide',interromper);ambiente?.addEventListener('blur',interromper);
  doc.addEventListener('freeze',interromper);
  const timer=window.setInterval(()=>{
    if(!ativo)return;const real=Date.now(),mono=performance.now(),dr=real-ultimoReal,dm=mono-ultimoMono;
    if(dr>1500||dm>1500||Math.abs(dr-dm)>750){concluir(false);return;}
    ultimoReal=real;ultimoMono=mono;mostrar();if(relogio.ler().estado==='concluido')concluir(true);
  },100);
  registrar(()=>{encerrado=true;concluir(false);liberar();window.clearInterval(timer);doc.removeEventListener('visibilitychange',visibilidade);ambiente?.removeEventListener('pagehide',interromper);ambiente?.removeEventListener('blur',interromper);doc.removeEventListener('freeze',interromper);});mostrar();
}
module.exports={montarCronometroCampo};
