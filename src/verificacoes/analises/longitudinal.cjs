// @ts-check
'use strict';
const {linhas,resumir,comparar,series,descreverOrigem}=require('../../longitudinal/motor.cjs');
const {vazio,validarContexto,copiarContexto}=require('../../contexto.cjs');
const {gerar}=require('../../relatorios/pdf.cjs');
const {padrao,validar}=require('../../relatorios/preferencias.cjs');
const ID='12345678-1234-4123-8123-123456789012',OUTRO='12345678-1234-4123-8123-123456789013';
const item={chave:'x',nome:'Peso',grupo:'Composição corporal',unidade:'kg',origem:'ensaio',comparavel:true,valor:80};
/** Casos independentes de dados reais para os módulos F16–F19. */
module.exports=[
  ['LON01','Contexto vazio preserva ausência',()=>validarContexto(vazio(),new Set()).marcas.length===0],
  ['LON02','Identidade duplicada de mapa é recusada',()=>{const c=vazio();c.mapaId=ID;c.marcas.push({regiao:'joelhos',vista:'anterior',lado:'direito',tipo:'dor relatada',intensidade:'5',observacao:''});try{validarContexto(c,new Set([ID]));}catch{return true;}return false;}],
  ['LON03','Escala subjetiva fora do limite recusada',()=>{const c=vazio();c.mapaId=ID;c.marcas.push({regiao:'joelhos',vista:'anterior',lado:'direito',tipo:'dor relatada',intensidade:'11',observacao:''});try{validarContexto(c,new Set());}catch{return true;}return false;}],
  ['LON04','Cópia de contexto independente',()=>{const c=vazio();c.mapaId=ID;c.marcas.push({regiao:'joelhos',vista:'anterior',lado:'direito',tipo:'dor relatada',intensidade:'5',observacao:''});const n=copiarContexto(c,()=>OUTRO);return n.mapaId===OUTRO&&n.marcas!==c.marcas;}],
  ['LON05','Desvio amostral requer dois valores',()=>resumir([3])?.desvio===null&&resumir([1,2,3])?.desvio===1],
  ['LON06','Variação relativa com base zero indisponível',()=>comparar({...item,valor:0},item)?.relativo===null],
  ['LON07','Origem incompatível bloqueia comparação',()=>comparar(item,{...item,chave:'outra'})===null],
  ['LON08','Percentuais são comparados em pontos percentuais',()=>comparar({...item,unidade:'%',valor:20},{...item,unidade:'%',valor:22})?.unidade==='p.p.'],
  ['LON09','Séries mantêm resultado estável',()=>series([{id:ID,data:'2026-01-01',indicadores:[item]},{id:OUTRO,data:'2026-02-01',indicadores:[item]}])[0].pontos.length===2],
  ['LON10','Rascunho é excluído da consulta',()=>linhas(ID,[{id:OUTRO,avaliadoId:ID,estado:'rascunho',data:'2026-01-01',avaliacoes:[],campos:{},revisao:1,criadaEm:'2026-01-01',alteradaEm:'2026-01-01'}],[]).length===0],
  ['LON11','Preferências profissionais têm cor válida',()=>{try{validar({...padrao(),cor:'url(x)'});}catch{return true;}return false;}],
  ['LON13','Medição independente preservada na consulta',()=>linhas(ID,[],[{id:OUTRO,avaliadoId:ID,metodo:'bia',data:'2026-01-01',equipamento:'Ensaio',protocolo:'manual-v1',idade:null,medidas:{peso:80,gordura:25},observacao:''}])[0]?.indicadores.some(i=>i.nome==='Massa gorda'&&i.valor===20)===true],
  ['LON14','Unidade incompatível bloqueia comparação',()=>comparar(item,{...item,unidade:'cm'})===null],
  ['LON15','Origem incompatível mesmo com chave igual',()=>comparar(item,{...item,origem:'outra'})===null],
  ['LON16','Overflow estatístico não publica resultado infinito',()=>resumir([Number.MAX_VALUE,Number.MAX_VALUE])===null],
  ['LON12','PDF local contém assinatura e referências',()=>{const s=new TextDecoder().decode(gerar({titulo:'Ensaio',subtitulo:'Fictício',secoes:[{titulo:'Dados',linhas:['Peso']} ]},padrao()));return s.startsWith('%PDF-1.4')&&s.includes('xref');}],
  ['LON17','PDF incorpora fonte para símbolos científicos',()=>{const s=new TextDecoder().decode(gerar({titulo:'Força → Δ ≤ ≥',subtitulo:'',secoes:[{titulo:'Medidas',linhas:['Razão α/β']} ]},padrao()));return s.includes('/FontFile2')&&s.includes('/ToUnicode')&&s.includes('/Subtype /Type0');}],
];
