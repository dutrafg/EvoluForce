// @ts-check
'use strict';
const {normalizarPerfil}=require('../avaliados/contrato.cjs');
const LIMITE_CSV=1024*1024, LIMITE_LINHAS=500;
/** Lê CSV UTF-8 com ponto e vírgula e aspas duplicadas; não executa fórmulas.
 * @param {string} texto @param {string} hoje */
function prepararImportacao(texto,hoje){
  if(typeof texto!=='string'||new TextEncoder().encode(texto).length>LIMITE_CSV)throw Error('CSV_LIMITE');
  texto=texto.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n');
  /** @type {string[][]} */const linhas=[];
  /** @type {string[]} */
  let linha=[];let campo='',aspas=false,fechado=false;
  function celula(){linha.push(campo);campo='';fechado=false;if(linha.length>3)throw Error('CSV_COLUNAS');}
  function registro(){celula();if(linha.some(v=>v!==''))linhas.push(linha);linha=[];if(linhas.length>LIMITE_LINHAS+1)throw Error('CSV_LIMITE');}
  for(let i=0;i<texto.length;i++){
    const c=texto[i];if(aspas){if(c==='"'){if(texto[i+1]==='"'){campo+='"';i++;}else{aspas=false;fechado=true;}}else campo+=c;continue;}
    if(c===';'){celula();continue;}if(c==='\n'){registro();continue;}
    if(fechado)throw Error('CSV_ASPAS');if(c==='"'){if(campo)throw Error('CSV_ASPAS');aspas=true;}else campo+=c;
  }
  if(aspas)throw Error('CSV_ASPAS');if(campo||linha.length||fechado)registro();
  // Não confunde um único campo entre aspas com três colunas reais.
  const cabecalho=linhas.shift();
  if(!cabecalho||cabecalho.length!==3||!cabecalho.every((v,i)=>v.toLowerCase()===['nome','nascimento','turma'][i])||!linhas.length)throw Error('CSV_CABECALHO');
  return linhas.map(l=>{
    if(l.length!==3)throw Error('CSV_COLUNAS');
    const [nome,nascimento,turma]=l;
    const p=normalizarPerfil({nome,nascimento,turma,objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''},hoje);
    if(!p)throw Error('CSV_PERFIL');return p;
  });
}
module.exports={prepararImportacao,LIMITE_CSV,LIMITE_LINHAS};
