// @ts-check
'use strict';
const {classificar,avaliar,iafg,auditarNormas,descricao}=require('../../funcional/sft-normas.cjs');
const {SFT_ATUAIS}=require('../../funcional/contrato.cjs');
/** @param {import('../../funcional/contrato.cjs').Protocolo} protocolo @param {string} distancia @param {string} tempo @param {string} repeticoes @param {string} [auxilio] */
function teste(protocolo,distancia,tempo,repeticoes,auxilio=''){return {id:'ensaio',protocolo,modo:/** @type {const} */('sintetico'),lado:'direito',condicoes:'',auxilio,equipamentoId:'',tentativas:[{id:'ensaio2',distancia,tempo,repeticoes,observacoes:'',interrupcao:'',fadiga:''}]};}
/** @type {[string,string,()=>boolean][]} */
const casos=[
 ['SFT09','As 84 colunas têm somente as exceções documentadas da fonte',()=>auditarNormas().integridade],
 ['SFT10','Valor bruto e arredondado são explícitos, sem preencher lacunas',()=>descricao(classificar('sft-caminhada-v1',600.4,87,'masculino')).includes('Valor registrado: 600,4')&&classificar('sft-caminhada-v1',650,87,'masculino').motivo.includes('Bom / Muito bom')],
 ['SFT11','Sobreposição preserva as classes envolvidas',()=>classificar('sft-cadeira-v1',13,75,'feminino').motivo.includes('Fraco / Regular')],
 ['SFT01','Idade e sexo selecionam a coluna correta',()=>classificar('sft-cadeira-v1',13,60,'masculino').classe==='Muito fraco'&&classificar('sft-cadeira-v1',13,60,'feminino').classe==='Fraco'&&classificar('sft-cadeira-v1',13,65,'masculino').classe==='Fraco'],
 ['SFT02','Limites inclusivos, idade fora da tabela e sexo ausente',()=>classificar('sft-cadeira-v1',21,64,'feminino').classe==='Muito bom'&&classificar('sft-cadeira-v1',20,94,'feminino').classe==='Muito bom'&&classificar('sft-cadeira-v1',20,95,'feminino').classe===null&&classificar('sft-cadeira-v1',20,59,'feminino').classe===null&&classificar('sft-cadeira-v1',20,65,'').classe===null],
 ['SFT03','Sobreposição e lacuna da fonte não produzem categoria arbitrária',()=>classificar('sft-cadeira-v1',12,90,'feminino').motivo.includes('Sobreposição')&&classificar('sft-caminhada-v1',650,87,'masculino').motivo.includes('Lacuna')&&classificar('sft-alcance-v1',0,76,'masculino').classe===null],
 ['SFT04','Agilidade usa menor tempo e alcance aceita sinal negativo',()=>classificar('sft-agilidade-v1',3.5,60,'masculino').classe==='Muito bom'&&classificar('sft-agilidade-v1',5.8,60,'masculino').classe==='Muito fraco'&&classificar('sft-alcance-v1',-3.4,60,'masculino').classe==='Muito fraco'],
 ['SFT05','Duração incompleta e interrupção não pontuam',()=>{const t=teste('sft-cadeira-v1','','29','22');const a=avaliar(t,60,'feminino');t.tentativas[0].tempo='30';t.tentativas[0].interrupcao='Interrompido';return a.classe===null&&avaliar(t,60,'feminino').classe===null;}],
 ['SFT06','Carga da adaptação e lado informado são exigidos na flexão',()=>{const t=teste('sft-braco-v1','','30','22','2');const a=avaliar(t,60,'feminino');t.auxilio='2.27';return a.classe==='Muito bom'&&avaliar(t,60,'feminino').classe===null;}],
 ['SFT07','IAFG somente com seis testes distintos, máximo de 100 pontos',()=>{const ts=[teste('sft-cadeira-v1','','30','25'),teste('sft-braco-v1','','30','25','2'),teste('sft-alcance-v1','8','',''),teste('sft-costas-v1','5','',''),teste('sft-agilidade-v1','','3',''),teste('sft-caminhada-v1','700','360','')];return ts.length===SFT_ATUAIS.length&&iafg(ts,60,'feminino')===100&&iafg(ts.slice(0,5),60,'feminino')===null&&iafg([...ts,ts[0]],60,'feminino')===null;}],
 ['SFT08','Melhor tentativa válida não considera resultado interrompido',()=>{const t=teste('sft-agilidade-v1','','5.5','');t.tentativas.push({...t.tentativas[0],tempo:'4.5'},{...t.tentativas[0],tempo:'3',interrupcao:'Interrompido'});return avaliar(t,60,'feminino').valor===4.5&&avaliar(t,60,'feminino').classe==='Bom';}],
];
module.exports=casos;
