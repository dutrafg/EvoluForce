// @ts-check
'use strict';
const {exigir,objetoDados}=require('../nucleo/contratos.cjs');
const {COR_RELATORIO}=require('./identidade-visual.cjs');
/** Valida perfil do relatório, aceitando registros legados com apenas profissional.
 * Campos opcionais não são inventados em backups antigos e continuam cifrados.
 * @param {unknown} dados */
function validarProfissional(dados){
  exigir(objetoDados(dados),'REGISTRO','Preferências inválidas.');
  const limites={profissional:160,cref:40,estabelecimento:120,contato:120};
  exigir(typeof dados.profissional==='string','REGISTRO','Nome profissional inválido.');
  for(const [k,v] of Object.entries(dados)){const max=limites[/** @type {keyof typeof limites} */(k)];exigir(Object.hasOwn(limites,k)&&typeof v==='string'&&v.length<=max,'REGISTRO','Campo profissional inválido.');}
  return dados;
}
/** Transforma configuração local em dados de cabeçalho para o motor HOM35.
 * @param {any} dados */
function perfilPdf(dados){return {nome:typeof dados?.profissional==='string'?dados.profissional:'',cref:dados?.cref||'',estabelecimento:dados?.estabelecimento||'EVOLUFORCE',contato:dados?.contato||'',cor:COR_RELATORIO,logo:''};}
module.exports={validarProfissional,perfilPdf};
