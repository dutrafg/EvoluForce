// @ts-check
'use strict';

const { validarTestes, calcular, compararPreensao, PROTOCOLOS } = require('../../muscular/contrato.cjs');
const {fase} = require('../../nucleo/versao.cjs');

/** @param {number} n */
const id = n => '12d84110-2a63-4f43-a143-' + String(n).padStart(12,'0');

/** @param {unknown} v */
function rejeita(v) {
  try { validarTestes(v,true); return false; } catch { return true; }
}

/** @param {number} n @param {import('../../muscular/contrato.cjs').Tipo} [tipo] */
function fixture(n,tipo='isometria') {
  /** @type {import('../../muscular/contrato.cjs').Teste} */
  const teste={id:id(n),tipo,modo:'sintetico',campos:{equipamento:'Ensaio',protocolo:PROTOCOLOS[tipo],
    unidade:'kgf',lado:'direito',movimento:'Movimento sintético',grupo:'Grupo sintético',dominante:'direito',
    ajuste:'2',posicao:'Posição sintética'},
  tentativas:[{id:id(n+1),valor:'10,5',descanso:'',desconforto:'',interrupcao:''},
    {id:id(n+2),valor:'15',descanso:'60',desconforto:'',interrupcao:''}]};
  return teste;
}

/** @type {[string,string,()=>boolean][]} */
const casos=[
  ['MUS01','Converte kgf em N e conserva os valores originais',()=>{
    const t=fixture(1), [r]=validarTestes([t],true);
    return r.tentativas[0].valor==='10,5' && Math.abs((calcular(r,75)?.maximo||0)-147.09975)<1e-9;
  }],
  ['MUS02','Calcula mínimo, média, amplitude e força relativa',()=>{
    const t=fixture(4);t.campos.unidade='N';
    const r=calcular(t,'75');
    return r?.minimo===10.5 && r.media===12.75 && r.amplitude===4.5 && r.relativa===0.2;
  }],
  ['MUS03','Tentativa interrompida não compõe resultados',()=>{
    const t=fixture(8);t.tentativas[1].interrupcao='Ensaio interrompido';
    const r=calcular(validarTestes([t],true)[0],null);
    return r?.validas===1 && r.amplitude===null && r.relativa===null;
  }],
  ['MUS04','Somente dados sintéticos e unidades de força explícitas',()=>{
    const t=fixture(12);
    return rejeita([{...t,modo:'real'}]) && rejeita([{...t,campos:{...t.campos,unidade:'kg'}}]);
  }],
  ['MUS05','Rejeita faltas, valores negativos, descanso inválido e IDs duplicados',()=>{
    const t=fixture(16);
    return rejeita([t,t]) && rejeita([{...t,tentativas:[]}])
      && rejeita([{...t,tentativas:[{...t.tentativas[0],valor:'-1'}]}])
      && rejeita([{...t,tentativas:[{...t.tentativas[0],descanso:'-60'}]}]);
  }],
];
if (String(fase)!=='F09') casos.push(
  ['MUS06','Preensão compara máximos somente em pares compatíveis',()=>{
    const d=fixture(20,'preensao'), e=fixture(24,'preensao');
    d.campos.unidade='N';e.campos.unidade='N';e.campos.lado='esquerdo';e.tentativas[1].valor='12';
    const par=compararPreensao(validarTestes([d,e],true));
    e.campos.ajuste='3';
    return par[0]?.diferenca===3 && compararPreensao([d,e]).length===0;
  }],
  ['MUS07','Preensão exige dominância, ajuste e posição; aceita interrupção sem leitura',()=>{
    const t=fixture(28,'preensao');
    t.tentativas=[{...t.tentativas[0],valor:'',interrupcao:'Ensaio interrompido'}];
    return calcular(validarTestes([t],true)[0],null)===null
      && rejeita([{...t,campos:{...t.campos,ajuste:''}}]);
  }],
);
module.exports = casos;
