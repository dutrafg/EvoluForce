// @ts-check
'use strict';
const {envelopesIguais}=require('../seguranca/envelope.cjs');
/** Classifica a revisão lida durante uma sessão. Não autentica a cifra; o serviço faz isso antes de utilizá-la.
 * @param {import('../seguranca/envelope.cjs').Envelope} atual
 * @param {import('../seguranca/envelope.cjs').Envelope|null} novo
 */
function classificarRevisao(atual,novo){
  if(!novo||novo.revisao<atual.revisao||(novo.revisao===atual.revisao&&!envelopesIguais(novo,atual)))return 'COFRE_INVALIDO';
  if(novo.cofreId!==atual.cofreId||novo.sal!==atual.sal)return 'COFRE_CHAVE_ALTERADA';
  return 'OK';
}
/** Descarta cópias locais apenas se uma identidade que estava ativa foi excluída.
 * Reservas importadas de identidades já excluídas não justificam apagar outros backups.
 * @param {string[]} excluidos @param {(id:string)=>boolean} existe
 */
function precisaDescartarHistorico(excluidos,existe){return excluidos.some(existe);}
module.exports={classificarRevisao,precisaDescartarHistorico};
