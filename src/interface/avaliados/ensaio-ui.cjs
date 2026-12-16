// @ts-check
'use strict';
const {exigirElemento}=require('../dom.cjs');
const {confirmarAcao}=require('../dialogos.cjs');
const {abrirEnsaioInterface}=require('../../avaliados/ensaio/index.cjs');
const {senhaValida}=require('../../seguranca/envelope.cjs');
const {LIMITE_ARQUIVO}=require('../../avaliados/arquivo-trabalho.cjs');
/** Aciona o piloto isolado; delega a troca atômica de sessão ao coordenador.
 * @param {Document} doc @param {{seguro:boolean,ativo:()=>boolean,ocupado:()=>boolean,geracao:()=>number,
 * podeGerenciarArquivo:()=>boolean,editorAberto:()=>boolean,trabalhoSujo:()=>boolean,hoje:()=>string,
 * operar:(fn:()=>Promise<void>)=>Promise<void>,selecionar:(novo:Awaited<ReturnType<typeof abrirEnsaioInterface>>)=>void,
 * encerrarSessao:()=>void,abrirCadastroLocal:()=>void,renderSessao:()=>void,informar:(s:string)=>void}} contexto
 */
function criarEnsaio(doc,contexto){
  const {seguro,ativo,ocupado,geracao,podeGerenciarArquivo,editorAberto,trabalhoSujo,hoje,operar,selecionar,encerrarSessao,abrirCadastroLocal,renderSessao,informar}=contexto;
  const el=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLElement);
  const bot=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLButtonElement);
  const inp=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLInputElement);
  /** Seleção explícita, sem copiar ou apagar o cadastro legado. Só troca a sessão
   * depois da confirmação da nova base. A senha nunca é persistida na interface.
   * @param {'criar'|'abrir'|'migrar'} modo */
  function iniciarEnsaio(modo){void operar(async()=>{
    if(!seguro||ativo()||!podeGerenciarArquivo()||editorAberto()||trabalhoSujo())throw Error('COFRE_INDISPONIVEL');
    const segredo=inp('ensaio-senha').value,senhaOrigem=inp('ensaio-origem').value,arquivo=inp('ensaio-arquivo').files?.[0],ciclo=geracao();
    for(const id of ['ensaio-senha','ensaio-origem','ensaio-arquivo'])inp(id).value='';
    const msg=el('ensaio-status');msg.textContent='';
    if(!senhaValida(segredo)){msg.textContent='Informe uma senha válida de pelo menos 12 caracteres.';return;}
    if(modo==='migrar'&&(!arquivo||arquivo.size>LIMITE_ARQUIVO||!senhaValida(senhaOrigem))){msg.textContent='Selecione o backup fictício e informe sua senha.';return;}
    if(!await confirmarAcao(doc,'Abrir o ensaio isolado? Use somente dados fictícios. O cadastro original não será copiado nem modificado.','Abrir ensaio')||ciclo!==geracao()||!podeGerenciarArquivo())return;
    msg.textContent='Autenticando armazenamento de ensaio…';
    try{
      const origem=modo==='migrar'&&arquivo?{texto:await arquivo.text(),senha:senhaOrigem}:undefined;
      if(ciclo!==geracao()||!podeGerenciarArquivo()||editorAberto()||trabalhoSujo())throw Error('COFRE_BLOQUEADO');
      const novo=await abrirEnsaioInterface(indexedDB,crypto,hoje,segredo,modo,origem);
      if(ciclo!==geracao()||!podeGerenciarArquivo()||editorAberto()){novo.servico.bloquear();novo.banco.close();msg.textContent='Sessão não selecionada. O ensaio pode ser reaberto com a senha.';return;}
      selecionar(novo);
      el('legado').hidden=true;bot('tentar').hidden=true;renderSessao();msg.textContent='Ensaio incremental aberto. Cadastros e avaliações serão gravados somente nesta base isolada.';informar(msg.textContent);
    }catch(e){msg.textContent='Não foi possível abrir o ensaio. Confira senha, existência da base e arquivo. A sessão original não foi substituída.';throw e;}
  });}
  for(const [id,modo] of /** @type {const} */([['ensaio-criar','criar'],['ensaio-abrir','abrir'],['ensaio-migrar','migrar']]))bot(id).onclick=()=>iniciarEnsaio(modo);
  function sairEnsaio(){if(ocupado()||!ativo()||!podeGerenciarArquivo()||editorAberto())return;encerrarSessao();el('ensaio-status').textContent='Ensaio encerrado. Os dados fictícios cifrados permanecem disponíveis para reabertura.';abrirCadastroLocal();}
  bot('ensaio-sair').onclick=sairEnsaio;
  return {sairEnsaio};
}
module.exports={criarEnsaio};
