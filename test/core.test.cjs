'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {novoId,idValido,decimal,idadeEm,dataCivil}=require('../src/nucleo/contratos.cjs');
const {validarRegistros}=require('../src/armazenamento/repositorio.cjs');
const {sinteticos}=require('../src/diagnostico/central.cjs');
const {novoSal,derivar,cifrar,abrir}=require('../src/seguranca/cofre.cjs');
const {cadastro}=require('../src/avaliados/cadastro.cjs');
const {sessao}=require('../src/sessoes/contrato.cjs');
const {resultado}=require('../src/funcional/protocolos.cjs');
const {vo2Cooper,media,velocidade}=require('../src/cientifico/motor.cjs');
const {analisar}=require('../src/longitudinal/motor.cjs');
const {gerarPdf,csv}=require('../src/relatorios/pdf.cjs');
const backup=require('../src/backup/arquivo.cjs');

test('UUID v4 e rejeição de identidade inválida',()=>{assert.ok(idValido(novoId()));assert.equal(idValido('x'),false);});
for(const n of [100,1000,10000,50000])test('Identidades sintéticas distintas e esquema: '+n,()=>assert.equal(validarRegistros(sinteticos(n)).size,n));
test('Colisão e reserva de identidade são reconhecidas',()=>{const [p]=sinteticos(1);assert.throws(()=>validarRegistros([p,{...p,excluido:true,dados:null}]));});
test('Homônimo não altera identidade',()=>{const ps=sinteticos(2);assert.equal(ps[0].dados.nome,ps[1].dados.nome);assert.notEqual(ps[0].id,ps[1].id);});
test('Datas civis e idade',()=>{assert.throws(()=>dataCivil('2024-02-30'));assert.equal(idadeEm('1980-12-31','2020-12-30'),39);assert.equal(idadeEm('1980-12-31','2020-12-31'),40);});
test('Decimal estrito, inclusive zero, ausência e vírgula',()=>{assert.equal(decimal('0'),0);assert.equal(decimal(''),null);assert.equal(decimal('-1,25'),-1.25);for(const v of ['1.234,56','1e3','Infinity','1 000'])assert.throws(()=>decimal(v));});
test('Cadastro inválido não é aceito',()=>assert.throws(()=>cadastro({nome:'',nascimento:'2000-01-01'})));
test('Conflito de vínculo de sessão',()=>{const s={id:novoId(),tipo:'sessao',rev:1,excluido:false,dados:{avaliadoId:novoId(),data:'2025-01-01',modelo:'observacional',estado:'rascunho'}};assert.throws(()=>validarRegistros([s]));});
const base={avaliadoId:novoId(),data:'2025-01-01',modelo:'funcional',estado:'rascunho',resultados:{}};
test('Sessão observacional e conclusão exigem conteúdo',()=>{assert.throws(()=>sessao({...base,modelo:'observacional',estado:'concluida'}));assert.throws(()=>sessao({...base,estado:'concluida'}));assert.equal(sessao({...base,modelo:'observacional',estado:'concluida',observacoes:'Teste'}).estado,'concluida');});
test('Força sem unidade impede conclusão',()=>assert.throws(()=>sessao({...base,modelo:'muscular',estado:'concluida'})));
test('Teste funcional: zero, negativos permitidos só quando aplicável',()=>{assert.equal(resultado('sft-cadeira-30s-v1','0'),0);assert.equal(resultado('sft-alcance-sentado-v1','-4,2'),-4.2);assert.throws(()=>resultado('sft-cadeira-30s-v1','2.1'));assert.throws(()=>resultado('sft-244-v1','0'));});
test('Cooper e cálculos com unidade explícita',()=>{assert.equal(vo2Cooper(0),null);assert.ok(Math.abs(vo2Cooper(2400).valor-42.3544)<1e-6);assert.equal(media([0,null,4]),2);assert.equal(velocidade(10,2),5);assert.throws(()=>velocidade(10,0));});
test('Evolução: zero inicial, protocolos diferentes, mesma data',()=>{const p=[{data:'2025-01-01',valor:0,origem:'a'},{data:'2025-02-01',valor:5,origem:'a'}];assert.equal(analisar(p).percentual,null);assert.equal(analisar(p).diferenca,5);assert.equal(analisar([p[0],{...p[1],origem:'b'}]).comparavel,false);assert.equal(analisar([p[0],{...p[1],data:p[0].data}]).diferenca,null);});
test('Cofre: autenticação, chave não exportável, IV exclusivo e adulteração',async()=>{const sal=novoSal(),k=await derivar('senha-ficticia-123',sal),outra=await derivar('senha-diferente-123',sal);assert.equal(k.extractable,false);const a=await cifrar(k,{x:0},'a'),b=await cifrar(k,{x:0},'a');assert.notEqual(a.iv,b.iv);assert.deepEqual(await abrir(k,a,'a'),{x:0});await assert.rejects(abrir(k,a,'b'),{codigo:'COFRE'});await assert.rejects(abrir(outra,a,'a'),{codigo:'COFRE'});await assert.rejects(abrir(k,{...a,cifra:(a.cifra[0]==='A'?'B':'A')+a.cifra.slice(1)},'a'),{codigo:'COFRE'});});
test('Backup vazio, dados, senha incorreta, versão e truncamento',async()=>{const senha='backup-ficticio-123';for(const registros of [[],sinteticos(3)]){const arquivo=await backup.exportar(registros,senha);assert.deepEqual(await backup.importar(arquivo,senha),registros);await assert.rejects(backup.importar(arquivo,'senha-errada-123'));await assert.rejects(backup.importar(arquivo.slice(0,-5),senha));const x=JSON.parse(arquivo);x.versao=99;await assert.rejects(backup.importar(JSON.stringify(x),senha));}});
test('PDF contém páginas, xref e acentos latinos; CSV não executa fórmula',()=>{const pdf=Buffer.from(gerarPdf(Array(80).fill('Avaliação com acentuação (teste)'))).toString('latin1');assert.ok(pdf.startsWith('%PDF-1.4'));assert.match(pdf,/\/Count [2-9]/);assert.match(pdf,/Avalia/);assert.equal(csv(['=1+1']),"\ufeff\"'=1+1\"");});
const {Repositorio}=require('../src/armazenamento/repositorio.cjs');
/** Adaptador em memória exclusivo dos testes de contrato: não é IndexedDB. */
function adaptador(){
  const estado={meta:null,registros:[],falhar:false};
  return {estado,async ler(){return structuredClone({meta:estado.meta,registros:estado.registros});},async gravar(db,esperada,meta,registros,substituir=false){
    if(estado.falhar)throw new Error('Falha de escrita simulada');
    if((estado.meta?.revisao??null)!==esperada)throw new Error('Conflito simulado');
    const mapa=new Map((substituir?[]:estado.registros).map(r=>[r.id,r]));for(const r of registros)mapa.set(r.id,structuredClone(r));
    estado.meta=structuredClone(meta);estado.registros=[...mapa.values()];
  }};
}
test('Contrato repositório: falha, edição, homônimo, concorrência e reserva',async()=>{
  const io=adaptador(),a=new Repositorio(null,io),b=new Repositorio(null,io),senha='senha-ficticia-123';
  await a.desbloquear(senha);await b.desbloquear(senha);
  const d=cadastro({nome:'Homônimo',nascimento:'1990-01-01'}),id=a.gerarId();
  await a.salvar([{id,tipo:'avaliado',rev:0,dados:d}]);
  await assert.rejects(b.salvar([{id:b.gerarId(),tipo:'avaliado',rev:0,dados:d}]));
  io.estado.falhar=true;await assert.rejects(a.salvar([{id,tipo:'avaliado',rev:1,dados:{...d,nome:'Alterado'}}]));assert.equal(a.obter(id).dados.nome,'Homônimo');
  io.estado.falhar=false;await a.salvar([{id,tipo:'avaliado',rev:1,dados:{...d,nome:'Alterado'}}]);assert.equal(a.obter(id).rev,2);
  await assert.rejects(a.salvar([{id,tipo:'avaliado',rev:2,dados:null,excluido:true}]));
  await a.salvar([{id,tipo:'avaliado',rev:2,dados:{...d,nome:'Alterado',arquivado:true}}]);
  await a.salvar([{id,tipo:'avaliado',rev:3,dados:null,excluido:true}]);assert.equal(a.obter(id),null);
  await assert.rejects(a.salvar([{id,tipo:'avaliado',rev:0,dados:d}]));
  const c=new Repositorio(null,io);await c.desbloquear(senha);assert.equal(c.exportar()[0].excluido,true);
});
test('Contrato repositório: restauração idempotente e adulteração detectada',async()=>{
  const io=adaptador(),a=new Repositorio(null,io);await a.desbloquear('senha-ficticia-123');
  const dados=sinteticos(2);await a.restaurar(dados);assert.equal(a.listar('avaliado').length,2);
  assert.equal((await a.restaurar(dados)).novos,0);assert.equal(a.listar('avaliado').length,2);
  io.estado.registros.pop();const b=new Repositorio(null,io);await assert.rejects(b.desbloquear('senha-ficticia-123'));
});
test('Sessão concluída é imutável, anulação mantém identidade; testes têm UUID',async()=>{
  const io=adaptador(),r=new Repositorio(null,io);await r.desbloquear('senha-ficticia-123');
  const p=sinteticos(1)[0];await r.restaurar([p]);
  const id=r.gerarId(),testeId=novoId(),dados=sessao({avaliadoId:p.id,data:'2025-01-01',modelo:'funcional',estado:'concluida',resultados:{'sft-cadeira-30s-v1':12},testeIds:{'sft-cadeira-30s-v1':testeId}});
  await r.salvar([{id,tipo:'sessao',rev:0,dados}]);
  await assert.rejects(r.salvar([{id,tipo:'sessao',rev:1,dados:{...dados,resultados:{'sft-cadeira-30s-v1':13}}}]));
  await assert.rejects(r.salvar([{id,tipo:'sessao',rev:1,dados:{...dados,testeIds:{'sft-cadeira-30s-v1':novoId()},estado:'anulada'}}]));
  await r.salvar([{id,tipo:'sessao',rev:1,dados:{...dados,estado:'anulada'}}]);assert.equal(r.obter(id).dados.estado,'anulada');
});
test('Snapshot automático cifrado: falha não desfaz gravação principal',async()=>{
  const io=adaptador(),snap=[];io.snapshots=async()=>snap;io.gravarSnapshot=async(db,s)=>{snap.push(s);};
  const r=new Repositorio(null,io);await r.desbloquear('senha-ficticia-123');
  const p=sinteticos(1)[0];await r.salvar([{...p,rev:0}]);assert.equal(snap.length,1);
  assert.equal((await r.abrirSnapshot(snap[0].dia))[0].id,p.id);
  snap.length=0;io.gravarSnapshot=async()=>{throw new Error('quota simulada');};
  await r.salvar([{...p,rev:1,dados:{...p.dados,nome:'Outro nome'}}]);
  assert.equal(r.obter(p.id).dados.nome,'Outro nome');assert.ok(r.avisoBackup);
});
test('Backup rejeita registros não canônicos e IDs de teste repetidos',()=>{
  const [p]=sinteticos(1);assert.throws(()=>validarRegistros([{...p,dados:{...p.dados,nome:'  Nome  '}}]));
  const d=sessao({avaliadoId:p.id,data:'2025-01-01',modelo:'funcional',estado:'rascunho',resultados:{'sft-cadeira-30s-v1':0},testeIds:{'sft-cadeira-30s-v1':novoId()}});
  assert.throws(()=>validarRegistros([p,{id:novoId(),tipo:'sessao',rev:1,excluido:false,dados:d},{id:novoId(),tipo:'sessao',rev:1,excluido:false,dados:d}]));
});
const {Cronometro}=require('../src/funcional/cronometro.cjs');
test('Cronômetro monotônico: pausa, retomada, zero e medida explícita',()=>{
  let tempo=0;const c=new Cronometro(()=>tempo);assert.throws(()=>c.medida());
  c.iniciar();tempo=1500;c.pausar();assert.equal(c.medida(),1.5);
  tempo=5000;c.iniciar();tempo=7500;c.pausar();assert.equal(c.medida(),4);
  c.zerar();assert.equal(c.segundos(),0);
});
test('Cadeia de revisão mantém histórico, exclui versões superadas e bloqueia ramificação',async()=>{
  const {sessoesAtivas}=require('../src/longitudinal/motor.cjs');
  const io=adaptador(),r=new Repositorio(null,io);await r.desbloquear('senha-ficticia-123');
  const [p]=sinteticos(1);await r.restaurar([p]);
  const a=novoId(),b=novoId(),dados=sessao({avaliadoId:p.id,data:'2025-01-01',modelo:'observacional',estado:'concluida',observacoes:'Original'});
  await r.salvar([{id:a,rev:0,tipo:'sessao',dados}]);
  const revisao=sessao({...dados,estado:'rascunho',revisaoDe:a,motivoRevisao:'Correção',observacoes:'Revisada'});
  await r.salvar([{id:b,rev:0,tipo:'sessao',dados:revisao}]);
  assert.equal(sessoesAtivas(r.listar('sessao'))[0].id,a);
  await r.salvar([{id:b,rev:1,tipo:'sessao',dados:sessao({...revisao,estado:'concluida'})}]);
  assert.equal(sessoesAtivas(r.listar('sessao'))[0].id,b);assert.equal(r.obter(a).dados.observacoes,'Original');
  await assert.rejects(r.salvar([{id:novoId(),rev:0,tipo:'sessao',dados:revisao}]),{codigo:'REVISAO'});
});
test('Diagnóstico cancela sem transformar casos não executados em falhas',async()=>{
  const {executar}=require('../src/diagnostico/central.cjs');let parar=false;
  const retorno=await executar('rapido',()=>parar,()=>{parar=true;});
  assert.equal(retorno[0].estado,'PASS');assert.ok(retorno.slice(1).some(r=>r.estado==='NAO_EXECUTADO'));assert.ok(!retorno.some(r=>r.estado==='FAIL'));
});
test('Descarte de revisão preserva original ativo e libera nova revisão',async()=>{
  const {sessoesAtivas}=require('../src/longitudinal/motor.cjs');
  const r=new Repositorio(null,adaptador());await r.desbloquear('senha-ficticia-123');
  const [p]=sinteticos(1);await r.restaurar([p]);
  const original=novoId(),revisaoId=novoId(),dados=sessao({avaliadoId:p.id,data:'2025-01-01',modelo:'observacional',estado:'concluida',observacoes:'Original'});
  await r.salvar([{id:original,rev:0,tipo:'sessao',dados}]);
  const revisao=sessao({...dados,estado:'rascunho',revisaoDe:original,motivoRevisao:'Correção',observacoes:'Revisada'});
  await r.salvar([{id:revisaoId,rev:0,tipo:'sessao',dados:revisao}]);
  await assert.rejects(r.salvar([{id:revisaoId,rev:1,tipo:'sessao',dados:{...revisao,estado:'descartada',observacoes:'Alterada'}}]),{codigo:'RETENCAO'});
  await r.salvar([{id:revisaoId,rev:1,tipo:'sessao',dados:{...revisao,estado:'descartada'}}]);
  assert.equal(sessoesAtivas(r.listar('sessao'))[0].id,original);
  await assert.rejects(r.salvar([{id:revisaoId,rev:2,tipo:'sessao',dados:revisao}]),{codigo:'RETENCAO'});
  const novo=novoId();await r.salvar([{id:novo,rev:0,tipo:'sessao',dados:revisao}]);
  assert.equal(r.obter(revisaoId).dados.estado,'descartada');
  assert.equal(sessoesAtivas(r.listar('sessao'))[0].id,original);
  await r.salvar([{id:novo,rev:1,tipo:'sessao',dados:{...revisao,estado:'concluida'}}]);
  assert.equal(sessoesAtivas(r.listar('sessao'))[0].id,novo);
});
test('Contagem explícita distingue aprovado, falha, bloqueado e não executado',()=>{
 const {contar}=require('../src/diagnostico/central.cjs');
 assert.deepEqual(contar([{estado:'PASS'},{estado:'PASS'},{estado:'FAIL'},{estado:'BLOQUEADO'},{estado:'NAO_EXECUTADO'}]),{PASS:2,FAIL:1,WARN:0,BLOQUEADO:1,NAO_EXECUTADO:1});
});
test('Histórico de equipamento preserva todas edições novas, protege snapshots e detecta adulteração',async()=>{
 const {historicoEquipamento}=require('../src/armazenamento/repositorio.cjs');
 const r=new Repositorio(null,adaptador());await r.desbloquear('senha-ficticia-123');
 const [p]=sinteticos(1);await r.restaurar([p]);
 const eq=novoId(),dados={tipo:'cronometro',nome:'Instrumento',modelo:'A',edicao:'1',observacoes:''};
 await r.salvar([{id:eq,rev:0,tipo:'equipamento',dados}]);
 const id=novoId(),s=sessao({avaliadoId:p.id,modelo:'funcional',estado:'rascunho',data:'2025-01-01',equipamentoId:eq,equipamento:{...dados,rev:1},resultados:{}});
 await r.salvar([{id,rev:0,tipo:'sessao',dados:s}]);
 await r.salvar([{id:eq,rev:1,tipo:'equipamento',dados:{...dados,edicao:'2'}}]);
 assert.deepEqual(historicoEquipamento(r.obter(eq)).map(x=>x.dados.edicao),['1','2']);
 assert.equal((await r.verificarIntegridade()).estado,'PASS');
 let itens=r.exportar();const item=itens.find(x=>x.id===id);
 item.dados.equipamento.edicao='Falsa';
 assert.throws(()=>validarRegistros(itens),{codigo:'VINCULO'});
 itens=r.exportar();itens.find(x=>x.id===eq).historico[1].rev=3;
 assert.throws(()=>validarRegistros(itens),{codigo:'EQUIPAMENTO'});
});
test('Histórico legado inicia na revisão conhecida, sem inventar anteriores',async()=>{
 const {historicoEquipamento}=require('../src/armazenamento/repositorio.cjs');
 const r=new Repositorio(null,adaptador());await r.desbloquear('senha-ficticia-123');
 const eq={id:novoId(),tipo:'equipamento',rev:4,excluido:false,dados:{tipo:'cronometro',nome:'Legado',modelo:'',edicao:'4',observacoes:''}};
 await r.restaurar([eq]);await r.salvar([{...eq,dados:{...eq.dados,edicao:'5'}}]);
 assert.deepEqual(historicoEquipamento(r.obter(eq.id)).map(x=>x.rev),[4,5]);
});
test('SFT recupera as oito exceções da referência histórica; bloqueia unidade/carga não confirmada',()=>{
 const {simular,auditarNormas,linhasSft}=require('../src/funcional/sft-normas.cjs');
 const r=auditarNormas();assert.equal(r.integridade,true);assert.equal(r.encontrados.length,8);
 assert.equal(simular('sft-cadeira-30s-v1',13,75,'feminina').classe,null);
 assert.equal(simular('sft-cadeira-30s-v1',15,60,'feminina').classe,'Fraco');
 assert.equal(simular('sft-cadeira-30s-v1',15,59,'feminina').classe,null);
 assert.equal(simular('sft-6min-v1',600,85,'masculina',true).classe,null);
 assert.equal(simular('sft-6min-v1',300,85,'masculina').classe,null);
 assert.equal(simular('sft-flexao-30s-v1',15,60,'masculina').classe,null);
 assert.match(linhasSft({'sft-cadeira-30s-v1':15},{idade:60,categoria:'feminina'}).join(' '),/experimental/);
});
test('Referência SFT é canônica, datada e optativa',()=>{
 const ref={versao:'udesc-pdf-v1-experimental',data:'2025-01-01',idade:65,categoria:'feminina'};
 assert.deepEqual(sessao({...base,modelo:'funcional',sftReferencia:ref}).sftReferencia,ref);
 assert.throws(()=>sessao({...base,modelo:'funcional',sftReferencia:{...ref,data:'2025-01-02'}}));
 assert.equal(sessao({...base,modelo:'funcional'}).sftReferencia,undefined);
});

test('SFT: cada valor ambíguo permanece sem classe ou pontos nos cinco anos da faixa',()=>{
 const {EXCECOES_DA_FONTE,simular}=require('../src/funcional/sft-normas.cjs');
 const ids={'sft-cadeira-v1':'sft-cadeira-30s-v1','sft-braco-v1':'sft-flexao-30s-v1','sft-alcance-v1':'sft-alcance-sentado-v1','sft-costas-v1':'sft-costas-v1','sft-caminhada-v1':'sft-6min-v1'};
 for(const e of EXCECOES_DA_FONTE)for(let idade=e.idade;idade<e.idade+5;idade++)for(const valor of e.valores){
  const r=simular(ids[/** @type {keyof typeof ids} */(e.protocolo)],valor,idade,e.sexo==='feminino'?'feminina':'masculina',true);
  assert.equal(r.classe,null);assert.equal(r.pontos,null);assert.ok(r.motivo.startsWith(e.tipo));
 }
});

test('R80: permite trocar o instrumento de um rascunho, congela arquivado e preserva histórico',async()=>{
  const r=new Repositorio(null,adaptador());await r.desbloquear('senha-ficticia-123');
  const p=sinteticos(1)[0];await r.restaurar([p]);
  const {equipamento}=require('../src/equipamentos/contrato.cjs');
  const {PROTOCOLO,MANUAL_PRE}=require('../src/muscular/preensao.cjs');
  const eqId=novoId(),eq=equipamento({tipo:'dinamometro',nome:'Fictício',modelo:'EH101',edicao:'A'});
  await r.salvar([{id:eqId,tipo:'equipamento',rev:0,dados:eq}]);
  const id=novoId(),tid=novoId(),aid=novoId(),t={id:tid,tipo:'preensao',protocolo:PROTOCOLO,unidade:'kg',lado:'direito',dominancia:'direita',ajuste:'A',posicao:'Sentada',equipamentoId:eqId,equipamento:{...eq,rev:1},tentativas:[{id:aid,valor:35,interrompida:false}]};
  const dados=sessao({avaliadoId:p.id,data:'2025-01-01',modelo:'muscular',estado:'rascunho',muscular:[t]});
  await r.salvar([{id,tipo:'sessao',rev:0,dados}]);
  const manual=sessao({...dados,muscular:[{...t,protocolo:MANUAL_PRE,equipamentoId:null,equipamento:null,ajuste:''}]});
  await r.salvar([{...r.obter(id),dados:manual}]);assert.equal(r.obter(id).dados.muscular[0].tentativas[0].id,aid);
  await r.salvar([{...r.obter(p.id),dados:{...p.dados,arquivado:true}}]);
  await assert.rejects(r.salvar([{...r.obter(id),dados:sessao({...manual,estado:'concluida'})}]),/Reative/);
  assert.equal(r.obter(id).dados.estado,'rascunho');
  await r.salvar([{...r.obter(p.id),dados:{...p.dados,arquivado:false}}]);
  await r.salvar([{...r.obter(id),dados:sessao({...manual,estado:'concluida'})}]);
  await assert.rejects(r.salvar([{...r.obter(id),dados:sessao({...dados,estado:'concluida'})}]));
});
test('R84: releitura autenticada não sobrescreve revisão concorrente',async()=>{
  const io=adaptador(),a=new Repositorio(null,io),b=new Repositorio(null,io);
  await a.desbloquear('senha-ficticia-123');await b.desbloquear('senha-ficticia-123');
  const p=sinteticos(1)[0];await a.salvar([{...p,rev:0}]);await b.atualizarLeitura();
  const antigo=b.obter(p.id);await a.salvar([{...a.obter(p.id),dados:{...p.dados,nome:'Alterado'}}]);await b.atualizarLeitura();
  assert.equal(b.obter(p.id).dados.nome,'Alterado');await assert.rejects(b.salvar([{...antigo,dados:{...antigo.dados,nome:'Conflitante'}}]));
});
test('R82: CSV tabular protege texto e mantém medidas negativas numéricas',()=>{
  const {csvSessao,modeloRelatorio,linhasRelatorio}=require('../src/relatorios/pdf.cjs');
  const id=novoId(),f='sft-alcance-sentado-v1',p={id,dados:{nome:'=1+1',nascimento:'1980-01-01'}};
  const r={id:novoId(),dados:sessao({avaliadoId:id,data:'2025-01-01',modelo:'funcional',estado:'concluida',resultados:{[f]:-5},testeIds:{[f]:novoId()},observacoes:' @formula'})};
  const csv=csvSessao(p,r);assert.match(csv,/Data.*Teste.*Valor/);assert.match(csv,/"'=1\+1"/);assert.match(csv,/;-5;/);assert.match(csv,/"'@formula"/);
  assert.ok(modeloRelatorio(linhasRelatorio(p,r,false)).secoes.some(s=>s.titulo==='Resultados funcionais'));
});
