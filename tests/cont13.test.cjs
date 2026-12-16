'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {catalogo,diagnostico}=require('../src/diagnostico.cjs');
const {CONSULTAS,expandirConsultas}=require('../src/interface/layout.cjs');
const {contarNomes,filtrarTurma}=require('../src/interface/avaliados/lista.cjs');
const {html}=require('../tools/build.cjs');
const raiz=path.resolve(__dirname,'../src');

test('CONT13: fachadas históricas resolvem exatamente as mesmas implementações',()=>{
  let total=0;
  for(const pasta of ['avaliados','armazenamento','verificacoes']){
    const dir=path.join(raiz,pasta);
    for(const nome of fs.readdirSync(dir).filter(n=>n.endsWith('.cjs'))){
      const origem=path.join(dir,nome),codigo=fs.readFileSync(origem,'utf8');
      const destino=codigo.match(/implementação única no domínio\.\nmodule\.exports=require\('(.+)'\)/)?.[1];
      if(destino){assert.equal(require(origem),require(path.resolve(dir,destino)),nome);total++;}
    }
  }
  assert.equal(total,54);
});
test('CONT13: preserva todos os 482 IDs, nomes e ordem da CONT12',()=>{
  const antigos=catalogo().slice(0,482).map(([id,nome])=>[id,nome]);
  assert.equal(createHash('sha256').update(JSON.stringify(antigos)).digest('hex'),'f8287214cb7327f884f324be3b09b3cfba258544927d4b96218fd690ff40ab8a');
  const d=diagnostico();assert.equal(d.fail,0);assert.equal(d.pass,485);
});
test('CONT13: homônimos, filtros e lista original permanecem independentes',()=>{
  const itens=[{perfil:{nome:'A',turma:'1'}},{perfil:{nome:'A',turma:'2'}},{perfil:{nome:'B',turma:'1'}}];
  const lista=filtrarTurma(itens,'1');assert.equal(lista.length,2);assert.equal(itens.length,3);
  assert.equal(contarNomes(itens).get('A'),2);assert.equal(contarNomes(lista).get('A'),1);
  assert.equal(filtrarTurma(itens,''),itens);assert.deepEqual(filtrarTurma(itens,'3'),[]);
});
test('CONT13: o CSS distribuído expande as consultas nomeadas e recusa nomes desconhecidos',()=>{
  const css=fs.readFileSync(path.join(__dirname,'../tools/estilos.css'),'utf8');
  assert.ok(css.includes('@media --ef-compacto'));
  assert.ok(expandirConsultas(css).includes('@media '+CONSULTAS.compacto));
  assert.throws(()=>expandirConsultas('@media --ef-inexistente {}'),/BREAKPOINT_DESCONHECIDO/);
  assert.doesNotMatch(html().split('<style>')[1].split('</style>')[0],/@media --ef-/);
});
test('CONT13: interfaces de avaliação não criam uma sessão persistente paralela',()=>{
  const pasta=path.join(raiz,'interface/avaliados');
  for(const nome of fs.readdirSync(pasta)){
    const codigo=fs.readFileSync(path.join(pasta,nome),'utf8');
    assert.doesNotMatch(codigo,/\b(?:abrirBanco|abrirServicoIncremental|abrirServico|indexedDB)\s*\(/,nome);
  }
});
