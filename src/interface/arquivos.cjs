// @ts-check
'use strict';
const {vincular}=require('./ciclo.cjs');
const {el,botao,avisar,mensagem,vazio,formulario,campo}=require('./componentes.cjs');

const {root,destinoExterno,estadoApp,hoje,demonstracao}=require('./contexto.cjs');

const backup=require('../backup/arquivo.cjs');

/** Oferece download manual e persistente até sair da tela; libera URLs ao navegar.
 * @param {Blob} blob @param {string} nome */
function downloadLocal(blob,nome){
  limparDownloads();
  const url=URL.createObjectURL(blob),a=el('a',{href:url,download:nome,class:'botao'},'Baixar arquivo');
  const painel=el('div',{class:'linha','data-arquivo-temporario':true},a,blob.type==='application/pdf'?el('a',{href:url,target:'_blank',rel:'noopener noreferrer',class:'botao'},'Abrir PDF'):null,botao('Fechar opções de arquivo',()=>{painel.remove();URL.revokeObjectURL(url);}));
  if(blob.type==='application/pdf'&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'){
    const arquivo=new File([blob],nome,{type:'application/pdf'});
    try{if(navigator.canShare({files:[arquivo]}))painel.append(botao('Compartilhar PDF',async()=>{try{await navigator.share({files:[arquivo]});}catch{avisar('Compartilhamento cancelado ou indisponível. Use Baixar arquivo.');}}));}catch{}
  }
  const status=document.getElementById('status');if(status){status.after(painel);}
  // Mantém a ação manual disponível mesmo quando o navegador bloqueia o clique automático.
  const observador=new MutationObserver(()=>{if(!painel.isConnected){URL.revokeObjectURL(url);observador.disconnect();}});
  if(status){observador.observe(root,{childList:true,subtree:true});vincular(painel,()=>{observador.disconnect();URL.revokeObjectURL(url);});}
  a.click();if(!status)setTimeout(()=>URL.revokeObjectURL(url),30000);
}

// Geração invalida operações cujo relatório foi trocado durante uma gravação externa.
let geracaoArquivo=0;
/** Elimina links temporários de arquivos ao trocar relatório ou iniciar nova exportação. */
function limparDownloads(){geracaoArquivo++;root.querySelectorAll('[data-arquivo-temporario]').forEach(n=>n.remove());const status=document.getElementById('status');if(status?.dataset.avisoArquivo){status.hidden=true;delete status.dataset.avisoArquivo;}}
/** Marca avisos de exportação para que sejam removidos ao trocar a seleção.
 * @param {string} texto @param {boolean} [erro] */
function avisarArquivo(texto,erro=false){avisar(texto,erro);const status=document.getElementById('status');if(status)status.dataset.avisoArquivo='true';}

/** Salva na pasta escolhida ou inicia download normal quando nenhuma pasta foi selecionada.
 * @param {BlobPart} dados @param {string} tipo @param {string} nome */
async function baixar(dados,tipo,nome){
  limparDownloads();const blob=new Blob([dados],{type:tipo}),origem=document.getElementById('status'),geracao=geracaoArquivo;
  const atual=()=>origem?.isConnected&&geracao===geracaoArquivo;
  const categoria=tipo==='application/pdf'?'pdf':/^evoluforce-(backup|snapshot)-?/.test(nome)?'backup':null;
  estadoApp.exportando++;
  try{
    const nomeFinal=demonstracao?'DEMO-'+nome:nome;
    const salvo=categoria?await destinoExterno.salvar(categoria,blob,nomeFinal):null;
    if(salvo){if(/^evoluforce-backup-/.test(nome))estadoApp.ultimaCopiaExterna=new Date().toISOString();if(atual())avisarArquivo('Arquivo salvo na pasta '+salvo.pasta+': '+salvo.arquivo);return true;}
    if(!atual())return false;
    downloadLocal(blob,nomeFinal);avisarArquivo('Arquivo preparado. Confira o download ou toque em Baixar arquivo.');return true;
  }catch(e){require('../nucleo/eventos.cjs').registrarEvento('BACKUP_FALHOU');if(atual())avisarArquivo('Não foi possível gravar na pasta selecionada: '+mensagem(e)+'. Escolha outra pasta ou use o download normal.',true);return false;}finally{estadoApp.exportando--;}
}

/** Copia o cofre cifrado após conclusão, apenas se ativado na sessão pelo usuário.
 * Falha externa nunca invalida a avaliação já confirmada no armazenamento local. */
async function copiaExternaAposAvaliacao(){
  if(!estadoApp.senhaCopiaExterna||!destinoExterno.nome('backup'))return;
  const senha=estadoApp.senhaCopiaExterna,origem=document.getElementById('status');estadoApp.exportando++;
  try{
    const conteudo=await backup.exportar(estadoApp.repositorio.exportar(),senha);
    if(estadoApp.senhaCopiaExterna!==senha||!destinoExterno.nome('backup'))return;
    const salvo=await destinoExterno.salvar('backup',new Blob([conteudo],{type:'application/json'}),(demonstracao?'DEMO-':'')+'evoluforce-backup-avaliacao-'+hoje()+'.json');
    if(salvo){estadoApp.ultimaCopiaExterna=new Date().toISOString();if(origem?.isConnected)avisar('Avaliação concluída e salva. Cópia externa cifrada confirmada: '+salvo.arquivo);}
  }catch(e){require('../nucleo/eventos.cjs').registrarEvento('BACKUP_FALHOU');if(origem?.isConnected)avisar('Avaliação concluída e salva localmente. A cópia externa falhou: '+mensagem(e)+'. Exporte o backup manualmente.',true);}finally{estadoApp.exportando--;}
}

/** Exibe as pastas da sessão e ações explícitas de concessão ou remoção de acesso. */
function painelPastas(){
  const painel=el('div',{class:'pilha'}),estado=el('p',{role:'status',class:'muted'}),auto=el('p',{role:'status',class:'muted'});
  /** Atualiza rótulos sem presumir acesso permanente. */
  function atualizar(){estado.textContent='PDF: '+(destinoExterno.nome('pdf')||'Downloads')+' · Backup: '+(destinoExterno.nome('backup')||'Downloads');auto.textContent=estadoApp.senhaCopiaExterna?'Cópia externa automática ativa nesta sessão.':'Cópia externa automática desativada.';}
  for(const categoria of /** @type {const} */(['pdf','backup'])){
    const rotulo=categoria==='pdf'?'PDF das avaliações':'backups criptografados';
    painel.append(el('div',{class:'linha'},botao('Escolher pasta — '+rotulo,async()=>{try{await destinoExterno.escolher(categoria);atualizar();avisar('Pasta da sessão selecionada.');}catch(e){avisar(mensagem(e),true);}}),botao('Usar Downloads — '+rotulo,()=>{if(estadoApp.exportando){avisar('Aguarde a exportação em curso.');return;}destinoExterno.esquecer(categoria);if(categoria==='backup')estadoApp.senhaCopiaExterna=null;atualizar();})));
  }
  atualizar();
  if(!destinoExterno.disponivel())painel.prepend(vazio('Seleção direta de pasta não disponível neste navegador. Use Downloads e mova os arquivos pelo gerenciador de arquivos.'));
  painel.append(estado,auto,vazio('A pasta é escolhida novamente após reiniciar a sessão. PDFs não são criptografados; backups incluem as avaliações e são cifrados.'),
    formulario(async d=>{if(!destinoExterno.nome('backup'))throw Error('Escolha uma pasta para backups primeiro.');if(String(d.senha).length<12)throw Error('Informe uma senha com pelo menos 12 caracteres.');estadoApp.senhaCopiaExterna=String(d.senha);const input=painel.querySelector('input[name=senha]');if(input instanceof HTMLInputElement)input.value='';atualizar();avisar('Cópia automática ativada até reiniciar ou fechar o aplicativo.');},'Ativar cópia após concluir avaliação',campo('senha','Senha da cópia automática','','password',true)),botao('Desativar cópia automática',()=>{estadoApp.senhaCopiaExterna=null;atualizar();}),vazio('Opcional: gera um backup completo e criptografado a cada conclusão. A senha permanece apenas na memória desta sessão.'));
  return painel;
}
module.exports={downloadLocal,limparDownloads,baixar,copiaExternaAposAvaliacao,painelPastas};
