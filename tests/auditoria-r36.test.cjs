'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {webcrypto,randomUUID}=require('node:crypto');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const {cifrarSegmentado}=require('../src/armazenamento/segmentos-ensaio.cjs');
const {criarRepositorioSegmentado}=require('../src/armazenamento/segmentos-transacao.cjs');
const {baixarLocal}=require('../src/interface/download-local.cjs');
const {csvResultados}=require('../src/relatorios/csv.cjs');
const hoje=()=> '2026-12-15',senha='senha-sintetica-r36-123';
for(const [id,nome,fn] of require('../src/verificacoes/estabilizacao-r36.cjs'))test(id+' '+nome,()=>assert.equal(fn(),true));
// Adaptador somente leitura: comprova que a autenticação falha antes de solicitar escrita.
// Não emula commits, quota ou atomicidade do IndexedDB nativo.
function bancoLeitura(arquivo){let escritas=0;const {segmentos,...meta}=arquivo;
 const db={name:'evoluforce-segmentos-p0-ensaio-'+randomUUID(),version:1,transaction(nomes,modo){
  if(modo!=='readonly'){escritas++;throw Error('ESCRITA_NAO_ESPERADA');}
  let pendentes=0,abortada=false;const tx={abort(){abortada=true;queueMicrotask(()=>tx.onabort?.());},objectStore(nome){return {get(chave){const r={};pendentes++;queueMicrotask(()=>{if(abortada)return;r.result=nome==='manifestos'?(chave==='atual'?meta:undefined):segmentos[chave[1]];r.onsuccess?.();if(--pendentes===0&&!abortada)queueMicrotask(()=>tx.oncomplete?.());});return r;}};}};return tx;
 }};return {db,escritas:()=>escritas};}
test('P0: publicação com senha errada ou revisão obsoleta é recusada antes de escrever',async()=>{
 const estado=criarCadastro(webcrypto,hoje).snapshot(),arquivo=await cifrarSegmentado(webcrypto,hoje,estado,senha),b=bancoLeitura(arquivo),repo=criarRepositorioSegmentado(b.db,webcrypto,hoje);
 await assert.rejects(repo.publicar(estado,'senha-incorreta-r36-123',arquivo.id),/SEGMENTADO_NAO_AUTENTICADO/);
 await assert.rejects(repo.publicar(estado,senha,null),/CONFLITO_REVISAO/);
 assert.equal(b.escritas(),0);assert.deepEqual((await repo.abrir(senha)).estado,estado);
});
test('P0: publicação não substitui uma geração com segmento adulterado',async()=>{
 const estado=criarCadastro(webcrypto,hoje).snapshot(),arquivo=await cifrarSegmentado(webcrypto,hoje,estado,senha);const s=arquivo.segmentos[0];s.cifra=(s.cifra[0]==='A'?'B':'A')+s.cifra.slice(1);
 const b=bancoLeitura(arquivo),repo=criarRepositorioSegmentado(b.db,webcrypto,hoje);await assert.rejects(repo.publicar(estado,senha,arquivo.id),/SEGMENTADO_NAO_AUTENTICADO/);assert.equal(b.escritas(),0);
});
test('P1: falha de agendamento de download revoga URL e remove link',()=>{
 let revogadas=[],removidos=0;const doc={body:{append(){}},createElement:()=>({click(){},remove(){removidos++;}})};
 assert.throws(()=>baixarLocal(doc,new Blob(['sintético']),'teste',{urls:{createObjectURL:()=> 'blob:teste',revokeObjectURL:u=>revogadas.push(u)},agendar:()=>{throw Error('SEM_AGENDAMENTO');}}),/SEM_AGENDAMENTO/);
 assert.deepEqual(revogadas,['blob:teste']);assert.equal(removidos,1);
});
test('P2: CSV de resultados conserva valor negativo sem prefixo de texto',()=>{
 const s=csvResultados([{id:'ficha',turma:'-1+2',linhas:[{id:'sessao',data:hoje(),indicadores:[{grupo:'SFT',nome:'Alcance',unidade:'cm',valor:-4.5,origem:'sintética',comparavel:true}]}]}]);assert.match(s,/"cm";"-4\.5"/);assert.ok(s.includes('"\'-1+2"'));
});

// A simulação isola a resolução do diálogo, sem alegar teste de leitor de tela.
test('P2: falha ao restaurar o foco não deixa a confirmação pendente',async()=>{
 const antigos=[global.HTMLElement,global.HTMLDialogElement,global.HTMLButtonElement];
 class Elemento{constructor(){this.isConnected=true;}focus(){} }
 class Dialogo extends Elemento{addEventListener(n,fn){this.evento=fn;}removeEventListener(){this.evento=null;}showModal(){this.open=true;}close(){this.open=false;this.evento();}}
 global.HTMLElement=Elemento;global.HTMLDialogElement=Dialogo;global.HTMLButtonElement=Elemento;
 try{const d=new Dialogo(),sim=new Elemento(),nao=new Elemento(),texto=new Elemento(),ativo=new Elemento();ativo.focus=()=>{throw Error('FOCO_INDISPONIVEL');};
 const mapa={'confirmacao':d,'confirmacao-sim':sim,'confirmacao-nao':nao,'confirmacao-texto':texto};const doc={getElementById:id=>mapa[id],activeElement:ativo};
 const {confirmarAcao}=require('../src/interface/dialogos.cjs');const resposta=confirmarAcao(doc,'Teste');sim.onclick();assert.equal(await resposta,true);
 const segunda=confirmarAcao(doc,'Teste novamente');nao.onclick();assert.equal(await segunda,false);
 }finally{[global.HTMLElement,global.HTMLDialogElement,global.HTMLButtonElement]=antigos;}
});
