// @ts-check
'use strict';
const {dataCivil,decimal,idadeEm,novoId}=require('../nucleo/contratos.cjs');
const {cadastro}=require('../avaliados/cadastro.cjs');
const {sessao}=require('../sessoes/contrato.cjs');
const {resultado}=require('../funcional/protocolos.cjs');
const {Cronometro}=require('../funcional/cronometro.cjs');
const {leitura,testePreensao,PROTOCOLO,resumo}=require('../muscular/preensao.cjs');
const {equipamento}=require('../equipamentos/contrato.cjs');
const {validarRegistros,simularRestauracao}=require('../armazenamento/repositorio.cjs');
const {analisar,serie}=require('../longitudinal/motor.cjs');
const {vo2Cooper}=require('../cientifico/motor.cjs');
const {gerarPdf,linhasRelatorio}=require('../relatorios/pdf.cjs');
const backup=require('../backup/arquivo.cjs');
const {derivar,novoSal,cifrar,abrir}=require('../seguranca/cofre.cjs');
const {sandbox,SENHA}=require('./sandbox.cjs');
const {sinteticos}=require('./dados.cjs');
const TESTE='sft-cadeira-30s-v1';
/** Confirma o código de erro esperado, não qualquer exceção acidental. @param {()=>unknown} fn @param {string} codigo */
function recusa(fn,codigo){try{fn();return false;}catch(e){return !!e&&typeof e==='object'&&'codigo' in e&&e.codigo===codigo;}}
/** Variante assíncrona para armazenamento e criptografia. @param {()=>Promise<unknown>} fn @param {string} codigo */
async function recusaAsync(fn,codigo){try{await fn();return false;}catch(e){return !!e&&typeof e==='object'&&'codigo' in e&&e.codigo===codigo;}}
/** Sessão fictícia normalizada, com identidade independente. @param {string} pessoa @param {number} [valor] @param {any} [alteracoes] */
function avaliacao(pessoa,valor=0,alteracoes={}){return {id:novoId(),tipo:'sessao',rev:1,excluido:false,dados:sessao({avaliadoId:pessoa,data:'2025-01-01',modelo:'funcional',estado:'concluida',resultados:{[TESTE]:valor},testeIds:{[TESTE]:novoId()},...alteracoes})};}
/** Fixture de preensão que não usa equipamento ou dados reais. */
function preensao(){return {id:novoId(),tipo:'preensao',protocolo:PROTOCOLO,unidade:'kg',lado:'direito',dominancia:'direita',equipamentoId:novoId(),equipamento:{tipo:'dinamometro',modelo:'EH101',nome:'Fictício',edicao:'A',rev:1},ajuste:'A',posicao:'B',tentativas:[{id:novoId(),valor:0,descanso:0,interrompida:false}]};}
/** Cenários rápidos e completos com IDs estáveis e critérios específicos.
 * @typedef {[string,string,string,()=>any,string?]} Cenario */
/** @type {Cenario[]} */
const rapidos=[
 ['D-R03-01','Datas impossíveis e ano bissexto','Avaliados',()=>dataCivil('2024-02-29')==='2024-02-29'&&recusa(()=>dataCivil('2025-02-29'),'DATA')&&recusa(()=>dataCivil('2025-04-31'),'DATA')],
 ['D-R03-02','Nascimento posterior e aniversário','Avaliados',()=>recusa(()=>idadeEm('2025-01-02','2025-01-01'),'DATA')&&idadeEm('2000-01-01','2025-01-01')===25],
 ['D-R03-03','Cadastro vazio, excesso de caracteres e categoria inválida','Avaliados',()=>{const [p]=sinteticos(1);return recusa(()=>cadastro({...p.dados,nome:' '}),'TEXTO')&&recusa(()=>cadastro({...p.dados,nome:'a'.repeat(141)}),'TEXTO')&&recusa(()=>cadastro({...p.dados,categoria:'inválida'}),'CATEGORIA');}],
 ['D-R03-04','Números infinitos, NaN e notação ambígua','Laboratório e contratos',()=>[Infinity,NaN,'1e3','12..3',true].every(v=>recusa(()=>decimal(v),'NUMERO'))&&decimal('-2,5')===-2.5],
 ['D-R03-05','Medidas fracionárias, negativas e protocolo inválido','Avaliação funcional',()=>recusa(()=>resultado(TESTE,1.5),'MEDIDA')&&recusa(()=>resultado(TESTE,-1),'MEDIDA')&&recusa(()=>resultado('desconhecido',1),'PROTOCOLO')&&resultado('sft-costas-v1',-3.5)===-3.5],
 ['D-R03-06','Cooper: cálculo de referência e entradas inválidas','Avaliação funcional',()=>Math.abs((vo2Cooper(2400)?.valor??0)-42.3544)<1e-8&&[null,Infinity,-1,0].every(v=>vo2Cooper(v)===null)],
 ['D-R03-07','Cronômetro: pausa, retomada, duplo início e reinício','Avaliação funcional',()=>{let t=0;const c=new Cronometro(()=>t);c.iniciar();t=1000;c.iniciar();t=2000;c.pausar();t=7000;c.iniciar();t=8000;c.pausar();const ok=c.medida()===3;c.zerar();return ok&&c.segundos()===0&&recusa(()=>c.medida(),'CRONOMETRO');}],
 ['D-R03-08','Cronômetro: leitura ativa e arredondamento para zero','Avaliação funcional',()=>{let t=0;const c=new Cronometro(()=>t);c.iniciar();t=2;const ativo=recusa(()=>c.medida(),'CRONOMETRO');c.pausar();return ativo&&recusa(()=>c.medida(),'CRONOMETRO');}],
 ['D-R03-09','Preensão: precisão decimal e valor negativo','Avaliação muscular',()=>leitura('12,3')===12.3&&recusa(()=>leitura(12.34),'MEDIDA')&&recusa(()=>leitura(-1),'MEDIDA')],
 ['D-R03-10','Tentativas repetidas e ausência distinta de zero','Avaliação muscular',()=>{const t=preensao();return recusa(()=>testePreensao({...t,tentativas:[...t.tentativas,...t.tentativas]}),'IDENTIDADE')&&resumo(testePreensao(t)).pico===0&&resumo(testePreensao({...t,tentativas:[]})).pico===null;}],
 ['D-R03-11','Equipamento incompatível e lado inválido','Avaliação muscular',()=>{const t=preensao();return recusa(()=>testePreensao({...t,equipamento:{...t.equipamento,modelo:'Outro'}}),'EQUIPAMENTO')&&recusa(()=>testePreensao({...t,lado:'bilateral'}),'MEDIDA');}],
 ['D-R03-12','Validade de calibração anterior à calibração','Equipamentos',()=>recusa(()=>equipamento({tipo:'cronometro',nome:'Fictício',edicao:'A',calibracao:'2025-03-01',validadeCalibracao:'2025-02-01'}),'EQUIPAMENTO')],
 ['D-R03-13','Avaliação vazia não pode ser concluída','Avaliações',()=>recusa(()=>avaliacao(novoId(),0,{resultados:{},testeIds:{}}),'PENDENCIA')],
 ['D-R03-14','Avaliação: teste sem ID ou ID repetido','Avaliações',()=>{const id=novoId();return recusa(()=>avaliacao(novoId(),0,{testeIds:{}}),'IDENTIDADE')&&recusa(()=>avaliacao(novoId(),0,{testeIds:{[TESTE]:id,'sft-flexao-30s-v1':id}}),'IDENTIDADE');}],
 ['D-R03-15','Observação vazia e resultado em modelo incompatível','Avaliações',()=>recusa(()=>avaliacao(novoId(),0,{modelo:'observacional',resultados:{},testeIds:{}}),'PENDENCIA')&&recusa(()=>avaliacao(novoId(),0,{modelo:'observacional',observacoes:'Fictício'}),'MODELO')],
 ['D-R03-16','Estatística vazia, única medida e dias ambíguos','Evolução e estatística',()=>{const a={data:'2025-01-01',valor:0,origem:'a'},b={...a,valor:5};return analisar([]).media===null&&analisar([a]).diferenca===null&&analisar([a,b]).diferenca===null;}],
 ['D-R04-01','Evolução fora da ordem de datas','Evolução e estatística',()=>{const a={data:'2025-01-01',valor:2,origem:'a'},b={...a,data:'2025-02-01',valor:4};const pontos=[b,a];return analisar(pontos).percentual===100&&pontos[0]===b;}],
 ['D-R03-17','Mediana par e cálculo percentual conhecido','Evolução e estatística',()=>{const r=analisar([2,4,6,8].map((valor,i)=>({data:'2025-01-0'+(i+1),valor,origem:'a'})));return r.mediana===5&&r.media===5&&r.percentual===300;}],
];
/** @type {Cenario[]} */
const completos=[
 ['D-R03-18','Sessão órfã e avaliação anterior ao nascimento','Armazenamento',()=>{const [p]=sinteticos(1);return recusa(()=>validarRegistros([avaliacao(p.id)]),'VINCULO')&&recusa(()=>validarRegistros([p,avaliacao(p.id,0,{data:'1979-01-01'})]),'VINCULO');}],
 ['D-R03-19','Identidade de teste repetida entre sessões','Armazenamento',()=>{const [p]=sinteticos(1),a=avaliacao(p.id),b=avaliacao(p.id,1,{testeIds:a.dados.testeIds});return recusa(()=>validarRegistros([p,a,b]),'IDENTIDADE');}],
 ['D-R03-20','Revisão de avaliação de outra pessoa','Avaliações',()=>{const [p,q]=sinteticos(2),a=avaliacao(p.id),b=avaliacao(q.id,0,{revisaoDe:a.id,motivoRevisao:'Fictício'});return recusa(()=>validarRegistros([p,q,a,b]),'REVISAO');}],
 ['D-R03-21','Duas revisões da mesma avaliação','Avaliações',()=>{const [p]=sinteticos(1),a=avaliacao(p.id),b=avaliacao(p.id,1,{revisaoDe:a.id,motivoRevisao:'A'}),c=avaliacao(p.id,2,{revisaoDe:a.id,motivoRevisao:'B'});return recusa(()=>validarRegistros([p,a,b,c]),'REVISAO');}],
 ['D-R03-22','Backup não reutiliza cadastro excluído','Backup',()=>{const [p]=sinteticos(1),reserva={...p,rev:2,excluido:true,dados:null};const r=simularRestauracao([reserva],[p]);return r.conflitos.includes(p.id)&&r.novos.length===0;}],
 ['D-R03-23','Backup com versão incompatível','Backup',()=>recusaAsync(()=>backup.importar(JSON.stringify({formato:'evoluforce-2-backup',versao:99,sal:'x',envelope:{}}),SENHA),'FORMATO')],
 ['D-R03-24','Cifra: IV independente e conteúdo autenticado','Segurança',async()=>{const k=await derivar(SENHA,novoSal()),a=await cifrar(k,{n:0},'diag'),b=await cifrar(k,{n:0},'diag');return a.iv!==b.iv&&a.cifra!==b.cifra&&(await abrir(k,b,'diag')).n===0&&await recusaAsync(()=>abrir(k,{...a,cifra:b.cifra},'diag'),'COFRE');}],
 ['D-R03-25','Evolução: período invertido, anulação e pessoa diferente','Evolução e estatística',()=>{const [p,q]=sinteticos(2),a=avaliacao(p.id,0),b=avaliacao(q.id,99),c=avaliacao(p.id,4,{estado:'anulada'});return serie([a,b,c],p.id,TESTE).length===1&&serie([a,b,c],p.id,TESTE,'2025-02-01','2025-01-01').length===0;}],
 ['D-R03-26','PDF preserva zero, parecer e caracteres acentuados','Relatórios',()=>{const [p]=sinteticos(1),a=avaliacao(p.id,0,{parecer:'Avaliação fictícia'}),linhas=linhasRelatorio(p,a,true);return linhas.some(l=>l.includes('0 repetições'))&&linhas.includes('Parecer: Avaliação fictícia')&&new TextDecoder().decode(gerarPdf(linhas)).trimEnd().endsWith('%%EOF');}],
 ['D-R04-02','PDF recusa pessoa diferente da sessão','Relatórios',()=>{const [p,q]=sinteticos(2),s=avaliacao(p.id);return recusa(()=>linhasRelatorio(q,s,true),'VINCULO');}],
 ['D-R05-01','Backup com envelope ou sal de tipo inválido','Backup',()=>recusaAsync(()=>backup.importar(JSON.stringify({formato:'evoluforce-2-backup',versao:1,sal:42,envelope:null}),SENHA),'FORMATO')],
 ['D-R03-27','Cofre bloqueado impede leitura e exportação','Segurança',()=>sandbox(async(a)=>{await a.restaurar(sinteticos(1));a.bloquear();return recusa(()=>a.listar('avaliado'),'BLOQUEADO')&&recusa(()=>a.exportar(),'BLOQUEADO');}),'NATIVO'],
 ['D-R03-28','Tentativa de trocar avaliado em rascunho salvo','Armazenamento',()=>sandbox(async(a)=>{const [p,q]=sinteticos(2),s=avaliacao(p.id,0,{estado:'rascunho'});await a.restaurar([p,q,s]);const antes=JSON.stringify(a.exportar());return await recusaAsync(()=>a.salvar([{...s,dados:{...s.dados,avaliadoId:q.id}}]),'IDENTIDADE')&&JSON.stringify(a.exportar())===antes;}),'NATIVO'],
 ['D-R03-29','Edição simultânea e revisão desatualizada recusada','Armazenamento',()=>sandbox(async(a,abrirOutro)=>{const [p]=sinteticos(1);await a.restaurar([p]);const b=await abrirOutro();await a.salvar([{...p,dados:{...p.dados,nome:'Alterado'}}]);return await recusaAsync(()=>b.salvar([{...p,dados:{...p.dados,nome:'Conflito'}}]),'CONFLITO')&&a.obter(p.id).dados.nome==='Alterado';}),'NATIVO'],
 ['D-R03-30','Leitura do cadastro é cópia independente','Armazenamento',()=>sandbox(async(a)=>{const [p]=sinteticos(1);await a.restaurar([p]);const copia=a.obter(p.id);copia.dados.nome='Mutação fictícia';return a.obter(p.id).dados.nome===p.dados.nome;}),'NATIVO'],
];
module.exports={rapidos,completos};
