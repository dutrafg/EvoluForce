'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const {prepararImportacao}=require('../src/relatorios/csv-importacao.cjs');
const {csvResultados}=require('../src/relatorios/csv.cjs');
const {gerar}=require('../src/relatorios/pdf.cjs');
const {padrao}=require('../src/relatorios/preferencias.cjs');
const hoje=()=> '2026-12-15';
for(const [id,nome,fn] of require('../src/verificacoes/estabilizacao-r35.cjs'))test(id+' '+nome,()=>assert.equal(fn(),true));
test('CSV lote válido publica todos com UUID distinto e uma única revisão',()=>{
 const c=criarCadastro(webcrypto,hoje),lote=prepararImportacao('Nome;Nascimento;Turma\nMaria Silva;2000-01-01;A\nMaria Silva;2000-01-01;B',hoje());
 const anterior=c.snapshot().fundacao.revisao,r=c.incluirLote(lote);assert.equal(r.length,2);assert.notEqual(r[0].id,r[1].id);assert.equal(c.snapshot().fundacao.revisao,anterior+1);
});
test('CSV perfil inválido não altera snapshot',()=>{
 const c=criarCadastro(webcrypto,hoje),lote=prepararImportacao('Nome;Nascimento;Turma\nPessoa A;2000-01-01;A',hoje());const antes=c.snapshot();
 assert.throws(()=>c.incluirLote([...lote,{...lote[0],nome:''}]));assert.deepEqual(c.snapshot(),antes);
});
test('Falha de geração de identidade durante lote não publica primeira linha',()=>{
 let n=0;const crypto={randomUUID(){if(++n>3)throw Error('FALHA_SINTETICA');return webcrypto.randomUUID();}};
 const c=criarCadastro(crypto,hoje),lote=prepararImportacao('Nome;Nascimento;Turma\nPessoa A;2000-01-01;A\nPessoa B;2000-01-01;B',hoje()),antes=c.snapshot();
 assert.throws(()=>c.incluirLote(lote));assert.deepEqual(c.snapshot(),antes);
});
test('Exportação de resultados conserva unidade e protege fórmulas, sem anamnese',()=>{
 const s=csvResultados([{id:'ficha',turma:'=1+1',linhas:[{id:'sessao',data:'2026-12-15',dados:{observacao:'SEGREDO'},indicadores:[{grupo:'Força',nome:'Teste',unidade:'kgf',valor:0,origem:'origem',comparavel:false}]}]}]);
 assert.ok(s.includes('"\'=1+1"'));assert.ok(s.includes('"kgf";"0"'));assert.ok(!s.includes('SEGREDO'));
});
test('PDF com Unicode extremo e rótulo longo conserva área útil e offsets',()=>{
 const dados={titulo:'Avaliação João',subtitulo:'Pessoa 李 😀',secoes:[{titulo:'Seção',linhas:['😀'.repeat(500),'Fim'],barras:[{rotulo:'李'.repeat(1200),valor:50}]}]};
 const s=new TextDecoder().decode(gerar(dados,padrao()));assert.ok(s.includes('[U+674E]'));assert.ok(s.includes('[U+1F600]'));assert.equal(s.slice(Number(s.match(/startxref\n(\d+)/)[1]),Number(s.match(/startxref\n(\d+)/)[1])+4),'xref');
 for(const m of s.matchAll(/1 0 0 1 (\d+) (\d+) Tm/g)){assert.ok(+m[2]>=28&&+m[2]<=765);}
});
