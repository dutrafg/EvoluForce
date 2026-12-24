// @ts-check
'use strict';
const m=require('../estatistica/motor.cjs');
const {novoId}=require('../nucleo/contratos.cjs');
const {validarRegistros}=require('../armazenamento/repositorio.cjs');
const {dadosDoAvaliado}=require('../privacidade/exportacao.cjs');
const {sinteticos}=require('./dados.cjs');
const {pdfTreino}=require('../estatistica/relatorio.cjs');
/** @param {string} id @param {number} [carga] @param {string} [data] */
function row(id,carga=50,data='2025-01-01'){return {id:novoId(),tipo:'treino',rev:1,excluido:false,dados:m.treino({avaliadoId:id,data,exercicio:'Supino sintético',variante:'',grupo:'Peito',series:3,repeticoes:10,carga})};}
/** @type {ReadonlyArray<[string,string,string,()=>boolean,string?]>} */
const rapidos=Object.freeze([
 ['D-R94-01','Carga externa: volume e 1RM Epley','Estatística de treinamento',()=>{const t=row(novoId()).dados;return t.volume===1500&&m.epley(t)===66.67&&m.epley(row(novoId(),0).dados)===null;}],
 ['D-R94-02','Recorde diário, variação e frequência','Estatística de treinamento',()=>{const id=novoId(),rows=[row(id,50),row(id,40),row(id,60,'2025-01-08')],x=m.analisar(rows)[0],r=m.resumo(rows);return x.primeira===50&&x.ultima===60&&x.percentual===20&&x.progressoes===1&&r.dias===2&&r.volume===4500;}],
 ['D-R94-03','UUID: isolamento, backup individual e rejeição de vínculo ausente','Estatística de treinamento',()=>{const [p,q]=sinteticos(2),a=row(p.id),b=row(q.id),reg=[p,q,a,b];if(validarRegistros(reg).size!==4||m.recorte([a,b],p.id,'2025-01-01','2025-01-31').length!==1||dadosDoAvaliado(reg,p.id).some(r=>r.id===q.id||r.id===b.id))return false;const recibo={id:novoId(),tipo:'treino-importacao',rev:1,excluido:false,dados:m.reciboImportacao({avaliadoId:p.id,data:'2025-01-01',itens:[{id:a.id,rev:1}]})};if(m.planoReversao(recibo,[...reg,recibo]).map(x=>x.id).join()!==[a.id,recibo.id].join())return false;try{validarRegistros([p,b]);return false;}catch{return true;}}],
 ['D-R94-04','PDF de treinamento: conteúdo e assinatura estruturada','Relatórios',()=>{const r=row(novoId()),pdf=pdfTreino('Fictício','2025-01-01','2025-01-01',[r],[r],'Parecer sintético',true,{nome:'Profissional fictício',cref:'',estabelecimento:'',contato:'',cor:'#17568c',logo:''});return pdf.length>1000&&new TextDecoder().decode(pdf).startsWith('%PDF-1.4');}]
]);
module.exports={rapidos};
