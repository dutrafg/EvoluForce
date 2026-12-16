// @ts-check
'use strict';
const {exigirElemento}=require('../dom.cjs');
const {montarCompleto,montarResumo}=require('../../relatorios/sessao-completa.cjs');
const {gerar}=require('../../relatorios/pdf.cjs');
const {padrao}=require('../../relatorios/preferencias.cjs');
/** @typedef {ReturnType<import('../../avaliados/cadastro.cjs').criarCadastro>} Cadastro */
/** @typedef {Awaited<ReturnType<import('../../avaliados/servico.cjs').abrirServico>>|Awaited<ReturnType<import('../../avaliados/servico-incremental.cjs').abrirServicoIncremental>>} Servico */
/** @typedef {import('../../avaliados/cadastro.cjs').Avaliado} Avaliado */
/** Gerencia somente o relatório e suas URLs; a base é consultada no momento da emissão.
 * @param {Document} doc @param {()=>Cadastro|Servico|null} base
 * @param {(texto:string)=>void} informar @param {(texto:string,acao:()=>void)=>HTMLButtonElement} botao
 */
function criarRelatorioSessao(doc,base,informar,botao){
  const el=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLElement);
  /** Libera o relatório temporário antes de abrir outra ficha ou bloquear o cadastro. */
  let urlRelatorio='';
  function limparRelatorio(){
    if(urlRelatorio){URL.revokeObjectURL(urlRelatorio);urlRelatorio='';}
    el('pdf-acoes').replaceChildren();el('pdf-status').textContent='';el('pdf-pronto').hidden=true;
  }
  /** Prepara o PDF da sessão confirmada e oferece ações explícitas de download.
   * Alguns navegadores bloqueiam downloads após a gravação assíncrona; o link
   * permanece disponível até fechar/trocar o perfil, sem revogação prematura.
   * @param {string} id @param {string} sessaoId
   */
  function pdfSessao(id,sessaoId,resumido=false){
    limparRelatorio();
    const caixa=el('pdf-pronto'),mensagem=el('pdf-status'),acoes=el('pdf-acoes');
    caixa.hidden=false;
    try{
      const c=base();
      if(!c)throw Error('COFRE_INDISPONIVEL');
      const aluno=c.consultar(id);
      const sessoes=c.listarSessoes(id),s=sessoes.find(x=>x.id===sessaoId);
      if(!aluno||!s||s.estado!=='concluida'||sessoes.some(x=>x.auditoria?.anteriorId===s.id))throw Error('RELATORIO_SESSAO_INVALIDA');
      const bytes=gerar((resumido?montarResumo:montarCompleto)(s,aluno,c.listarEquipamentos(true)),c.preferenciasRelatorio()||padrao());
      const arquivo=new Blob([new Uint8Array(bytes)],{type:'application/pdf'});
      const nome=(resumido?'EvoluForce-resumo-':'EvoluForce-avaliacao-')+s.data+'-'+s.id.slice(-6)+'.pdf';
      urlRelatorio=URL.createObjectURL(arquivo);
      const baixar=doc.createElement('a');baixar.href=urlRelatorio;baixar.download=nome;baixar.className='botao';baixar.textContent='Baixar PDF';
      const abrir=doc.createElement('a');abrir.href=urlRelatorio;abrir.target='_blank';abrir.rel='noopener noreferrer';abrir.className='botao secundario';abrir.textContent='Abrir PDF';
      acoes.append(baixar,abrir);
      if(typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&typeof File==='function'){
        const ficheiro=new File([arquivo],nome,{type:'application/pdf'});
        try{if(navigator.canShare({files:[ficheiro]}))acoes.append(botao('Compartilhar PDF',()=>{void navigator.share({files:[ficheiro]}).catch(()=>{mensagem.textContent='Compartilhamento cancelado ou indisponível. Use Baixar PDF.';});}));}catch{/* compartilhamento opcional */}
      }
      acoes.append(botao('Fechar relatório',limparRelatorio));
      mensagem.textContent='Avaliação concluída. PDF preparado: '+nome+' · '+Math.ceil(arquivo.size/1024)+' KiB. Se o download automático não iniciar, toque em Baixar PDF ou Abrir PDF.';
      informar('Relatório disponível no perfil.');
      // O navegador pode recusar a tentativa automática sem lançar exceção.
      try{baixar.click();}catch{/* As ações manuais continuam disponíveis. */}
      baixar.focus();
      return true;
    }catch{
      mensagem.textContent='Não foi possível preparar o PDF. A avaliação concluída permanece no histórico. Tente gerar novamente.';
      acoes.append(botao('Tentar novamente',()=>{pdfSessao(id,sessaoId,resumido);}),botao('Fechar relatório',limparRelatorio));
      informar('Não foi possível preparar o PDF.');return false;
    }
  }
  return Object.freeze({limparRelatorio,pdfSessao});
}
module.exports={criarRelatorioSessao};
