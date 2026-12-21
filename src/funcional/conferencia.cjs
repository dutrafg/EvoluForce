// @ts-check
'use strict';
/** Limites de conferência de digitação, NÃO limites fisiológicos/normativos.
 * São hipóteses da auditoria R45; não constituem diagnóstico nem bloqueiam dado confirmado. */
const faixas=/** @type {Record<string,[number,number]>} */({
 'sft-cadeira-30s-v1':[0,45],'sft-flexao-30s-v1':[0,50],'sft-alcance-sentado-v1':[-60,60],
 'sft-costas-v1':[-60,60],'sft-244-v1':[1.5,30],'sft-6min-v1':[50,1000],'cooper-12min-v1':[300,4500]
});
/** Identifica valor que merece revisão humana; ausência e zero não são confundidos.
 * @param {string} id @param {number|null|undefined} v */
function conferir(id,v){const f=faixas[id];return !!(f&&typeof v==='number'&&(v<f[0]||v>f[1]));}
/** @param {Record<string,number|null>} resultados */
function atipicos(resultados){return Object.keys(resultados).filter(id=>conferir(id,resultados[id])).sort();}
module.exports={conferir,atipicos,faixas};
