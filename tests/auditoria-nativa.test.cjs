// Exercita revisão e anulação pelo perfil, usando IndexedDB real no navegador.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {criarServidor}=require('../tools/servidor.cjs');
const {build}=require('../tools/build.cjs');

test('Perfil corrige, anula e reabre uma sessão sem reativar o histórico', {timeout:40000},async()=>{
  build();const {servidor}=criarServidor();
  await new Promise(resolve=>servidor.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+servidor.address().port+'/pwa/index.html#avaliados';
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
    const p=await browser.newPage();p.setDefaultTimeout(8000);
    await p.goto(url);
    await p.locator('#av-novo').click();
    await p.locator('#av-nome').fill('Pessoa de ensaio');
    await p.locator('#av-form button[type=submit]').click();
    await p.getByRole('button',{name:'Nova avaliação',exact:true}).click();
    await p.locator('#ses-campo-peso').fill('80');
    const etapa=nome=>p.locator('#ses-etapas').getByRole('button',{name:nome,exact:true}).click();
    await etapa('Bioimpedância');
    await p.locator('#ses-campo-equipamentoBia').fill('Balança de ensaio');
    await p.locator('#ses-campo-gordura').fill('25');
    await etapa('Revisão');
    await p.getByRole('button',{name:'Concluir avaliação',exact:true}).click();
    await p.getByText('Sessões concluídas · 1',{exact:true}).click();
    await p.getByLabel('Motivo da alteração').fill('Corrigir peso');
    await p.getByRole('button',{name:'Revisar sessão',exact:true}).click();
    assert.equal(await p.locator('#ses-campo-peso').inputValue(),'80');
    await p.locator('#ses-campo-peso').fill('81');
    await etapa('Revisão');
    await p.getByRole('button',{name:'Concluir avaliação',exact:true}).click();
    await p.getByText('Sessões concluídas · 2',{exact:true}).click();
    await p.getByLabel('Motivo da alteração').fill('Sessão duplicada');
    await p.getByRole('button',{name:'Anular sessão',exact:true}).click(); await p.locator('#confirmacao-sim').click();
    await p.getByText('Sessões concluídas · 3',{exact:true}).waitFor();
    await p.reload();
    await p.locator('#av-lista').getByRole('button',{name:'Ver perfil'}).click();
    await p.getByText('Sessões concluídas · 3',{exact:true}).click();
    assert.match(await p.locator('#av-perfil-dados').innerText(),/Anulada · Sessão duplicada/);
    assert.match(await p.locator('#av-perfil-dados').innerText(),/Versão anterior · Corrigir peso/);
    assert.equal(await p.getByRole('button',{name:'Revisar sessão',exact:true}).count(),0);
  }finally{await browser?.close();await new Promise(resolve=>servidor.close(resolve));}
});
