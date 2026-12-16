// @ts-check
'use strict';
const {CONSULTAS,expandirConsultas}=require('../../interface/layout.cjs');
const {filtrarTurma,contarNomes}=require('../../interface/avaliados/lista.cjs');
const {criarCadastro}=require('../../avaliados/cadastro.cjs');
const entrada=require('../../avaliados/ensaio/index.cjs');
const legado=require('../../avaliados/acesso-incremental-ensaio.cjs');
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
 ['OTIM05','Entrada de ensaio mantém compatibilidade e isolamento',()=>entrada.abrirEnsaioInterface===legado.abrirEnsaioInterface&&entrada.ID_ENSAIO_INTERFACE===legado.ID_ENSAIO_INTERFACE]
];
