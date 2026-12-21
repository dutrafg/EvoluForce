// @ts-check
'use strict';
const {texto,dataCivil,exigir,objetoDados}=require('../nucleo/contratos.cjs');

/** Normaliza os dados mínimos do cadastro; nomes não são chaves.
 * @param {unknown} entrada */
function cadastro(entrada){
  exigir(objetoDados(entrada),'REGISTRO','Dados inválidos.');
  exigir(typeof entrada.nome==='string'&&entrada.nome.trim().length>0,'TEXTO','Informe o nome do avaliado.');
  exigir(entrada.nome.trim().length<=140,'TEXTO','Use até 140 caracteres no nome.');
  const nome=texto(entrada.nome,140,true), provisorio=entrada.provisorio===true;
  exigir(!provisorio||entrada.nascimento==='' ,'DATA','Cadastro provisório não registra nascimento fictício.');
  const nascimento=provisorio?'':dataCivil(entrada.nascimento);
  exigir(nascimento<=new Date().toISOString().slice(0,10),'DATA','Nascimento não pode ser futuro.');
  const categoria=entrada.categoria||'nao-informada';
  exigir(typeof categoria==='string'&&['feminina','masculina','nao-informada'].includes(categoria),'CATEGORIA','Categoria inválida.');
  return {nome,nascimento,categoria,observacoes:texto(entrada.observacoes??'',2000),arquivado:entrada.arquivado===true,...(provisorio?{provisorio:true}:{})};
}
module.exports={cadastro};
