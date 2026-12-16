// @ts-check
'use strict';
const {exigirElemento}=require('../dom.cjs');
const {confirmarAcao}=require('../dialogos.cjs');
const {criarCadastro}=require('../../avaliados/cadastro.cjs');
const {geradorTemporario}=require('../../avaliados/acesso-local.cjs');
const {salvarArquivo,abrirArquivo,LIMITE_ARQUIVO}=require('../../avaliados/arquivo-trabalho.cjs');
const {senhaValida}=require('../../seguranca/envelope.cjs');
/** @typedef {ReturnType<typeof criarCadastro>} Cadastro */
/** Controla arquivo cifrado, sua URL temporária e a conferência da cópia.
 * O coordenador mantém a sessão e a fila de escrita; este componente não abre outro cofre.
 * @param {Document} doc
 * @param {{memoria:Cadastro|null,geracao:number,trabalhoSujo:boolean,ultimaConferencia:string,
 * arquivoSuportado:boolean,trabalho:HTMLDetailsElement,hoje:()=>string,
 * podeGerenciarArquivo:()=>boolean,operar:(fn:()=>Promise<void>)=>Promise<void>,
 * mudou:()=>void,fechar:()=>void,fecharPerfil:()=>void,renderSessao:()=>void}} contexto
 */
function criarArquivoTrabalho(doc,contexto){
  const {arquivoSuportado,trabalho,hoje,podeGerenciarArquivo,operar,mudou,fechar,fecharPerfil,renderSessao}=contexto;
  const el=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLElement);
  const bot=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLButtonElement);
  const inp=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLInputElement);
  let urlTrabalho='';
  /** Exibe somente o estado confirmado; preparar download não comprova gravação. */
  function estadoTrabalho(){el('trabalho-estado').textContent=!arquivoSuportado?'Este navegador não oferece criptografia necessária. Abra o HTML no navegador completo ou use a PWA.':contexto.trabalhoSujo?'Há alterações na memória ainda não confirmadas em arquivo. Salve uma cópia antes de fechar.':'Nenhuma alteração pendente desde a última abertura ou gravação direta confirmada.';}
  function limparArquivoPreparado(){if(urlTrabalho)URL.revokeObjectURL(urlTrabalho);urlTrabalho='';el('trabalho-download').replaceChildren();el('trabalho-download').hidden=true;}
  /** A escolha do destino deve ocorrer durante o toque, antes de cifrar assincronamente. */
  bot('trabalho-salvar').addEventListener('click',()=>{void operar(async()=>{
    if(!contexto.memoria||!arquivoSuportado)return;
    if(!podeGerenciarArquivo()){el('trabalho-estado').textContent='Conclua a avaliação ou salve o rascunho e volte ao perfil antes de exportar.';return;}
    const senhaArquivo=inp('trabalho-senha').value;
    if(!senhaValida(senhaArquivo)){el('trabalho-estado').textContent='Informe uma senha válida com pelo menos 12 caracteres.';return;}
    const ciclo=contexto.geracao, base=contexto.memoria.snapshot();
    const nomeArquivo='EvoluForce-trabalho-'+hoje()+'.json';
    /** @type {{createWritable:()=>Promise<{write:(v:Blob)=>Promise<void>,close:()=>Promise<void>,abort:()=>Promise<void> }>,getFile:()=>Promise<File>}|null} */ let destino=null;
    const escolher=/** @type {Window & {showSaveFilePicker?:(opcoes:unknown)=>Promise<NonNullable<typeof destino>>}} */(window).showSaveFilePicker;
    if(typeof escolher==='function'){
      try{destino=await escolher.call(window,{suggestedName:nomeArquivo,types:[{description:'Arquivo de trabalho EvoluForce',accept:{'application/json':['.json']}}]});}
      catch(e){if(e instanceof DOMException&&e.name==='AbortError'){el('trabalho-estado').textContent='Escolha cancelada. Nenhum arquivo foi gravado.';return;}}
    }
    const texto=await salvarArquivo(crypto,hoje,base,senhaArquivo);
    if(ciclo!==contexto.geracao||!contexto.memoria)throw Error('COFRE_BLOQUEADO');
    const blob=new Blob([texto],{type:'application/json'});limparArquivoPreparado();
    if(destino){
      try{const escritor=await destino.createWritable();try{await escritor.write(blob);await escritor.close();}catch(e){try{await escritor.abort();}catch{}throw e;}
        if(await (await destino.getFile()).text()!==texto)throw Error('ARQUIVO_NAO_CONFIRMADO');
        if(ciclo!==contexto.geracao||!contexto.memoria)return;
        // Uma cópia de uma revisão anterior não confirma o estado atual.
        if(!podeGerenciarArquivo()||JSON.stringify(base)!==JSON.stringify(contexto.memoria.snapshot())){el('trabalho-estado').textContent='A cópia foi gravada, mas a base mudou. Salve novamente antes de fechar.';return;}
        contexto.trabalhoSujo=false;contexto.ultimaConferencia=new Date().toLocaleString('pt-BR');mudou();inp('trabalho-senha').value='';el('trabalho-estado').textContent='Arquivo cifrado gravado e conferido. Abra este arquivo na próxima versão.';return;
      }catch{el('trabalho-estado').textContent='Não foi possível confirmar a gravação direta. Use o download abaixo.';}
    }
    // Download é uma segunda ação explícita, compatível com Android e webviews que bloqueiam o seletor.
    urlTrabalho=URL.createObjectURL(blob);const link=doc.createElement('a');link.href=urlTrabalho;link.download=nomeArquivo;link.className='botao';link.textContent='Baixar arquivo de trabalho (.json)';el('trabalho-download').append(link);el('trabalho-download').hidden=false;
    inp('trabalho-senha').value='';el('trabalho-estado').textContent='Arquivo cifrado preparado. Toque em Baixar e confirme que ele aparece em Downloads ou na pasta escolhida. Não feche antes de conferir.';
  });});
  bot('trabalho-ver-senha').onclick=()=>{const campo=inp('trabalho-senha');campo.type=campo.type==='password'?'text':'password';bot('trabalho-ver-senha').textContent=campo.type==='password'?'Mostrar senha':'Ocultar senha';bot('trabalho-ver-senha').setAttribute('aria-pressed',String(campo.type==='text'));};
  bot('trabalho-abrir').addEventListener('click',()=>{void operar(async()=>{
    if(!contexto.memoria||!arquivoSuportado)return;
    if(!podeGerenciarArquivo()){el('trabalho-estado').textContent='Conclua a avaliação ou salve o rascunho e volte ao perfil antes de abrir outra base.';return;}
    const arquivo=inp('trabalho-arquivo').files?.[0],senhaArquivo=inp('trabalho-senha').value,ciclo=contexto.geracao;
    if(!arquivo||arquivo.size>LIMITE_ARQUIVO||!senhaValida(senhaArquivo)){el('trabalho-estado').textContent='Selecione o arquivo cifrado e informe sua senha.';return;}
    let estado;try{estado=await abrirArquivo(crypto,hoje,await arquivo.text(),senhaArquivo);}catch{el('trabalho-estado').textContent='Não foi possível autenticar o arquivo. Confira a senha e o arquivo; a base aberta permanece intacta.';return;}
    if(ciclo!==contexto.geracao||!contexto.memoria)throw Error('COFRE_BLOQUEADO');
    // Não mesclar nem substituir silenciosamente outra base, mesmo da mesma linhagem.
    if(contexto.trabalhoSujo||contexto.memoria.snapshot().fundacao.revisao>0||contexto.memoria.listarEquipamentos(true).length||contexto.memoria.snapshot().sessoes?.length){
      if(!await confirmarAcao(doc,'Abrir este arquivo substitui a base em memória, não os arquivos no dispositivo. Salve a base atual antes se precisar preservá-la.','Substituir base aberta'))return;
    }
    if(ciclo!==contexto.geracao||!contexto.memoria||!podeGerenciarArquivo())return;
    const novo=criarCadastro(geradorTemporario(crypto),hoje,estado);
    contexto.memoria=novo;contexto.trabalhoSujo=false;contexto.ultimaConferencia=new Date().toLocaleString('pt-BR');limparArquivoPreparado();inp('trabalho-senha').value='';inp('trabalho-arquivo').value='';fechar();fecharPerfil();renderSessao();el('trabalho-estado').textContent='Arquivo autenticado e aberto. Cadastros, avaliações e revisões foram preservados.';
  });});
  /** Confirma que uma cópia baixada contém exatamente o estado atual, sem importar ou sobrescrever. */
  bot('trabalho-verificar').onclick=()=>{void operar(async()=>{
    if(!contexto.memoria||!arquivoSuportado||!podeGerenciarArquivo())return;
    const arquivo=inp('trabalho-arquivo').files?.[0],segredo=inp('trabalho-senha').value,ciclo=contexto.geracao;
    if(!arquivo||arquivo.size>LIMITE_ARQUIVO||!senhaValida(segredo)){el('trabalho-estado').textContent='Selecione o arquivo que baixou e informe a senha para verificar.';return;}
    try{
      const estado=await abrirArquivo(crypto,hoje,await arquivo.text(),segredo);
      if(ciclo!==contexto.geracao||!contexto.memoria)return;
      if(JSON.stringify(estado)!==JSON.stringify(contexto.memoria.snapshot())){el('trabalho-estado').textContent='O arquivo é autêntico, mas não corresponde à base atual. Salve uma nova cópia.';return;}
      contexto.trabalhoSujo=false;contexto.ultimaConferencia=new Date().toLocaleString('pt-BR');mudou();inp('trabalho-senha').value='';el('trabalho-estado').textContent='Arquivo autenticado e conferido: contém a base atual. Pode fechar o HTML.';
    }catch{el('trabalho-estado').textContent='Não foi possível verificar. Confira o arquivo e a senha. Nenhum dado foi alterado.';}
  });};
  bot('trabalho-atalho').onclick=()=>{trabalho.open=true;trabalho.scrollIntoView({block:'start'});inp('trabalho-senha').focus();};
  exigirElemento(doc,'inicio-arquivo-trabalho',HTMLElement).onclick=()=>{trabalho.open=true;};
  return Object.freeze({estadoTrabalho,limparArquivoPreparado});
}
module.exports={criarArquivoTrabalho};
