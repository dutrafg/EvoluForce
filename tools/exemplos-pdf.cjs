// Gera exemplos exclusivamente fictícios para inspeção visual dos relatórios.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {gerar}=require('../src/relatorios/pdf.cjs');
const {padrao}=require('../src/relatorios/preferencias.cjs');
const {montar}=require('../src/relatorios/conteudo.cjs');
const destino=path.join(__dirname,'../exemplos-pdf');fs.mkdirSync(destino,{recursive:true});
const profissional={...padrao(),nome:'Profissional de ensaio',cref:'CREF fictício',estabelecimento:'Centro de ensaio'};
const indicador=(valor)=>({chave:'ensaio-peso',nome:'Peso',grupo:'Composição corporal',unidade:'kg',origem:JSON.stringify(['bia','manual-v1','equipamento de ensaio']),comparavel:true,valor});
const dados=[{id:'ensaio-1',data:'2026-01-10',indicadores:[indicador(80)]},{id:'ensaio-2',data:'2026-02-10',indicadores:[indicador(79.5)]}];
for(const [nome,linhas] of [['individual',dados.slice(0,1)],['comparativo',dados],['estatistico',Array.from({length:100},(_,i)=>({...dados[i%2],id:'ensaio-'+i,data:new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10),indicadores:[indicador(80-i/100)]}))]]){
  const documento=montar(linhas,'Pessoa fictícia','Parecer de demonstração. Nenhuma interpretação clínica automática.',[],nome==='individual'?'individual':nome==='comparativo'?'comparativo':'periodo');
  documento.titulo='Relatório '+nome;
  fs.writeFileSync(path.join(destino,nome+'.pdf'),gerar(documento,profissional));
}
