// @ts-check
'use strict';
const {testesDoModelo,idadeCompativel}=require('../sessoes/modelos.cjs');
const {classificarResultado}=require('../funcional/classificacao.cjs');
const {linhasRelatorio,modeloRelatorio}=require('../relatorios/pdf.cjs');
const {sessao}=require('../sessoes/contrato.cjs');
const {cadastro}=require('../avaliados/cadastro.cjs');
const {novoId}=require('../nucleo/contratos.cjs');
/** @type {ReadonlyArray<[string,string,string,()=>boolean,string?]>} */
const rapidos=Object.freeze([
 ['D-R91-01','Baterias etárias: 18–59 somente Cooper; 60+ seis SFT','Avaliações',()=>testesDoModelo('adulto-18-59').map(t=>t.id).join(',')==='cooper-12min-v1'&&testesDoModelo('senior-60-mais').length===6&&!idadeCompativel('adulto-18-59',60)&&idadeCompativel('senior-60-mais',60)],
 ['D-R91-02','Cooper: classe por idade/sexo e limites da referência','Funcional',()=>classificarResultado('cooper-12min-v1',2500,30,'masculina')==='Boa'&&classificarResultado('cooper-12min-v1',2500,30,'feminina')==='Superior'&&classificarResultado('cooper-12min-v1',2500,30,'nao-informada')===null],
 ['D-R91-03','SFT: sentido do tempo, conversão de unidade e idade','Funcional',()=>classificarResultado('sft-244-v1',3.7,60,'masculina')==='Acima da média'&&classificarResultado('sft-alcance-sentado-v1',-6.35,60,'masculina')==='Na faixa de referência'&&classificarResultado('sft-cadeira-30s-v1',15,95,'feminina')===null],
 ['D-R91-04','PDF: identificação do avaliador e classificação funcional na coluna','Relatórios',()=>{const id=novoId(),p={id,dados:cadastro({nome:'Sintético',nascimento:'1995-01-01',categoria:'masculina'})},t='cooper-12min-v1',s=sessao({avaliadoId:id,data:'2025-01-01',modelo:'funcional',estado:'concluida',resultados:{[t]:2500},testeIds:{[t]:novoId()}}),l=linhasRelatorio(p,{id:novoId(),dados:s},true,'Sintético'),d=modeloRelatorio(l);return l.includes('Avaliador: Sintético')&&d.secoes.some(x=>x.titulo==='Resultados funcionais'&&x.tabela?.linhas.some(x=>x[2]==='Boa'))&&!l.some(x=>x.startsWith('Ressalva:'));}]
]);
module.exports={rapidos};
