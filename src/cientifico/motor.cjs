// @ts-check
'use strict';

const {numero}=require('../numeros.cjs');

const FORMULAS=Object.freeze({
  'forca-n-v1':{unidade:'N',fonte:'NIST SP 811 B.9',variaveis:['forca','unidade'],populacao:'Conversão de unidade',limite:'N ou kgf explícitos'},
  'media-v1':{unidade:'unidade de entrada',fonte:'Média aritmética',variaveis:['tentativas válidas'],populacao:'Descritiva',limite:'Mesma grandeza e protocolo'},
  'simetria-v1':{unidade:'%',fonte:'Definição operacional documentada',variaveis:['máximo direito','máximo esquerdo'],populacao:'Descritiva',limite:'Par compatível e maior valor positivo'},
  'velocidade-v1':{unidade:'m/s',fonte:'Definição de velocidade média',variaveis:['distância','tempo'],populacao:'Descritiva',limite:'Distância e tempo positivos'},
  'siri-v1':{unidade:'%',fonte:'Siri, PMID 8286893',variaveis:['densidade corporal em g/cm³'],populacao:'Conforme modelo de densidade',limite:'Densidade positiva; saída entre 0 e 100'},
  'mobilidade-v1':{unidade:'cm',fonte:'Powden et al., PMID 25704110 para joelho à parede',variaveis:['distância','lado','protocolo'],populacao:'Descritiva',limite:'Sem conversão para graus'},
  'duracao-v1':{unidade:'s',fonte:'Relógio monotônico e procedimento selecionado',variaveis:['tempo','interrupção'],populacao:'Descritiva',limite:'Somente tentativas não interrompidas'},
  'repeticoes-v1':{unidade:'rep.',fonte:'Contagem por procedimento versionado',variaveis:['repetições','janela de tempo quando aplicável'],populacao:'Descritiva',limite:'Número inteiro, sem classificação automática'},
  'fisica-v1':{unidade:'conforme protocolo',fonte:'Jackson–Pollock, Siri e catálogo F08',variaveis:['medidas originais','idade','protocolo'],populacao:'Conforme referência escolhida',limite:'Consultar o contrato físico'},
});

/** Converte força sem interpretar massa como força. @param {unknown} valor @param {string} unidade */
function forcaNewton(valor,unidade) {
  const n=numero(valor);
  if(n===null||n<0||(unidade!=='N'&&unidade!=='kgf'))return null;
  const resultado=n*(unidade==='kgf'?9.80665:1);
  return Number.isFinite(resultado)&&resultado<=100000?resultado:null;
}

/** Calcula somente razão finita com denominador positivo. @param {number} n @param {number} d */
function razao(n,d) {
  if (!Number.isFinite(n)||!Number.isFinite(d)||d<=0)return null;
  const r=n/d;
  return Number.isFinite(r)&&(r!==0||n===0)?r:null;
}

/** Normaliza a diferença pela maior força do par. @param {number} direita @param {number} esquerda */
function simetria(direita,esquerda) {
  if(!Number.isFinite(direita)||!Number.isFinite(esquerda)||direita<0||esquerda<0)return null;
  const diferenca=Math.abs(direita-esquerda), maior=Math.max(direita,esquerda);
  const proporcao=razao(diferenca,maior);
  return {direita,esquerda,diferenca,assimetria:proporcao===null?null:proporcao*100,
    indice:proporcao===null?null:(1-proporcao)*100,lado:direita===esquerda?'Empate':direita>esquerda?'Direito':'Esquerdo'};
}
 /** Converte densidade corporal em estimativa percentual de Siri. @param {number} densidade */
function siri(densidade){
  const termos=razao(495,densidade);
  if(termos===null)return null;
  const gordura=termos-450;
  return gordura>=0&&gordura<=100?gordura:null;
}
module.exports={siri,FORMULAS,forcaNewton,razao,simetria};
