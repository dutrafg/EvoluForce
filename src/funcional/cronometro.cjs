// @ts-check
'use strict';

/** Mantém o relógio independente do ritmo de atualização visual. @param {()=>number} agora @param {number|null} limiteMs */
function criarCronometro(agora,limiteMs=null) {
  if(limiteMs!==null&&(!Number.isFinite(limiteMs)||limiteMs<=0))throw Error('TEMPO_INVALIDO');
  let total=0, inicio=0;
  /** @type {'pronto'|'ativo'|'pausado'|'concluido'|'cancelado'} */ let estado='pronto';
  let interrompido=false;
  function ler(){
    const decorrido=total+(estado==='ativo'?Math.max(0,agora()-inicio):0);
    if(estado==='ativo'&&limiteMs!==null&&decorrido>=limiteMs){total=limiteMs;estado='concluido';}
    return {estado,ms:limiteMs===null?decorrido:Math.min(decorrido,limiteMs),interrompido};
  }
  return {ler, emUso:()=>estado==='ativo'||estado==='pausado', ativo:()=>estado==='ativo', iniciar(){if(estado==='pronto'||estado==='pausado'){inicio=agora();estado='ativo';}},
    pausar(){if(estado==='ativo'){total=ler().ms;if(estado==='ativo')estado='pausado';}},
    finalizar(){if(estado==='ativo'||estado==='pausado'){total=ler().ms;estado='concluido';}},
    invalidar(){if(estado==='ativo'||estado==='pausado'){
      if(estado==='ativo')total+=Math.max(0,agora()-inicio);
      interrompido=true;estado='cancelado';
    }},
    reiniciar(){total=0;estado='pronto';interrompido=false;}};
}
module.exports={criarCronometro};
