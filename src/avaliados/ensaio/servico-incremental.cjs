// @ts-check
'use strict';
const {criarCadastro}=require('../cadastro.cjs');
const {unirCadastros}=require('../estado.cjs');
const {salvarArquivo,abrirArquivo}=require('../arquivo-trabalho.cjs');

/** Serviço de domínio apoiado em linhas cifradas, ainda isolado da seleção do
 * armazenamento ativo. Mantém as consultas e o CAS sem publicar edições locais
 * antes da confirmação da transação.
 * @param {ReturnType<import('../../armazenamento/ensaio/incremental-transacao.cjs').criarRepositorioIncremental>} repositorio
 * @param {Crypto} crypto @param {string} senha @param {()=>string} hoje @param {boolean} criar
 */
async function abrirServicoIncremental(repositorio,crypto,senha,hoje,criar){
  const encontrado=await repositorio.abrir(senha);
  if(criar===!!encontrado)throw Error(criar?'COFRE_EXISTENTE':'COFRE_INEXISTENTE');
  let revisao=encontrado?.revisao??null,cabecalho=encontrado?.cabecalho;
  let cadastro=criarCadastro(crypto,hoje,encontrado?.estado);
  const linhagem=cadastro.snapshot().fundacao.linhagem;
  /** A revisão numérica sozinha não identifica um cofre substituído. */
  /** @param {Awaited<ReturnType<typeof repositorio.abrir>>} novo */
  function conferir(novo){if(!novo||JSON.stringify(novo.cabecalho)!==JSON.stringify(cabecalho))throw Error('CONFLITO_REVISAO');return novo;}
  if(criar){const publicado=await repositorio.publicar(cadastro.snapshot(),senha,null);revisao=publicado.revisao;cabecalho=publicado.cabecalho;}
  let bloqueado=false,ocupado=false;
  function bloquear(){bloqueado=true;senha='';cadastro=criarCadastro(crypto,hoje);cabecalho=undefined;}
  function exigir(){if(bloqueado)throw Error('COFRE_BLOQUEADO');}
  /** Serializa operações da sessão sem depender de eventos da interface. @template T @param {()=>Promise<T>} trabalho @param {boolean} [encerrar] */
  async function executar(trabalho,encerrar=false){exigir();if(ocupado)throw Error('COFRE_INDISPONIVEL');ocupado=true;try{const resultado=await trabalho();if(!encerrar)exigir();return resultado;}finally{ocupado=false;}}
  /** @param {import('../estado.cjs').EstadoCadastro} estado */
  async function salvar(estado){
    exigir();
    const publicado=await repositorio.publicar(estado,senha,revisao,false,()=>{},cabecalho);
    exigir();revisao=publicado.revisao;cabecalho=publicado.cabecalho;cadastro=criarCadastro(crypto,hoje,estado);
  }
  return Object.freeze({
    bloquear,
    /** @param {(c:ReturnType<typeof criarCadastro>)=>unknown} fn */
    alterar(fn){return executar(async()=>{const copia=criarCadastro(crypto,hoje,cadastro.snapshot()),resultado=fn(copia);await salvar(copia.snapshot());return resultado;});},
    listar(busca='',arquivados=false){return bloqueado?[]:cadastro.listar(busca,arquivados);},
    /** @param {string} id */ consultar(id){return bloqueado?null:cadastro.consultar(id);},
    /** @param {string} id */ listarAvaliacoes(id){return bloqueado?[]:cadastro.listarAvaliacoes(id);},
    /** @param {string} id */ listarSessoes(id){return bloqueado?[]:cadastro.listarSessoes(id);},
    listarEquipamentos(historico=false){return bloqueado?[]:cadastro.listarEquipamentos(historico);},
    preferenciasRelatorio(){return bloqueado?null:cadastro.preferenciasRelatorio();},
    resumo(){return cadastro.resumo();},
    // Não há quota física comprovada: nunca reutilizar o limite do envelope legado.
    capacidade(){return null;},
    historicoLocal(){return this.historicoCifrado();},
    descartarAnterior(){return this.descartarHistorico();},
    atualizar(){return executar(async()=>{const novo=await repositorio.abrir(senha).catch(()=>{bloquear();throw Error('COFRE_CHAVE_ALTERADA');});if(!novo){bloquear();throw Error('COFRE_INEXISTENTE');}if(novo.estado.fundacao.linhagem!==linhagem||novo.revisao<(revisao??0)||novo.cabecalho.cofre!==cabecalho?.cofre||novo.cabecalho.sal!==cabecalho?.sal||novo.revisao===revisao&&JSON.stringify(novo.cabecalho)!==JSON.stringify(cabecalho)){bloquear();throw Error('COFRE_CHAVE_ALTERADA');}exigir();cadastro=criarCadastro(crypto,hoje,novo.estado);revisao=novo.revisao;cabecalho=novo.cabecalho;});},
    /** Backup portátil preserva o formato anterior sem expor o conteúdo aberto.
     * @param {string} senhaArquivo @param {boolean} [anterior] @param {number} [indice] */
    exportarPortatil(senhaArquivo,anterior=false,indice=0){return executar(async()=>{const novo=conferir(await repositorio.abrir(senha));const estado=anterior?await repositorio.abrirAnterior(senha,novo.cabecalho,indice):novo.estado;const arquivo=await salvarArquivo(crypto,hoje,estado,senhaArquivo);conferir(await repositorio.abrir(senha));return arquivo;});},
    /** Lista cópias cifradas autenticadas, mantendo o conteúdo fora da interface. */
    historicoCifrado(){return executar(async()=>{conferir(await repositorio.abrir(senha));const copias=await repositorio.historico(senha);conferir(await repositorio.abrir(senha));return copias.map(c=>c.cabecalho.revisao);});},
    /** Descarta cópias antigas somente após conferir a geração atual e a senha. */
    descartarHistorico(){return executar(async()=>{const novo=conferir(await repositorio.abrir(senha));await repositorio.descartarHistorico(senha,novo.cabecalho);});},
    /** Concilia identidades autenticadas antes de publicar em CAS. @param {string} texto @param {string} senhaArquivo */
    importar(texto,senhaArquivo){return executar(async()=>{const importado=await abrirArquivo(crypto,hoje,texto,senhaArquivo);await salvar(unirCadastros(cadastro.snapshot(),importado,hoje()));});},
    /** Recriptografa em CAS e encerra esta sessão; a abertura seguinte exige a chave nova. @param {string} senhaAtual @param {string} senhaNova */
    trocarSenha(senhaAtual,senhaNova){return executar(async()=>{if(senhaAtual!==senha)throw Error('SENHA_INCORRETA');await repositorio.rotacionar(senhaAtual,senhaNova,revisao??0,cabecalho);bloquear();},true);},
  });
}
module.exports={abrirServicoIncremental};
