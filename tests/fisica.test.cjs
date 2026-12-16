// Integração F06–F07: Web Crypto real, CAS em memória, sem dados pessoais.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {webcrypto:crypto}=require('node:crypto');
const {abrirServico}=require('../src/avaliados/servico.cjs');
const {abrirSessao}=require('../src/avaliados/cofre.cjs');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const {validarCadastro}=require('../src/avaliados/estado.cjs');
const {diagnostico}=require('../src/diagnostico.cjs');
const {normalizar,calcular}=require('../src/fisica/contrato.cjs');
const hoje=()=> '2026-12-15', senha='senha-ficticia-123';
const perfil={nome:'Homônimo de ensaio',nascimento:'2000-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
const bia={metodo:'bia',data:hoje(),equipamento:'Balança fictícia',protocolo:'manual-v1',idade:null,medidas:{peso:80,gordura:25,estatura:180},observacao:''};
const ant={metodo:'antropometria',data:hoje(),equipamento:'Adipômetro fictício',protocolo:'jp3-m-v1',idade:26,medidas:{peitoral:15,abdominal:20,coxa:25,peso:80,cintura:90,quadril:100},observacao:''};
function disco(){let atual=null,anterior=null,erro=false;return {ler:async()=>structuredClone(atual),anterior:async()=>structuredClone(anterior),falhar:()=>{erro=true;},async gravar(n,e){if(erro){erro=false;throw Error('QUOTA_SIMULADA');}if(JSON.stringify(atual)!==JSON.stringify(e))throw Error('CONFLITO_REVISAO');anterior=atual;atual=structuredClone(n);return n.revisao;}};}
const abrir=(d,criar=false)=>abrirServico(d,crypto,senha,hoje,criar);
test('30 verificações novas e regressão de catálogo 255 anteriores',()=>{const d=diagnostico();assert.ok(d.pass>=285);assert.equal(d.fail,0);assert.equal(d.resultados.filter(r=>r.id.startsWith('FIS')).length,30);});
test('Cofre cifrado reabre dois métodos vinculados só ao UUID selecionado',async()=>{const d=disco(),s=await abrir(d,true),a=await s.alterar(c=>c.incluir(perfil)),b=await s.alterar(c=>c.incluir(perfil));await s.alterar(c=>c.registrarAvaliacao(a.id,1,bia));await s.alterar(c=>c.registrarAvaliacao(a.id,1,ant));assert.equal(s.listarAvaliacoes(b.id).length,0);assert.ok(!JSON.stringify(await d.ler()).includes('Balança fictícia'));s.bloquear();assert.deepEqual(s.listarAvaliacoes(a.id),[]);const r=await abrir(d);assert.equal(r.listarAvaliacoes(a.id).length,2);assert.equal(r.listarAvaliacoes(b.id).length,0);r.bloquear();});
test('CAS concorrente e rollback protegem as avaliações',async()=>{const d=disco(),a=await abrir(d,true),p=await a.alterar(c=>c.incluir(perfil)),b=await abrir(d);const r=await Promise.allSettled([a.alterar(c=>c.registrarAvaliacao(p.id,1,bia)),b.alterar(c=>c.registrarAvaliacao(p.id,1,ant))]);assert.equal(r.filter(x=>x.status==='fulfilled').length,1);await a.atualizar();const antes=await d.ler();d.falhar();await assert.rejects(a.alterar(c=>c.registrarAvaliacao(p.id,1,ant)),/QUOTA_SIMULADA/);assert.deepEqual(await d.ler(),antes);assert.equal(a.listarAvaliacoes(p.id).length,1);});
test('Backup cifrado conserva histórico e não duplica na restauração',async()=>{const d=disco(),a=await abrir(d,true),p=await a.alterar(c=>c.incluir(perfil));await a.alterar(c=>c.registrarAvaliacao(p.id,1,bia));const arq=await a.exportar();await a.alterar(c=>c.registrarAvaliacao(p.id,1,ant));await a.importar(arq,senha);assert.equal(a.listarAvaliacoes(p.id).length,2);const b=await abrir(disco(),true);await b.importar(arq,senha);assert.equal(b.listarAvaliacoes(p.id).length,1);assert.equal(b.listar()[0].id,p.id);});
test('Migração de envelope F05 verdadeiro sem reescrita destrutiva',async()=>{const {id,envelope}=require('./fixtures/legado-f05-r07.json');const nova=await abrirSessao(crypto,senha,hoje,envelope);const estado=await nova.abrir(envelope);assert.equal(estado.formato,3);assert.deepEqual(estado.equipamentos,[]);assert.equal(estado.perfis[0].id,id);assert.deepEqual(estado.avaliacoes,[]);});
test('Estresse 100, 1000, 10000 avaliações e cifragem real em memória',async()=>{const fs=require('node:fs'),c=criarCadastro(crypto,hoje),p=c.incluir(perfil),s=c.snapshot(),result=[];const sessao=await abrirSessao(crypto,senha,hoje);for(const n of [100,1000,10000]){const base={...s,avaliacoes:Array.from({length:n},()=>({...bia,id:crypto.randomUUID(),avaliadoId:p.id}))};const t=performance.now(),v=validarCadastro(base,hoje()),t2=performance.now(),e=await sessao.cifrar(v,n),t3=performance.now(),r=await sessao.abrir(e),t4=performance.now();assert.equal(r.avaliacoes.length,n);result.push({n,validacaoMs:+(t2-t).toFixed(2),cifragemMs:+(t3-t2).toFixed(2),aberturaMs:+(t4-t3).toFixed(2)});}fs.mkdirSync('evidencias',{recursive:true});fs.writeFileSync('evidencias/desempenho-fisica-f07.json',JSON.stringify(result,null,2));});
test('Resultados nunca usam massa muscular como massa livre ou gordura de outro método',()=>{assert.equal(calcular(normalizar(bia,hoje())).massaLivre,60);assert.notEqual(calcular(normalizar(ant,hoje())).gordura,25);});
test('Correção e anulação cifradas sobrevivem à reabertura e backup antigo',async()=>{
  const d=disco(),s=await abrir(d,true),p=await s.alterar(c=>c.incluir(perfil));
  const a=await s.alterar(c=>c.registrarAvaliacao(p.id,1,bia)), backup=await s.exportar();
  const b=await s.alterar(c=>c.revisarAvaliacao(p.id,1,a.id,'correcao','Ajuste de peso',{...bia,medidas:{...bia.medidas,peso:81}}));
  await s.alterar(c=>c.revisarAvaliacao(p.id,1,b.id,'anulacao','Duplicado de ensaio'));
  await s.importar(backup,senha); s.bloquear();
  const r=await abrir(d),h=r.listarAvaliacoes(p.id);
  assert.equal(h.length,3);assert.equal(h[0].medidas.peso,80);assert.equal(h[1].medidas.peso,81);assert.equal(h[2].auditoria.acao,'anulacao');r.bloquear();
});
test('Duas sessões não produzem ramificação concorrente de correções',async()=>{
  const d=disco(),s=await abrir(d,true),p=await s.alterar(c=>c.incluir(perfil)),a=await s.alterar(c=>c.registrarAvaliacao(p.id,1,bia)),t=await abrir(d);
  const r=await Promise.allSettled([s.alterar(c=>c.revisarAvaliacao(p.id,1,a.id,'correcao','Correção A',bia)),t.alterar(c=>c.revisarAvaliacao(p.id,1,a.id,'anulacao','Anulação B'))]);
  assert.equal(r.filter(x=>x.status==='fulfilled').length,1);await s.atualizar();assert.equal(s.listarAvaliacoes(p.id).length,2);
  await assert.rejects(s.alterar(c=>c.revisarAvaliacao(p.id,1,a.id,'anulacao','Nova anulação')),/AUDITORIA_INVALIDA/);
});
test('Catálogo de revisão completo e sem falhas',()=>{const d=diagnostico();assert.equal(d.resultados.filter(r=>!/^VIS2[5678]$/.test(r.id)&&!r.id.startsWith('OTIM')&&!/^(EQ|PERF|CIT|SES|MUS|FNAVA|LON|POS|SFT|ESTAB|MIGPARES)/.test(r.id)).length,302);assert.equal(d.fail,0);assert.equal(d.resultados.filter(r=>r.id.startsWith('REVF')).length,17);});
