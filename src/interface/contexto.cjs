
// @ts-check
'use strict';
const {criarDestinoExterno}=require('../armazenamento/arquivos-externos.cjs');
const destinoExterno=criarDestinoExterno();
const root=/** @type {HTMLElement} */(document.getElementById('app'));
if(!root)throw new Error('Elemento principal ausente.');
const inspecao=document.documentElement.dataset.distribuicao==='inspecao';
const demonstracao=inspecao&&document.documentElement.dataset.demonstracao==='sim';
const prefixoPreferencias=demonstracao?'ef2-demo-':inspecao?'ef2-inspecao-':'ef2-';
/** @typedef {Event & {prompt:()=>Promise<void>,userChoice:Promise<{outcome:string}>}} EventoInstalacao */
/** Estado compartilhado da sessão; o repositório é inicializado antes da abertura do cofre. */
const estadoApp={
 repositorio:/** @type {import('../armazenamento/repositorio.cjs').Repositorio} */(/** @type {unknown} */(null)),
 pessoaId:/** @type {string|null} */(null),senhaCopiaExterna:/** @type {string|null} */(null),
 atualizar:/** @type {ServiceWorker|null} */(null),eventoInstalacao:/** @type {EventoInstalacao|null} */(null),
 provisorioPendente:/** @type {{id:string,dados:ReturnType<typeof import('../avaliados/cadastro.cjs').cadastro>}|null} */(null),confirmando:false,
 tela:'inicio',ajustesGrupo:'conta',exportando:0,ultimaCopiaExterna:'',ultimoBackupVerificado:'',cancelarAuditoria:false,auditoriaAtiva:false,executando:false,coletaAlterada:false,atualizacaoSolicitada:false,gravandoColeta:false
};
const notificacoesInstalacao=new EventTarget();
if(!inspecao)window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();estadoApp.eventoInstalacao=/** @type {EventoInstalacao} */(e);notificacoesInstalacao.dispatchEvent(new Event('mudou'));});
if(!inspecao)window.addEventListener('appinstalled',()=>{estadoApp.eventoInstalacao=null;notificacoesInstalacao.dispatchEvent(new Event('mudou'));});
const rotas=[['inicio','Início'],['avaliados','Avaliados'],['resultados','Resultados'],['relatorios','Relatórios'],['ajustes','Ajustes']];

/** Resolve a preferência em um único conjunto de tokens, inclusive mudanças do sistema. */
const esquemaSistema=matchMedia('(prefers-color-scheme: dark)');
function aplicarAparencia(){
  const tema=document.documentElement.dataset.tema;
  document.documentElement.dataset.aparencia=tema==='escuro'||(tema!=='claro'&&esquemaSistema.matches)?'escuro':'claro';
}
esquemaSistema.addEventListener('change',aplicarAparencia);

/** Identifica data civil local para novos rascunhos. */
function hoje(){return require('../nucleo/data-coleta.cjs').hojeCivil();}

/** Retorna configuração profissional cifrada. */
function profissional(){return estadoApp.repositorio.listar('preferencias')[0]?.dados.profissional||'';}
/** Perfil profissional usado no cabeçalho HOM35, sem novos dados do avaliado. */
function profissionalPdf(){return require('../preferencias/profissional.cjs').perfilPdf(estadoApp.repositorio.listar('preferencias')[0]?.dados);}
module.exports={aplicarAparencia,hoje,profissional,profissionalPdf,estadoApp,root,inspecao,demonstracao,prefixoPreferencias,notificacoesInstalacao,destinoExterno,rotas};
