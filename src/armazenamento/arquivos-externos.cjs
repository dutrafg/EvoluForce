// @ts-check
'use strict';
/** @typedef {{name:string,removeEntry?:(nome:string)=>Promise<void>,getFileHandle:(nome:string,opcoes:{create:boolean})=>Promise<{createWritable:()=>Promise<{write:(dados:Blob)=>Promise<void>,close:()=>Promise<void>,abort:()=>Promise<void>}>,getFile:()=>Promise<File>}>}} Pasta */
/** @typedef {'pdf'|'backup'} Categoria */
/** Seleção de diretório somente por gesto explícito. Injeção restrita a testes isolados.
 * @param {()=>(((opcoes:{mode:"readwrite"})=>Promise<Pasta>)|undefined)} [seletorPadrao] */
function criarDestinoExterno(seletorPadrao){
  /** @type {Partial<Record<Categoria,Pasta>>} */ const pastas={};
  const selecoes={pdf:0,backup:0};
  /** @returns {((opcoes:{mode:'readwrite'})=>Promise<Pasta>)|undefined} */
  const seletor=seletorPadrao||(()=>/** @type {Window & {showDirectoryPicker?: (opcoes:{mode:'readwrite'})=>Promise<Pasta>}} */(window).showDirectoryPicker);
  /** @param {Categoria} categoria */
  async function escolher(categoria){
    const selecionar=seletor();if(!selecionar)throw Error('Este navegador não permite escolher pasta. Use o download e mova o arquivo pelo gerenciador.');
    const versao=++selecoes[categoria];
    const pasta=await selecionar.call(typeof window==="undefined"?undefined:window,{mode:'readwrite'});
    if(versao!==selecoes[categoria])throw Error('Seleção de pasta cancelada ou substituída.');
    pastas[categoria]=pasta;return pasta.name;
  }
  /** @param {Categoria} categoria */
  function nome(categoria){return pastas[categoria]?.name||'';}
  /** @param {Categoria} categoria */
  function esquecer(categoria){selecoes[categoria]++;delete pastas[categoria];}
  /** Descarta permissões mantidas na sessão da aplicação ao bloquear o cofre. */
  function limpar(){esquecer('pdf');esquecer('backup');}
  /** Salva em arquivo exclusivo, sem sobrescrever versões; confirma o tamanho após fechar.
   * @param {Categoria} categoria @param {Blob} blob @param {string} original */
  async function salvar(categoria,blob,original){
    const pasta=pastas[categoria];if(!pasta)return null;
    const seguro=original.replace(/[^a-zA-Z0-9_.-]/g,'-'),ponto=seguro.lastIndexOf('.'),nomeArquivo=(ponto<0?seguro:seguro.slice(0,ponto))+'-'+crypto.randomUUID()+(ponto<0?'':seguro.slice(ponto));
    const arquivo=await pasta.getFileHandle(nomeArquivo,{create:true});
    try{
      const escrita=await arquivo.createWritable();
      try{await escrita.write(blob);await escrita.close();}catch(e){try{await escrita.abort();}catch{}throw e;}
      const lido=await arquivo.getFile();
      if(lido.size!==blob.size)throw Error('O tamanho do arquivo salvo não confere.');
      const [esperado,real]=await Promise.all([blob.arrayBuffer(),lido.arrayBuffer()].map(async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',await b))));
      if(!esperado.every((v,i)=>v===real[i]))throw Error('A integridade do arquivo salvo não confere.');
    }catch(e){
      // Remove somente o arquivo recém-criado com UUID exclusivo, quando a API permitir.
      try{await pasta.removeEntry?.(nomeArquivo);}catch{}
      throw e;
    }
    return {pasta:pasta.name,arquivo:nomeArquivo};
  }
  return {escolher,nome,esquecer,limpar,salvar,disponivel:()=>typeof seletor()==='function'};
}
module.exports={criarDestinoExterno};
