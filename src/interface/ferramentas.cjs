// @ts-check
'use strict';
const {vincular}=require('./ciclo.cjs');
const {el,card,botao,campo,vazio}=require('./componentes.cjs');
const {Cronometro}=require('../funcional/cronometro.cjs');
const {decimal}=require('../nucleo/contratos.cjs');
const {conferir}=require('../funcional/conferencia.cjs');
const {vo2Cooper}=require('../cientifico/motor.cjs');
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

