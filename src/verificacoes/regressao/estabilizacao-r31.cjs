// @ts-check
'use strict';
const {clonar}=require('../../nucleo/clonar.cjs');
const {escapar}=require('../../relatorios/pdf.cjs');
const {tendencia}=require('../../longitudinal/apresentacao.cjs');
const {classificar}=require('../../funcional/sft-normas.cjs');
/** Casos sintéticos de manutenção, sem acessar a base profissional. @type {[string,string,()=>boolean][]} */
const casos=[
  ['ESTAB01','Cópia de domínio independente',()=>{const a={lista:[{v:1}]};const b=clonar(a);b.lista[0].v=2;return a.lista[0].v===1;}],
  ['ESTAB02','Símbolos científicos legíveis no PDF',()=>escapar('VO₂ 80 → 75 ≤ ≥ −')==='VO2 80 -> 75 <= >= -'],
  ['ESTAB03','Variação temporal identifica oscilações e ordena sem mutar',()=>{const p=[{data:'2026-03-01',valor:10},{data:'2026-01-01',valor:10},{data:'2026-02-01',valor:12}];const r=tendencia(p);return r?.delta===0&&r.descricao.includes('oscilações')&&p[0].data==='2026-03-01';}],
  ['ESTAB04','Lacuna conhecida do SFT permanece sem classificação',()=>{const r=classificar('sft-caminhada-v1',650,87,'masculino');return r.classe===null&&r.motivo.includes('Lacuna');}],
];
module.exports=casos;
