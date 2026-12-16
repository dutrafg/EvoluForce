// @ts-check
'use strict';
const {abrirSessao}=require('../../avaliados/cofre.cjs');
const {envelopesIguais}=require('../../seguranca/envelope.cjs');

/** Copia o cofre legado para uma geração incremental vazia. A origem permanece
 * íntegra; qualquer mudança simultânea impede considerar a cópia concluída.
 * A escolha do cofre ativo pertence a uma etapa posterior de integração.
 * @param {{ler:()=>Promise<import('../../seguranca/envelope.cjs').Envelope|null>}} origem
 * @param {{abrir:(senha:string)=>Promise<unknown>,publicar:(estado:unknown,senha:string,esperado:null)=>Promise<{revisao:number,cabecalho:import('./incremental-transacao.cjs').Geracao['cabecalho']}>,descartarCopia?:(revisao:number,senha:string,cabecalho:import('./incremental-transacao.cjs').Geracao['cabecalho'])=>Promise<void>}} destino
 * @param {Crypto} crypto @param {()=>string} hoje @param {string} senha
 */
async function copiarCofreLegado(origem,destino,crypto,hoje,senha){
  const envelope=await origem.ler();
  if(!envelope)throw Error('COFRE_INEXISTENTE');
  if(await destino.abrir(senha))throw Error('DESTINO_NAO_VAZIO');
  const sessao=await abrirSessao(crypto,senha,hoje,envelope);
  try{
    const estado=await sessao.abrir(envelope);
    if(!envelopesIguais(envelope,await origem.ler()))throw Error('CONFLITO_REVISAO');
    const resultado=await destino.publicar(estado,senha,null);
    let origemConfirmada=false;
    try{origemConfirmada=envelopesIguais(envelope,await origem.ler());}catch{/* Falha de leitura não confirma a origem; exige reversão. */}
    if(!origemConfirmada){
      // A geração recém-copiada é apenas candidata; descarta-a se ainda for a
      // mesma revisão. Uma escrita concorrente impede a reversão e exige análise.
      if(!destino.descartarCopia)throw Error('RECUPERACAO_PENDENTE');
      try{await destino.descartarCopia(resultado.revisao,senha,resultado.cabecalho);}catch{throw Error('RECUPERACAO_PENDENTE');}
      throw Error('ORIGEM_ALTERADA_DURANTE_COPIA');
    }
    return resultado;
  }finally{sessao.bloquear();}
}
module.exports={copiarCofreLegado};
