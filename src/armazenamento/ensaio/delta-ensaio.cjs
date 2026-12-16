// @ts-check
'use strict';
const {validarCadastro}=require('../../avaliados/estado.cjs');
/** Planeja alterações por entidade sobre snapshots validados, sem gravar nem cifrar.
 * Uma revisão inalterada não basta para provar igualdade: compara todo o registro.
 * A fundação inclui reservas permanentes e deve ser publicada no mesmo commit.
 * Protótipo isolado: não substitui o cofre ativo, nem comprova migração.
 * @param {unknown} anterior @param {unknown} novo @param {string} hoje
 */
function planejarDelta(anterior,novo,hoje){
  const a=validarCadastro(anterior,hoje,true),b=validarCadastro(novo,hoje,true);
  const grupos=/** @type {const} */(['perfis','avaliacoes','equipamentos','sessoes']);
  return {fundacaoAlterada:JSON.stringify(a.fundacao)!==JSON.stringify(b.fundacao),grupos:grupos.map(grupo=>{
    const antes=new Map((a[grupo]||[]).map(x=>[x.id,JSON.stringify(x)]));
    const depois=new Map((b[grupo]||[]).map(x=>[x.id,JSON.stringify(x)]));
    return {grupo,gravar:[...depois].filter(([id,v])=>antes.get(id)!==v).map(([id])=>id),remover:[...antes.keys()].filter(id=>!depois.has(id))};
  })};
}
module.exports={planejarDelta};
