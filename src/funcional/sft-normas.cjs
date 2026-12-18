// @ts-check
'use strict';
// Tabelas históricas recuperadas da versão própria HOM34 (linhas 5147–5179), fonte UDESC p. 6–9.
// Preservar valores impressos e ambiguidades; não converter unidades por presunção.
const FONTE='SFT · tabela do PDF fornecido · v1 (p. 6–9)';
// Não transforma uma transcrição histórica em norma científica validada.
const AVISO_NORMA='Classificação experimental (pdf-v1). Unidades e limites normativos em revisão; não utilizar para decisões clínicas.';
const CLASSES=['Muito fraco','Fraco','Regular','Bom','Muito bom'];
// Cada coluna etária contém os cinco intervalos inclusivos, na ordem acima.
// null = extremo aberto; pares [mínimo, máximo]. Preservamos as inconsistências impressas.
const TABELAS={
 'sft-cadeira-v1':{
 feminino:[[[null,12],[13,15],[16,17],[18,20],[21,null]],[[null,12],[13,14],[15,16],[17,19],[20,null]],[[null,11],[12,13],[14,16],[17,18],[19,null]],[[null,10],[11,13],[13,15],[16,18],[19,null]],[[null,10],[11,12],[13,14],[15,16],[17,null]],[[null,9],[10,11],[12,13],[14,15],[16,null]],[[null,8],[9,10],[11,12],[12,15],[15,null]]],
 masculino:[[[null,13],[14,15],[16,17],[18,20],[21,null]],[[null,11],[12,14],[15,16],[17,19],[20,null]],[[null,11],[12,13],[14,16],[17,18],[19,null]],[[null,10],[11,13],[14,15],[16,18],[19,null]],[[null,9],[10,11],[12,13],[14,16],[17,null]],[[null,7],[8,10],[11,12],[13,15],[16,null]],[[null,7],[8,9],[9,11],[11,13],[14,null]]]},
 'sft-braco-v1':{
 masculino:[[[null,15],[16,18],[19,20],[21,23],[24,null]],[[null,14],[15,17],[18,20],[21,23],[24,null]],[[null,13],[14,16],[17,19],[20,22],[23,null]],[[null,12],[13,15],[16,17],[18,20],[21,null]],[[null,12],[13,15],[15,17],[18,20],[21,null]],[[null,10],[11,13],[14,15],[16,17],[18,null]],[[null,9],[10,11],[12,13],[14,15],[16,null]]],
 feminino:[[[null,13],[14,15],[16,18],[19,21],[22,null]],[[null,11],[12,14],[15,17],[18,20],[21,null]],[[null,11],[12,14],[15,16],[17,19],[20,null]],[[null,10],[11,13],[14,16],[17,18],[19,null]],[[null,9],[10,11],[12,14],[15,17],[18,null]],[[null,7],[8,10],[11,13],[14,16],[17,null]],[[null,6],[7,9],[10,11],[12,14],[15,null]]]},
 'sft-alcance-v1':{
 masculino:[[[null,-3.4],[-3.3,-0.6],[-0.5,1.8],[1.9,4.6],[4.7,null]],[[null,-3.9],[-3.8,-1.1],[-1,1.1],[1.2,3.9],[4,null]],[[null,-3.9],[-3.8,-1.2],[-1.1,1.1],[1.2,3.8],[3.9,null]],[[null,-5],[-4.9,-2.3],[-2.2,0.1],[0,2.8],[2.9,null]],[[null,-6.2],[-6.1,-3.2],[-3.1,-0.8],[-0.7,2.2],[2.3,null]],[[null,-5.9],[-5.8,-3.5],[-3.4,-1.3],[-1.2,1.1],[1.2,null]],[[null,-7.2],[-7.1,-4.7],[-4.6,-2.5],[-2.4,0],[0.1,null]]],
 feminino:[[[null,-1.3],[-1.2,1.1],[1.2,3.1],[3.2,5.5],[5.6,null]],[[null,-1],[-0.9,1.1],[1.2,2.9],[3,5],[5.1,null]],[[null,-1.7],[-1.6,0.5],[0.6,2.3],[2.4,4.5],[4.6,null]],[[null,-2],[-1.9,0.2],[0.3,2.1],[2.2,4.4],[4.5,null]],[[null,-2.6],[-2.5,-0.4],[-0.3,1.4],[1.5,3.6],[3.7,null]],[[null,-3.2],[-3.1,-1],[-0.9,0.8],[0.9,3],[3.1,null]],[[null,-5.1],[-5,-2.7],[-2.6,-0.7],[-0.6,1.7],[1.8,null]]]},
 'sft-costas-v1':{
 masculino:[[[null,-7.4],[-7.3,-4.6],[-4.5,-2.2],[-2.1,0.6],[0.7,null]],[[null,-8.2],[-8.1,-5.3],[-5.2,-2.9],[-2.8,0],[0.1,null]],[[null,-8.6],[-8.5,-5.7],[-5.6,-3.3],[-3.2,-0.4],[-0.3,null]],[[null,-9.9],[-9.8,-6.9],[-6.8,-4.31],[-4.2,-1.3],[-1.2,null]],[[null,-10.5],[-10.4,-7.1],[-7,-4.3],[-4.2,-1.2],[-1.1,null]],[[null,-10.2],[-10,-7.4],[-7.3,-5],[-4.9,-2.2],[-2.1,null]],[[null,-11.2],[-11.1,-8.4],[-8.3,-6],[-5.9,-3.2],[-3.1,null]]],
 feminino:[[[null,-3.6],[-3.5,-1.6],[-1.5,0.2],[0.3,1.9],[2,null]],[[null,-4.3],[-4.2,-2.1],[-2,-0.3],[-0.2,1.9],[2,null]],[[null,-4.9],[-4.8,-2.6],[-2.5,-0.8],[-0.7,1.5],[1.6,null]],[[null,-5.5],[-5.4,-3.1],[-3,-1.1],[-1,1.3],[1.4,null]],[[null,-6.1],[-6,-3.7],[-3.6,-1.6],[-1.5,0.9],[1,null]],[[null,-7.7],[-7.6,-5],[-4.9,-2.8],[-2.7,-0.1],[0,null]],[[null,-8.9],[-8.8,-5.8],[-5.7,-3.2],[-3.1,-0.1],[0,null]]]},
 'sft-agilidade-v1':{
 masculino:[[[5.8,null],[5,5.7],[4.4,4.9],[3.6,4.3],[null,3.5]],[[6.1,null],[5.4,6],[4.8,5.3],[4.1,4.7],[null,4]],[[6.4,null],[5.6,6.3],[5,5.5],[4.2,4.9],[null,4.1]],[[7.5,null],[6.4,7.4],[5.4,6.3],[4.3,5.3],[null,4.2]],[[7.9,null],[6.9,7.8],[6,6.8],[4.9,5.9],[null,4.8]],[[9.4,null],[7.9,9.3],[6.5,7.8],[5,6.4],[null,4.9]],[[10.5,null],[8.8,10.4],[7.4,8.7],[5.7,7.3],[null,5.6]]],
 feminino:[[[6.2,null],[5.5,6.1],[4.9,5.4],[4.2,4.8],[null,4.1]],[[6.6,null],[5.9,6.5],[5.3,5.8],[4.6,5.2],[null,4.5]],[[7.3,null],[6.4,7.2],[5.6,6.3],[4.7,5.5],[null,4.6]],[[7.6,null],[6.7,7.5],[5.9,6.6],[5,5.8],[null,4.9]],[[9,null],[7.8,8.9],[6.7,7.7],[5.4,6.6],[null,5.3]],[[10,null],[8.5,9.9],[7.3,8.4],[5.8,7.2],[null,5.7]],[[12.1,null],[10.2,12],[8.6,10.1],[6.7,8.5],[null,6.6]]]},
 'sft-caminhada-v1':{
 masculino:[[[null,597],[598,651],[652,697],[698,751],[752,null]],[[null,544],[545,605],[606,657],[658,718],[719,null]],[[null,526],[527,586],[587,638],[639,698],[699,null]],[[null,449],[450,524],[525,586],[587,661],[662,null]],[[null,423],[424,494],[495,554],[555,625],[626,null]],[[null,358],[359,442],[443,512],[513,596],[697,null]],[[null,279],[280,366],[367,440],[441,527],[528,null]]],
 feminino:[[[null,532],[533,582],[583,624],[625,674],[675,null]],[[null,483],[484,543],[544,593],[594,653],[654,null]],[[null,466],[467,524],[525,572],[573,630],[631,null]],[[null,413],[414,480],[481,538],[539,605],[606,null]],[[null,364],[365,433],[434,491],[492,560],[561,null]],[[null,318],[319,394],[395,458],[459,534],[535,null]],[[null,251],[252,326],[327,388],[389,463],[464,null]]]}
};
/** Classifica somente um valor pertencente a exatamente um intervalo da fonte. @param {string} protocolo @param {number|null} valor @param {number|null} idade @param {string} sexo */
function classificar(protocolo,valor,idade,sexo){
 const falha=(/** @type {string} */ motivo)=>({classe:null,pontos:null,valor,valorBruto:valor,faixa:null,motivo});
 if(!Object.hasOwn(TABELAS,protocolo))return falha('Teste sem tabela SFT.');
 if(idade===null||!Number.isInteger(idade)||idade<60||idade>94)return falha('Sem referência para a idade (60 a 94 anos).');
 if(sexo!=='masculino'&&sexo!=='feminino')return falha('Informe o sexo de referência no cadastro.');
 if(valor===null||!Number.isFinite(valor))return falha('Aguardando resultado válido.');
 // Repetições fracionárias, distâncias negativas na caminhada e tempos não positivos não são medições válidas.
 if((protocolo==='sft-cadeira-v1'||protocolo==='sft-braco-v1')&&(!Number.isInteger(valor)||valor<0||valor>10000))return falha('Número de repetições inválido.');
 if(protocolo==='sft-caminhada-v1'&&(valor<0||valor>10000))return falha('Distância de caminhada inválida.');
 if(protocolo==='sft-agilidade-v1'&&(valor<=0||valor>3600))return falha('Tempo de agilidade inválido.');
 if((protocolo==='sft-alcance-v1'||protocolo==='sft-costas-v1')&&Math.abs(valor)>500)return falha('Distância de alcance inválida.');
 const p=/** @type {keyof typeof TABELAS} */(protocolo), faixa=Math.floor((idade-60)/5), base=60+faixa*5;
 const inteiro=p==='sft-cadeira-v1'||p==='sft-braco-v1'||p==='sft-caminhada-v1';
 // A tabela tem passos inteiros (rep./m) ou décimos (cm/s). Mantém o bruto no registro.
 const v=inteiro?Math.round(valor):Math.round(valor*10)/10;
 const intervalos=TABELAS[p][sexo][faixa];
 const matches=intervalos.map(([a,b],i)=>(a===null||v>=a)&&(b===null||v<=b)?i:-1).filter(i=>i>=0);
 if(matches.length!==1){
   const antes=intervalos.map(([_a,b],i)=>({i,b})).filter(x=>x.b!==null&&x.b<v).sort((a,b)=>Number(b.b)-Number(a.b))[0];
   const depois=intervalos.map(([a,_b],i)=>({i,a})).filter(x=>x.a!==null&&x.a>v).sort((a,b)=>Number(a.a)-Number(b.a))[0];
   const classes=matches.length?matches.map(i=>CLASSES[i]).join(' / '):antes&&depois?[CLASSES[antes.i],CLASSES[depois.i]].join(' / '):'';
   return {...falha((matches.length?'Sobreposição':'Lacuna')+' na tabela fornecida'+(classes?' ('+classes+')':'')+'. Conferir referência.'),valor:v,faixa:`${base}–${base+4}`};
 }
 const i=matches[0], peso=p==='sft-agilidade-v1'||p==='sft-caminhada-v1'?5:2.5;
 return {classe:CLASSES[i],pontos:(i+1)*peso,valor:v,valorBruto:valor,faixa:`${base}–${base+4}`,motivo:''};
}
const EXCECOES_DA_FONTE=Object.freeze([
 {protocolo:'sft-cadeira-v1',sexo:'feminino',idade:75,pagina:6,tipo:'Sobreposição',valores:[13]},
 {protocolo:'sft-cadeira-v1',sexo:'feminino',idade:90,pagina:6,tipo:'Sobreposição',valores:[12,15]},
 {protocolo:'sft-cadeira-v1',sexo:'masculino',idade:90,pagina:6,tipo:'Sobreposição',valores:[9,11]},
 {protocolo:'sft-braco-v1',sexo:'masculino',idade:80,pagina:6,tipo:'Sobreposição',valores:[15]},
 {protocolo:'sft-alcance-v1',sexo:'masculino',idade:75,pagina:7,tipo:'Sobreposição',valores:[0,0.1]},
 {protocolo:'sft-costas-v1',sexo:'masculino',idade:75,pagina:8,tipo:'Lacuna',valores:[-4.3]},
 {protocolo:'sft-costas-v1',sexo:'masculino',idade:85,pagina:8,tipo:'Lacuna',valores:[-10.1]},
 {protocolo:'sft-caminhada-v1',sexo:'masculino',idade:85,pagina:7,tipo:'Lacuna',valores:Array.from({length:100},(_,i)=>597+i)},
]);
/** Varre todos os valores discretos entre os extremos impressos, para revelar novas lacunas ou sobreposições. */
function auditarNormas(){
 const encontrados=[];
 for(const protocolo of Object.keys(TABELAS))for(const sexo of /** @type {const} */(['feminino','masculino']))for(let idade=60;idade<=90;idade+=5){
   const escala=['sft-cadeira-v1','sft-braco-v1','sft-caminhada-v1'].includes(protocolo)?1:10;
   const coluna=TABELAS[/** @type {keyof typeof TABELAS} */(protocolo)][sexo][(idade-60)/5];
   const limites=coluna.flat().filter(/** @returns {x is number} */x=>x!==null);
   const grupos=new Map();
   for(let i=Math.floor(Math.min(...limites)*escala)-1;i<=Math.ceil(Math.max(...limites)*escala)+1;i++){
     const valor=i/escala,r=classificar(protocolo,valor,idade,sexo);
     if(!r.classe){const tipo=r.motivo.split(' ')[0];const valores=grupos.get(tipo)||[];valores.push(valor);grupos.set(tipo,valores);}
   }
   for(const [tipo,valores] of grupos)encontrados.push({protocolo,sexo,idade,tipo,valores});
 }
 const chave=(/** @type {{protocolo:string,sexo:string,idade:number,tipo:string,valores:number[]}} */ e)=>JSON.stringify([e.protocolo,e.sexo,e.idade,e.tipo,e.valores]);
 return {encontrados,integridade:JSON.stringify(encontrados.map(chave).sort())===JSON.stringify(EXCECOES_DA_FONTE.map(chave).sort())};
}

/** Mapeia IDs novos para a referência histórica, sem afirmar equivalência metodológica. */
const MAPA=Object.freeze({'sft-cadeira-30s-v1':'sft-cadeira-v1','sft-flexao-30s-v1':'sft-braco-v1','sft-alcance-sentado-v1':'sft-alcance-v1','sft-costas-v1':'sft-costas-v1','sft-244-v1':'sft-agilidade-v1','sft-6min-v1':'sft-caminhada-v1'});
/** Calcula somente simulação histórica. Na sessão, bloqueia medidas com unidade/carga indefinidas.
 * @param {string} id @param {number|null} valor @param {number} idade @param {string} categoria @param {boolean} [historico] */
function simular(id,valor,idade,categoria,historico=false){
  const protocolo=MAPA[/** @type {keyof typeof MAPA} */(id)];
  const sexo=categoria==='feminina'?'feminino':categoria==='masculina'?'masculino':'nao-informado';
  if(!historico&&!['sft-cadeira-v1','sft-agilidade-v1'].includes(protocolo))return {classe:null,pontos:null,valor,valorBruto:valor,faixa:null,motivo:'Unidade, carga ou contexto do protocolo pendente de validação.'};
  return classificar(protocolo,valor,idade,sexo);
}
/** Texto de simulação para revisão e relatório, sempre rotulado experimental.
 * @param {Record<string,number|null>} resultados @param {{idade:number,categoria:string}|null|undefined} ref */
function linhasSft(resultados,ref){
  if(!ref)return ['SFT: sem classificação — referência experimental não selecionada.'];
  return [...Object.keys(MAPA).filter(id=>resultados[id]!==null&&resultados[id]!==undefined).map(id=>{
    const r=simular(id,resultados[id],ref.idade,ref.categoria);
    return id+': '+(r.classe?'Classificação experimental: '+r.classe+' · faixa '+r.faixa:'Sem classificação: '+r.motivo);
  }),AVISO_NORMA,'Referência histórica UDESC (pdf-v1); não usar para decisões clínicas.'];
}
module.exports={FONTE,AVISO_NORMA,EXCECOES_DA_FONTE,auditarNormas,simular,linhasSft};

