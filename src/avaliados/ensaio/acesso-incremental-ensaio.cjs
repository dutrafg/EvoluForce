// @ts-check
'use strict';
const {abrirBancoIncremental,adaptarBanco,criarRepositorioIncremental}=require('../../armazenamento/ensaio/incremental-transacao.cjs');
const {abrirServicoIncremental}=require('./servico-incremental.cjs');
// Identidade fixa apenas para o ensaio da interface: permite reabrir após recarga.
// Nunca aponta para o banco legado, principal incremental ou diagnóstico aleatório.
const ID_ENSAIO_INTERFACE='12345678-1234-4123-8123-123456789abc';
/** Abre uma sessão de inspeção, sem copiar automaticamente dados de outro cofre.
 * A importação inicial aceita exclusivamente o arquivo cifrado indicado pelo operador.
 * @param {ReturnType<typeof criarRepositorioIncremental>} repo @param {Crypto} crypto @param {()=>string} hoje @param {string} senha @param {'criar'|'abrir'|'migrar'} modo @param {{texto:string,senha:string}} [origem]
 */
async function abrirEnsaioRepositorio(repo,crypto,hoje,senha,modo,origem){
  if(!['criar','abrir','migrar'].includes(modo))throw Error('MODO_INVALIDO');
  if(modo==='migrar'){
    if(!origem)throw Error('BACKUP_INEXISTENTE');
    await repo.migrarArquivo(origem.texto,origem.senha,senha);
  }
  return abrirServicoIncremental(repo,crypto,senha,hoje,modo==='criar');
}
/** O banco só permanece aberto após autenticação e confirmação da sessão.
 * @param {IDBFactory} fabrica @param {Crypto} crypto @param {()=>string} hoje @param {string} senha @param {'criar'|'abrir'|'migrar'} modo @param {{texto:string,senha:string}} [origem]
 */
async function abrirEnsaioInterface(fabrica,crypto,hoje,senha,modo,origem){
  const banco=await abrirBancoIncremental(fabrica,ID_ENSAIO_INTERFACE);
  try{
    const repo=criarRepositorioIncremental(adaptarBanco(banco),crypto,hoje);
    const servico=await abrirEnsaioRepositorio(repo,crypto,hoje,senha,modo,origem);
    return {banco,servico};
  }catch(e){banco.close();throw e;}
}
module.exports={ID_ENSAIO_INTERFACE,abrirEnsaioInterface,abrirEnsaioRepositorio};
