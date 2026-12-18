// @ts-check
'use strict';
const {exigir}=require('../nucleo/contratos.cjs');
/** Cronômetro monotônico com pausa e reinício. A medida nunca é salva automaticamente. */
class Cronometro {
  /** @param {()=>number} [relogio] */
  constructor(relogio=()=>performance.now()){
    this.relogio=relogio;this.acumulado=0;
    /** @type {number|null} */ this.inicio=null;
  }
  /** Inicia ou retoma; chamada repetida não perde tempo acumulado. */
  iniciar(){if(this.inicio===null)this.inicio=this.relogio();}
  /** Retorna segundos decorridos, sem depender da hora civil. */
  segundos(){return (this.acumulado+(this.inicio===null?0:Math.max(0,this.relogio()-this.inicio)))/1000;}
  /** Pausa e preserva o tempo medido. */
  pausar(){if(this.inicio!==null){this.acumulado=this.segundos()*1000;this.inicio=null;}}
  /** Reinicia somente mediante ação explícita. */
  zerar(){this.inicio=null;this.acumulado=0;}
  /** Converte a medida parada em segundos com duas casas, sem aceitar zero. */
  medida(){const valor=Math.round(this.segundos()*100)/100;exigir(this.inicio===null&&valor>0,'CRONOMETRO','Pause o cronômetro e registre uma medida positiva.');return valor;}
}
module.exports={Cronometro};
