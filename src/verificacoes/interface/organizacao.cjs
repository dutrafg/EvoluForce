// @ts-check
'use strict';
const {CONSULTAS,expandirConsultas,definirPerfilVisivel,definirOpcoesAbertas}=require('../../interface/layout.cjs');
const {filtrarTurma,contarNomes,paginar}=require('../../interface/avaliados/lista.cjs');
const {criarCadastro}=require('../../avaliados/cadastro.cjs');
const entrada=require('../../avaliados/ensaio/index.cjs');
const legado=require('../../avaliados/acesso-incremental-ensaio.cjs');
const distribuicao=require('../../nucleo/distribuicao.cjs');
const {NOME}=require('../../avaliados/persistencia.cjs');
const {normalizarModo}=require('../../interface/aparencia.cjs');
const {prioridadeInicio,posicaoRascunho}=require('../../interface/dashboard-ui.cjs');
const {preset,revisarEtapas}=require('../../sessoes/revisao.cjs');
const {compararListas,periodoValido}=require('../../longitudinal/consulta.cjs');
/** @type {[string,string,()=>boolean][]} */
module.exports=[
 ['OTIM03','Interface filtra turmas sem alterar a lista e distingue homônimos',()=>{
   // Registros sintéticos: apenas o contrato da lista, sem acesso ao cofre.
   const itens=/** @type {ReturnType<ReturnType<typeof criarCadastro>['listar']>} */(/** @type {unknown} */([
     {perfil:{nome:'Pessoa A',turma:'Um'}},{perfil:{nome:'Pessoa A',turma:'Dois'}},{perfil:{nome:'Pessoa B',turma:'Um'}}
   ]));
   const filtrados=filtrarTurma(itens,'Um');
   return itens.length===3&&filtrados.length===2&&contarNomes(itens).get('Pessoa A')===2&&contarNomes(filtrados).get('Pessoa A')===1;
 }],
 ['OTIM04','CSS e navegação compartilham o breakpoint compacto',()=>expandirConsultas('@media --ef-compacto { a{} }')==='@media '+CONSULTAS.compacto+' { a{} }'],
 ['OTIM05','Entrada de ensaio mantém compatibilidade e isolamento',()=>entrada.abrirEnsaioInterface===legado.abrirEnsaioInterface&&entrada.ID_ENSAIO_INTERFACE===legado.ID_ENSAIO_INTERFACE],
 ['OTIM06','Interface sincroniza visibilidade do perfil sem seletor relacional',()=>{
   const painel={hidden:true},raiz={dataset:{perfilAberto:'false'}};
   definirPerfilVisivel(painel,raiz,true);const abriu=!painel.hidden&&raiz.dataset.perfilAberto==='true';
   definirPerfilVisivel(painel,raiz,false);return abriu&&painel.hidden&&raiz.dataset.perfilAberto==='false';
 }],
 ['OTIM07','Interface sincroniza expansão das ações da avaliação',()=>{
   const acoes={dataset:{opcoesAbertas:'false'}};definirOpcoesAbertas(acoes,true);
   const abriu=acoes.dataset.opcoesAbertas==='true';definirOpcoesAbertas(acoes,false);
   return abriu&&acoes.dataset.opcoesAbertas==='false';
 }],
 ['OTIM08','Paginação recalcula a última página após remoção ou filtro',()=>{
   const cheia=paginar(51,1),reduzida=paginar(50,1),vazia=paginar(0,2);
   return cheia.paginas===2&&cheia.inicio===50&&reduzida.indice===0&&vazia.paginas===1&&vazia.indice===0;
 }],
 ['OTIM09','Canal de distribuição usa banco próprio e piloto restrito à inspeção',()=>Object.isFrozen(distribuicao)&&NOME===distribuicao.bancoCadastro&&
   (distribuicao.canal==='inspecao'?distribuicao.piloto&&NOME==='evoluforce-f05-cadastro-ensaio-v1':!distribuicao.piloto&&NOME==='evoluforce-candidato-cadastro-v1')],
 ['OTIM10','Modo de apresentação é restrito às preferências visuais válidas',()=>normalizarModo('avancado')==='avancado'&&normalizarModo('desconhecido')==='essencial'&&normalizarModo(null)==='essencial'],
 ['OTIM11','Início prioriza rascunho e proteção sem inventar etapa ou cópia',()=>prioridadeInicio(false,true,true,2,3)==='acesso'&&prioridadeInicio(true,true,true,2,3)==='retomar'&&prioridadeInicio(true,false,true,2,3)==='protecao'&&prioridadeInicio(true,false,false,2,3)==='reavaliar'&&prioridadeInicio(true,false,true,0,0)==='cadastro'&&posicaoRascunho({etapas:'000110111110',etapaRascunho:'6'}).posicao===3]
,
 ['OTIM12','Preset preserva medidas e revisão informa pendências sem confundir ausência com zero',()=>{
   const usadas=Array(12).fill(false);usadas[8]=true;
   const m=preset('000110111110',usadas,[5,6,8,9,10,11,12],false);
   return m==='000110001000'&&revisarEtapas([0,5,10,14],usadas,[{etapa:5,texto:'Pendente'}],true,false).map(x=>x.estado).join(',')==='registrada,pendencia,registrada';
 }],
 ['OTIM13','Comparativo separa origem incompatível e ausência sem inventar diferenças',()=>{
   const a={chave:'A',nome:'Peso',grupo:'Composição corporal',unidade:'kg',origem:'balança A',comparavel:true,valor:75};
   const b={...a,chave:'B',origem:'balança B',valor:72};
   return compararListas([a],[b]).every(x=>x.situacao==='incompativel'&&!x.resultado)&&!periodoValido('2026-12-02','2026-12-01');
 }]
];
