// @ts-check
'use strict';
const {novoId}=require('../nucleo/contratos.cjs');
/** Gera dados fictícios sem acesso ao cadastro real. @param {number} total */
function sinteticos(total){return Array.from({length:total},()=>({id:novoId(),tipo:'avaliado',rev:1,excluido:false,dados:{nome:'Pessoa fictícia',nascimento:'1980-01-01',categoria:'nao-informada',observacoes:'',arquivado:false}}));}
module.exports={sinteticos};
