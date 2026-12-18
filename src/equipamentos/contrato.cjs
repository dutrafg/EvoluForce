// @ts-check
'use strict';
const {texto,exigir,objetoDados}=require('../nucleo/contratos.cjs');
/** Registra identificação e edição do instrumento; cadastro não comprova validade.
 * @param {unknown} dados */
function equipamento(dados){
  exigir(objetoDados(dados),'REGISTRO','Dados inválidos.');
  exigir(typeof dados.tipo==='string'&&['cronometro','dinamometro','suspensao','outro'].includes(dados.tipo),'EQUIPAMENTO','Tipo inválido.');
  return {tipo:dados.tipo,nome:texto(dados.nome,120,true),modelo:texto(dados.modelo??'',120),edicao:texto(dados.edicao??'',80,true),observacoes:texto(dados.observacoes??'',600)};
}
module.exports={equipamento};
