// @ts-check
'use strict';
const {exigirElemento}=require('../dom.cjs');
const {confirmarAcao}=require('../dialogos.cjs');
const {abrirArquivo,LIMITE_ARQUIVO}=require('../../avaliados/arquivo-trabalho.cjs');
const {POLITICA}=require('../../seguranca/envelope.cjs');
/** @typedef {import('../../avaliados/cadastro.cjs').Avaliado} Avaliado */
/** @typedef {ReturnType<import('../../avaliados/cadastro.cjs').criarCadastro>} Cadastro */
/** @typedef {Awaited<ReturnType<import('../../avaliados/servico.cjs').abrirServico>>|Awaited<ReturnType<import('../../avaliados/ensaio/servico-incremental.cjs').abrirServicoIncremental>>} Servico */
/** Gerencia cópias cifradas; não seleciona ou mantém uma sessão própria.
 * O resgate é delegado ao coordenador, que possui o acesso ao banco.
 * @param {Document} doc @param {{base:()=>Servico|null,geracao:()=>number,seguro:boolean,hoje:()=>string,resgatar:(segredo:string,senhaArquivo:string)=>Promise<string>,
 * operar:(fn:()=>Promise<void>)=>Promise<void>,informar:(s:string)=>void,fechar:()=>void,fecharPerfil:()=>void,renderizar:()=>void,
 * botao:(s:string,fn:()=>void)=>HTMLButtonElement}} contexto
 */
function criarBackup(doc,contexto){
  const {base,geracao,seguro,hoje,resgatar,operar,informar,fechar,fecharPerfil,renderizar,botao}=contexto;
  const el=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLElement);
  const bot=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLButtonElement);
  const inp=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLInputElement);
  const senha=inp('senha');let urlBackup='';
  /** Prepara o link manual sem confirmar que o arquivo foi gravado. @param {string} texto @param {string} arquivo */
  function baixarBackup(texto, arquivo) {
    limparBackup();urlBackup=URL.createObjectURL(new Blob([texto],{type:'application/json'}));
    const painel=el(arquivo.includes('RESGATE')?'resgate-download':'backup-download');
    const link=doc.createElement('a');link.href=urlBackup;link.download=arquivo;link.className='botao';link.textContent='Baixar arquivo cifrado';painel.append(link);painel.hidden=false;
    try{link.click();}catch{/* Link manual permanece disponível. */}
  }
  /** Libera a URL somente ao substituir o arquivo ou encerrar a sessão. */
  function limparBackup(){if(urlBackup)URL.revokeObjectURL(urlBackup);urlBackup='';for(const id of ['backup-download','resgate-download']){el(id).replaceChildren();el(id).hidden=true;}}
  /** Exporta envelope autenticado, sem conteúdo aberto no arquivo. @param {boolean} anterior */
  function exportar(anterior,indice=0) { void operar(async()=>{
    const servico=base();if(!servico) return;
    const ciclo=geracao(), segredo=inp('senha-exportar').value; inp('senha-exportar').value=''; const texto=await servico.exportarPortatil(segredo,anterior,indice);
    if(ciclo!==geracao()) throw new Error('COFRE_BLOQUEADO');
    baixarBackup(texto, anterior?'EVOLUFORCE-CADASTRO-ANTERIOR.json':'EVOLUFORCE-CADASTRO-BACKUP.json');
    informar('Backup cifrado preparado. Use Baixar arquivo cifrado e confirme a cópia pelo verificador.');
  }); }
  bot('resgatar').addEventListener('click', () => { void operar(async () => {
    if (!seguro) return;
    const ciclo=geracao(), segredo=senha.value, senhaArquivo=inp('senha-resgate').value; senha.value=''; inp('senha-resgate').value='';
    const texto=await resgatar(segredo,senhaArquivo);
    if(ciclo!==geracao())throw Error('COFRE_BLOQUEADO');
    baixarBackup(texto,'EVOLUFORCE-CADASTRO-RESGATE.json');
    informar('Cópia anterior autenticada e preparada para download. O armazenamento local não foi modificado.');
  }); });
  bot('listar-historico').onclick=()=>{void operar(async()=>{
    const servico=base();if(!servico)return;
    const versoes=await servico.historicoLocal();if(base()!==servico)throw Error('COFRE_BLOQUEADO');const lista=exigirElemento(doc,'av-versao-anterior',HTMLSelectElement);
    lista.replaceChildren();
    versoes.forEach((v,i)=>lista.append(new Option('Revisão '+v,String(i))));
    if(!versoes.length)informar('Nenhuma versão histórica disponível.');
  });};
  bot('exportar-historico').onclick=()=>exportar(true,Number(exigirElemento(doc,'av-versao-anterior',HTMLSelectElement).value));
  bot('exportar').addEventListener('click',()=>exportar(false)); bot('anterior').addEventListener('click',()=>exportar(true));
  bot('verificar-backup').onclick=()=>{void operar(async()=>{const servico=base();if(!servico)return;const arquivo=inp('arquivo').files?.[0],segredo=inp('senha-backup').value;inp('senha-backup').value='';if(!arquivo||arquivo.size>LIMITE_ARQUIVO)throw Error('BACKUP_INVALIDO');await abrirArquivo(crypto,hoje,await arquivo.text(),segredo);if(base()!==servico)throw Error('COFRE_BLOQUEADO');informar('Arquivo autenticado e estruturalmente válido. Nenhum dado foi importado. A atualidade da cópia não foi comprovada.');});};
  bot('importar').addEventListener('click',()=>{ void operar(async()=>{ const servico=base();if(!servico) return; const arquivo=inp('arquivo').files?.[0], segredo=inp('senha-backup').value; inp('senha-backup').value=''; inp('arquivo').value=''; if(!arquivo || arquivo.size>Math.ceil((POLITICA.limiteBytes+16)*4/3)+2048) throw new Error('BACKUP_INVALIDO'); if(!await confirmarAcao(doc,'Validar e importar o arquivo sem sobrescrever identidades existentes?','Importar backup')) return; const texto=await arquivo.text();if(base()!==servico)throw Error('COFRE_BLOQUEADO');await servico.importar(texto,segredo);if(base()!==servico)throw Error('COFRE_BLOQUEADO'); fechar(); fecharPerfil(); renderizar(); informar('Backup autenticado e importado.'); }); });
  bot('descartar-anterior').addEventListener('click', () => { void operar(async () => {
    const servico=base();if (!servico || !await confirmarAcao(doc,'Descartar todas as cópias anteriores locais? A versão atual e os arquivos externos serão preservados.','Descartar histórico')) return;
    if(base()!==servico)throw Error('COFRE_BLOQUEADO');await servico.descartarAnterior();if(base()!==servico)throw Error('COFRE_BLOQUEADO'); informar('Histórico local descartado. A versão atual foi preservada.');
  }); });
  for(const id of ['senha-exportar','senha-backup','senha-resgate']){const campo=inp(id),alternar=botao('Mostrar senha',()=>{const mostrar=campo.type==='password';campo.type=mostrar?'text':'password';alternar.textContent=mostrar?'Ocultar senha':'Mostrar senha';alternar.setAttribute('aria-pressed',String(mostrar));});alternar.setAttribute('aria-pressed','false');campo.parentElement?.after(alternar);campo.addEventListener('blur',()=>{if(campo.value===''){campo.type='password';alternar.textContent='Mostrar senha';alternar.setAttribute('aria-pressed','false');}});}
  return {limparBackup};
}
module.exports={criarBackup};
