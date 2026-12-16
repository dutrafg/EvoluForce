// Ensaios de integração do cadastro; Web Crypto real, persistência CAS simulada.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { webcrypto:crypto } = require('node:crypto');
const { abrirServico, resgatarAnterior } = require('../src/avaliados/servico.cjs');
const { abrirSessao } = require('../src/avaliados/cofre.cjs');
const { criarCadastro } = require('../src/avaliados/cadastro.cjs');
const { validarCadastro } = require('../src/avaliados/estado.cjs');
const { diagnostico } = require('../src/diagnostico.cjs');
const hoje = ()=>'2026-12-15', senha='senha-ficticia-123';
const perfil = (nome='Pessoa Ensaio') => ({nome,nascimento:'2000-02-29',objetivo:'Ensaio',atividade:'leve',dor:'',restricoes:'',medicamentos:'',observacoes:'',historico:'',cirurgias:'Relato sintético',sono:'',rotina:''});
/** Implementa CAS em memória para testar o serviço, não o IndexedDB. */
function memoria() {
  let atual=null, anterior=null, falhar=false;
  return {ler:async()=>structuredClone(atual),anterior:async()=>structuredClone(anterior),falhar:()=>{falhar=true;},
    corromper:()=>{atual={...atual,cifra:'AAAA'};},
    async rotacionar(novo,esperado) { if(falhar){falhar=false;throw Error('QUOTA_SIMULADA');} if(JSON.stringify(esperado)!==JSON.stringify(atual)) throw Error('CONFLITO_REVISAO'); atual=structuredClone(novo); anterior=null; return atual.revisao; },
    async descartarAnterior(esperado) { if(JSON.stringify(esperado)!==JSON.stringify(atual)) throw Error('CONFLITO_REVISAO'); anterior=null; },
    async gravar(novo,esperado) { if(falhar){falhar=false;throw Error('QUOTA_SIMULADA');} if(JSON.stringify(esperado)!==JSON.stringify(atual)) throw Error('CONFLITO_REVISAO'); anterior=atual; atual=structuredClone(novo); return atual.revisao; }};
}
const abrir = (d, criar=false, segredo=senha, c=crypto)=>abrirServico(d,c,segredo,hoje,criar);
test('Diagnóstico preserva casos anteriores e adiciona avaliação física',()=>{const d=diagnostico();assert.equal(d.fail,0);assert.ok(d.pass>=255);});
test('Cofre reabre homônimos e dados de anamnese cifrados',async()=>{
  const d=memoria(),a=await abrir(d,true); const x=await a.alterar(c=>c.incluir(perfil())),y=await a.alterar(c=>c.incluir(perfil()));
  assert.notEqual(x.id,y.id);assert.ok(!JSON.stringify(await d.ler()).includes('Pessoa Ensaio'));a.bloquear();assert.equal(a.listar().length,0);
  const b=await abrir(d);assert.equal(b.listar().length,2);assert.equal(b.listar().find(p=>p.id===x.id).perfil.cirurgias,'Relato sintético');b.bloquear();
});
test('Senha incorreta e cofre já existente não alteram envelope',async()=>{
  const d=memoria(),s=await abrir(d,true),antes=await d.ler();s.bloquear();await assert.rejects(abrir(d,false,'senha-errada-123'),/NAO_AUTENTICADO/);await assert.rejects(abrir(d,true),/COFRE_EXISTENTE/);assert.deepEqual(await d.ler(),antes);
});
test('Duas sessões concorrentes: uma grava e a outra não sobrescreve',async()=>{
  const d=memoria(),a=await abrir(d,true),b=await abrir(d);
  const r=await Promise.allSettled([a.alterar(c=>c.incluir(perfil('Primeiro'))),b.alterar(c=>c.incluir(perfil('Segundo')))]);
  assert.equal(r.filter(x=>x.status==='fulfilled').length,1);assert.match(r.find(x=>x.status==='rejected').reason.message,/CONFLITO_REVISAO/);
  await a.atualizar();await b.atualizar();assert.deepEqual(a.listar(),b.listar());await b.alterar(c=>c.incluir(perfil('Terceiro')));await a.atualizar();assert.equal(a.listar().length,2);
});
test('Quota simulada preserva perfil, reserva e revisão confirmados',async()=>{
  const d=memoria(),a=await abrir(d,true),x=await a.alterar(c=>c.incluir(perfil())),antes=await d.ler();d.falhar();
  await assert.rejects(a.alterar(c=>c.editar(x.id,1,perfil('Alterado'))),/QUOTA_SIMULADA/);assert.deepEqual(await d.ler(),antes);assert.equal(a.listar()[0].perfil.nome,'Pessoa Ensaio');
});
test('Exclusão persiste reserva e força outro UUID depois de reabrir',async()=>{
  const d=memoria(),a=await abrir(d,true),x=await a.alterar(c=>c.incluir(perfil())),y=await a.alterar(c=>c.arquivar(x.id,1,true));await a.alterar(c=>c.excluir(y.id,y.revisao));a.bloquear();
  let chamadas=0;const injetado={subtle:crypto.subtle,getRandomValues:b=>crypto.getRandomValues(b),randomUUID:()=>++chamadas===1?x.id:crypto.randomUUID()};
  const b=await abrir(d,false,senha,injetado),z=await b.alterar(c=>c.incluir(perfil()));assert.notEqual(z.id,x.id);assert.equal(b.resumo().excluidos,1);assert.ok(chamadas>=3);
});
test('Backup anterior cifrado, importação em cofre vazio e idempotência',async()=>{
  const d=memoria(),a=await abrir(d,true),x=await a.alterar(c=>c.incluir(perfil()));const arq=await a.exportar();await a.alterar(c=>c.incluir(perfil()));assert.equal(JSON.parse(await a.exportar(true)).envelope.revisao,JSON.parse(arq).envelope.revisao);
  const dest=memoria(),b=await abrir(dest,true,'outra-senha-ficticia');await b.importar(arq,senha);assert.equal(b.listar()[0].id,x.id);await b.importar(arq,senha);assert.equal(b.listar().length,1);assert.ok(!arq.includes('Pessoa Ensaio'));
});
test('Backup adulterado, truncado, senha errada e conflito preservam destino',async()=>{
  const d=memoria(),a=await abrir(d,true),x=await a.alterar(c=>c.incluir(perfil())),arq=await a.exportar();await a.alterar(c=>c.editar(x.id,1,perfil('Nome Atual')));const antes=await d.ler();
  const adulterado=JSON.parse(arq);adulterado.envelope.revisao++;await assert.rejects(a.importar(JSON.stringify(adulterado),senha),/NAO_AUTENTICADO/);await assert.rejects(a.importar(arq,'senha-errada-123'),/NAO_AUTENTICADO/);await assert.rejects(a.importar(arq.slice(0,-4),senha));await assert.rejects(a.importar(arq,senha),/CONFLITO_IDENTIDADE/);assert.deepEqual(await d.ler(),antes);
});
test('Backup antigo não ressuscita excluído nem mistura linhagens',async()=>{
  const d=memoria(),a=await abrir(d,true),x=await a.alterar(c=>c.incluir(perfil())),arq=await a.exportar();const y=await a.alterar(c=>c.arquivar(x.id,1,true));await a.alterar(c=>c.excluir(x.id,y.revisao));await assert.rejects(a.importar(arq,senha),/CONFLITO_IDENTIDADE/);
  const b=await abrir(memoria(),true);await b.alterar(c=>c.incluir(perfil()));await assert.rejects(b.importar(arq,senha),/CONFLITO_LINHAGEM/);
});
test('Bloqueio remove acesso e impede novas operações',async()=>{const a=await abrir(memoria(),true);await a.alterar(c=>c.incluir(perfil()));a.bloquear();assert.deepEqual(a.listar(),[]);await assert.rejects(a.alterar(c=>c.incluir(perfil())),/COFRE_INDISPONIVEL/);await assert.rejects(a.exportar(),/COFRE_INDISPONIVEL/);});
test('Envelope F04 não pode ser aberto como cadastro F05',async()=>{const {criarCofre}=require('../src/seguranca/cofre.cjs');const c=await criarCofre(crypto,senha,crypto.randomUUID());const e=c.exportar(),s=await abrirSessao(crypto,senha,hoje,e);await assert.rejects(s.abrir(e),/NAO_AUTENTICADO/);});
/** Gera lotes válidos sem gravar dez mil snapshots integrais; mede serialização/cifra/abertura. */
test('Lotes 100, 1000 e 10000 perfis: validação e cifragem reais',async()=>{
  const fs=require('node:fs'),metricas=[];const s=await abrirSessao(crypto,senha,hoje);
  for(const n of [100,1000,10000]){
    const base=criarCadastro(crypto,hoje).snapshot();for(let i=0;i<n;i++){const id=crypto.randomUUID();base.fundacao.reservas[id]=crypto.randomUUID();base.fundacao.registros.push({id,esquema:2,tipo:'avaliado',revisao:1});base.perfis.push({id,revisao:1,arquivado:false,perfil:perfil('Fictício '+i)});}
    const t=performance.now();const estado=validarCadastro(base,hoje());const v=performance.now();const e=await s.cifrar(estado,n);const c=performance.now();const r=await s.abrir(e);const a=performance.now();assert.equal(r.perfis.length,n);assert.deepEqual(r.fundacao.reservas,estado.fundacao.reservas);
    metricas.push({registros:n,validacaoMs:+(v-t).toFixed(2),cifragemMs:+(c-v).toFixed(2),aberturaMs:+(a-c).toFixed(2),bytesCifrados:e.cifra.length,escopo:'lote em memória com Web Crypto real; sem IndexedDB'});
  }
  fs.mkdirSync('evidencias',{recursive:true});fs.writeFileSync('evidencias/desempenho-cadastro-f05-r07.json',JSON.stringify(metricas,null,2));s.bloquear();
});

// O bloqueio não cancela uma gravação já entregue ao disco; o estado só é visto ao reabrir.
test('Bloqueio antes de cifrar concluir não publica cadastro', async () => {
  const d = memoria(), a = await abrir(d,true), antes = await d.ler();
  const operacao = a.alterar(c=>c.incluir(perfil())); a.bloquear();
  await assert.rejects(operacao,/COFRE_BLOQUEADO/);
  assert.deepEqual(await d.ler(),antes); assert.deepEqual(a.listar(),[]);
});
test('Bloqueio durante CAS pendente não expõe cadastro; reabertura recupera commit', async () => {
  const d=memoria(), gravar=d.gravar.bind(d);
  const a=await abrir(d,true);
  let liberar, iniciou;
  const porta=new Promise(resolve=>{liberar=resolve;});
  const sinal=new Promise(resolve=>{iniciou=resolve;});
  d.gravar=async(n,e)=>{iniciou(); await porta; return gravar(n,e);};
  const operacao=a.alterar(c=>c.incluir(perfil())); await sinal;
  a.bloquear(); liberar(); await assert.rejects(operacao,/COFRE_BLOQUEADO/);
  assert.deepEqual(a.listar(),[]);
  const b=await abrir(d); assert.equal(b.listar().length,1); b.bloquear();
});


// Criptografia real; disco em memória para testar autorização e tratamento de falhas.
test('Troca de senha preserva ID, revisão, reserva e impede acesso com a antiga',async()=>{
  const d=memoria(), a=await abrir(d,true), x=await a.alterar(c=>c.incluir(perfil())), y=await a.alterar(c=>c.incluir(perfil()));
  const q=await a.alterar(c=>c.arquivar(y.id,y.revisao,true)); await a.alterar(c=>c.excluir(q.id,q.revisao));
  const antes=await d.ler(), backup=await a.exportar();
  await a.trocarSenha(senha,'nova-senha-ficticia-456');
  const depois=await d.ler(); assert.equal(depois.revisao,antes.revisao+1); assert.notEqual(depois.sal,antes.sal); assert.notEqual(depois.cofreId,antes.cofreId); assert.equal(await d.anterior(),null); assert.deepEqual(a.listar(),[]);
  await assert.rejects(abrir(d,false,senha),/NAO_AUTENTICADO/);
  const b=await abrir(d,false,'nova-senha-ficticia-456'); assert.equal(b.listar()[0].id,x.id); assert.equal(b.resumo().excluidos,1);
  // Cópia externa continua válida somente com a senha original.
  const dest=await abrir(memoria(),true,'outra-senha-ficticia'); await dest.importar(backup,senha); assert.equal(dest.listar()[0].id,x.id); b.bloquear(); dest.bloquear();
});
test('Senha atual incorreta, senha igual e falha na troca preservam ambos os snapshots',async()=>{
  const d=memoria(), a=await abrir(d,true); await a.alterar(c=>c.incluir(perfil())); const atual=await d.ler(), anterior=await d.anterior();
  await assert.rejects(a.trocarSenha('senha-errada-123', 'nova-senha-ficticia-456'),/NAO_AUTENTICADO/);
  await assert.rejects(a.trocarSenha(senha,senha),/SENHA_NOVA_IGUAL/);
  d.falhar(); await assert.rejects(a.trocarSenha(senha,'nova-senha-ficticia-456'),/QUOTA_SIMULADA/);
  assert.deepEqual(await d.ler(),atual); assert.deepEqual(await d.anterior(),anterior); assert.equal(a.listar().length,1);
});
test('Sessão desatualizada não rotaciona nem descarta; atualização bloqueia após troca de chave',async()=>{
  const d=memoria(), a=await abrir(d,true), b=await abrir(d); await a.alterar(c=>c.incluir(perfil()));
  await assert.rejects(b.descartarAnterior(),/CONFLITO_REVISAO/); await assert.rejects(b.trocarSenha(senha,'nova-senha-ficticia-456'),/CONFLITO_REVISAO/);
  await b.atualizar(); await a.trocarSenha(senha,'nova-senha-ficticia-456');
  await assert.rejects(b.atualizar(),/COFRE_CHAVE_ALTERADA/); assert.deepEqual(b.listar(),[]); await assert.rejects(b.exportar(),/COFRE_INDISPONIVEL/);
});
test('Descarte de snapshot não altera identidade, revisão ou envelope atual',async()=>{
  const d=memoria(), a=await abrir(d,true); await a.alterar(c=>c.incluir(perfil())); const atual=await d.ler(); assert.ok(await d.anterior());
  await a.descartarAnterior(); assert.equal(await d.anterior(),null); assert.deepEqual(await d.ler(),atual);
  await assert.rejects(a.exportar(true),/BACKUP_INEXISTENTE/); await a.alterar(c=>c.incluir(perfil())); assert.deepEqual(await d.anterior(),atual);
});
test('Resgate independente autentica cópia anterior mesmo com atual corrompido e não grava',async()=>{
  const d=memoria(), a=await abrir(d,true), x=await a.alterar(c=>c.incluir(perfil())); await a.alterar(c=>c.incluir(perfil())); a.bloquear(); d.corromper(); const corrompido=await d.ler();
  await assert.rejects(abrir(d),/COFRE_INVALIDO/); await assert.rejects(resgatarAnterior(d,crypto,'senha-errada-123',hoje),/NAO_AUTENTICADO/);
  const arquivo=await resgatarAnterior(d,crypto,senha,hoje); assert.deepEqual(await d.ler(),corrompido); assert.ok(!arquivo.includes('Pessoa Ensaio'));
  const b=await abrir(memoria(),true); await b.importar(arquivo,senha); assert.equal(b.listar()[0].id,x.id); assert.equal(b.listar().length,1); b.bloquear();
});

/** Duplo de protocolo IDB: simula somente eventos e commit/abort de uma transação.
 * Não representa o motor IndexedDB e não é evidência de homologação nativa.
 */
function protocoloIDB() {
  let dados = new Map(), falha = false;
  const acoes = [];
  return {
    name: require('../src/avaliados/persistencia.cjs').NOME, version: 1, acoes,
    falhar: () => { falha = true; }, close() {},
    transaction(loja, modo) {
      assert.equal(loja, 'cifrado');
      const copia = structuredClone(dados);
      let abortou = false, pendentes=0;
      const tx = { error: null, abort() { abortou = true; queueMicrotask(()=>tx.onabort()); }, objectStore() {
        return {
          transaction:tx,
          get(chave) {
            const req = {}; pendentes++;
            queueMicrotask(()=>{
              req.result = structuredClone(copia.get(chave)); req.onsuccess?.();
              if (abortou || --pendentes>0) return;
              if (falha && modo==='readwrite') { falha=false; tx.error={name:'QuotaExceededError'}; tx.abort(); return; }
              if (modo==='readwrite') dados=copia;
              tx.oncomplete();
            });
            return req;
          },
          add(valor,chave) { assert.equal(modo,'readwrite'); assert.ok(!copia.has(chave)); acoes.push(['add',chave]); copia.set(chave,structuredClone(valor)); },
          put(valor,chave) { assert.equal(modo,'readwrite'); acoes.push(['put',chave]); copia.set(chave,structuredClone(valor)); },
          delete(chave) { assert.equal(modo,'readwrite'); acoes.push(['delete',chave]); copia.delete(chave); },
        };
      } };
      return tx;
    },
  };
}
test('Adaptador IDB em protocolo simulado: inclusão usa add, quota mantém atual e anterior',async()=>{
  const banco=protocoloIDB(), disco=require('../src/avaliados/persistencia.cjs').criarPersistenciaCadastro(banco);
  const a=await abrir(disco,true); assert.deepEqual(banco.acoes,[['add','atual']]);
  await a.alterar(c=>c.incluir(perfil())); const atual=await disco.ler(), anterior=await disco.anterior();
  banco.falhar(); await assert.rejects(a.alterar(c=>c.incluir(perfil())),/QUOTA_EXCEDIDA/);
  assert.deepEqual(await disco.ler(),atual); assert.deepEqual(await disco.anterior(),anterior); assert.equal(a.listar().length,1);
});
test('Adaptador IDB em protocolo simulado: troca atômica de chave, rollback e descarte',async()=>{
  const banco=protocoloIDB(), disco=require('../src/avaliados/persistencia.cjs').criarPersistenciaCadastro(banco);
  const a=await abrir(disco,true), x=await a.alterar(c=>c.incluir(perfil()));
  const atual=await disco.ler(), anterior=await disco.anterior(); banco.falhar();
  await assert.rejects(a.trocarSenha(senha,'nova-senha-ficticia-456'),/QUOTA_EXCEDIDA/);
  assert.deepEqual(await disco.ler(),atual); assert.deepEqual(await disco.anterior(),anterior);
  await a.trocarSenha(senha,'nova-senha-ficticia-456'); assert.equal(await disco.anterior(),null);
  const b=await abrir(disco,false,'nova-senha-ficticia-456'); assert.equal(b.listar()[0].id,x.id);
  await b.alterar(c=>c.incluir(perfil())); const confirmado=await disco.ler(); await b.descartarAnterior();
  assert.deepEqual(await disco.ler(),confirmado); assert.equal(await disco.anterior(),null);
});

// Acesso sem senha na interface: credencial automática e cópia portátil independente.
const { abrirLocal, migrarLocal, geradorTemporario, resgatarLocal } = require('../src/avaliados/acesso-local.cjs');
test('Acesso automático: credencial persistente não é substituída e IDs reabrem', async () => {
  const banco=protocoloIDB(), disco=require('../src/avaliados/persistencia.cjs').criarPersistenciaCadastro(banco);
  const a=await abrirLocal(disco,crypto,hoje), x=await a.alterar(c=>c.incluir(perfil())), y=await a.alterar(c=>c.incluir(perfil()));
  assert.notEqual(x.id,y.id); a.bloquear();
  const b=await abrirLocal(disco,crypto,hoje); assert.deepEqual(b.listar().map(p=>p.id).sort(),[x.id,y.id].sort());
  assert.equal(banco.acoes.filter(x=>x[0]==='add' && x[1]==='credencial-local').length,1);
  assert.ok(!JSON.stringify(await disco.ler()).includes('Pessoa Ensaio')); b.bloquear();
});
test('Migração sem senha futura: senha antiga incorreta não altera envelope e preserva reservas', async () => {
  const banco=protocoloIDB(), disco=require('../src/avaliados/persistencia.cjs').criarPersistenciaCadastro(banco);
  const a=await abrir(disco,true), x=await a.alterar(c=>c.incluir(perfil())), y=await a.alterar(c=>c.incluir(perfil()));
  const q=await a.alterar(c=>c.arquivar(y.id,y.revisao,true)); await a.alterar(c=>c.excluir(q.id,q.revisao)); a.bloquear();
  const antes=await disco.ler(); await assert.rejects(abrirLocal(disco,crypto,hoje),/CREDENCIAL_INDISPONIVEL/);
  await assert.rejects(migrarLocal(disco,crypto,hoje,'senha-errada-ficticia'),/NAO_AUTENTICADO/); assert.deepEqual(await disco.ler(),antes);
  const b=await migrarLocal(disco,crypto,hoje,senha); assert.equal(b.listar()[0].id,x.id); assert.equal(b.resumo().excluidos,1); b.bloquear();
  const c=await abrirLocal(disco,crypto,hoje); assert.equal(c.listar()[0].id,x.id); assert.equal(c.resumo().excluidos,1); c.bloquear();
});
test('Backup portátil usa senha própria, sem exportar a credencial automática', async () => {
  const disco=require('../src/avaliados/persistencia.cjs').criarPersistenciaCadastro(protocoloIDB());
  const a=await abrirLocal(disco,crypto,hoje), x=await a.alterar(c=>c.incluir(perfil())); const backup=await a.exportarPortatil(senha);
  assert.notEqual(JSON.parse(backup).envelope.sal,(await disco.ler()).sal); assert.ok(!backup.includes('Pessoa Ensaio'));
  const outro=require('../src/avaliados/persistencia.cjs').criarPersistenciaCadastro(protocoloIDB()), b=await abrirLocal(outro,crypto,hoje);
  await assert.rejects(b.importar(backup,'senha-errada-ficticia'),/NAO_AUTENTICADO/); assert.equal(b.listar().length,0);
  await b.importar(backup,senha); assert.equal(b.listar()[0].id,x.id); a.bloquear(); b.bloquear();
});
test('Prévia gera UUID v4 com CSPRNG mesmo sem randomUUID nativo', () => {
  const g=geradorTemporario({getRandomValues:b=>crypto.getRandomValues(b)});
  const ids=new Set(Array.from({length:10000},()=>g.randomUUID())); assert.equal(ids.size,10000);
  assert.ok([...ids].every(id=>/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id)));
});

test('Resgate automático exporta snapshot portátil sem modificar armazenamento', async () => {
  const banco=protocoloIDB(), disco=require('../src/avaliados/persistencia.cjs').criarPersistenciaCadastro(banco);
  const a=await abrirLocal(disco,crypto,hoje), x=await a.alterar(c=>c.incluir(perfil())); await a.alterar(c=>c.incluir(perfil()));
  const atual=await disco.ler(), anterior=await disco.anterior(), n=banco.acoes.length;
  const backup=await resgatarLocal(disco,crypto,hoje,'',senha); assert.equal(banco.acoes.length,n); assert.deepEqual(await disco.ler(),atual); assert.deepEqual(await disco.anterior(),anterior);
  const b=await abrirLocal(require('../src/avaliados/persistencia.cjs').criarPersistenciaCadastro(protocoloIDB()),crypto,hoje); await b.importar(backup,senha); assert.equal(b.listar().length,1); assert.equal(b.listar()[0].id,x.id); a.bloquear();b.bloquear();
});

test('R38: falha da rotação local não publica credencial nem altera o cofre anterior', async()=>{
  const banco=protocoloIDB(),disco=require('../src/avaliados/persistencia.cjs').criarPersistenciaCadastro(banco);
  const a=await abrir(disco,true),x=await a.alterar(c=>c.incluir(perfil()));a.bloquear();
  const antes=await disco.ler();banco.falhar();
  await assert.rejects(migrarLocal(disco,crypto,hoje,senha),/QUOTA_EXCEDIDA/);
  assert.equal(await disco.lerCredencialLocal(),null);assert.deepEqual(await disco.ler(),antes);
  const b=await migrarLocal(disco,crypto,hoje,senha);assert.equal(b.listar()[0].id,x.id);b.bloquear();
});

test('R41: quota na criação automática não deixa credencial órfã nem cofre parcial',async()=>{
  const banco=protocoloIDB(),d=require('../src/avaliados/persistencia.cjs').criarPersistenciaCadastro(banco);
  banco.falhar();await assert.rejects(abrirLocal(d,crypto,hoje),/QUOTA_EXCEDIDA/);
  assert.equal(await d.ler(),null);assert.equal(await d.lerCredencialLocal(),null);
  const s=await abrirLocal(d,crypto,hoje);assert.ok(await d.lerCredencialLocal());assert.equal((await d.ler()).revisao,1);s.bloquear();
});
test('R41: credencial legada órfã é preservada na inicialização',async()=>{
  const banco=protocoloIDB(),d=require('../src/avaliados/persistencia.cjs').criarPersistenciaCadastro(banco);
  const segredo=require('../src/seguranca/envelope.cjs').codificar(crypto.getRandomValues(new Uint8Array(32)));
  await d.credencialLocal(segredo);const s=await abrirLocal(d,crypto,hoje);s.bloquear();
  assert.equal(await d.lerCredencialLocal(),segredo);assert.equal(banco.acoes.filter(x=>x[0]==='add'&&x[1]==='credencial-local').length,1);
});
test('R41: criação com credencial divergente recusa alteração do banco',async()=>{
  const banco=protocoloIDB(),d=require('../src/avaliados/persistencia.cjs').criarPersistenciaCadastro(banco);
  const enc=require('../src/seguranca/envelope.cjs').codificar,legada=enc(crypto.getRandomValues(new Uint8Array(32))),outra=enc(crypto.getRandomValues(new Uint8Array(32)));
  await d.credencialLocal(legada);
  await assert.rejects(require('../src/avaliados/servico.cjs').abrirServico(d,crypto,outra,hoje,true,outra),/CONFLITO_CREDENCIAL/);
  assert.equal(await d.ler(),null);assert.equal(await d.lerCredencialLocal(),legada);
});

// R42: o protocolo simulado comprova a atomicidade lógica; não substitui IDB físico.
test('R42: exclusão definitiva descarta gerações antigas no mesmo commit e mantém outros cadastros',async()=>{
 const banco=protocoloIDB(),disco=require('../src/avaliados/persistencia.cjs').criarPersistenciaCadastro(banco),a=await abrirLocal(disco,crypto,hoje);
 const x=await a.alterar(c=>c.incluir(perfil('Excluir'))),y=await a.alterar(c=>c.incluir(perfil('Manter'))),q=await a.alterar(c=>c.arquivar(x.id,x.revisao,true));
 assert.ok(await disco.anterior());assert.ok((await disco.historico()).length>0);
 await a.alterar(c=>c.excluir(q.id,q.revisao));assert.equal(await disco.anterior(),null);assert.deepEqual(await disco.historico(),[]);assert.equal(a.consultar(x.id),null);assert.equal(a.consultar(y.id).id,y.id);assert.equal(a.resumo().excluidos,1);
 a.bloquear();const b=await abrirLocal(disco,crypto,hoje);assert.equal(b.consultar(x.id),null);assert.equal(b.consultar(y.id).id,y.id);assert.equal(b.resumo().excluidos,1);
 await b.alterar(c=>c.incluir(perfil('Novo')));assert.ok(await disco.anterior());const txt=await b.exportarPortatil(senha,true),dest=await abrir(memoria(),true);await dest.importar(txt,senha);assert.equal(dest.consultar(x.id),null);assert.equal(dest.consultar(y.id).id,y.id);
});
test('R42: quota na exclusão preserva o cofre, o histórico e a ficha arquivada',async()=>{
 const banco=protocoloIDB(),disco=require('../src/avaliados/persistencia.cjs').criarPersistenciaCadastro(banco),a=await abrirLocal(disco,crypto,hoje);
 const x=await a.alterar(c=>c.incluir(perfil())),q=await a.alterar(c=>c.arquivar(x.id,x.revisao,true)),antes=await disco.ler(),anterior=await disco.anterior(),historico=await disco.historico();
 banco.falhar();await assert.rejects(a.alterar(c=>c.excluir(q.id,q.revisao)),/QUOTA_EXCEDIDA/);assert.deepEqual(await disco.ler(),antes);assert.deepEqual(await disco.anterior(),anterior);assert.deepEqual(await disco.historico(),historico);assert.equal(a.consultar(x.id).arquivado,true);
});
test('R42: exportação atual recusa rollback autenticado durante sessão sem confundir backup histórico',async()=>{
 const d=memoria(),a=await abrir(d,true);const antigo=await d.ler();await a.alterar(c=>c.incluir(perfil()));assert.ok(await a.exportar(true));
 d.ler=async()=>antigo;await assert.rejects(a.exportar(),/COFRE_INVALIDO/);await assert.rejects(a.exportarPortatil(senha),/COFRE_INVALIDO/);await assert.rejects(a.atualizar(),/COFRE_INVALIDO/);assert.equal(a.listar().length,1);
});

test('R44: proteção explícita remove a credencial automática, mantém cadastro e exige senha',async()=>{
 const {protegerLocal,abrirProtegido}=require('../src/avaliados/acesso-local.cjs');
 const d=require('../src/avaliados/persistencia.cjs').criarPersistenciaCadastro(protocoloIDB());
 const a=await abrirLocal(d,crypto,hoje),x=await a.alterar(c=>c.incluir(perfil()));
 await protegerLocal(d,a,senha);assert.equal(a.listar().length,0);assert.equal(await d.lerCredencialLocal(),null);assert.equal(await d.anterior(),null);
 await assert.rejects(abrirLocal(d,crypto,hoje),/CREDENCIAL_INDISPONIVEL/);
 const antes=await d.ler();await assert.rejects(abrirProtegido(d,crypto,hoje,'senha-errada-123'),/NAO_AUTENTICADO/);assert.deepEqual(await d.ler(),antes);
 const b=await abrirProtegido(d,crypto,hoje,senha);assert.equal(b.listar()[0].id,x.id);b.bloquear();
});
test('R44: falha de quota na ativação mantém chave e cadastro anteriores',async()=>{
 const {protegerLocal}=require('../src/avaliados/acesso-local.cjs');
 const banco=protocoloIDB(),d=require('../src/avaliados/persistencia.cjs').criarPersistenciaCadastro(banco);
 const a=await abrirLocal(d,crypto,hoje);await a.alterar(c=>c.incluir(perfil()));const antes=await d.ler(),segredo=await d.lerCredencialLocal();banco.falhar();
 await assert.rejects(protegerLocal(d,a,senha),/QUOTA_EXCEDIDA/);assert.deepEqual(await d.ler(),antes);assert.equal(await d.lerCredencialLocal(),segredo);assert.equal(a.listar().length,1);a.bloquear();
});
