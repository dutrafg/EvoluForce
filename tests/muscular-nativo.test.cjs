// Fluxo sintético em navegador com persistência IndexedDB real.
'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {chromium}=require('playwright');
const {criarServidor}=require('../tools/servidor.cjs');
const {build}=require('../tools/build.cjs');
const {fase}=require('../src/nucleo/versao.cjs');

test('Avaliação permite cadastrar e selecionar equipamentos e concluir os testes musculares sintéticos', {timeout:60000}, async()=>{
  build();
  const {servidor}=criarServidor();
  await new Promise(resolve=>servidor.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+servidor.address().port+'/pwa/index.html#avaliados';
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
    const context=await browser.newContext({viewport:{width:360,height:800}});
    const p=await context.newPage();
    p.setDefaultTimeout(7000);
    const erros=[];
    p.on('pageerror',e=>erros.push(e.message));
    await p.goto(url);
    await p.locator('#av-novo').click();
    await p.locator('#av-nome').fill('Pessoa fictícia');
    await p.locator('#av-form button[type=submit]').click();
    const nova=p.getByRole('button',{name:'Nova avaliação',exact:true});
    await nova.click();
    await p.locator('#ses-campo-peso').fill('80');
    const etapa=nome=>p.locator('#ses-etapas').getByRole('button',{name:nome,exact:true});
    async function cadastrar(destino, tipo, nome) {
      await destino.locator('summary').filter({hasText:'Cadastrar '+tipo.toLowerCase()}).click();
      const form=destino.locator('details[open] form');
      await form.getByLabel('Nome de identificação').fill(nome);
      if(tipo==='Fita métrica'){
        await form.getByLabel('Marca e modelo').fill('Modelo sintético');
        await form.getByText('Documentação do equipamento').click();
        await form.getByLabel('Capacidade na unidade exibida').fill('300');
        await form.getByLabel('Resolução',{exact:true}).fill('0.1');
        const data=await p.evaluate(()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');});
        await form.getByLabel('Data da verificação').fill(data);await form.getByLabel('Validade da verificação').fill(data);
        await form.getByLabel('Referência da verificação').fill('Documento fictício');await form.getByLabel('Referência do manual').fill('Manual fictício');
      }
      await form.getByRole('button',{name:'Salvar equipamento'}).click();
      await destino.getByLabel(tipo+' do catálogo').locator('option').filter({hasText:nome}).waitFor({state:'attached'});
      assert.match(await destino.getByLabel(tipo+' do catálogo').inputValue(),/^[0-9a-f-]{36}$/);
    }
    await etapa('Perimetria').click();
    await cadastrar(p.locator('#ses-campos'),'Fita métrica','Fita sintética');
    await p.locator('#ses-campo-cintura').fill('81');
    await etapa('Força isométrica').click();
    await p.getByRole('button',{name:'Adicionar teste isométrico'}).click();
    const iso=p.getByRole('group',{name:'Teste 1',exact:true});
    await iso.getByLabel('Movimento',{exact:true}).fill('Extensão sintética');
    await iso.getByLabel('Grupo muscular').fill('Grupo sintético');
    await iso.getByLabel('Lateralidade').selectOption('direito');
    await cadastrar(iso,'Balança de suspensão','Suspensão fictícia');
    await iso.getByLabel('Unidade da força simulada').selectOption('kgf');
    await iso.getByLabel('Força registrada').fill('20');
    if (Number(fase.slice(1))>=10) {
      await etapa('Preensão palmar').click();
      const adicionar=p.getByRole('button',{name:'Adicionar teste por mão'});
      await adicionar.click();
      const direita=p.getByRole('group',{name:'Teste 1',exact:true});
      await cadastrar(direita,'Dinamômetro de preensão','Dinamômetro fictício');
      await adicionar.click();
      const esquerda=p.getByRole('group',{name:'Teste 2',exact:true});
      const catalogo='Dinamômetro de preensão do catálogo';
      await esquerda.getByLabel(catalogo).selectOption(await direita.getByLabel(catalogo).inputValue());
      for (const [grupo,lado,forca] of [[direita,'direito','300'],[esquerda,'esquerdo','280']]) {
        await grupo.getByLabel('Mão dominante').selectOption('direito');
        await grupo.getByLabel('Mão testada').selectOption(lado);
        await grupo.getByLabel('Ajuste do dinamômetro').fill('2');
        await grupo.getByLabel('Posição corporal').fill('Posição sintética');
        await grupo.getByLabel('Força registrada').fill(forca);
      }
    } else {
      assert.equal(await etapa('Preensão palmar').count(),0);
    }
    await etapa('Revisão').click();
    const revisao=p.locator('#ses-campos');
    assert.match(await revisao.innerText(), /196,13 N/);
    if (Number(fase.slice(1))>=10) assert.match(await revisao.innerText(), /Diferença 20 N/);
    await p.getByRole('button',{name:'Concluir avaliação',exact:true}).click();
    await nova.waitFor();
    assert.deepEqual(erros,[]);
    await p.reload();
    await p.locator('#av-lista').getByRole('button',{name:'Ver perfil'}).click();
    await p.getByText('Sessões concluídas · 1',{exact:true}).click();
    assert.match(await p.locator('#av-perfil-dados').innerText(),/Extensão sintética/);
    if (Number(fase.slice(1))>=10) assert.match(await p.locator('#av-perfil-dados').innerText(),/Diferença 20 N/);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await context.close();
  } finally {await browser?.close();await new Promise(resolve=>servidor.close(resolve));}
});
