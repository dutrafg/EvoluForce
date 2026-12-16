'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {gerar,escapar}=require('../src/relatorios/pdf.cjs');
const {padrao,validar}=require('../src/relatorios/preferencias.cjs');
const {executarModo}=require('../src/diagnostico-modos.cjs');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
test('PDF A4 paginado tem offsets válidos, acentos e seções extensas',()=>{
  const bytes=gerar({titulo:'Avaliação física',subtitulo:'Pessoa fictícia',secoes:[{titulo:'Medidas',linhas:Array.from({length:150},(_,i)=>'Medida '+i+' · Coração (cm)'),grafico:[1,2,3]}]},padrao());
  const s=new TextDecoder().decode(bytes);
  assert.ok(s.startsWith('%PDF-1.4'));assert.match(s,/\/MediaBox \[0 0 595 842\]/);
  assert.match(s,/\/Count [2-9]/);assert.equal(escapar('a(b)'), 'a\\(b\\)');
  const off=Number(s.match(/startxref\n(\d+)/)[1]);assert.equal(s.slice(off,off+4),'xref');
});
test('PDF incorpora fonte Unicode para símbolos científicos e preserva extração',()=>{
  const bytes=gerar({titulo:'Força → Δ ≤ ≥',subtitulo:'Músculo α β',secoes:[{titulo:'Resultados',linhas:['Razão α/β → ✓']} ]},padrao());
  const pdf=new TextDecoder().decode(bytes);
  assert.match(pdf,/\/Subtype \/Type0/);
  assert.match(pdf,/\/FontFile2/);
  assert.match(pdf,/\/ToUnicode/);
  const offset=Number(pdf.match(/startxref\n(\d+)/)?.[1]);assert.equal(pdf.slice(offset,offset+4),'xref');
});
test('Preferências profissionais são validadas e incluídas no estado cifrável',()=>{
  assert.throws(()=>validar({...padrao(),cor:'url(x)'}));
  const c=criarCadastro(require('node:crypto').webcrypto,()=> '2026-12-15');
  c.salvarPreferenciasRelatorio({...padrao(),nome:'Profissional fictício'});
  const restaurado=criarCadastro(require('node:crypto').webcrypto,()=> '2026-12-15',c.snapshot());
  assert.equal(restaurado.preferenciasRelatorio().nome,'Profissional fictício');
});
test('Diagnóstico informa progresso e cancelamento sem inventar PASS',async()=>{
  let parar=false,ultimo=0;
  const r=await executarModo('completo',{cancelado:()=>parar,progresso:n=>{ultimo=n;parar=true;}});
  assert.equal(r.cancelado,true);assert.equal(r.executados,ultimo);assert.ok(r.executados<r.total);
});
test('Auditoria executa volumes sintéticos e sinaliza limites nativos',async()=>{
  const r=await executarModo('auditoria',{cancelado:()=>false,progresso:()=>{}});
  assert.equal(r.fail,0);assert.equal(r.externos.filter(x=>x.id.startsWith('VOLUME')).length,4);
  assert.ok(r.externos.some(x=>x.id==='NATIVO'&&['PASS','BLOCKED'].includes(x.status)));
});
