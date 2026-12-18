// @ts-check
'use strict';
const {sessoesAtivas}=require('./motor.cjs');
/** Obtém o último resultado funcional em data estritamente anterior, da mesma identidade.
 * Não retorna comparação clínica, nem escolhe arbitrariamente dois resultados diferentes no mesmo dia.
 * @param {import('./motor.cjs').RegistroSessao[]} sessoes @param {string} pessoa @param {string} data @param {string|null} [excluir] */
function anterioresFuncionais(sessoes,pessoa,data,excluir=null){
  /** @type {Map<string,{data:string,valor:number|null}>} */ const porTeste=new Map();
  for(const r of sessoesAtivas(sessoes)){
    if(r.id===excluir||r.dados.avaliadoId!==pessoa||r.dados.data>=data)continue;
    for(const [id,valor] of Object.entries(r.dados.resultados)){
      if(typeof valor!=='number')continue;
      const a=porTeste.get(id);
      if(!a||a.data<r.dados.data)porTeste.set(id,{data:r.dados.data,valor});
      else if(a.data===r.dados.data&&a.valor!==valor)a.valor=null;
    }
  }
  return porTeste;
}
module.exports={anterioresFuncionais};
