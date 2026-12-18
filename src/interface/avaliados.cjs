// @ts-check
'use strict';
const {el,paginado,card,botao,vazio,formulario,avisar,campo,seletor,mensagem,selo}=require('./componentes.cjs');
const {estadoApp,hoje,profissional,profissionalPdf}=require('./contexto.cjs');

const {ir,area,renderizar}=require('./shell.cjs');

const {cadastro}=require('../avaliados/cadastro.cjs');

const {superadas}=require('../longitudinal/motor.cjs');
const {idadeEm}=require('../nucleo/contratos.cjs');

const {editarSessao}=require('./coleta.cjs');
const {baixar}=require('./arquivos.cjs');
const {gerarPdf,linhasRelatorio}=require('../relatorios/pdf.cjs');
const {dadosDoAvaliado}=require('../privacidade/exportacao.cjs');
const backup=require('../backup/arquivo.cjs');

/** Listagem com pesquisa local e acesso ao perfil. */
function avaliados(){
  const lista=el('div',{class:'pilha'}),pessoas=estadoApp.repositorio.listar('avaliado'),sessoes=estadoApp.repositorio.listar('sessao');
  const ultimas=new Map(),rascunhos=new Set();
  for(const s of sessoes){if(s.dados.estado==='rascunho')rascunhos.add(s.dados.avaliadoId);if(s.dados.estado==='concluida'&&s.dados.data>(ultimas.get(s.dados.avaliadoId)||''))ultimas.set(s.dados.avaliadoId,s.dados.data);}
  const busca=el('input',{placeholder:'Buscar pelo nome',type:'search'}),filtro=seletor('filtro-cadastro','Exibir','todos',[['todos','Todos'],['ativos','Ativos'],['arquivados','Arquivados'],['rascunhos','Com rascunho']]),ordem=seletor('ordem-cadastro','Ordenar por','nome',[['nome','Nome'],['recente','Última avaliação']]);
  /** Filtra registros por UUID e estado; ordena sem alterar a coleção original. */
  function filtrar(){
    const termo=busca.value.trim().toLocaleLowerCase('pt-BR'),tipo=filtro.querySelector('select')?.value,ordenar=ordem.querySelector('select')?.value;
    const encontrados=pessoas.filter(p=>p.dados.nome.toLocaleLowerCase('pt-BR').includes(termo)&&(tipo==='todos'||(tipo==='ativos'&&!p.dados.arquivado)||(tipo==='arquivados'&&p.dados.arquivado)||(tipo==='rascunhos'&&rascunhos.has(p.id)))).sort((a,b)=>(ordenar==='recente'?String(ultimas.get(b.id)||'').localeCompare(String(ultimas.get(a.id)||'')):0)||a.dados.nome.localeCompare(b.dados.nome,'pt-BR')||a.id.localeCompare(b.id));
    lista.replaceChildren(encontrados.length?paginado(encontrados,p=>card(p.dados.nome,el('div',{class:'linha'},vazio(p.dados.nascimento),selo(p.dados.arquivado?'arquivado':'ativo')),ultimas.has(p.id)?vazio('Última avaliação: '+ultimas.get(p.id)):null,botao('Abrir perfil',()=>{estadoApp.pessoaId=p.id;ir('perfil');})),30,'grade'):vazio('Nenhum avaliado encontrado.'));
  }
  busca.addEventListener('input',filtrar);filtro.addEventListener('change',filtrar);ordem.addEventListener('change',filtrar);filtrar();
  return el('div',{class:'pilha'},el('div',{class:'linha'},botao('Cadastrar avaliado',()=>editarPessoa(null),'primario')),card('Localizar cadastro',el('label',{class:'campo'},'Buscar avaliado',busca),el('div',{class:'formgrade'},filtro,ordem)),lista);
}

/** Criação e edição de pessoa, preservando UUID e revisão.
 * @param {any} registro */
function editarPessoa(registro){
  const d=registro?.dados||{};
  area('Cadastro do avaliado',formulario(async v=>{const id=registro?.id||estadoApp.repositorio.gerarId();await estadoApp.repositorio.salvar([{id,tipo:'avaliado',rev:registro?.rev||0,dados:cadastro({...v,arquivado:d.arquivado})}]);estadoApp.pessoaId=id;ir('perfil');avisar('Cadastro salvo.');},'Salvar cadastro',campo('nome','Nome',d.nome||'','text',true),campo('nascimento','Nascimento',d.nascimento||'','date',true),seletor('categoria','Sexo para referência normativa',d.categoria||'nao-informada',[['nao-informada','Não informada'],['feminina','Feminina'],['masculina','Masculina']]),campo('observacoes','Informações complementares',d.observacoes||'','textarea')));
}

/** Histórico individual vinculado exclusivamente ao UUID. */
function perfil(){
  const p=estadoApp.repositorio.obter(estadoApp.pessoaId);if(!p)return vazio('Avaliado não encontrado.');
  const sessoes=estadoApp.repositorio.listar('sessao').filter(s=>s.dados.avaliadoId===p.id).sort((a,b)=>b.dados.data.localeCompare(a.dados.data)),anteriores=superadas(sessoes);
  const conteudo=el('div',{class:'pilha'},card(p.dados.nome,el('p',{class:'muted'},p.dados.nascimento+' · '+idadeEm(p.dados.nascimento,hoje())+' anos'),el('p',{},p.dados.observacoes||'Sem informações complementares.'),el('div',{class:'linha'},botao('Editar cadastro',()=>editarPessoa(p)),botao('Gerar relatórios PDF',()=>ir('relatorios')),!p.dados.arquivado&&botao('Nova avaliação',()=>editarSessao(null)),el('details',{class:'acoes-perfil'},el('summary',{},'Gerenciar cadastro'),botao(p.dados.arquivado?'Reativar':'Arquivar',async()=>{try{await estadoApp.repositorio.salvar([{...p,dados:{...p.dados,arquivado:!p.dados.arquivado}}]);renderizar();}catch(e){avisar(mensagem(e),true);}}),p.dados.arquivado&&!sessoes.length&&botao('Excluir cadastro',async()=>{if(!confirm('Excluir cadastro arquivado sem avaliações? O identificador será reservado.'))return;try{await estadoApp.repositorio.salvar([{id:p.id,tipo:'avaliado',rev:p.rev,dados:null,excluido:true}]);estadoApp.pessoaId=null;ir('avaliados');avisar('Cadastro excluído; identidade reservada.');}catch(e){avisar(mensagem(e),true);}},'perigo')))),
    card('Histórico de avaliações',sessoes.length?paginado(sessoes,s=>el('div',{class:'linha'},el('strong',{},s.dados.data),el('span',{class:'tag'},s.dados.modelo),selo(anteriores.has(s.id)?'superada':s.dados.estado),botao(s.dados.estado==='rascunho'?'Retomar':'Visualizar',()=>editarSessao(s.id)),s.dados.estado==='concluida'&&botao('PDF',()=>baixar(gerarPdf(linhasRelatorio(p,s,false,profissional()),undefined,profissionalPdf()),'application/pdf','avaliacao.pdf'))),20):vazio('Nenhuma avaliação registrada.')));
  const exportacao=formulario(async d=>{
    const dados=dadosDoAvaliado(estadoApp.repositorio.exportar(),p.id);
    if(!confirm('Exportar somente este avaliado, seu histórico e equipamentos relacionados em arquivo cifrado?'))return;
    const conteudo=await backup.exportar(dados,d.senha);
    await baixar(conteudo,'application/json','evoluforce-backup-avaliado-'+p.id.slice(-8)+'.json');
  },'Exportar dados do avaliado',campo('senha','Senha exclusiva da exportação','','password',true));
  conteudo.append(card('Privacidade',el('details',{},el('summary',{},'Cópia individual cifrada'),vazio('Inclui cadastro, histórico e instrumentos vinculados; não inclui outros avaliados. Notas livres devem conter somente informações pertinentes. Guarde o arquivo e a senha separadamente.'),exportacao,vazio('Arquivar não exclui o histórico. Solicitações de eliminação precisam de análise de retenção e tratamento de cópias externas.'))));
  const pessoas=estadoApp.repositorio.listar('avaliado').sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR')||a.id.localeCompare(b.id));
  const painel=card('Alternar avaliado',paginado(pessoas,q=>{const b=botao(q.dados.nome+' · '+q.dados.nascimento,()=>{estadoApp.pessoaId=q.id;ir('perfil');},'perfil-seletor');if(q.id===p.id)b.setAttribute('aria-current','true');return b;},12));
  painel.classList.add('perfil-lateral');
  return el('div',{class:'perfil-layout'},painel,conteudo);
}
module.exports={avaliados,editarPessoa,perfil};
