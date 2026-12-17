// Homologação do cadastro com IndexedDB real, duas abas e restauração em outra origem de armazenamento.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { criarServidor } = require('../tools/servidor.cjs');
const { build } = require('../tools/build.cjs');

test('F05: cofre IndexedDB nativo, duas abas, reabertura, reserva e backup', {timeout:120000}, async()=>{
  build();
  const {servidor}=criarServidor(); await new Promise(resolve=>servidor.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+servidor.address().port+'/harness.html'; let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
    const ctx=await browser.newContext(), a=await ctx.newPage(), b=await ctx.newPage();
    await Promise.all([a.goto(url),b.goto(url)]);
    async function abrir(p,criar,senha='senha-ficticia-123') {
      await p.evaluate(async ({criar,senha})=>{
        if(!isSecureContext) throw Error('ORIGEM_INSEGURA');
        const {abrirBanco,criarPersistenciaCadastro}=window.efTeste('avaliados/persistencia.cjs');
        const {abrirServico}=window.efTeste('avaliados/servico.cjs');
        window.db=await abrirBanco(indexedDB);window.disco=criarPersistenciaCadastro(window.db);
        window.servico=await abrirServico(window.disco,crypto,senha,()=> '2026-12-15',criar);
        window.perfil=nome=>({nome,nascimento:'',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''});
      },{criar,senha});
    }
    await abrir(a,true);await abrir(b,false);
    const incluir=p=>p.evaluate(async()=>{try{const r=await window.servico.alterar(c=>c.incluir(window.perfil('Homônimo de ensaio')));return {id:r.id};}catch(e){return {erro:e.message};}});
    const dupla=await Promise.all([incluir(a),incluir(b)]);assert.equal(dupla.filter(r=>r.id).length,1);assert.equal(dupla.filter(r=>r.erro==='CONFLITO_REVISAO').length,1);
    await b.evaluate(()=>window.servico.atualizar());const segundo=await incluir(b);assert.ok(segundo.id);assert.notEqual(dupla.find(r=>r.id).id,segundo.id);
    await a.evaluate(()=>window.servico.atualizar());assert.equal(await a.evaluate(()=>window.servico.listar().length),2);
    const backup=await a.evaluate(()=>window.servico.exportar());assert.ok(!backup.includes('Homônimo'));
    const excluido=await a.evaluate(async()=>{const r=window.servico.listar()[0],q=await window.servico.alterar(c=>c.arquivar(r.id,r.revisao,true));await window.servico.alterar(c=>c.excluir(q.id,q.revisao));window.servico.bloquear();window.db.close();return r.id;});
    await a.reload();await abrir(a,false);assert.equal(await a.evaluate(()=>window.servico.listar().length),1);assert.equal(await a.evaluate(()=>window.servico.resumo().excluidos),1);
    const conflito=await a.evaluate(async arq=>{try{await window.servico.importar(arq,'senha-ficticia-123');return false;}catch(e){return e.message==='CONFLITO_IDENTIDADE';}},backup);assert.ok(conflito);
    assert.ok(await a.evaluate(async()=>{const e=await window.disco.ler();return !JSON.stringify(e).includes('Homônimo') && !!(await window.disco.anterior());}));
    // Reabertura nativa com colisão proposital contra ID excluído (Web Crypto real).
    const reservado=await a.evaluate(async id=>{
      window.servico.bloquear();
      let chamadas=0;
      const gerador={subtle:crypto.subtle,getRandomValues:b=>crypto.getRandomValues(b),randomUUID:()=>++chamadas===1?id:crypto.randomUUID()};
      const {abrirServico}=window.efTeste('avaliados/servico.cjs');
      window.servico=await abrirServico(window.disco,gerador,'senha-ficticia-123',()=> '2026-12-15',false);
      const novo=await window.servico.alterar(c=>c.incluir(window.perfil('Novo fictício')));
      return {id:novo.id,chamadas,excluidos:window.servico.resumo().excluidos};
    },excluido);
    assert.notEqual(reservado.id,excluido);assert.ok(reservado.chamadas>=3);assert.equal(reservado.excluidos,1);
    // Outro contexto tem outro banco: importação preserva os IDs, sem sobrescrever uma base existente.
    const novoCtx=await browser.newContext(),c=await novoCtx.newPage();await c.goto(url);await abrir(c,true);
    await c.evaluate(arq=>window.servico.importar(arq,'senha-ficticia-123'),backup);assert.equal(await c.evaluate(()=>window.servico.listar().length),2);
    // A rotação deve ser uma transação nativa e preservar os IDs recuperados.
    const ids = await c.evaluate(()=>window.servico.listar().map(p=>p.id).sort());
    await c.evaluate(()=>window.servico.trocarSenha('senha-ficticia-123','senha-nova-ficticia-456'));
    assert.deepEqual(await c.evaluate(()=>window.servico.listar()),[]);
    assert.equal(await c.evaluate(()=>window.disco.anterior()),null);
    await c.evaluate(()=>window.db.close()); await c.reload();
    await abrir(c,false,'senha-nova-ficticia-456');
    assert.deepEqual(await c.evaluate(()=>window.servico.listar().map(p=>p.id).sort()),ids);
    await incluir(c);
    await c.evaluate(()=>window.servico.descartarAnterior());
    assert.equal(await c.evaluate(()=>window.disco.anterior()),null);
    // Quota real: um envelope grande deve abortar sem alterar o confirmado.
    const contextoQuota = await browser.newContext();
    const paginaQuota = await contextoQuota.newPage();
    await paginaQuota.goto(url);
    const cdp=await contextoQuota.newCDPSession(paginaQuota);
    try {
      await cdp.send('Storage.overrideQuotaForOrigin',{origin:new URL(url).origin,quotaSize:1024*1024});
      await abrir(paginaQuota,true,'senha-nova-ficticia-456');
      await incluir(paginaQuota);
      const quota=await paginaQuota.evaluate(async()=>{
        const {abrirSessao}=window.efTeste('avaliados/cofre.cjs');
        const antes=await window.disco.ler(), anterior=await window.disco.anterior();
        const sessao=await abrirSessao(crypto,'senha-nova-ficticia-456',()=> '2026-12-15',antes);
        try {
          const estado=await sessao.abrir(antes);
          for(let i=0;i<9000;i++){
            const id=crypto.randomUUID(); estado.fundacao.reservas[id]=crypto.randomUUID();
            estado.fundacao.registros.push({id,esquema:2,revisao:1,tipo:'avaliado'});
            estado.perfis.push({id,revisao:1,arquivado:false,perfil:{...window.perfil('Pessoa '+crypto.randomUUID()), observacoes:Array.from({length:8},()=>crypto.randomUUID()).join(' ')}});
          }
          estado.fundacao.revisao++;
          const novo=await sessao.cifrar(estado,antes.revisao+1);
          let erro='';try{await window.disco.gravar(novo,antes);}catch(e){erro=e.message;}
          return {erro,preservado:JSON.stringify(antes)===JSON.stringify(await window.disco.ler())&&JSON.stringify(anterior)===JSON.stringify(await window.disco.anterior())};
        }finally{sessao.bloquear();}
      });
      assert.equal(quota.erro,'QUOTA_EXCEDIDA'); assert.equal(quota.preservado,true);
    } finally { await cdp.send('Storage.overrideQuotaForOrigin',{origin:new URL(url).origin}).catch(()=>{}); await cdp.detach(); await contextoQuota.close(); }
    await novoCtx.close();await ctx.close();
  } finally {await browser?.close();await new Promise(resolve=>servidor.close(resolve));}
});

test('F05: formulário sem senha, backup portátil e recuperação em contexto isolado', {timeout:120000}, async()=>{
  build(); const {servidor}=criarServidor(); await new Promise(resolve=>servidor.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+servidor.address().port+'/pwa/index.html'; let browser;
  const senha='senha-ficticia-123';
  try {
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
    const ctx=await browser.newContext({acceptDownloads:true}), a=await ctx.newPage();
    async function entrar(p) {
      await p.locator('#menu a[href="#avaliados"]').click(); await p.locator('#av-novo').waitFor();
      assert.ok(!(await p.locator('#av-senha').isVisible()));
    }
    async function backup(p,botao) {
      await p.locator('#menu a[href="#configuracoes"]').click();
      await p.locator('.config-navegacao').getByRole('tab',{name:'Aparência',exact:true}).click();
      await p.locator('[data-preferencia="modo-interface"]').getByRole('button',{name:'Avançado',exact:true}).click();
      await p.locator('.config-navegacao').getByRole('tab',{name:'Dados e segurança',exact:true}).click();
      await p.locator('#av-senha-exportar').fill(senha);
      const download=p.waitForEvent('download'); await p.locator(botao).click(); return (await download).path();
    }
    async function incluir(p,nome) {
      await p.locator('#av-novo').click(); await p.locator('#av-nome').fill(nome);
      await p.locator('#av-form button[type="submit"]').click(); await p.locator('#av-perfil').waitFor({state:'visible'});await p.locator('#av-perfil-fechar').click();
    }
    await a.goto(url); await entrar(a,true); await incluir(a,'Pessoa fictícia 1');
    const id=await a.locator('.av-item').first().getByRole('button',{name:/^Ver perfil/}).getAttribute('aria-label');
    await incluir(a,'Pessoa fictícia 2');
    const arquivo=await backup(a,'#av-exportar');
    assert.ok(!require('node:fs').readFileSync(arquivo,'utf8').includes('Pessoa fictícia'));
    await a.reload(); await entrar(a);
    assert.equal(await a.locator('.av-item').count(),2);
    const copia=await backup(a,'#av-anterior');
    const destino=await browser.newContext({acceptDownloads:true}), b=await destino.newPage();
    await b.goto(url); await entrar(b); await b.locator('#menu a[href="#configuracoes"]').click();
    await b.locator('.config-navegacao').getByRole('tab',{name:'Dados e segurança',exact:true}).click();
    await b.locator('#av-arquivo').setInputFiles(copia); await b.locator('#av-senha-backup').fill(senha);
    await b.locator('#av-importar').click(); await b.locator('#confirmacao-sim').click();
    await b.locator('#av-backup-status').getByText('Backup autenticado e importado.',{exact:true}).waitFor(); await entrar(b);
    assert.equal(await b.locator('.av-item').count(),1);
    assert.ok((await b.locator('.av-item').innerText()).includes('Pessoa fictícia 1'));
    assert.equal(await b.locator('.av-item').getByRole('button',{name:/^Ver perfil/}).getAttribute('aria-label'),id);
    await destino.close(); await ctx.close();
  } finally { await browser?.close(); await new Promise(resolve=>servidor.close(resolve)); }
});

// Verifica o fluxo novo sem injetar UUIDs ou armazenamento em produção.
test('F06–F07: duas abas, histórico físico cifrado e reabertura nativa', {timeout:120000}, async()=>{
  build(); const {servidor}=criarServidor(); await new Promise(resolve=>servidor.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+servidor.address().port+'/harness.html'; let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
    const ctx=await browser.newContext(),a=await ctx.newPage(),b=await ctx.newPage();
    await Promise.all([a.goto(url),b.goto(url)]);
    const abrir=(p,criar)=>p.evaluate(async criar=>{
      const {abrirBanco,criarPersistenciaCadastro}=window.efTeste('avaliados/persistencia.cjs');
      const {abrirServico}=window.efTeste('avaliados/servico.cjs');
      window.db=await abrirBanco(indexedDB);window.disco=criarPersistenciaCadastro(window.db);
      window.servico=await abrirServico(window.disco,crypto,'senha-ficticia-123',()=> '2026-12-15',criar);
    },criar);
    await abrir(a,true);
    const ids=await a.evaluate(async()=>{const perfil={nome:'Homônimo fictício',nascimento:'',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};const x=await window.servico.alterar(c=>c.incluir(perfil)),y=await window.servico.alterar(c=>c.incluir(perfil));return [x.id,y.id];});
    await abrir(b,false);
    const salvar=(p,metodo)=>p.evaluate(async ({id,metodo})=>{try{await window.servico.alterar(c=>c.registrarAvaliacao(id,1,{metodo,data:'2026-12-15',equipamento:'Equipamento fictício',protocolo:'manual-v1',idade:null,medidas:metodo==='bia'?{peso:80,gordura:25}:{cintura:90,quadril:100},observacao:''}));return 'PASS';}catch(e){return e.message;}},{id:ids[0],metodo});
    const concorrencia=await Promise.all([salvar(a,'bia'),salvar(b,'antropometria')]);assert.equal(concorrencia.filter(x=>x==='PASS').length,1);assert.ok(concorrencia.includes('CONFLITO_REVISAO'));
    await a.evaluate(()=>window.servico.atualizar());const outro=concorrencia[0]==='PASS'?'antropometria':'bia';assert.equal(await salvar(a,outro),'PASS');
    await a.evaluate(()=>{window.servico.bloquear();window.db.close();});await a.reload();await abrir(a,false);
    const r=await a.evaluate(async ids=>({historico:window.servico.listarAvaliacoes(ids[0]),outro:window.servico.listarAvaliacoes(ids[1]),cifrado:!JSON.stringify(await window.disco.ler()).includes('Equipamento fictício')}),ids);
    assert.equal(r.historico.length,2);assert.equal(r.outro.length,0);assert.ok(r.cifrado);
    const alvo=r.historico.find(x=>x.metodo==='bia');
    const corrigido=await a.evaluate(async ({alvo,id})=>{const {id:_,avaliadoId:__,...e}=alvo;const c=await window.servico.alterar(c=>c.revisarAvaliacao(id,1,alvo.id,'correcao','Ajuste de peso',{...e,medidas:{...e.medidas,peso:81}}));return c.id;},{alvo,id:ids[0]});
    await a.evaluate(async ({id,corrigido})=>{await window.servico.alterar(c=>c.revisarAvaliacao(id,1,corrigido,'anulacao','Duplicação de ensaio'));window.servico.bloquear();window.db.close();},{id:ids[0],corrigido});
    await a.reload();await abrir(a,false);
    const final=await a.evaluate(id=>window.servico.listarAvaliacoes(id),ids[0]);
    assert.equal(final.length,4);assert.equal(final.find(x=>x.id===alvo.id).medidas.peso,80);assert.equal(final.find(x=>x.id===corrigido).medidas.peso,81);assert.equal(final.at(-1).auditoria.acao,'anulacao');await ctx.close();
  }finally{await browser?.close();await new Promise(resolve=>servidor.close(resolve));}
});
