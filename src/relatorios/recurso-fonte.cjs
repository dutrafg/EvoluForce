// @ts-check
'use strict';
// Em Node, deriva o recurso da fonte original. A build substitui este módulo
// pelo mesmo objeto comprimido, sem incluir a ferramenta Node ou a fonte bruta.
const {compactarFonte}=require('../../tools/compactar-fonte.cjs');
module.exports=Object.freeze(compactarFonte(require('./fonte-unicode.cjs')));
