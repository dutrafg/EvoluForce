// @ts-check
'use strict';
const {criarCadastro}=require('../../avaliados/cadastro.cjs');
const {salvarArquivo,abrirArquivo}=require('../../avaliados/arquivo-trabalho.cjs');
const {abrirEnsaioRepositorio}=require('../../avaliados/ensaio/acesso-incremental-ensaio.cjs');
const {abrirBancoIncremental,removerBancoIncremental,adaptarBanco,criarRepositorioIncremental}=require('./incremental-transacao.cjs');

/** Exercita o mesmo contrato de sessão da interface, num banco aleatório e
 * descartável. Nunca toca no banco original nem no ensaio persistente da UI.
 * @param {Crypto} crypto @param {IDBFactory} fabrica @param {()=>string} hoje
 */
async function ensaiarIncremental(crypto,fabrica,hoje){
  const id=crypto.randomUUID();let banco,servico;
  const senha='senha sintética para diagnóstico 12345';
  const senhaArquivo='senha sintética para arquivo 67890';
  try{
    const cadastro=criarCadastro(crypto,hoje);
    const ficha={nome:'Pessoa fictícia',nascimento:'2000-02-29',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
    const inicial=cadastro.incluir(ficha),estado=cadastro.snapshot();
    const texto=await salvarArquivo(crypto,hoje,estado,senhaArquivo);
    banco=await abrirBancoIncremental(fabrica,id);
    let repo=criarRepositorioIncremental(adaptarBanco(banco),crypto,hoje);
    servico=await abrirEnsaioRepositorio(repo,crypto,hoje,senha,'migrar',{texto,senha:senhaArquivo});
    if(JSON.stringify((await repo.abrir(senha))?.estado)!==JSON.stringify(estado))return false;
    await servico.alterar(c=>c.incluir({...ficha,nome:'Segunda pessoa fictícia'}));
    const anterior=await servico.exportarPortatil(senhaArquivo,true);
    if(JSON.stringify(await abrirArquivo(crypto,hoje,anterior,senhaArquivo))!==JSON.stringify(estado))return false;
    servico.bloquear();banco.close();banco=await abrirBancoIncremental(fabrica,id);
    repo=criarRepositorioIncremental(adaptarBanco(banco),crypto,hoje);
    servico=await abrirEnsaioRepositorio(repo,crypto,hoje,senha,'abrir');
    return servico.listar().length===2&&servico.consultar(inicial.id)?.perfil.nome===ficha.nome;
  }finally{
    servico?.bloquear();banco?.close();
    await removerBancoIncremental(fabrica,id);
  }
}
module.exports={ensaiarIncremental};
