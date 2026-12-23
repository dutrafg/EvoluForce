// @ts-check
'use strict';
// Jones & Rikli, Journal on Active Aging (2002), tabelas 1/2, p.28:
// https://professor.ufop.br/sites/default/files/lenice/files/senior_fitness_test_rikli02.pdf
// Faixas centrais de 50% por sexo/idade. Polegadas e jardas mantidas como unidade de referência;
// a entrada do aplicativo é convertida exatamente de cm e m. Menor tempo no 8-foot up-and-go é melhor.
const SFT={
 'sft-cadeira-30s-v1':{masculina:[[14,19],[12,18],[12,17],[11,17],[10,15],[8,14],[7,12]],feminina:[[12,17],[11,16],[10,15],[10,15],[9,14],[8,13],[4,11]],divisor:1},
 'sft-flexao-30s-v1':{masculina:[[16,22],[15,21],[14,21],[13,19],[13,19],[11,17],[10,14]],feminina:[[13,19],[12,18],[12,17],[11,17],[10,16],[10,15],[8,13]],divisor:1},
 'sft-alcance-sentado-v1':{masculina:[[-2.5,4],[-3,3],[-3.5,2.5],[-4,2],[-5.5,1.5],[-5.5,.5],[-6.5,-.5]],feminina:[[-.5,5],[-.5,4.5],[-1,4],[-1.5,3.5],[-2,3],[-2.5,2.5],[-4.5,1]],divisor:2.54},
 'sft-costas-v1':{masculina:[[-6.5,0],[-7.5,-1],[-8,-1],[-9,-2],[-9.5,-2],[-10,-3],[-10.5,-4]],feminina:[[-3,1.5],[-3.5,1.5],[-4,1],[-5,.5],[-5.5,0],[-7,-1],[-8,-1]],divisor:2.54},
 'sft-244-v1':{masculina:[[3.8,5.6],[4.3,5.7],[4.2,6],[4.6,7.2],[5.2,7.6],[5.3,8.9],[6.2,10]],feminina:[[4.4,6],[4.8,6.4],[4.9,7.1],[5.2,7.4],[5.7,8.7],[6.2,9.6],[7.3,11.5]],divisor:1},
 'sft-6min-v1':{masculina:[[610,735],[560,700],[545,680],[470,640],[445,605],[380,570],[305,500]],feminina:[[545,660],[500,635],[480,615],[430,585],[385,540],[340,510],[275,440]],divisor:.9144}
};
// Cooper (1982), tabela 1.1 publicada pela CEV/UECE (Comunicado 14/2023, p.3).
// https://www.cev.uece.br/wp-content/uploads/2023/02/comunicado142023cev.pdf
// Limites discretos de 10 m: comparação na resolução da tabela, preservado o valor bruto.
const COOPER={
 masculina:[[2090,2210,2520,2780,3000],[1960,2120,2410,2650,2830],[1900,2100,2410,2520,2720],[1830,2000,2250,2470,2660],[1660,1880,2100,2330,2540],[1400,1650,1940,2130,2490]],
 feminina:[[1610,1910,2090,2310,2430],[1550,1800,1980,2170,2330],[1510,1700,1970,2090,2240],[1420,1590,1800,2010,2160],[1350,1510,1700,1910,2090],[1260,1400,1600,1760,1900]]
};
/** @param {string} id @param {number|null|undefined} valor @param {number|null|undefined} idade @param {string} categoria */
function classificarResultado(id,valor,idade,categoria){
 if(typeof valor!=='number'||!Number.isFinite(valor))return null;
 if(typeof idade!=='number'||!Number.isInteger(idade)||idade<18||idade>150||(categoria!=='masculina'&&categoria!=='feminina'))return null;
 if(id==='cooper-12min-v1'){
   if(valor<0||valor>10000)return null;
   const faixa=idade<20?0:Math.min(5,Math.floor((idade-20)/10)+1),[fraca,media,boa,excelente,superior]=COOPER[categoria][faixa],m=Math.round(valor/10)*10;
   return m<fraca?'Muito fraca':m<media?'Fraca':m<boa?'Média':m<excelente?'Boa':m<=superior?'Excelente':'Superior';
 }
 if(!Object.hasOwn(SFT,id)||idade<60||idade>94)return null;
 if((id==='sft-cadeira-30s-v1'||id==='sft-flexao-30s-v1')&&(!Number.isInteger(valor)||valor<0))return null;
 if(id==='sft-244-v1'&&valor<=0||id==='sft-6min-v1'&&valor<0)return null;
 const tabela=SFT[/** @type {keyof typeof SFT} */(id)], [min,max]=tabela[categoria][Math.floor((idade-60)/5)],v=valor/tabela.divisor,menorMelhor=id==='sft-244-v1',eps=1e-8;
 if(v<min-eps)return menorMelhor?'Acima da média':'Abaixo da média';
 if(v>max+eps)return menorMelhor?'Abaixo da média':'Acima da média';
 return 'Na faixa de referência';
}
const FONTE_SFT='SFT: Jones e Rikli (2002), tabelas 1–2 (60–94 anos); comparação referencial, protocolos padronizados.';
const FONTE_COOPER='Cooper (1982), tabela reproduzida pela CEV/UECE (2023); distância de referência arredondada a 10 m.';
module.exports={classificarResultado,FONTE_SFT,FONTE_COOPER};
