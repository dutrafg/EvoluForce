// @ts-check
'use strict';
const {codificar,decodificar,tamanhoBase64}=require('../../seguranca/envelope.cjs');
/** @type {[string,string,()=>boolean][]} */
const casos=[
 ['ESTABRESID01','Base64 rejeita padding não canônico e caracteres estranhos',()=>['AB==','AAF=','AA=A','A A=','AAAA\n','====','AA==AAAA'].every(s=>tamanhoBase64(s,1,100)===null)],
 ['ESTABRESID02','Base64 em blocos preserva fronteiras e restos de bytes',()=>[8189,8190,8191,8192,24576,24577,65537].every(n=>{const a=Uint8Array.from({length:n},(_,i)=>i%256);const s=codificar(a),b=decodificar(s,n,n);return tamanhoBase64(s,n,n)===n&&!!b&&b.every((v,i)=>v===a[i]);})],
 ['ESTABRESID03','Validação estrutural não aceita cifra abaixo da tag nem acima do limite',()=>tamanhoBase64('AA==',16,32)===null&&tamanhoBase64('AAAA',1,2)===null&&tamanhoBase64('AAA=',2,2)===2],
];
module.exports=casos;
