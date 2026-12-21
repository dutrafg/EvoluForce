// @ts-check
'use strict';
const {validarDataColeta}=require('../nucleo/data-coleta.cjs');
const {lerSerie,cobertura,resumoRecente,resumoAcumulado}=require('../longitudinal/leitura.cjs');
const {resumirPerfil}=require('../avaliados/resumo-perfil.cjs');
const {motivoBloqueioConclusao,avisoCientificoConclusao}=require('../sessoes/liberacao.cjs');
const {planoPeriodo,exportarPeriodo,LIMITE_LINHAS_PDF}=require('../relatorios/periodo.cjs');
const {linhasRelatorio}=require('../relatorios/pdf.cjs');
const {sessao}=require('../sessoes/contrato.cjs');
const {sinteticos}=require('./dados.cjs');
const {sandbox}=require('./sandbox.cjs');
const {novoId}=require('../nucleo/contratos.cjs');
/** Medições independentes e inteiramente fictícias. */
function pontos(){return [{data:'2025-01-01',valor:10,origem:'a',sessaoId:'s1'},{data:'2025-02-01',valor:12,origem:'a',sessaoId:'s2'},{data:'2025-03-01',valor:15,origem:'a',sessaoId:'s3'}];}
/** Registros mínimos para testar a vigência e cobertura sem acesso a dados reais.
 * @param {string} id @param {string} pessoa @param {string} data @param {string} [estado] @param {string} [revisaoDe] */
function reg(id,pessoa,data,estado='concluida',revisaoDe){return {id,excluido:false,dados:{avaliadoId:pessoa,data,estado,revisaoDe}};}
/** Bloco sintético com o mesmo formato usado pelo exportador.
 * @param {ReturnType<typeof pontos>} [serie] */
function bloco(serie=pontos()){return {id:'ficticio',nome:'Indicador fictício',unidade:'cm',pontos:serie,semMedida:0,total:serie.length};}
/** @param {()=>unknown} fn @param {string} [codigo] */
function rejeita(fn,codigo){try{fn();return false;}catch(e){return !codigo||(e&&typeof e==='object'&&'codigo' in e&&e.codigo===codigo);}}
/** Casos rápidos reproduzem falhas e contratos efetivamente usados pela interface. */
const rapidos=/** @type {[string,string,string,()=>boolean,string?][]} */([
 ['D-R45-01','Data futura bloqueada, data atual aceita','Avaliações',()=>validarDataColeta('2025-03-01','2025-03-01')==='2025-03-01'&&rejeita(()=>validarDataColeta('2025-03-02','2025-03-01'),'DATA_FUTURA')],
 ['D-R45-02','Data civil impossível recusada','Avaliações',()=>rejeita(()=>validarDataColeta('2025-02-29','2025-03-01'))],
 ['D-R45-03','Comparação recente e acumulada independentes','Evolução',()=>{const r=lerSerie(pontos());return r.par.diferenca===3&&r.geral.diferenca===5&&r.par.percentual===25&&r.geral.percentual===50;}],
 ['D-R45-04','Duas leituras divergentes no dia impedem comparação','Evolução',()=>{const a=pontos();a.push({...a[2],valor:17});const r=lerSerie(a);return r.par.diferenca===null&&r.geral.diferenca===null&&!!r.motivo;}],
 ['D-R45-05','Método antigo incompatível não contamina comparação recente','Estatística',()=>{const a=pontos();a[0].origem='b';const r=lerSerie(a);return !r.geral.comparavel&&r.par.diferenca===3&&r.d.desvio===null;}],
 ['D-R45-06','Zero inicial não gera percentual infinito','Evolução',()=>{const a=pontos();a[0].valor=0;const r=lerSerie(a);return r.geral.diferenca===15&&r.geral.percentual===null;}],
 ['D-R45-07','Cobertura conta uma avaliação por UUID','Estatística',()=>{const c=cobertura([reg('s1','a','2025-01-01'),reg('s2','a','2025-02-01'),reg('s3','b','2025-02-01')],[pontos()[0],pontos()[0]],'a','','');return c.total===2&&c.comMedida===1&&c.semMedida===1;}],
 ['D-R45-08','Revisão fora do período substitui original na cobertura','Estatística',()=>cobertura([reg('s1','a','2025-01-01'),reg('s2','a','2025-02-01','concluida','s1')],[pontos()[0]],'a','2025-01-01','2025-01-31').total===0],
 ['D-R45-09','Perfil exclui revisão superada e rascunho da última válida','Avaliados',()=>resumirPerfil([reg('s1','a','2025-01-01'),reg('s2','a','2025-02-01','concluida','s1'),reg('s3','a','2025-03-01','rascunho'),reg('s4','b','2025-04-01')],'a').ultima?.id==='s2'],
 ['D-R45-10','Força inferior: conclusão de leitura experimental com aviso, sem classificação','Avaliações',()=>!motivoBloqueioConclusao('completa',true)&&!motivoBloqueioConclusao('muscular',true)&&!!avisoCientificoConclusao('completa',true)&&!!motivoBloqueioConclusao('combinada',true)]
]);
/** Casos completos verificam os planos PDF, volume e transação real isolada. */
const completos=/** @type {[string,string,string,()=>boolean|Promise<any>,string?][]} */([
 ['D-R45-11','PDF por período distingue homônimos por identidade','Relatórios',()=>{const a=planoPeriodo('Nome fictício','','',[bloco()],false,'',{id:'id-a',nascimento:'1980-01-01'}),b=planoPeriodo('Nome fictício','','',[bloco()],false,'',{id:'id-b',nascimento:'1980-01-01'});return a.secoes[0].linhas.includes('Identificação do avaliado: id-a')&&b.secoes[0].linhas.includes('Identificação do avaliado: id-b');}],
 ['D-R45-12','PDF histórico identifica avaliação superada','Relatórios',()=>{const [p]=sinteticos(1),s={id:novoId(),dados:sessao({avaliadoId:p.id,data:'2025-01-01',estado:'concluida',modelo:'observacional',observacoes:'Fictício'})};return linhasRelatorio(p,s,false,'',true).some(l=>l.includes('superada — registro histórico, não vigente'));}],
 ['D-R45-13','PDF de vários indicadores conserva unidades e tabelas','Relatórios',()=>{const p=planoPeriodo('Pessoa fictícia','','',[bloco(),{...bloco(),nome:'Outro indicador',unidade:'s'}],false,'');return p.secoes[1].tabela?.linhas.length===3&&p.secoes[2].tabela?.linhas[0][1].endsWith(' s')===true&&p.secoes[1].tabela.linhas[0][1].endsWith(' cm');}],
 ['D-R45-14','Formato executivo não cria histórico completo','Relatórios',()=>{const p=planoPeriodo('Pessoa fictícia','','',[bloco()],true,'');return !p.secoes[1].tabela&&!p.secoes[1].serieTemporal&&p.secoes[1].linhas.some(l=>l.startsWith('Evolução acumulada'));}],
 ['D-R45-15','PDF técnico acima do limite não trunca silenciosamente','Relatórios',()=>rejeita(()=>planoPeriodo('Pessoa fictícia','','',[bloco(Array(LIMITE_LINHAS_PDF+1).fill(pontos()[0]))],false,''))],
 ['D-R45-16','Executivo com 50 mil medições gera PDF válido','Desempenho',()=>{const a=Array.from({length:50000},(_,i)=>({...pontos()[0],valor:i}));const plano=planoPeriodo('Pessoa fictícia','','',[bloco(a)],true,'');const b=exportarPeriodo(plano,{nome:'Fictício',cref:'',estabelecimento:'',contato:'',cor:'#176b60',logo:''});return new TextDecoder().decode(b).startsWith('%PDF-1.4')&&plano.secoes[1].linhas.includes('n: 50000');}],
 ['D-R45-17','PDF e tela usam os mesmos resumos de evolução','Relatórios',()=>{const r=lerSerie(pontos()),p=planoPeriodo('Pessoa fictícia','','',[bloco()],false,'');return p.secoes[1].linhas.includes('Comparação mais recente: '+resumoRecente(r,'cm'))&&p.secoes[1].linhas.includes('Evolução acumulada: '+resumoAcumulado(r,'cm'));}],
 ['D-R45-18','Data futura rejeitada em transação nativa sem alteração','Armazenamento',()=>sandbox(async r=>{const [p]=sinteticos(1);await r.restaurar([p]);const id=novoId();try{await r.salvar([{id,tipo:'sessao',rev:0,dados:sessao({avaliadoId:p.id,data:'2099-01-01',modelo:'observacional',estado:'concluida',observacoes:'Fictício'})}]);return false;}catch(e){return !!e&&typeof e==='object'&&'codigo' in e&&e.codigo==='DATA_FUTURA'&&r.obter(id)===null&&r.listarSessoes(p.id).length===0;}},true),'NATIVO']
]);
module.exports={rapidos,completos};
