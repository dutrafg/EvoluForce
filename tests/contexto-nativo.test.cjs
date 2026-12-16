'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{criarServidor}=require('../tools/servidor.cjs'),{build}=require('../tools/build.cjs');
test('Mapa e questionário na avaliação unificada ficam no histórico após reabrir',{timeout:90000},async()=>{
  build();const {servidor}=criarServidor();await new Promise(r=>servidor.listen(0,'127.0.0.1',r));let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
    const p=await browser.newPage();await p.goto('http://127.0.0.1:'+servidor.address().port+'/pwa/index.html#avaliados');
    await p.locator('#av-novo').click();
    await p.locator('#av-nome').fill('Pessoa de ensaio');await p.locator('#av-form button[type=submit]').click();
    await p.getByRole('button',{name:'Nova avaliação',exact:true}).click();
    await p.getByRole('button',{name:'Mapa corporal',exact:true}).click();
    await p.locator('#ses-campos').getByLabel('Região',{exact:true}).selectOption('joelhos');
    await p.locator('#ses-campos').getByLabel('Intensidade relatada (0 a 10, opcional)').fill('4');
    await p.getByRole('button',{name:'Adicionar ao mapa'}).click();
    await p.getByRole('button',{name:'Questionários',exact:true}).click();
    await p.getByRole('button',{name:'Adicionar questionário personalizado'}).click();
    await p.getByLabel('Título do questionário 1').fill('Relato de ensaio');
    await p.getByRole('button',{name:'Adicionar pergunta'}).click();
    await p.getByLabel('Pergunta',{exact:true}).fill('Como se sente?');
    await p.getByLabel('Resposta',{exact:true}).fill('Bem');
    await p.getByRole('button',{name:'Revisão',exact:true}).click();
    await p.getByRole('button',{name:'Concluir avaliação'}).click();
    await p.getByText('Sessões concluídas · 1',{exact:true}).waitFor();
    await p.reload();await p.getByRole('button',{name:'Ver perfil'}).click();
    await p.getByRole('button',{name:'Estatística',exact:true}).click();
    await p.getByText('1 registros vigentes no período.',{exact:false}).waitFor();
    assert.ok(await p.getByRole('button',{name:'Gerar PDF'}).count());
  }finally{await browser?.close();await new Promise(r=>servidor.close(r));}
});
