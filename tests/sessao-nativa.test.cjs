// Homologa a entrada pelo perfil, rascunho cifrado e gravação conjunta em IndexedDB real.
'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');
const {criarServidor} = require('../tools/servidor.cjs');
const {build} = require('../tools/build.cjs');

test('Avaliação Unificada recupera rascunho e conclui dois métodos apenas para o aluno vinculado', {timeout: 60000}, async () => {
  build();
  const {servidor} = criarServidor();
  await new Promise(resolve => servidor.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + servidor.address().port + '/pwa/index.html#avaliados';
  let navegador;
  try {
    navegador = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined, args:['--no-sandbox']});
    const contexto = await navegador.newContext({viewport:{width:360,height:780}});
    const pagina = await contexto.newPage();
    const erros = [];
    pagina.on('pageerror', erro => erros.push(erro.message));
    await pagina.goto(url);
    const cadastro = pagina.locator('#av-perfil-dados');
    const nova = cadastro.getByRole('button', {name:'Nova avaliação'});
    for (let i = 0; i < 2; i++) {
      await pagina.locator('#av-novo').click();
      await pagina.locator('#av-nome').fill('Homônimo fictício');
      await pagina.locator('#av-nascimento').fill('1992-01-01');
      await pagina.locator('#av-form button[type=submit]').click();
      await nova.waitFor();
    }
    const titular = await cadastro.locator('.av-id').textContent();
    await nova.click();
    await pagina.locator('#ses-painel').waitFor();
    await pagina.locator('#ses-campo-peso').fill('80');
    await pagina.getByRole('button', {name:'Objetivos', exact:true}).click();
    await pagina.locator('#ses-campo-objetivo').fill('Acompanhamento sintético');
    await pagina.getByRole('button', {name:'Perimetria', exact:true}).click();
    await pagina.locator('#ses-campo-cintura').fill('82');
    await pagina.locator('#ses-campo-quadril').fill('100');
    await pagina.locator('#ses-campo-equipamentoAnt').fill('Fita de ensaio');
    await pagina.getByRole('button', {name:'Bioimpedância', exact:true}).click();
    await pagina.locator('#ses-campo-equipamentoBia').fill('Balança de ensaio');
    await pagina.locator('#ses-campo-gordura').fill('25');
    await pagina.getByText('Rascunho salvo.', {exact:true}).waitFor();
    await pagina.reload();
    await pagina.goto(url);
    await pagina.locator('#av-lista .av-item').filter({hasText:titular.split(' · ')[0]}).getByRole('button', {name:'Ver perfil'}).click();
    await cadastro.getByText('Rascunhos · 1',{exact:true}).click();
    await cadastro.getByRole('button',{name:'Retomar rascunho',exact:true}).click();
    await pagina.locator('#ses-campo-peso').waitFor();
    assert.equal(await pagina.locator('#ses-campo-peso').inputValue(), '80');
    await pagina.getByRole('button', {name:'Revisão', exact:true}).click();
    assert.match(await pagina.locator('#ses-campos').innerText(), /Massa livre de gordura \(kg\) 60/);
    assert.equal(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await pagina.getByRole('button', {name:'Concluir avaliação', exact:true}).click();
    await nova.waitFor();
    assert.equal(await cadastro.locator('.av-id').textContent(), titular);
    await cadastro.getByRole('button', {name:'Histórico de avaliações'}).click();
    await pagina.locator('#fis-historico article').first().waitFor();
    assert.equal(await pagina.locator('#fis-historico article').count(), 2);
    await pagina.locator('#fis-voltar-perfil').click();
    const outro = pagina.locator('#av-lista .av-item').filter({hasNotText:titular.split(' · ')[0]});
    await outro.getByRole('button', {name:'Ver perfil'}).click();
    await cadastro.getByRole('button', {name:'Histórico de avaliações'}).click();
    assert.equal(await pagina.locator('#fis-historico article').count(), 0);
    assert.deepEqual(erros, []);
    await contexto.close();
  } finally {
    await navegador?.close();
    await new Promise(resolve => servidor.close(resolve));
  }
});
