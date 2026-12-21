// @ts-check
'use strict';
const {dataCivil,exigir}=require('./contratos.cjs');
/** Data civil do dispositivo, sem conversão UTC que deslocaria o dia. @param {Date} [agora] */
function hojeCivil(agora=new Date()){return [agora.getFullYear(),String(agora.getMonth()+1).padStart(2,'0'),String(agora.getDate()).padStart(2,'0')].join('-');}
/** Valida novas gravações sem impedir leitura ou reparo de registros legados. @param {string} data @param {string} [hoje] */
function validarDataColeta(data,hoje=hojeCivil()){const dia=dataCivil(data);exigir(dia<=hoje,'DATA_FUTURA','A data da avaliação não pode ser posterior a hoje.');return dia;}
module.exports={hojeCivil,validarDataColeta};
