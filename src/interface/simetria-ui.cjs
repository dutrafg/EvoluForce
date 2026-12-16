// @ts-check
'use strict';
const {compararSimetria}=require('../muscular/contrato.cjs');
const {FORMULAS}=require('../cientifico/motor.cjs');

/** A mesma apresentação serve à etapa, à revisão e ao histórico.
 * @param {HTMLElement} destino @param {import('../muscular/contrato.cjs').Teste[]} testes @param {boolean} explicar
 */
function mostrarSimetria(destino,testes,explicar){
  const doc=destino.ownerDocument, resultados=compararSimetria(testes);
  const fmt=(/** @type {number} */ n)=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
  if(!resultados.length&&explicar){
    const aviso=doc.createElement('p');
    aviso.textContent='Registre tentativas válidas dos dois lados com o mesmo movimento, posição, instrumento e protocolo.';
    destino.append(aviso);
  }
  for(const r of resultados){
    const linha=doc.createElement('p');
    linha.textContent=r.nome+' · Direito '+fmt(r.direita)+' N · Esquerdo '+fmt(r.esquerda)+' N · Diferença '+fmt(r.diferenca)
      +' N · '+(r.assimetria===null||r.indice===null?'Percentuais indisponíveis':'Assimetria '+fmt(r.assimetria)+'% · Simetria '+fmt(r.indice)+'%')
      +' · '+r.lado;
    destino.append(linha);
  }
  if(explicar){
    const nota=doc.createElement('p');nota.textContent='Fórmula versionada · '+FORMULAS['simetria-v1'].limite;destino.append(nota);
  }
}
module.exports={mostrarSimetria};
