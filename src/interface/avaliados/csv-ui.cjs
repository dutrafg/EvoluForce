// @ts-check
'use strict';
const {exigirElemento}=require('../dom.cjs');
const {confirmarAcao}=require('../dialogos.cjs');
const {csvAvaliados,csvResultados}=require('../../relatorios/csv.cjs');
const {prepararImportacao,LIMITE_CSV}=require('../../relatorios/csv-importacao.cjs');
const {linhas}=require('../../longitudinal/motor.cjs');
const {baixarLocal}=require('../download-local.cjs');
const {filtrarTurma}=require('./lista.cjs');
/** @typedef {ReturnType<import('../../avaliados/cadastro.cjs').criarCadastro>} Cadastro */
/** @typedef {Awaited<ReturnType<import('../../avaliados/servico.cjs').abrirServico>>|Awaited<ReturnType<import('../../avaliados/servico-incremental.cjs').abrirServicoIncremental>>} Servico */
/** @typedef {import('../../avaliados/cadastro.cjs').Avaliado} Avaliado */
/** Liga CSV à sessão existente, com prévia, confirmação e limpeza ao trocar a base.
 * @param {Document} doc @param {{base:()=>Cadastro|Servico|null,hoje:()=>string,
 * podeGerenciarArquivo:()=>boolean,operar:(fn:()=>Promise<void>)=>Promise<void>,
 * alterar:(fn:(c:Cadastro)=>unknown)=>Promise<unknown>,renderizar:()=>void,mudou:()=>void,informar:(s:string)=>void,
 * busca:HTMLInputElement,filtro:HTMLSelectElement,turmaFiltro:HTMLSelectElement}} contexto
 */
function criarCsv(doc,contexto){
  const {base,hoje,podeGerenciarArquivo,operar,alterar,renderizar,mudou,informar,busca,filtro,turmaFiltro}=contexto;
  const el=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLElement);
  const bot=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLButtonElement);
  const inp=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLInputElement);
  let urlCsv='';
  function limparCsv(){if(urlCsv)URL.revokeObjectURL(urlCsv);urlCsv='';el('csv-download').replaceChildren();el('csv-download').hidden=true;}
  // Importação exclusivamente de novos cadastros: prévia e confirmação antes de uma única transação.
  bot('csv-importar').onclick=()=>void operar(async()=>{
    const c=base(), entrada=inp('csv-entrada'), arquivo=entrada.files?.[0];entrada.value='';
    if(!c||!arquivo||arquivo.size>LIMITE_CSV||!podeGerenciarArquivo())throw Error('CSV_INDISPONIVEL');
    const lote=prepararImportacao(new TextDecoder('utf-8',{fatal:true}).decode(await arquivo.arrayBuffer()),hoje());
    const amostra=lote.slice(0,5).map(p=>p.nome+' · '+(p.nascimento||'Sem nascimento')+' · '+(p.turma||'Sem turma')).join('\n');
    if(!await confirmarAcao(doc,'Importar '+lote.length+' novos cadastros? Nomes iguais não serão mesclados. Prévia (até 5):\n'+amostra,'Importar lote',false))return;
    if(c!==(base())||!podeGerenciarArquivo())throw Error('CSV_INDISPONIVEL');
    await alterar(base=>base.incluirLote(lote));renderizar();mudou();informar(lote.length+' cadastros importados em lote.');
  });
  bot('csv-resultados').onclick=()=>void operar(async()=>{
    const c=base();if(!c||!await confirmarAcao(doc,'Exportar resultados numéricos vigentes da lista filtrada? O CSV não é cifrado.','Exportar resultados'))return;
    if(c!==(base()))return;
    const registros=filtrarTurma(c.listar(busca.value,filtro.value==='arquivados'),turmaFiltro.value);
    const texto=csvResultados(registros.map(r=>({id:r.id,turma:r.perfil.turma||'',linhas:linhas(r.id,c.listarSessoes(r.id),c.listarAvaliacoes(r.id),'','',r.perfil.nascimento)})));
    baixarLocal(doc,new Blob([texto],{type:'text/csv;charset=utf-8'}),'EvoluForce-resultados.csv');
  });
  bot('csv').onclick=()=>void operar(async()=>{const c=base();if(!c||!await confirmarAcao(doc,'Exportar a lista filtrada em CSV sem criptografia? Use apenas dados fictícios neste ambiente.','Preparar CSV'))return;if(c!==(base()))return;limparCsv();const registros=filtrarTurma(c.listar(busca.value,filtro.value==='arquivados'),turmaFiltro.value);urlCsv=URL.createObjectURL(new Blob([csvAvaliados(registros)],{type:'text/csv;charset=utf-8'}));const link=doc.createElement('a');link.href=urlCsv;link.download='EvoluForce-lista.csv';link.className='botao';link.textContent='Baixar CSV';el('csv-download').append(link);el('csv-download').hidden=false;});
  return Object.freeze({limparCsv});
}
module.exports={criarCsv};
