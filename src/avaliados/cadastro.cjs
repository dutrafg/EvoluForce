// @ts-check
'use strict';
const {texto,dataCivil,exigir,objetoDados}=require('../nucleo/contratos.cjs');

/** Normaliza os dados mínimos do cadastro; nomes não são chaves.
 * @param {unknown} entrada */
function cadastro(entrada){
  exigir(objetoDados(entrada),'REGISTRO','Dados inválidos.');
  const nome=texto(entrada.nome,140,true), nascimento=dataCivil(entrada.nascimento);
  exigir(nascimento<=new Date().toISOString().slice(0,10),'DATA','Nascimento não pode ser futuro.');
  const categoria=entrada.categoria||'nao-informada';
  exigir(typeof categoria==='string'&&['feminina','masculina','nao-informada'].includes(categoria),'CATEGORIA','Categoria inválida.');
  return {nome,nascimento,categoria,observacoes:texto(entrada.observacoes??'',2000),arquivado:entrada.arquivado===true};
}
module.exports={cadastro};
