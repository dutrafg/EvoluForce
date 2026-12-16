// @ts-check
'use strict';
const { abrirServico, resgatarAnterior } = require('./servico.cjs');
const { codificar } = require('../seguranca/envelope.cjs');
/** @typedef {ReturnType<import('./persistencia.cjs').criarPersistenciaCadastro>} Disco */
/** Abre o cadastro automaticamente com uma credencial aleatória exclusiva da origem.
 * A credencial local não protege contra quem já possui acesso ao navegador/perfil.
 * @param {Disco} disco @param {Crypto} crypto @param {()=>string} hoje
 */
async function abrirLocal(disco, crypto, hoje) {
  const existente = await disco.ler();
  // Não cria uma credencial substituta para um cofre existente sem chave local.
  const anterior = await disco.lerCredencialLocal();
  if(existente && !anterior)throw Error('CREDENCIAL_INDISPONIVEL');
  // O primeiro cofre e a credencial são publicados juntos; uma falha não reserva chave órfã.
  const segredo = anterior ?? codificar(crypto.getRandomValues(new Uint8Array(32)));
  try { return await abrirServico(disco, crypto, segredo, hoje, !existente, existente?undefined:segredo); }
  catch (e) {
    // Se outra aba venceu, usa apenas a credencial efetivamente confirmada no disco.
    if (!existente && e instanceof Error && ['CONFLITO_REVISAO','COFRE_EXISTENTE','CONFLITO_CREDENCIAL'].includes(e.message)) {
      const vencedor=await disco.lerCredencialLocal();
      if(!vencedor)throw Error('CREDENCIAL_INDISPONIVEL');
      return abrirServico(disco, crypto, vencedor, hoje, false);
    }
    throw e;
  }
}
/** Migração explícita de uma versão antiga protegida por senha; autentica antes de rotacionar.
 * O registro atual e suas reservas são preservados, sem reset nem mescla automática.
 * @param {Disco} disco @param {Crypto} crypto @param {()=>string} hoje @param {string} senhaAntiga
 */
async function migrarLocal(disco, crypto, hoje, senhaAntiga) {
  const antigo = await abrirServico(disco, crypto, senhaAntiga, hoje, false);
  let segredo;
  try {
    // Uma senha errada não pode criar nem modificar a credencial local.
    segredo = await disco.lerCredencialLocal() ?? codificar(crypto.getRandomValues(new Uint8Array(32)));
    await antigo.trocarSenha(senhaAntiga, segredo, true);
  }
  finally { antigo.bloquear(); }
  return abrirServico(disco, crypto, segredo, hoje, false);
}
/** Gerador para a prévia temporária em contextos sem randomUUID nativo. Nunca usa aleatoriedade não criptográfica.
 * @param {Crypto} fonte @returns {Pick<Crypto,'randomUUID'>}
 */
function geradorTemporario(fonte) {
  return { randomUUID() {
    if (typeof fonte.randomUUID === 'function') return fonte.randomUUID();
    const bytes = fonte.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const h = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return /** @type {ReturnType<Crypto['randomUUID']>} */ (`${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`);
  } };
}
/** Exporta a cópia anterior autenticada sem abrir ou modificar o envelope atual.
 * A senha do arquivo é independente da credencial automática. @param {Disco} disco @param {Crypto} crypto @param {()=>string} hoje @param {string} senhaAntiga @param {string} senhaArquivo
 */
async function resgatarLocal(disco,crypto,hoje,senhaAntiga,senhaArquivo) {
  const segredo=senhaAntiga||await disco.lerCredencialLocal();
  if(!segredo) throw Error('CREDENCIAL_INDISPONIVEL');
  return resgatarAnterior(disco,crypto,segredo,hoje,senhaArquivo);
}
/** Abre um cofre existente com senha explícita, sem criar ou alterar registros.
 * @param {Disco} disco @param {Crypto} crypto @param {()=>string} hoje @param {string} senha
 */
async function abrirProtegido(disco,crypto,hoje,senha){
  return abrirServico(disco,crypto,senha,hoje,false);
}
/** Rotaciona a chave de acesso automático para uma senha escolhida. A operação
 * CAS remove a credencial automática e o histórico antigo atomicamente.
 * @param {Disco} disco @param {Awaited<ReturnType<typeof abrirServico>>} servico @param {string} senhaNova
 */
async function protegerLocal(disco,servico,senhaNova){
  const segredo=await disco.lerCredencialLocal();
  if(!segredo)throw Error('CREDENCIAL_INDISPONIVEL');
  await servico.trocarSenha(segredo,senhaNova,false);
}
module.exports = { abrirLocal, migrarLocal, geradorTemporario, resgatarLocal, abrirProtegido, protegerLocal };
