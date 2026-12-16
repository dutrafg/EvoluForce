// @ts-check
'use strict';
/** Organiza verificações por responsabilidade sem remover casos antigos.
 * O grupo Geral acolhe contratos transversais cujo nome não aponta uma área.
 * @param {string} id @param {string} nome
 */
function dominio(id,nome){
  const texto=(id+' '+nome).toLocaleLowerCase('pt-BR');
  if(/pdf|relat[oó]rio|fonte|gr[aá]fico/.test(texto))return 'Relatórios';
  if(/pwa|offline|worker|instala|atualiza/.test(texto))return 'Aplicativo';
  if(/navega|rota|menu|perfil|visual|interface|foco|teclado|acessib/.test(texto))return 'Interface';
  if(/cofre|cript|senha|backup|resgate|recupera|seguran|credencial/.test(texto))return 'Segurança';
  if(/armazen|banco|persist|migra|snapshot|transa|revis[aã]o|integridade|segment/.test(texto))return 'Armazenamento';
  if(/equipamento|verifica[cç][aã]o|calibra/.test(texto))return 'Biblioteca';
  if(/sess[aã]o|rascunho|cadastro|avaliado/.test(texto))return 'Avaliados e avaliações';
  if(/for[cç]a|muscular|sft|cooper|bioimped|antropometr|adipometr|f[ií]sic|simetria|funcional/.test(texto))return 'Avaliação científica';
  if(/estat[ií]stic|evolu[cç][aã]o|compara|tend[eê]ncia|longitudinal/.test(texto))return 'Análises';
  return 'Núcleo e contratos';
}
/** @param {Array<{id:string,nome:string,status:string}>} resultados */
function agrupar(resultados){
  /** @type {Record<string,{total:number,pass:number,fail:number,blocked:number,ids:string[]}>} */ const grupos={};
  for(const r of resultados){const nome=dominio(r.id,r.nome),grupo=grupos[nome]??{total:0,pass:0,fail:0,blocked:0,ids:[]};grupo.total++;grupo.ids.push(r.id);if(r.status==='PASS')grupo.pass++;else if(r.status==='BLOCKED')grupo.blocked++;else grupo.fail++;grupos[nome]=grupo;}
  return grupos;
}
module.exports={dominio,agrupar};
