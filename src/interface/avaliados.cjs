// @ts-check
'use strict';
const {el,paginado,card,botao,vazio,formulario,avisar,campo,seletor,mensagem}=require('./componentes.cjs');
const {estadoApp,hoje,profissional}=require('./contexto.cjs');

const {ir,area,renderizar}=require('./shell.cjs');

const {cadastro}=require('../avaliados/cadastro.cjs');

const {superadas}=require('../longitudinal/motor.cjs');
const {idadeEm}=require('../nucleo/contratos.cjs');

const {editarSessao}=require('./coleta.cjs');
const {baixar}=require('./arquivos.cjs');
const {gerarPdf,linhasRelatorio}=require('../relatorios/pdf.cjs');

/** Listagem com pesquisa local e acesso ao perfil. */
function avaliados(){
  const lista=el('div',{class:'pilha'}),pessoas=estadoApp.repositorio.listar('avaliado');
  /** @param {string} termo */
  function filtrar(termo){const encontrados=pessoas.filter(p=>p.dados.nome.toLocaleLowerCase('pt-BR').includes(termo.toLocaleLowerCase('pt-BR'))).sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR'));lista.replaceChildren(encontrados.length?paginado(encontrados,p=>card(p.dados.nome,el('p',{class:'muted'},p.dados.arquivado?'Arquivado':p.dados.nascimento),botao('Abrir perfil',()=>{estadoApp.pessoaId=p.id;ir('perfil');})),30,'grade'):vazio('Nenhum avaliado encontrado.'));}
  const busca=el('input',{placeholder:'Buscar pelo nome',type:'search',oninput:(/** @type {Event} */ e)=>filtrar(/** @type {HTMLInputElement} */(e.target).value)});filtrar('');
  return el('div',{class:'pilha'},el('div',{class:'linha'},botao('Cadastrar avaliado',()=>editarPessoa(null),'primario')),el('label',{class:'campo'},'Buscar avaliado',busca),lista);
}

/** Criação e edição de pessoa, preservando UUID e revisão.
 * @param {any} registro */
function editarPessoa(registro){
  const d=registro?.dados||{};
  area('Cadastro do avaliado',formulario(async v=>{const id=registro?.id||estadoApp.repositorio.gerarId();await estadoApp.repositorio.salvar([{id,tipo:'avaliado',rev:registro?.rev||0,dados:cadastro({...v,arquivado:d.arquivado})}]);estadoApp.pessoaId=id;ir('perfil');avisar('Cadastro salvo.');},'Salvar cadastro',campo('nome','Nome',d.nome||'','text',true),campo('nascimento','Nascimento',d.nascimento||'','date',true),seletor('categoria','Categoria normativa',d.categoria||'nao-informada',[['nao-informada','Não informada'],['feminina','Feminina'],['masculina','Masculina']]),campo('observacoes','Informações complementares',d.observacoes||'','textarea')));
}

/** Histórico individual vinculado exclusivamente ao UUID. */
function perfil(){
  const p=estadoApp.repositorio.obter(estadoApp.pessoaId);if(!p)return vazio('Avaliado não encontrado.');
  const sessoes=estadoApp.repositorio.listar('sessao').filter(s=>s.dados.avaliadoId===p.id).sort((a,b)=>b.dados.data.localeCompare(a.dados.data)),anteriores=superadas(sessoes);
  return el('div',{class:'pilha'},card(p.dados.nome,el('p',{class:'muted'},p.dados.nascimento+' · '+idadeEm(p.dados.nascimento,hoje())+' anos'),el('p',{},p.dados.observacoes||'Sem informações complementares.'),el('div',{class:'linha'},botao('Editar cadastro',()=>editarPessoa(p)),botao('Gerar relatórios PDF',()=>ir('relatorios')),botao(p.dados.arquivado?'Reativar':'Arquivar',async()=>{try{await estadoApp.repositorio.salvar([{...p,dados:{...p.dados,arquivado:!p.dados.arquivado}}]);renderizar();}catch(e){avisar(mensagem(e),true);}}),!p.dados.arquivado&&botao('Nova avaliação',()=>editarSessao(null),'primario'),p.dados.arquivado&&!sessoes.length&&botao('Excluir cadastro',async()=>{if(!confirm('Excluir cadastro arquivado sem avaliações? O identificador será reservado.'))return;try{await estadoApp.repositorio.salvar([{id:p.id,tipo:'avaliado',rev:p.rev,dados:null,excluido:true}]);estadoApp.pessoaId=null;ir('avaliados');avisar('Cadastro excluído; identidade reservada.');}catch(e){avisar(mensagem(e),true);}},'perigo'))),
    card('Histórico de avaliações',sessoes.length?paginado(sessoes,s=>el('div',{class:'linha'},el('strong',{},s.dados.data),el('span',{class:'tag'},s.dados.modelo+' · '+(anteriores.has(s.id)?'Superada':s.dados.estado)),botao(s.dados.estado==='rascunho'?'Retomar':'Visualizar',()=>editarSessao(s.id)),s.dados.estado==='concluida'&&botao('PDF',()=>baixar(gerarPdf(linhasRelatorio(p,s,false,profissional())),'application/pdf','avaliacao.pdf'))),20):vazio('Nenhuma avaliação registrada.')));
}
module.exports={avaliados,editarPessoa,perfil};
