'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {dadosDoAvaliado}=require('../src/privacidade/exportacao.cjs');
const {sinteticos}=require('../src/diagnostico/dados.cjs');
const {sessao}=require('../src/sessoes/contrato.cjs');
const {equipamento}=require('../src/equipamentos/contrato.cjs');
const {validarRegistros}=require('../src/armazenamento/repositorio.cjs');
test('r27: exportação individual, homônimo, revisões, equipamento e preferências isolados',()=>{
 const [p,q]=sinteticos(2),eq={id:crypto.randomUUID(),tipo:'equipamento',rev:1,excluido:false,dados:equipamento({tipo:'cronometro',nome:'Instrumento',edicao:'A'})};
 const s=(p)=>({id:crypto.randomUUID(),tipo:'sessao',rev:1,excluido:false,dados:sessao({avaliadoId:p.id,data:'2025-01-01',modelo:'funcional',estado:'concluida',equipamentoId:eq.id,equipamento:{...eq.dados,rev:1},resultados:{'sft-cadeira-30s-v1':0},testeIds:{'sft-cadeira-30s-v1':crypto.randomUUID()}})});
 const a=s(p),b=s(q),pref={id:crypto.randomUUID(),tipo:'preferencias',rev:1,excluido:false,dados:{profissional:'Ficticio'}};
 const pacote=dadosDoAvaliado([p,q,eq,a,b,pref],p.id);
 assert.equal(validarRegistros(pacote).size,3);assert.deepEqual(new Set(pacote.map(x=>x.id)),new Set([p.id,a.id,eq.id]));assert.equal(pacote.some(x=>x.id===q.id||x.id===b.id||x.id===pref.id),false);
 pacote[0].dados.nome='Alteração';assert.notEqual(p.dados.nome,'Alteração');
});
