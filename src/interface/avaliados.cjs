// @ts-check
'use strict';
const {el,paginado,card,botao,vazio,formulario,avisar,campo,seletor,mensagem,selo,confirmarAcao}=require('./componentes.cjs');
const {estadoApp,hoje,profissional,profissionalPdf}=require('./contexto.cjs');

const {ir,area,renderizar}=require('./shell.cjs');

const {normalizarBusca,dataBr}=require('../nucleo/usabilidade.cjs');
const {cadastro}=require('../avaliados/cadastro.cjs');
const {resumirPerfil,rotuloModelo}=require('../avaliados/resumo-perfil.cjs');
const {MODELOS}=require('../sessoes/modelos.cjs');

const {superadas,sessoesAtivas}=require('../longitudinal/motor.cjs');
const {temForcaInferiorExperimental,ROTULO_EXPERIMENTAL,AVISO_EXPERIMENTAL}=require('../sessoes/liberacao.cjs');
const {TESTES}=require('../funcional/protocolos.cjs');
const {idadeEm}=require('../nucleo/contratos.cjs');

const {editarSessao}=require('./coleta.cjs');
const {baixar}=require('./arquivos.cjs');
const {gerarPdf,linhasRelatorio,csvHistorico}=require('../relatorios/pdf.cjs');
const {dadosDoAvaliado}=require('../privacidade/exportacao.cjs');
const backup=require('../backup/arquivo.cjs');

/** Listagem com pesquisa local e acesso ao perfil. */
function avaliados(){
  const lista=el('div',{class:'pilha'}),pessoas=estadoApp.repositorio.listar('avaliado'),sessoes=estadoApp.repositorio.resumoSessoes();
  const ultimas=new Map(),rascunhos=new Set(),experimentais=new Set();
  for(const s of sessoes)if(s.dados.estado==='rascunho')rascunhos.add(s.dados.avaliadoId);
  for(const s of sessoesAtivas(sessoes)){
    const id=s.dados.avaliadoId,anterior=ultimas.get(id)||'';
    if(s.dados.data>anterior){ultimas.set(id,s.dados.data);experimentais.delete(id);}
    if(s.dados.data===ultimas.get(id)&&s.dados.forcaInferiorExperimental)experimentais.add(id);
  }
  const sufixo=require('../nucleo/usabilidade.cjs').sufixoHomonimos(pessoas);
  const busca=el('input',{placeholder:'Buscar pelo nome',type:'search'}),filtro=seletor('filtro-cadastro','Exibir','todos',[['todos','Todos'],['ativos','Ativos'],['arquivados','Arquivados'],['rascunhos','Com rascunho']]),ordem=seletor('ordem-cadastro','Ordenar por','nome',[['nome','Nome'],['recente','Última avaliação']]);
  const vista=seletor('vista-cadastro','Visualização','cartoes',[['cartoes','Cartões'],['compacta','Lista compacta']]);
  /** Filtra registros por UUID e estado; ordena sem alterar a coleção original. */
  function filtrar(){
    const termo=normalizarBusca(busca.value),tipo=filtro.querySelector('select')?.value,ordenar=ordem.querySelector('select')?.value;
    const encontrados=pessoas.filter(p=>normalizarBusca(p.dados.nome).includes(termo)&&(tipo==='todos'||(tipo==='ativos'&&!p.dados.arquivado)||(tipo==='arquivados'&&p.dados.arquivado)||(tipo==='rascunhos'&&rascunhos.has(p.id)))).sort((a,b)=>(ordenar==='recente'?String(ultimas.get(b.id)||'').localeCompare(String(ultimas.get(a.id)||'')):0)||a.dados.nome.localeCompare(b.dados.nome,'pt-BR')||a.id.localeCompare(b.id));
    const compacto=vista.querySelector('select')?.value==='compacta';
    lista.replaceChildren(encontrados.length?paginado(encontrados,p=>compacto?el('div',{class:'linha linha-registro'},el('div',{class:'texto-registro'},el('strong',{},p.dados.nome),vazio(dataBr(p.dados.nascimento)+sufixo(p)),ultimas.has(p.id)?vazio('Última avaliação: '+dataBr(ultimas.get(p.id))+(experimentais.has(p.id)?' · contém registro de força inferior experimental nessa data':'')):null),selo(p.dados.arquivado?'arquivado':'ativo'),rascunhos.has(p.id)?selo('rascunho'):null,botao('Abrir perfil',()=>{estadoApp.pessoaId=p.id;ir('perfil');})):card(p.dados.nome,el('div',{class:'linha'},vazio(dataBr(p.dados.nascimento)+sufixo(p)),selo(p.dados.arquivado?'arquivado':'ativo')),rascunhos.has(p.id)?selo('rascunho'):null,ultimas.has(p.id)?vazio('Última avaliação: '+dataBr(ultimas.get(p.id))+(experimentais.has(p.id)?' · contém registro de força inferior experimental nessa data':'')):null,botao('Abrir perfil',()=>{estadoApp.pessoaId=p.id;ir('perfil');})),30,compacto?'pilha':'grade'):vazio('Nenhum avaliado encontrado.'));
  }
  busca.addEventListener('input',filtrar);filtro.addEventListener('change',filtrar);ordem.addEventListener('change',filtrar);vista.addEventListener('change',filtrar);filtrar();
  return el('div',{class:'pilha'},el('div',{class:'linha'},botao('Cadastrar avaliado',()=>editarPessoa(null),'primario')),el('section',{class:'card painel-filtros-avaliados','aria-label':'Localizar cadastro'},el('div',{class:'grade-filtros-avaliados'},el('label',{class:'campo'},'Buscar avaliado',busca),filtro,ordem,vista)),lista);
}

 /** Seleção pesquisável de pessoa ativa antes de iniciar coleta. Homônimos continuam distintos. */
function selecionarAvaliado(){
  const pessoas=estadoApp.repositorio.listar('avaliado').filter(p=>!p.dados.arquivado).sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR')||a.id.localeCompare(b.id));
  const sufixo=require('../nucleo/usabilidade.cjs').sufixoHomonimos(pessoas);
  const lista=el('div',{class:'pilha'}),busca=el('input',{type:'search',placeholder:'Nome do avaliado',autocomplete:'off'});
  function atualizar(){const termo=normalizarBusca(busca.value),filtrados=pessoas.filter(p=>normalizarBusca(p.dados.nome).includes(termo));lista.replaceChildren(filtrados.length?paginado(filtrados,p=>el('div',{class:'linha linha-registro'},el('div',{class:'texto-registro'},el('strong',{},p.dados.nome),vazio(dataBr(p.dados.nascimento)+sufixo(p))),botao('Avaliar',()=>{estadoApp.pessoaId=p.id;editarSessao(null,false,true);},'primario')),15):vazio('Nenhum avaliado ativo encontrado. Cadastre uma pessoa para continuar.'));}
  busca.addEventListener('input',atualizar);atualizar();
  return card('Quem será avaliado?',el('label',{class:'campo'},'Buscar avaliado',busca),lista,el('div',{class:'linha'},botao('Cadastrar e avaliar',()=>editarPessoa(null,true),'primario'),botao('Avaliar sem cadastro',avaliarSemCadastro),botao('Cancelar',()=>ir('inicio'))));
}

 /** Prepara identidade provisória em memória; só persiste no IndexedDB ao gravar dados reais. */
async function avaliarSemCadastro(){
  if(estadoApp.executando||estadoApp.repositorio.ocupado)return;
  try{
    const id=estadoApp.repositorio.gerarId();
    const dados=cadastro({nome:'Sem cadastro · '+id.slice(-8),nascimento:'',provisorio:true});
    estadoApp.provisorioPendente={id,dados};
    estadoApp.pessoaId=id;estadoApp.coletaAlterada=false;
    editarSessao(null,false,true);
  }catch(e){avisar(mensagem(e),true);}
}
/** Criação e edição de pessoa, preservando UUID e revisão.
 * @param {any} registro @param {boolean} [iniciar] */
function editarPessoa(registro,iniciar=false){
  const d=registro?.dados||{};
  estadoApp.tela='cadastro';
  const form=formulario(async v=>{if(v.nascimento>hoje())throw Error('Nascimento não pode ser posterior à data atual.');const id=registro?.id||estadoApp.repositorio.gerarId();await estadoApp.repositorio.salvar([{id,tipo:'avaliado',rev:registro?.rev||0,dados:cadastro({...v,arquivado:d.arquivado})}]);estadoApp.pessoaId=id;estadoApp.coletaAlterada=false;if(iniciar)editarSessao(null,false,true);else ir('perfil');avisar('Cadastro salvo.');},'Salvar cadastro',campo('nome','Nome',d.provisorio?'':d.nome||'','text',true),campo('nascimento','Nascimento',d.nascimento||'','date',true),seletor('categoria','Sexo para referência normativa',d.categoria||'nao-informada',[['nao-informada','Não informada'],['feminina','Feminina'],['masculina','Masculina']]),campo('observacoes','Informações complementares',d.observacoes||'','textarea'));
  const nascimento=form.querySelector('input[name=nascimento]');if(nascimento instanceof HTMLInputElement)nascimento.max=hoje();
  const nome=form.querySelector('input[name=nome]');
  /** Explica erros nativos e do domínio junto ao campo. */
  function validarCadastro(){
    if(nome instanceof HTMLInputElement){const m=!nome.value.trim()?'Informe o nome do avaliado.':nome.value.trim().length>140?'Use até 140 caracteres no nome.':'';nome.setCustomValidity(m);require('./componentes.cjs').erroCampo(nome,m);}
    if(nascimento instanceof HTMLInputElement){const m=!nascimento.value?'Informe uma data de nascimento válida.':nascimento.value>hoje()?'A data de nascimento não pode ser futura.':nascimento.value<'1900-01-01'?'Informe uma data a partir de 1900.':'';nascimento.setCustomValidity(m);require('./componentes.cjs').erroCampo(nascimento,m);}
  }
  form.addEventListener('invalid',validarCadastro,true);
  form.addEventListener('input',()=>{estadoApp.coletaAlterada=true;validarCadastro();});
  form.append(botao('Cancelar',()=>{if(!estadoApp.executando)ir(iniciar?'selecionar-avaliado':registro?'perfil':'avaliados');}));
  area('Cadastro do avaliado',form,{registroId:registro?.id||null,iniciar});
}

/** Histórico individual vinculado exclusivamente ao UUID. */
function perfil(){
  const p=estadoApp.repositorio.obter(estadoApp.pessoaId);if(!p)return vazio('Avaliado não encontrado.');
  const pessoas=estadoApp.repositorio.listar('avaliado').sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR')||a.id.localeCompare(b.id));
  const sufixo=require('../nucleo/usabilidade.cjs').sufixoHomonimos(pessoas);
  const {historico:sessoes,rascunhos,ultima,naUltimaData}=resumirPerfil(estadoApp.repositorio.listarSessoes(p.id),p.id);
  const anteriores=superadas(sessoes),rascunho=rascunhos[0];
  const temPlanejamento=['compromisso','meta','treino','treino-importacao'].some(tipo=>estadoApp.repositorio.listar(tipo).some(r=>r.dados.avaliadoId===p.id));
  const abrirNova=()=>{estadoApp.pessoaId=p.id;editarSessao(null);};
  const idade=p.dados.provisorio?'Nascimento não informado':p.dados.nascimento>hoje()?'Nascimento posterior à data atual':idadeEm(p.dados.nascimento,hoje())+' anos';
  const primeiraAcao=p.dados.arquivado?null:rascunho?botao('Retomar rascunho',()=>editarSessao(rascunho.id),'primario'):!p.dados.arquivado?botao('Nova avaliação',abrirNova,'primario'):null;
  // Exibe até três medições da sessão vigente, sem misturar avaliações.
  const ultimasMedidas=ultima&&naUltimaData.length===1?TESTES.filter(t=>typeof ultima.dados.resultados[t.id]==='number').slice(0,3):[];
  const painelPerfil=card(p.dados.nome,
    el('div',{class:'linha'},el('p',{class:'muted'},dataBr(p.dados.nascimento)+' · '+idade+sufixo(p)),p.dados.provisorio?selo('provisorio'):null,p.dados.arquivado?selo('arquivado'):null),
    el('dl',{class:'perfil-resumo'},
      el('div',{},el('dt',{},'Última avaliação concluída'),el('dd',{},ultima?dataBr(ultima.dados.data)+' · '+(naUltimaData.length===1?rotuloModelo(ultima.dados.modelo):naUltimaData.length+' avaliações nesta data'):'Ainda não realizada'),naUltimaData.some(s=>temForcaInferiorExperimental(s.dados))?el('small',{class:'aviso-experimental'},naUltimaData.length===1?AVISO_EXPERIMENTAL:'Há registro de força inferior nesta data. '+AVISO_EXPERIMENTAL):null),
      el('div',{},el('dt',{},'Rascunho em andamento'),el('dd',{},rascunho?dataBr(rascunho.dados.data)+' · '+rotuloModelo(rascunho.dados.modelo):'Nenhum rascunho'),rascunhos.length>1?el('small',{class:'muted'},rascunhos.length+' rascunhos no histórico'):null)),
    ultimasMedidas.length&&ultima?el('details',{},el('summary',{},'Medições da última avaliação'),...ultimasMedidas.map(t=>vazio(t.nome+': '+ultima.dados.resultados[t.id]+' '+t.unidade))):null,
    el('div',{class:'linha perfil-acoes'},primeiraAcao,p.dados.provisorio?botao('Salvar como avaliado',()=>editarPessoa(p),'primario'):null,rascunho&&!p.dados.arquivado?botao('Nova avaliação',abrirNova):null,!p.dados.arquivado?botao('Agendar reavaliação',()=>ir('agenda')):null,botao('Metas individuais',()=>ir('metas')),ultima&&naUltimaData.length===1&&!p.dados.arquivado&&!sessoes.some(x=>x.dados.revisaoDe===ultima.id&&x.dados.estado!=='descartada')?botao('Editar última avaliação',()=>editarSessao(ultima.id,true)):null,botao('Ver evolução',()=>{estadoApp.pessoaId=p.id;ir('resultados');}),botao('Estatística de treino',()=>{estadoApp.pessoaId=p.id;ir('treino-estatistica');}),botao('Gerar relatórios PDF',()=>{estadoApp.pessoaId=p.id;ir('relatorios');})),
    el('details',{class:'acoes-perfil'},el('summary',{},'Dados e gerenciamento do cadastro'),
      el('p',{},p.dados.observacoes||'Sem informações complementares.'),vazio('ID '+p.id.slice(-8)),
      el('div',{class:'linha'},botao('Editar cadastro',()=>editarPessoa(p)),botao('Trocar avaliado',()=>ir('avaliados')),
        botao(p.dados.arquivado?'Reativar':'Arquivar',async()=>{if(!p.dados.arquivado&&!await confirmarAcao(rascunho?'Arquivar este avaliado? Os rascunhos serão preservados e poderão ser editados após reativação.':'Arquivar este avaliado? O histórico será preservado.',{titulo:'Arquivar avaliado',confirmarTexto:'Arquivar'}))return;try{await estadoApp.repositorio.salvar([{...p,dados:{...p.dados,arquivado:!p.dados.arquivado}}]);renderizar();avisar(p.dados.arquivado?'Cadastro reativado.':'Cadastro arquivado.');}catch(e){avisar(mensagem(e),true);}}),
        p.dados.arquivado&&!sessoes.length&&!temPlanejamento&&botao('Excluir cadastro',async()=>{if(!(await confirmarAcao('Excluir cadastro arquivado sem avaliações? O identificador será reservado.',{titulo:'Excluir cadastro',confirmarTexto:'Excluir',perigo:true})))return;try{await estadoApp.repositorio.salvar([{id:p.id,tipo:'avaliado',rev:p.rev,dados:null,excluido:true}]);estadoApp.pessoaId=null;ir('avaliados');avisar('Cadastro excluído; identidade reservada.');}catch(e){avisar(mensagem(e),true);}},'perigo'))));
  painelPerfil.classList.add('perfil-destaque');
  const filtroModelo=seletor('historico-modelo','Tipo','todos',[['todos','Todos os tipos'],...MODELOS.map(m=>[...m])]);
  const filtroEstado=seletor('historico-estado','Situação','todos',[['todos','Todas'],['rascunho','Rascunhos'],['concluida','Concluídas vigentes'],['superada','Superadas'],['data-futura','Data futura (legado)'],['anulada','Anuladas'],['descartada','Descartadas']]);
  const listaHistorico=el('div',{class:'pilha'});
  /** Classifica registros legados sem apagá-los nem incluí-los na evolução. @param {typeof sessoes[number]} s */
  function situacao(s){return anteriores.has(s.id)?'superada':s.dados.data>hoje()&&s.dados.estado==='concluida'?'data-futura':s.dados.estado;}
  function renderHistorico(){
    const modelo=filtroModelo.querySelector('select')?.value,estado=filtroEstado.querySelector('select')?.value;
    const filtradas=sessoes.filter(s=>(modelo==='todos'||s.dados.modelo===modelo)&&(estado==='todos'||situacao(s)===estado));
    listaHistorico.replaceChildren(filtradas.length?paginado(filtradas,s=>el('div',{class:'linha linha-registro'},
      el('strong',{},dataBr(s.dados.data)),el('span',{class:'tag'},rotuloModelo(s.dados.modelo)),selo(situacao(s)),s.dados.muscular?.some((/** @type {{naoRealizado?:boolean}} */ t)=>t.naoRealizado)?el('span',{class:'tag'},'Muscular parcial'):null,temForcaInferiorExperimental(s.dados)?el('span',{class:'aviso-experimental'},ROTULO_EXPERIMENTAL):null,situacao(s)==='data-futura'?vazio('Data futura: fora da evolução até correção ou chegada da data.'):null,
      s.dados.estado==='rascunho'&&p.dados.arquivado?vazio('Rascunho preservado — reative para editar.'):botao(s.dados.estado==='rascunho'?'Retomar':'Visualizar',()=>editarSessao(s.id)),
      !p.dados.arquivado&&situacao(s)==='concluida'&&!sessoes.some(x=>x.dados.revisaoDe===s.id&&x.dados.estado!=='descartada')?botao('Editar dados',()=>editarSessao(s.id,true)):null,
      s.dados.estado==='concluida'&&botao(situacao(s)!=='concluida'?'PDF histórico':'PDF',()=>baixar(gerarPdf(linhasRelatorio(p,s,false,profissional(),anteriores.has(s.id)),undefined,profissionalPdf()),'application/pdf','avaliacao.pdf'))),20):vazio('Nenhuma avaliação para os filtros selecionados.'));
  }
  filtroModelo.addEventListener('change',renderHistorico);filtroEstado.addEventListener('change',renderHistorico);renderHistorico();
  const conteudo=el('div',{class:'pilha'},painelPerfil,card('Histórico de avaliações',sessoes.length?botao('Exportar histórico CSV',()=>baixar(csvHistorico(p,sessoes),'text/csv;charset=utf-8','historico-avaliacoes.csv')):null,el('div',{class:'formgrade'},filtroModelo,filtroEstado),listaHistorico));
  const exportacao=formulario(async d=>{
    const dados=dadosDoAvaliado(estadoApp.repositorio.exportar(),p.id);
    if(!(await confirmarAcao('Exportar somente este avaliado, seu histórico, planejamento e equipamentos relacionados em arquivo cifrado?',{titulo:'Exportar dados do avaliado',confirmarTexto:'Exportar'})))return;
    const conteudo=await backup.exportar(dados,d.senha);
    await baixar(conteudo,'application/json','evoluforce-backup-avaliado-'+p.id.slice(-8)+'.json');
  },'Exportar dados do avaliado',campo('senha','Senha exclusiva da exportação','','password',true));
  conteudo.append(card('Privacidade',el('details',{},el('summary',{},'Cópia individual cifrada'),vazio('Inclui cadastro, histórico, planejamento e instrumentos vinculados; não inclui outros avaliados. Notas livres devem conter somente informações pertinentes. Guarde o arquivo e a senha separadamente.'),exportacao,vazio('Arquivar não exclui o histórico. Solicitações de eliminação precisam de análise de retenção e tratamento de cópias externas.'))));
  const painel=card('Alternar avaliado',paginado(pessoas,q=>{const b=botao(q.dados.nome+' · '+dataBr(q.dados.nascimento)+sufixo(q),()=>{estadoApp.pessoaId=q.id;ir('perfil');},'perfil-seletor');if(q.id===p.id)b.setAttribute('aria-current','true');return b;},12));
  painel.classList.add('perfil-lateral');
  return el('div',{class:'perfil-layout'},painel,conteudo);
}
module.exports={avaliarSemCadastro,selecionarAvaliado,avaliados,editarPessoa,perfil};

