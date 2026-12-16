// @ts-check
'use strict';
const LIMITE_PIXELS=16000000;
/** Valida dimensões declaradas em PNG ou JPEG antes de entregar bytes ao decodificador.
 * Não substitui a validação do decodificador nativo. @param {Uint8Array} bytes
 */
function dimensoesImagem(bytes){
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let w=0,h=0;
  if(bytes.length>=24&&bytes.slice(0,8).every((v,i)=>v===[137,80,78,71,13,10,26,10][i])&&d.getUint32(8)===13&&d.getUint32(12)===0x49484452){
    w=d.getUint32(16);h=d.getUint32(20);
  }else if(bytes.length>=4&&d.getUint16(0)===0xffd8){
    let i=2;
    while(i+3<bytes.length){
      if(bytes[i++]!==255)break;
      while(i<bytes.length&&bytes[i]===255)i++;
      const marca=bytes[i++];if(marca===0xd9||marca===0xda||i+2>bytes.length)break;
      const n=d.getUint16(i);if(n<2||i+n>bytes.length)break;
      if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marca)&&n>=8){h=d.getUint16(i+3);w=d.getUint16(i+5);break;}
      i+=n;
    }
  }
  return w>0&&h>0&&w*h<=LIMITE_PIXELS?{largura:w,altura:h}:null;
}
module.exports={dimensoesImagem,LIMITE_PIXELS};
