'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const {abrirSessao}=require('../src/avaliados/cofre.cjs');
const {copiarCofreLegado}=require('../src/armazenamento/migracao-incremental.cjs');
const {abrirServicoIncremental}=require('../src/avaliados/servico-incremental.cjs');
const {criarRepositorioIncremental,iguais}=require('../src/armazenamento/incremental-transacao.cjs');
const {prepararIncremental,abrirIncremental,abrirRegistroIncremental}=require('../src/armazenamento/incremental-cifrado.cjs');
const hoje=()=> '2026-12-15',senha='Senha sintética 123456';
function destino(){let atual=null;return criarRepositorioIncremental({ler:async()=>structuredClone(atual),commit:async(a,b)=>{if(!iguais(a,atual))throw Error('CONFLITO_REVISAO');atual=structuredClone(b);},descartar:async esperada=>{if(!iguais(atual,esperada))throw Error('CONFLITO_REVISAO');atual=null;}},webcrypto,hoje);}
test('R51: cópia autenticada mantém a origem e todas as identidades',async()=>{
  const estado=criarCadastro(webcrypto,hoje).snapshot(),sessao=await abrirSessao(webcrypto,senha,hoje);
  const envelope=await sessao.cifrar(estado,1);sessao.bloquear();const origem={ler:async()=>structuredClone(envelope)},novo=destino();
  await copiarCofreLegado(origem,novo,webcrypto,hoje,senha);
  assert.deepEqual((await novo.abrir(senha)).estado,estado);
  assert.deepEqual(await origem.ler(),envelope);
  await assert.rejects(copiarCofreLegado(origem,novo,webcrypto,hoje,senha),/DESTINO_NAO_VAZIO/);
});
test('R51: senha errada e revisão concorrente não produzem cópia confirmada',async()=>{
  const estado=criarCadastro(webcrypto,hoje).snapshot(),sessao=await abrirSessao(webcrypto,senha,hoje),envelope=await sessao.cifrar(estado,1);sessao.bloquear();
  const novo=destino();await assert.rejects(copiarCofreLegado({ler:async()=>envelope},novo,webcrypto,hoje,'senha errada 123'));
  assert.equal(await novo.abrir(senha),null);
  let leituras=0;const origem={ler:async()=>{leituras++;return leituras===1?envelope:{...envelope,revisao:envelope.revisao+1};}};
  await assert.rejects(copiarCofreLegado(origem,novo,webcrypto,hoje,senha),/CONFLITO_REVISAO/);
  assert.equal(await novo.abrir(senha),null);
});
test('R52: alteração durante o commit reverte somente a geração candidata',async()=>{
  const estado=criarCadastro(webcrypto,hoje).snapshot(),sessao=await abrirSessao(webcrypto,senha,hoje),envelope=await sessao.cifrar(estado,1);sessao.bloquear();
  const novo=destino();let leituras=0;
  const origem={ler:async()=>{leituras++;return leituras<3?envelope:{...envelope,revisao:2};}};
  await assert.rejects(copiarCofreLegado(origem,novo,webcrypto,hoje,senha),/ORIGEM_ALTERADA_DURANTE_COPIA/);
  assert.equal(await novo.abrir(senha),null);
});
test('R53: progresso relata linhas preparadas e autenticadas de fato',async()=>{
  const estado=criarCadastro(webcrypto,hoje).snapshot(),eventos=[],novo=destino();
  await novo.publicar(estado,senha,null,false,(fase,feito,total)=>eventos.push({fase,feito,total}));
  assert.deepEqual(eventos.map(e=>e.fase),['preparacao','verificacao']);
  assert.ok(eventos.every(e=>e.feito===e.total&&e.total>0));
  assert.deepEqual((await novo.abrir(senha)).estado,estado);
});
test('R51: serviço incremental confirma inclusão e recusa gravação concorrente',async()=>{
  const repo=destino(),a=await abrirServicoIncremental(repo,webcrypto,senha,hoje,true),b=await abrirServicoIncremental(repo,webcrypto,senha,hoje,false);
  const ficha={nome:'Pessoa fictícia',nascimento:'2000-02-29',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
  const registro=await a.alterar(c=>c.incluir(ficha));
  assert.equal(a.consultar(registro.id)?.perfil.nome,'Pessoa fictícia');
  await assert.rejects(b.alterar(c=>c.incluir({...ficha,nome:'Outra pessoa'})),/CONFLITO_REVISAO/);
  assert.equal(b.listar().length,0);
  await b.atualizar();assert.equal(b.listar().length,1);
  const texto=await b.exportarPortatil('senha de arquivo 12345');
  assert.deepEqual(await require('../src/avaliados/arquivo-trabalho.cjs').abrirArquivo(webcrypto,hoje,texto,'senha de arquivo 12345'),(await repo.abrir(senha)).estado);
  a.bloquear();assert.equal(a.consultar(registro.id),null);
});
test('R54: rotação troca sal e chave e impede acesso pela senha antiga',async()=>{
  const estado=criarCadastro(webcrypto,hoje).snapshot(),repo=destino(),nova='Nova senha sintética 67890';
  await repo.publicar(estado,senha,null);const antiga=await repo.exportar(senha);
  assert.equal(await repo.rotacionar(senha,nova,1),2);
  const atual=await repo.exportar(nova);
  assert.notEqual(atual.cabecalho.sal,antiga.cabecalho.sal);
  assert.notEqual(atual.cabecalho.cofre,antiga.cabecalho.cofre);
  assert.deepEqual((await repo.abrir(nova)).estado,estado);
  await assert.rejects(repo.abrir(senha));
  await assert.rejects(repo.rotacionar(nova,senha,1),/CONFLITO_REVISAO/);
});
test('R54: serviço bloqueia sessão antiga depois da troca de senha',async()=>{
  const repo=destino(),servico=await abrirServicoIncremental(repo,webcrypto,senha,hoje,true),nova='Nova senha sintética 78901';
  await servico.trocarSenha(senha,nova);
  assert.equal(servico.listar().length,0);
  await assert.rejects(servico.alterar(()=>{}),/COFRE_BLOQUEADO/);
  const reaberto=await abrirServicoIncremental(repo,webcrypto,nova,hoje,false);
  assert.equal(reaberto.resumo().ativos,0);
});
test('R53: consulta individual autentica a linha pedida e preserva erro da abertura integral',async()=>{
  const cadastro=criarCadastro(webcrypto,hoje),perfil={nome:'Primeira pessoa',nascimento:'2000-02-29',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
  const ficha=cadastro.incluir(perfil);cadastro.incluir({...perfil,nome:'Segunda pessoa'});
  const {geracao}=await prepararIncremental(webcrypto,hoje,cadastro.snapshot(),senha);
  assert.equal((await abrirRegistroIncremental(webcrypto,hoje,geracao,senha,'perfis',ficha.id))?.perfil.nome,'Primeira pessoa');
  assert.equal(await abrirRegistroIncremental(webcrypto,hoje,geracao,senha,'perfis',webcrypto.randomUUID()),null);
  const alterada=structuredClone(geracao);
  alterada.linhas[1].cifra='AAAA'+alterada.linhas[1].cifra.slice(4);
  await assert.rejects(abrirRegistroIncremental(webcrypto,hoje,alterada,senha,'perfis',ficha.id));
  await assert.rejects(abrirIncremental(webcrypto,hoje,alterada,senha));
});
test('R53: repositório lê cabeçalho e uma linha sem carregar geração inteira',async()=>{
  const c=criarCadastro(webcrypto,hoje),perfil={nome:'Pessoa consultada',nascimento:'2000-02-29',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''},ficha=c.incluir(perfil);
  const {geracao}=await prepararIncremental(webcrypto,hoje,c.snapshot(),senha);let leituras=0;
  const repo=criarRepositorioIncremental({ler:async()=>{leituras++;throw Error('LEITURA_INTEGRAL_INDEVIDA');},commit:async()=>{},cabecalho:async()=>geracao.cabecalho,linha:async(id,esperado)=>{assert.deepEqual(esperado,geracao.cabecalho);return geracao.linhas.find(l=>l.id===id)??null;}},webcrypto,hoje);
  assert.equal((await repo.consultar('perfis',ficha.id,senha))?.perfil.nome,'Pessoa consultada');
  assert.equal(leituras,0);
});
test('R52/R54: histórico cifrado autentica cópias e rotação elimina gerações da chave antiga',async()=>{
  let atual=null,copias=[];
  const repo=criarRepositorioIncremental({
    ler:async()=>structuredClone(atual),
    historico:async()=>structuredClone(copias),
    limparHistorico:async esperada=>{if(!iguais(atual,esperada))throw Error('CONFLITO_REVISAO');copias=[];},
    commit:async(anterior,novo,_,limpar)=>{if(!iguais(atual,anterior))throw Error('CONFLITO_REVISAO');copias=limpar?[]:atual?[structuredClone(atual),...copias].slice(0,3):[];atual=structuredClone(novo);},
  },webcrypto,hoje);
  const c=criarCadastro(webcrypto,hoje),ficha={nome:'Pessoa fictícia',nascimento:'2000-02-29',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
  await repo.publicar(c.snapshot(),senha,null);
  c.incluir(ficha);await repo.publicar(c.snapshot(),senha,1);
  assert.deepEqual((await repo.historico(senha)).map(g=>g.cabecalho.revisao),[1]);
  await assert.rejects(repo.historico('senha incorreta'));
  await repo.rotacionar(senha,'Senha nova sintética 98765',2);
  assert.deepEqual(await repo.historico('Senha nova sintética 98765'),[]);
  await assert.rejects(repo.abrir(senha));
});

test('Continuação R52: falha de leitura após copiar reverte a candidata',async()=>{
  const estado=criarCadastro(webcrypto,hoje).snapshot(),sessao=await abrirSessao(webcrypto,senha,hoje),envelope=await sessao.cifrar(estado,1);sessao.bloquear();
  const novo=destino();let leituras=0;
  await assert.rejects(copiarCofreLegado({ler:async()=>{if(++leituras===3)throw Error('DISCO_INDISPONIVEL');return envelope;}},novo,webcrypto,hoje,senha),/ORIGEM_ALTERADA_DURANTE_COPIA/);
  assert.equal(await novo.abrir(senha),null);
});

/** Disco descartável permite exercitar as condições de CAS sem depender do navegador. */
function discoComHistorico(){let atual=null,copias=[];return {
 ler:async()=>structuredClone(atual),historico:async()=>structuredClone(copias),
 commit:async(a,b,_,limpar)=>{if(!iguais(a,atual))throw Error('CONFLITO_REVISAO');copias=limpar?[]:atual?[structuredClone(atual),...copias].slice(0,3):[];atual=structuredClone(b);},
 limparHistorico:async a=>{if(!iguais(a,atual))throw Error('CONFLITO_REVISAO');copias=[];},
 substituir:async g=>{atual=structuredClone(g);copias=[];}
};}
const fichaContinuacao={nome:'Pessoa sintética',nascimento:'2000-02-29',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
test('Continuação R51: mesma revisão com cofre substituído não autoriza gravação ou exportação',async()=>{
 const disco=discoComHistorico(),repo=criarRepositorioIncremental(disco,webcrypto,hoje),a=await abrirServicoIncremental(repo,webcrypto,senha,hoje,true);
 const outro=await prepararIncremental(webcrypto,hoje,criarCadastro(webcrypto,hoje).snapshot(),senha);
 await disco.substituir(outro.geracao);
 await assert.rejects(a.alterar(c=>c.incluir(fichaContinuacao)),/CONFLITO_REVISAO/);
 await assert.rejects(a.exportarPortatil('Senha de backup 123456'),/CONFLITO_REVISAO/);
 await assert.rejects(a.atualizar(),/COFRE_CHAVE_ALTERADA/);
 assert.deepEqual(a.listar(),[]);
 assert.equal((await repo.abrir(senha)).estado.perfis.length,0);
});
test('Continuação R52: backup anterior exporta a geração selecionada e não a atual',async()=>{
 const repo=criarRepositorioIncremental(discoComHistorico(),webcrypto,hoje),a=await abrirServicoIncremental(repo,webcrypto,senha,hoje,true);
 await a.alterar(c=>c.incluir(fichaContinuacao));
 const atual=await a.exportarPortatil('Senha de backup 123456');
 const anterior=await a.exportarPortatil('Senha de backup 123456',true,0);
 const {abrirArquivo}=require('../src/avaliados/arquivo-trabalho.cjs');
 assert.equal((await abrirArquivo(webcrypto,hoje,atual,'Senha de backup 123456')).perfis.length,1);
 assert.equal((await abrirArquivo(webcrypto,hoje,anterior,'Senha de backup 123456')).perfis.length,0);
 await assert.rejects(a.exportarPortatil('Senha de backup 123456',true,3),/BACKUP_INEXISTENTE/);
 await a.descartarHistorico();assert.deepEqual(await a.historicoCifrado(),[]);
});
test('Continuação R54: sessão anterior bloqueia ao detectar troca de senha',async()=>{
 const repo=criarRepositorioIncremental(discoComHistorico(),webcrypto,hoje),a=await abrirServicoIncremental(repo,webcrypto,senha,hoje,true);
 const ficha=await a.alterar(c=>c.incluir(fichaContinuacao));const b=await abrirServicoIncremental(repo,webcrypto,senha,hoje,false);
 await a.trocarSenha(senha,'Nova senha de ensaio 345678');
 await assert.rejects(b.atualizar());assert.equal(b.consultar(ficha.id),null);assert.deepEqual(b.listar(),[]);
});

const {abrirEnsaioRepositorio,ID_ENSAIO_INTERFACE}=require('../src/avaliados/acesso-incremental-ensaio.cjs');
const {salvarArquivo,abrirArquivo}=require('../src/avaliados/arquivo-trabalho.cjs');
test('CONT02: seleção explícita cria e reabre ensaio com contrato da interface',async()=>{
 const repo=criarRepositorioIncremental(discoComHistorico(),webcrypto,hoje);
 await assert.rejects(abrirEnsaioRepositorio(repo,webcrypto,hoje,senha,'abrir'),/COFRE_INEXISTENTE/);
 const a=await abrirEnsaioRepositorio(repo,webcrypto,hoje,senha,'criar');
 const registro=await a.alterar(c=>c.incluir(fichaContinuacao));
 assert.equal(a.capacidade(),null);assert.deepEqual(await a.historicoLocal(),[1]);
 a.bloquear();assert.equal(a.resumo().ativos,0);
 await assert.rejects(abrirEnsaioRepositorio(repo,webcrypto,hoje,senha,'criar'),/COFRE_EXISTENTE/);
 await assert.rejects(abrirEnsaioRepositorio(repo,webcrypto,hoje,'senha errada 123456','abrir'));
 const b=await abrirEnsaioRepositorio(repo,webcrypto,hoje,senha,'abrir');
 assert.equal(b.consultar(registro.id).perfil.nome,fichaContinuacao.nome);
 await b.descartarAnterior();assert.deepEqual(await b.historicoLocal(),[]);
 b.bloquear();assert.match(ID_ENSAIO_INTERFACE,/^[a-f0-9-]{36}$/);
});
test('CONT02: migração de arquivo fictício preserva linhagem e recusa destino ocupado',async()=>{
 const c=criarCadastro(webcrypto,hoje);c.incluir(fichaContinuacao);const estado=c.snapshot(),origem=await salvarArquivo(webcrypto,hoje,estado,senha);
 const repo=destino(),nova='Senha de destino 123456';
 await assert.rejects(abrirEnsaioRepositorio(repo,webcrypto,hoje,nova,'migrar',{texto:origem,senha:'senha errada 123456'}));
 assert.equal(await repo.abrir(nova),null);
 const a=await abrirEnsaioRepositorio(repo,webcrypto,hoje,nova,'migrar',{texto:origem,senha});
 assert.deepEqual((await repo.abrir(nova)).estado,estado);
 await assert.rejects(abrirEnsaioRepositorio(repo,webcrypto,hoje,nova,'migrar',{texto:origem,senha}),/DESTINO_NAO_VAZIO/);
 assert.deepEqual(await abrirArquivo(webcrypto,hoje,origem,senha),estado);
 assert.deepEqual(await abrirArquivo(webcrypto,hoje,await a.exportarPortatil(senha),senha),estado);
 a.bloquear();
});
test('CONT02: reversão candidata recusa outra geração de mesma revisão',async()=>{
 const disco=discoComHistorico(),repo=criarRepositorioIncremental(disco,webcrypto,hoje),estado=criarCadastro(webcrypto,hoje).snapshot();
 const p=await repo.publicar(estado,senha,null);
 const outra=await prepararIncremental(webcrypto,hoje,estado,senha);await disco.substituir(outra.geracao);
 await assert.rejects(repo.descartarCopia(p.revisao,senha,p.cabecalho),/CONFLITO_REVISAO/);
 assert.deepEqual((await repo.abrir(senha)).cabecalho,outra.geracao.cabecalho);
});
test('CONT02: diagnóstico não transforma verificação bloqueada em falha executada',()=>{
 const {agrupar}=require('../src/verificacoes/dominios.cjs');
 const r=agrupar([{id:'A1',nome:'armazenamento',status:'PASS'},{id:'A2',nome:'armazenamento',status:'BLOCKED'},{id:'A3',nome:'armazenamento',status:'FAIL'}]).Armazenamento;
 assert.deepEqual({pass:r.pass,fail:r.fail,blocked:r.blocked,total:r.total},{pass:1,fail:1,blocked:1,total:3});
});
