// @ts-check
'use strict';
const {el,paginado,card,botao,vazio,formulario,avisar,campo,seletor,mensagem,selo}=require('./componentes.cjs');
const {estadoApp,hoje,profissional,profissionalPdf}=require('./contexto.cjs');

const {ir,area,renderizar}=require('./shell.cjs');

const {normalizarBusca,dataBr}=require('../nucleo/usabilidade.cjs');
const {cadastro}=require('../avaliados/cadastro.cjs');

const {superadas,sessoesAtivas}=require('../longitudinal/motor.cjs');
const {idadeEm}=require('../nucleo/contratos.cjs');

const {editarSessao}=require('./coleta.cjs');
const {baixar}=require('./arquivos.cjs');
const {gerarPdf,linhasRelatorio}=require('../relatorios/pdf.cjs');
const {dadosDoAvaliado}=require('../privacidade/exportacao.cjs');
const backup=require('../backup/arquivo.cjs');

/** Listagem com pesquisa local e acesso ao perfil. */
function avaliados(){
  const lista=el('div',{class:'pilha'}),pessoas=estadoApp.repositorio.listar('avaliado'),sessoes=estadoApp.repositorio.resumoSessoes();
  const ultimas=new Map(),rascunhos=new Set();
  for(const s of sessoes)if(s.dados.estado==='rascunho')rascunhos.add(s.dados.avaliadoId);
  for(const s of sessoesAtivas(sessoes)){if(s.dados.estado==='concluida'&&s.dados.data>(ultimas.get(s.dados.avaliadoId)||''))ultimas.set(s.dados.avaliadoId,s.dados.data);}
  const busca=el('input',{placeholder:'Buscar pelo nome',type:'search'}),filtro=seletor('filtro-cadastro','Exibir','todos',[['todos','Todos'],['ativos','Ativos'],['arquivados','Arquivados'],['rascunhos','Com rascunho']]),ordem=seletor('ordem-cadastro','Ordenar por','nome',[['nome','Nome'],['recente','Última avaliação']]);
  /** Filtra registros por UUID e estado; ordena sem alterar a coleção original. */
  function filtrar(){
    const termo=normalizarBusca(busca.value),tipo=filtro.querySelector('select')?.value,ordenar=ordem.querySelector('select')?.value;
    const encontrados=pessoas.filter(p=>normalizarBusca(p.dados.nome).includes(termo)&&(tipo==='todos'||(tipo==='ativos'&&!p.dados.arquivado)||(tipo==='arquivados'&&p.dados.arquivado)||(tipo==='rascunhos'&&rascunhos.has(p.id)))).sort((a,b)=>(ordenar==='recente'?String(ultimas.get(b.id)||'').localeCompare(String(ultimas.get(a.id)||'')):0)||a.dados.nome.localeCompare(b.dados.nome,'pt-BR')||a.id.localeCompare(b.id));
    lista.replaceChildren(encontrados.length?paginado(encontrados,p=>card(p.dados.nome,el('div',{class:'linha'},vazio(dataBr(p.dados.nascimento)),selo(p.dados.arquivado?'arquivado':'ativo')),rascunhos.has(p.id)?selo('rascunho'):null,ultimas.has(p.id)?vazio('Última avaliação: '+dataBr(ultimas.get(p.id))):null,botao('Abrir perfil',()=>{estadoApp.pessoaId=p.id;ir('perfil');})),30,'grade'):vazio('Nenhum avaliado encontrado.'));
  }
  busca.addEventListener('input',filtrar);filtro.addEventListener('change',filtrar);ordem.addEventListener('change',filtrar);filtrar();
  return el('div',{class:'pilha'},el('div',{class:'linha'},botao('Cadastrar avaliado',()=>editarPessoa(null),'primario')),card('Localizar cadastro',el('label',{class:'campo'},'Buscar avaliado',busca),el('div',{class:'formgrade'},filtro,ordem)),lista);
}

 /** Seleção pesquisável de pessoa ativa antes de iniciar coleta. Homônimos continuam distintos. */
function selecionarAvaliado(){
  const pessoas=estadoApp.repositorio.listar('avaliado').filter(p=>!p.dados.arquivado).sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR')||a.id.localeCompare(b.id));
  const lista=el('div',{class:'pilha'}),busca=el('input',{type:'search',placeholder:'Nome do avaliado',autocomplete:'off'});
  function atualizar(){const termo=normalizarBusca(busca.value),filtrados=pessoas.filter(p=>normalizarBusca(p.dados.nome).includes(termo));lista.replaceChildren(filtrados.length?paginado(filtrados,p=>el('div',{class:'linha linha-registro'},el('div',{class:'texto-registro'},el('strong',{},p.dados.nome),vazio(dataBr(p.dados.nascimento)+' · '+p.id.slice(-8))),botao('Avaliar',()=>{estadoApp.pessoaId=p.id;editarSessao(null,false,true);},'primario')),15):vazio('Nenhum avaliado ativo encontrado. Cadastre uma pessoa para continuar.'));}
  busca.addEventListener('input',atualizar);atualizar();
  return card('Quem será avaliado?',el('label',{class:'campo'},'Buscar avaliado',busca),lista,el('div',{class:'linha'},botao('Cadastrar e avaliar',()=>editarPessoa(null,true),'primario'),botao('Cancelar',()=>ir('inicio'))));
}

/** Criação e edição de pessoa, preservando UUID e revisão.
 * @param {any} registro @param {boolean} [iniciar] */
function editarPessoa(registro,iniciar=false){
  const d=registro?.dados||{};
  estadoApp.tela='cadastro';
  const form=formulario(async v=>{if(v.nascimento>hoje())throw Error('Nascimento não pode ser posterior à data atual.');const id=registro?.id||estadoApp.repositorio.gerarId();await estadoApp.repositorio.salvar([{id,tipo:'avaliado',rev:registro?.rev||0,dados:cadastro({...v,arquivado:d.arquivado})}]);estadoApp.pessoaId=id;estadoApp.coletaAlterada=false;if(iniciar)editarSessao(null,false,true);else ir('perfil');avisar('Cadastro salvo.');},'Salvar cadastro',campo('nome','Nome',d.nome||'','text',true),campo('nascimento','Nascimento',d.nascimento||'','date',true),seletor('categoria','Sexo para referência normativa',d.categoria||'nao-informada',[['nao-informada','Não informada'],['feminina','Feminina'],['masculina','Masculina']]),campo('observacoes','Informações complementares',d.observacoes||'','textarea'));
  const nascimento=form.querySelector('input[name=nascimento]');if(nascimento instanceof HTMLInputElement)nascimento.max=hoje();
  form.addEventListener('input',()=>{estadoApp.coletaAlterada=true;});
  form.append(botao('Cancelar',()=>{if(!estadoApp.executando)ir(iniciar?'selecionar-avaliado':registro?'perfil':'avaliados');}));
  area('Cadastro do avaliado',form);
}

/** Histórico individual vinculado exclusivamente ao UUID. */
function perfil(){
  const p=estadoApp.repositorio.obter(estadoApp.pessoaId);if(!p)return vazio('Avaliado não encontrado.');
  const sessoes=estadoApp.repositorio.listarSessoes(p.id).sort((a,b)=>b.dados.data.localeCompare(a.dados.data)),anteriores=superadas(sessoes);
  const conteudo=el('div',{class:'pilha'},card(p.dados.nome,el('p',{class:'muted'},dataBr(p.dados.nascimento)+' · '+(p.dados.nascimento>hoje()?'Nascimento posterior à data atual':idadeEm(p.dados.nascimento,hoje())+' anos')),el('p',{},p.dados.observacoes||'Sem informações complementares.'),el('div',{class:'linha'},botao('Editar cadastro',()=>editarPessoa(p)),botao('Ver evolução',()=>ir('resultados')),botao('Gerar relatórios PDF',()=>ir('relatorios')),!p.dados.arquivado&&botao('Nova avaliação',()=>editarSessao(null)),el('details',{class:'acoes-perfil'},el('summary',{},'Gerenciar cadastro'),botao(p.dados.arquivado?'Reativar':'Arquivar',async()=>{try{await estadoApp.repositorio.salvar([{...p,dados:{...p.dados,arquivado:!p.dados.arquivado}}]);renderizar();}catch(e){avisar(mensagem(e),true);}}),p.dados.arquivado&&!sessoes.length&&botao('Excluir cadastro',async()=>{if(!confirm('Excluir cadastro arquivado sem avaliações? O identificador será reservado.'))return;try{await estadoApp.repositorio.salvar([{id:p.id,tipo:'avaliado',rev:p.rev,dados:null,excluido:true}]);estadoApp.pessoaId=null;ir('avaliados');avisar('Cadastro excluído; identidade reservada.');}catch(e){avisar(mensagem(e),true);}},'perigo')))),
    card('Histórico de avaliações',sessoes.length?paginado(sessoes,s=>el('div',{class:'linha'},el('strong',{},dataBr(s.dados.data)),el('span',{class:'tag'},s.dados.modelo[0].toUpperCase()+s.dados.modelo.slice(1)),selo(anteriores.has(s.id)?'superada':s.dados.estado),botao(s.dados.estado==='rascunho'?'Retomar':'Visualizar',()=>editarSessao(s.id)),s.dados.estado==='concluida'&&botao('PDF',()=>baixar(gerarPdf(linhasRelatorio(p,s,false,profissional()),undefined,profissionalPdf()),'application/pdf','avaliacao.pdf'))),20):el('div',{class:'pilha'},vazio('Nenhuma avaliação registrada.'),!p.dados.arquivado?botao('Iniciar primeira avaliação',()=>editarSessao(null,false,true),'primario'):null)));
  const exportacao=formulario(async d=>{
    const dados=dadosDoAvaliado(estadoApp.repositorio.exportar(),p.id);
    if(!confirm('Exportar somente este avaliado, seu histórico e equipamentos relacionados em arquivo cifrado?'))return;
    const conteudo=await backup.exportar(dados,d.senha);
    await baixar(conteudo,'application/json','evoluforce-backup-avaliado-'+p.id.slice(-8)+'.json');
  },'Exportar dados do avaliado',campo('senha','Senha exclusiva da exportação','','password',true));
  conteudo.append(card('Privacidade',el('details',{},el('summary',{},'Cópia individual cifrada'),vazio('Inclui cadastro, histórico e instrumentos vinculados; não inclui outros avaliados. Notas livres devem conter somente informações pertinentes. Guarde o arquivo e a senha separadamente.'),exportacao,vazio('Arquivar não exclui o histórico. Solicitações de eliminação precisam de análise de retenção e tratamento de cópias externas.'))));
  const pessoas=estadoApp.repositorio.listar('avaliado').sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR')||a.id.localeCompare(b.id));
  const painel=card('Alternar avaliado',paginado(pessoas,q=>{const b=botao(q.dados.nome+' · '+dataBr(q.dados.nascimento),()=>{estadoApp.pessoaId=q.id;ir('perfil');},'perfil-seletor');if(q.id===p.id)b.setAttribute('aria-current','true');return b;},12));
  painel.classList.add('perfil-lateral');
  return el('div',{class:'perfil-layout'},painel,conteudo);
}
module.exports={selecionarAvaliado,avaliados,editarPessoa,perfil};
