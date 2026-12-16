// @ts-check
'use strict';
const {classificar,auditarNormas}=require('../../funcional/sft-normas.cjs');
const {dimensoesImagem}=require('../../interface/imagem-local.cjs');
const {PRAZO_DOWNLOAD}=require('../../interface/download-local.cjs');
/** Cabeçalho sintético PNG para ensaio do limite de decodificação, não é uma imagem completa.
 * @param {number} w @param {number} h
 */
function png(w,h){const b=new Uint8Array(24);b.set([137,80,78,71,13,10,26,10]);const v=new DataView(b.buffer);v.setUint32(8,13);v.setUint32(12,0x49484452);v.setUint32(16,w);v.setUint32(20,h);return b;}
/** @type {[string,string,()=>boolean][]} */
const casos=[
 ['ESTABPUM01','PNG com dimensões válidas e limite de pixels antes de decodificar',()=>dimensoesImagem(png(160,80))?.altura===80&&!dimensoesImagem(png(10000,10000))],
 ['ESTABPUM02','Conteúdo desconhecido e cabeçalho truncado recusados',()=>!dimensoesImagem(new Uint8Array([1,2,3]))&&!dimensoesImagem(png(160,80).slice(0,20))],
 ['ESTABPUM03','Download automático mantém URL por dois minutos',()=>PRAZO_DOWNLOAD===120000],
 ['ESTABPUM04','SFT não classifica repetição fracionária, negativa ou tempo zero',()=>!classificar('sft-cadeira-v1',13.5,65,'feminino').classe&&!classificar('sft-braco-v1',-1,65,'feminino').classe&&!classificar('sft-agilidade-v1',0,65,'feminino').classe],
 ['ESTABPUM05','Caminhada negativa e alcance fora do contrato são recusados',()=>!classificar('sft-caminhada-v1',-1,65,'feminino').classe&&!classificar('sft-alcance-v1',501,65,'feminino').classe],
 ['ESTABPUM06','Lacunas e sobreposições documentadas permanecem inalteradas',()=>auditarNormas().integridade],
];
module.exports=casos;
