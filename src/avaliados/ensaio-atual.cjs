// @ts-check
'use strict';
const {abrirBanco,criarPersistenciaCadastro,removerBancoEnsaio}=require('./persistencia.cjs');
const {abrirLocal}=require('./acesso-local.cjs');
/** Exercita o serviço atual em banco exclusivo e descartável, incluindo backup portátil e reabertura.
 * Não lê nem modifica a origem de dados do usuário. @param {Crypto} crypto @param {IDBFactory} fabrica
 */
async function ensaiarCadastroAtual(crypto,fabrica){
  const id=crypto.randomUUID(),hoje=()=> '2026-12-15';
  const perfil={nome:'Homônimo sintético',nascimento:'1990-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
  /** @type {IDBDatabase|null} */ let banco=null;
  /** @type {Awaited<ReturnType<typeof abrirLocal>>|null} */ let servico=null;
  try{
    banco=await abrirBanco(fabrica,id);
    servico=await abrirLocal(criarPersistenciaCadastro(banco),crypto,hoje);
    const a=/** @type {import('./cadastro.cjs').Avaliado} */(await servico.alterar(c=>c.incluir(perfil)));
    const b=/** @type {import('./cadastro.cjs').Avaliado} */(await servico.alterar(c=>c.incluir(perfil)));
    const campos={peso:'80',gordura:'25',equipamentoBia:'Balança fictícia',etapas:'001000000000'};
    const r=/** @type {import('../sessoes/contrato.cjs').Sessao} */(await servico.alterar(c=>c.salvarSessao(a.id,a.revisao,hoje(),campos,'rascunho')));
    await servico.alterar(c=>c.salvarSessao(a.id,a.revisao,hoje(),campos,'concluida',r));
    const senha=crypto.randomUUID();const arquivo=await servico.exportarPortatil(senha);
    servico.bloquear();banco.close();banco=await abrirBanco(fabrica,id);
    servico=await abrirLocal(criarPersistenciaCadastro(banco),crypto,hoje);
    await servico.importar(arquivo,senha);
    return servico.listarSessoes(a.id).length===1&&servico.listarSessoes(b.id).length===0&&servico.listarAvaliacoes(a.id).length===1&&servico.listarAvaliacoes(b.id).length===0;
  }finally{servico?.bloquear();banco?.close();await removerBancoEnsaio(fabrica,id);}
}
module.exports={ensaiarCadastroAtual};
