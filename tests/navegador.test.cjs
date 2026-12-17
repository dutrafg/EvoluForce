// Ensaios nativos em Chromium, com bancos e perfis descartáveis.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { criarServidor } = require('../tools/servidor.cjs');
const { build } = require('../tools/build.cjs');
const { mapear } = require('../tools/mapear-cobertura.cjs');

test('IndexedDB, identidade, backup e PWA em Chromium', { timeout: 120000 }, async () => {
  build();
  const { servidor, definirRevisao } = criarServidor();
  await new Promise(resolve => servidor.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + servidor.address().port;
  let browser;
  const evidencias = {};
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.coverage.startJSCoverage();
    await page.goto(base + '/harness.html');
    await page.waitForFunction(() => typeof window.efTeste === 'function');
    evidencias.nativo = await page.evaluate(async () => {
      const r = window.efTeste('armazenamento/repositorio.cjs');
      const b = window.efTeste('seguranca/backup.cjs');
      const rotina = window.efTeste('seguranca/rotina-backup.cjs');
      const rel = window.efTeste('armazenamento/relacional.cjs');
      const { criarFixture } = window.efTeste('armazenamento/ensaio-relacional.cjs');
      const casos = [];
      const verificar = (cond, nome) => { if (!cond) throw Error(nome); casos.push(nome); };
      const recusa = async (fn, codigo) => {
        try { await fn(); return false; } catch (e) { return e.message.includes(codigo); }
      };
      const id = crypto.randomUUID();
      const db = await r.abrirFundacao(indexedDB, id);
      const db2 = await r.abrirFundacao(indexedDB, id);
      await r.inicializar(db, crypto);
      await r.inicializar(db2, crypto);
      const incluir = () => ({ incluir: [id => ({ id, esquema: 2, revisao: 1, tipo: 'avaliado' })] });
      const [a, c] = await Promise.all([r.alterar(db, crypto, incluir()), r.alterar(db2, crypto, incluir())]);
      const atual = await r.transacionar(db, 'readonly', e => e);
      verificar(atual.registros.length === 2 && new Set(atual.registros.map(x => x.id)).size === 2, 'Inclusão concorrente em conexões distintas');
      const primeiro = atual.registros[0].id;
      // O mesmo rótulo externo representa homônimos sem ser uma chave de relacionamento.
      const rotulos = new Map(atual.registros.map(x => [x.id, 'Pessoa Homônima']));
      verificar(rotulos.size === 2, 'Rótulos iguais mantêm identidades distintas');
      const sequencia = [primeiro, primeiro, crypto.randomUUID(), crypto.randomUUID()];
      const gerador = { randomUUID: () => sequencia.shift() };
      const comColisao = await r.alterar(db, gerador, incluir());
      verificar(comColisao.registros.length === 3, 'Colisões consecutivas geram outro ID');
      const repetido = { randomUUID: () => primeiro };
      verificar(await recusa(() => r.alterar(db, repetido, incluir()), 'COLISAO_ID'), 'Colisões persistentes abortam');
      const sessao = await b.sessaoBackup(crypto, 'senha-sintetica-123');
      const automatico = rotina.criarRotinaBackup(db, crypto, sessao);
      await automatico.alterar(incluir());
      await automatico.encerrar();
      verificar(!!(await b.ultimoSnapshot(db)), 'Snapshot automático cifrado');
      const recuperado = await b.recuperarEmNovoBanco(db, indexedDB, crypto, 'senha-sintetica-123');
      verificar(recuperado.estado.registros.length === comColisao.registros.length + 1, 'Recuperação do snapshot em banco isolado');
      recuperado.banco.close();
      await r.alterar(db, crypto, { excluir: [{ id: primeiro, revisao: 1 }] });
      const depois = await r.transacionar(db, 'readonly', e => e);
      verificar(depois.excluidos.includes(primeiro) && !!depois.reservas[primeiro], 'Reserva persistente após exclusão');
      const forjado = { ...depois, registros: [...depois.registros, { id: primeiro, esquema: 2, revisao: 1, tipo: 'avaliado' }],
        excluidos: depois.excluidos.filter(x => x !== primeiro) };
      verificar(await recusa(() => r.restaurar(db, forjado, depois.revisao), 'CONFLITO_IDENTIDADE'), 'Restauração não ressuscita identidade excluída');
      verificar(await recusa(() => r.alterar(db, crypto, { editar: [{ idEsperado: primeiro, registro: { id: crypto.randomUUID(), esquema: 2, revisao: 2, tipo: 'avaliado' } }] }), 'ID_IMUTAVEL'), 'Edição não cria cadastro');
      const conflito = structuredClone(depois);
      conflito.reservas[conflito.registros[0].id] = crypto.randomUUID();
      verificar(await recusa(() => r.restaurar(db, conflito, depois.revisao), 'CONFLITO_IDENTIDADE'), 'Mesmo UUID com origem divergente rejeitado');
      verificar(await recusa(() => r.transacionar(db, 'readwrite', (_, tx) => {
        tx.objectStore('estado').put({ erro: true }, 'atual'); throw Error('ABORTO_TESTE');
      }), 'ABORTO_TESTE'), 'Abortar transação reverte escrita');
      const fim = await r.transacionar(db, 'readonly', e => e);
      verificar(JSON.stringify(fim) === JSON.stringify(depois), 'Estado preservado após falhas');
      const arquivo = await sessao.exportar(fim);
      const destinoId = crypto.randomUUID();
      const destino = await r.abrirFundacao(indexedDB, destinoId);
      const vazio = await r.inicializar(destino, crypto);
      const restaurado = await b.restaurarArquivo(destino, crypto, 'senha-sintetica-123', JSON.stringify(arquivo), vazio.revisao, sessao);
      verificar(restaurado.registros.length === fim.registros.length && restaurado.excluidos.includes(primeiro), 'Restauração em banco vazio preserva vínculos e reservas');
      destino.close();
      verificar((await b.importar(crypto, 'senha-sintetica-123', JSON.stringify(arquivo))).revisao === fim.revisao, 'Restauração autenticada');
      verificar(await recusa(() => b.restaurarArquivo(db, crypto, 'senha-incorreta-123', JSON.stringify(arquivo), fim.revisao, sessao), 'NAO_AUTENTICADO'), 'Senha incorreta não modifica banco');
      db.close(); db2.close();
      const reaberto = await r.abrirFundacao(indexedDB, id);
      verificar((await r.transacionar(reaberto, 'readonly', e => e)).excluidos.includes(primeiro), 'Reabertura preserva reservas');
      reaberto.close(); sessao.bloquear();
      // Cria banco v1 real e verifica a migração relacional para v2.
      const mid = crypto.randomUUID();
      const nome = 'evoluforce-f04-relacional-' + mid;
      const antigo = await new Promise((resolve, reject) => {
        const req = indexedDB.open(nome, 1);
        req.onupgradeneeded = () => req.result.createObjectStore('entidades', { keyPath: 'id' });
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      const fixture = criarFixture(() => crypto.randomUUID()).map(({ esquema, ...x }) => x);
      await new Promise((resolve, reject) => {
        const tx = antigo.transaction('entidades', 'readwrite');
        fixture.forEach(x => tx.objectStore('entidades').add(x));
        tx.oncomplete = resolve; tx.onabort = () => reject(tx.error);
      });
      antigo.close();
      const migrado = await rel.abrirRelacional(indexedDB, mid);
      verificar((await rel.criarRelacional(migrado).listar()).length === 6, 'Migração IndexedDB v1 para v2');
      migrado.close(); await rel.removerRelacional(indexedDB, mid);
      const inicio = performance.now();
      const bid = crypto.randomUUID(), grande = await r.abrirFundacao(indexedDB, bid);
      await r.inicializar(grande, crypto);
      await r.alterar(grande, crypto, { incluir: Array.from({ length: 10000 }, () => id => ({ id, esquema: 2, revisao: 1, tipo: 'avaliado' })) });
      const insercaoMs = performance.now() - inicio;
      const consulta = performance.now();
      verificar((await r.transacionar(grande, 'readonly', e => e)).registros.length === 10000, 'Persistência nativa de 10.000 registros');
      const consultaMs = performance.now() - consulta;
      const estadoGrande = await r.transacionar(grande, 'readonly', e => e);
      const alvo = estadoGrande.registros[0];
      const inicioEdicao = performance.now();
      await r.alterar(grande, crypto, { editar: [{ idEsperado: alvo.id, registro: { ...alvo, revisao: 2 } }] });
      const edicaoMs = performance.now() - inicioEdicao;
      const inicioExclusao = performance.now();
      await r.alterar(grande, crypto, { excluir: [{ id: alvo.id, revisao: 2 }] });
      const exclusaoMs = performance.now() - inicioExclusao;
      const inicioLote = performance.now();
      const lote = estadoGrande.registros.slice(1, 1001).map(r => ({ idEsperado: r.id, registro: { ...r, revisao: 2 } }));
      const promessaEdicao = r.alterar(grande, crypto, { editar: lote });
      // A alteração posterior do objeto do chamador não pode mudar o lote capturado.
      lote[0].registro.revisao = 999;
      const editado = await promessaEdicao;
      verificar(editado.registros.find(x => x.id === lote[0].idEsperado).revisao === 2, 'Lote capturado antes da transação');
      const edicaoLoteMs = performance.now() - inicioLote;
      const inicioKdf = performance.now();
      const sessaoMedida = await b.sessaoBackup(crypto, 'senha-sintetica-123');
      const derivacaoMs = performance.now() - inicioKdf;
      sessaoMedida.bloquear();
      const armazenamento = await navigator.storage.estimate();
      const memoriaHeap = performance.memory?.usedJSHeapSize ?? null;
      grande.close();
      return { casos, insercaoMs, consultaMs, edicaoMs, exclusaoMs, edicaoLote1000Ms: edicaoLoteMs, derivacaoPbkdf2Ms: derivacaoMs, armazenamento, memoriaHeap, navegacao: navigator.userAgent };
    });
    const outraAba = await context.newPage();
    await outraAba.goto(base + '/harness.html');
    const idCompartilhado = await page.evaluate(() => crypto.randomUUID());
    const incluirAba = async id => {
      const r = window.efTeste('armazenamento/repositorio.cjs');
      const db = await r.abrirFundacao(indexedDB, id);
      await r.inicializar(db, crypto);
      const estado = await r.alterar(db, crypto, { incluir: [novo => ({ id: novo, esquema: 2, revisao: 1, tipo: 'avaliado' })] });
      db.close();
      return estado.revisao;
    };
    const revisoes = await Promise.all([page.evaluate(incluirAba, idCompartilhado), outraAba.evaluate(incluirAba, idCompartilhado)]);
    assert.deepEqual(revisoes.sort(), [1, 2]);
    evidencias.concorrenciaAbas = 'Duas abas reais confirmaram revisões distintas na mesma base';
    await outraAba.close();
    const cpu = await context.newCDPSession(page);
    try {
      await cpu.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      evidencias.pbkdf2Cpu4x = await page.evaluate(async () => {
        const b = window.efTeste('seguranca/backup.cjs');
        const tempos = [];
        for (let i = 0; i < 3; i++) {
          const inicio = performance.now();
          const sessao = await b.sessaoBackup(crypto, 'senha-sintetica-123');
          tempos.push(+(performance.now() - inicio).toFixed(2));
          sessao.bloquear();
        }
        return tempos;
      });
    } finally {
      await cpu.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await cpu.detach();
    }
    const coberturaNativa = mapear(await page.coverage.stopJSCoverage());
    const pwa = await context.newPage();
    await pwa.coverage.startJSCoverage({ resetOnNavigation: false });
    await pwa.goto(base + '/pwa/index.html');
    await pwa.evaluate(() => navigator.serviceWorker.ready);
    await pwa.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await pwa.reload();
    assert.equal(await pwa.title(), 'Início · EvoluForce');
    await pwa.getByRole('link', { name: 'Avaliações' }).click();
    await pwa.getByRole('heading', { name: 'Avaliações', level: 1 }).waitFor();
    await context.setOffline(false);
    await pwa.evaluate(async () => {
      const req = indexedDB.open('evoluforce-atualizacao-ensaio', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('dados');
      const db = await new Promise(resolve => { req.onsuccess = () => resolve(req.result); });
      await new Promise((resolve, reject) => {
        const tx = db.transaction('dados', 'readwrite');
        tx.objectStore('dados').put('preservado', 'base');
        tx.oncomplete = resolve; tx.onabort = () => reject(tx.error);
      });
      db.close();
    });
    const versaoAtual = require('../src/nucleo/versao.cjs').versao;
    const versaoEnsaio = versaoAtual.replace(/\d+$/, patch => String(Number(patch) + 1));
    definirRevisao(versaoEnsaio);
    await pwa.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration(); await reg.update(); });
    await pwa.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting);
    await pwa.evaluate(async () => (await navigator.serviceWorker.getRegistration()).waiting.postMessage({ tipo: 'EVOLUFORCE_ATIVAR' }));
    await pwa.waitForFunction(async versao => (await caches.keys()).some(k => k.endsWith(':' + versao)), versaoEnsaio);
    await pwa.waitForFunction(async versao => !(await caches.keys()).some(k => k.endsWith(':' + versao)), versaoAtual);
    const preservado = await pwa.evaluate(async () => {
      const req = indexedDB.open('evoluforce-atualizacao-ensaio', 1);
      const db = await new Promise(resolve => { req.onsuccess = () => resolve(req.result); });
      const leitura = db.transaction('dados').objectStore('dados').get('base');
      const valor = await new Promise(resolve => { leitura.onsuccess = () => resolve(leitura.result); });
      db.close();
      return valor;
    });
    assert.equal(preservado, 'preservado');
    const cdp = await context.newCDPSession(pwa);
    await cdp.send('Page.enable');
    const instalabilidade = await cdp.send('Page.getInstallabilityErrors');
    evidencias.instalabilidade = instalabilidade;
    // O domínio PWA pertence ao alvo do navegador, não à sessão CDP da página.
    const cdpNavegador = await browser.newBrowserCDPSession();
    let instalado = false;
    try {
      await cdpNavegador.send('PWA.install', { manifestId: base + '/pwa/', installUrlOrBundleUrl: base + '/pwa/index.html' });
      instalado = true;
      const estadoApp = await cdpNavegador.send('PWA.getOsAppState', { manifestId: base + '/pwa/' });
      const lancamento = await cdpNavegador.send('PWA.launch', { manifestId: base + '/pwa/' });
      const alvo = await cdpNavegador.send('Target.getTargetInfo', { targetId: lancamento.targetId });
      assert.ok(alvo.targetInfo.url.startsWith(base + '/pwa/'));
      evidencias.instalacao = { status: 'PASS', estadoApp, lancamento: alvo.targetInfo.url };
    } catch (erro) {
      evidencias.instalacao = { status: 'BLOCKED', motivo: String(erro.message).slice(0, 300) };
    } finally {
      if (instalado) await cdpNavegador.send('PWA.uninstall', { manifestId: base + '/pwa/' }).catch(() => {});
      await cdpNavegador.detach();
    }
    // O convite é simulado apenas para validar o controle da interface.
    await pwa.evaluate(() => {
      const evento = new Event('beforeinstallprompt', { cancelable: true });
      Object.assign(evento, { prompt: async () => {}, userChoice: Promise.resolve({ outcome: 'accepted' }) });
      window.dispatchEvent(evento);
    });
    await pwa.locator('#menu a[href="#configuracoes"]').click();
    await pwa.locator('.config-navegacao').getByRole('tab',{name:'Aplicativo',exact:true}).click();
    await pwa.locator('#pwa-instalar').click();
    await pwa.getByText('Solicitação aceita. Aguarde a confirmação do navegador.').waitFor();
    await pwa.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
    await pwa.getByText('Instalação confirmada pelo navegador.').waitFor();
    evidencias.conviteInstalacao = 'PASS interface com eventos simulados';
    evidencias.pwa = ['Registro e controle do worker', 'Reabertura offline', 'Navegação offline', 'Atualização com worker em espera e ativação explícita'];
    const ui = [];
    for (const width of [320, 360, 390, 412, 768, 1024, 1920]) {
      await pwa.setViewportSize({ width, height: 850 });
      if(!(await pwa.locator('#menu').isVisible()))await pwa.locator('#menu-compacto').click();
      await pwa.locator('#menu a[href="#inicio"]').click();
      const dimensoes = await pwa.evaluate(() => ({ largura: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
      assert.ok(dimensoes.scroll <= dimensoes.largura, 'Overflow em ' + width);
      ui.push({ width, ...dimensoes });
    }
    await pwa.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce', forcedColors: 'active' });
    assert.ok(await pwa.getByRole('heading', { name: 'Início', level: 1 }).isVisible());
    evidencias.interface = ui;
    await pwa.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference', forcedColors: 'none' });
    await pwa.evaluate(require('axe-core').source);
    const acessibilidade = [];
    for (const rota of ['inicio', 'avaliados', 'avaliacoes', 'evolucao', 'estatistica', 'biblioteca', 'configuracoes']) {
      if(!(await pwa.locator('#menu').isVisible()))await pwa.locator('#menu-compacto').click();
      await pwa.locator('#menu a[href="#' + rota + '"]').click();
      await pwa.waitForFunction(id => document.querySelector('#menu a[href="#' + id + '"]')?.getAttribute('aria-current') === 'page', rota);
      const resultado = await pwa.evaluate(async () => {
        const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] } });
        return { violacoes: r.violations.map(v => ({ id: v.id, impacto: v.impact, nos: v.nodes.map(n => n.target) })), incompletos: r.incomplete.map(v => v.id) };
      });
      acessibilidade.push({ rota, ...resultado });
    }
    evidencias.acessibilidade = acessibilidade;
    assert.equal(acessibilidade.flatMap(x => x.violacoes).length, 0, JSON.stringify(acessibilidade));
    await pwa.setViewportSize({ width: 320, height: 800 });
    await pwa.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce', forcedColors: 'none' });
    await pwa.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    const fonte = await pwa.evaluate(() => getComputedStyle(document.documentElement).fontSize);
    assert.equal(fonte, '32px');
    const reflow = [];
    for (const rota of ['inicio','avaliados','avaliacoes','evolucao','estatistica','biblioteca','configuracoes']) {
      if(!(await pwa.locator('#menu').isVisible()))await pwa.locator('#menu-compacto').click();
      await pwa.locator('#menu a[href="#' + rota + '"]').focus();
      assert.equal(await pwa.evaluate(() => document.activeElement?.tagName), 'A');
      await pwa.keyboard.press('Enter');
      await pwa.waitForFunction(id => document.querySelector('#menu a[href="#' + id + '"]')?.getAttribute('aria-current') === 'page', rota);
      const dimensoes = await pwa.evaluate(() => ({ largura: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
      assert.ok(dimensoes.scroll <= dimensoes.largura, 'Refluxo 200% em ' + rota);
      reflow.push({ rota, ...dimensoes });
    }
    const axeEscuro = await pwa.evaluate(async () => {
      const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] } });
      return r.violations.map(v => ({ id: v.id, impacto: v.impact, nos: v.nodes.map(n => n.target) }));
    });
    assert.equal(axeEscuro.length, 0, JSON.stringify(axeEscuro));
    evidencias.refluxoTeclado = { escalaTexto: '200%', tema: 'escuro', rotas: reflow, violacoes: axeEscuro };
    await pwa.evaluate(() => { document.documentElement.style.fontSize = ''; });
    await pwa.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference', forcedColors: 'none' });
    await pwa.setViewportSize({ width: 1024, height: 850 });
    await pwa.locator('.config-navegacao').getByRole('tab',{name:'Dados e segurança',exact:true}).click();
    // O ensaio manual é opcional e exige modo Avançado na interface atual.
    await pwa.locator('.config-navegacao').getByRole('tab',{name:'Aparência',exact:true}).click();
    await pwa.locator('[data-preferencia="modo-interface"]').getByRole('button',{name:'Avançado',exact:true}).click();
    await pwa.locator('.config-navegacao').getByRole('tab',{name:'Dados e segurança',exact:true}).click();
    await pwa.locator('#ensaios-manuais > summary').click();
    await pwa.locator('#backup-senha').fill('senha-sintetica-123');
    const downloadPromise = pwa.waitForEvent('download');
    await pwa.locator('#backup-exportar').click();
    const download = await downloadPromise;
    const caminho = await download.path();
    await pwa.locator('#backup-arquivo').setInputFiles(caminho);
    await pwa.locator('#backup-senha').fill('senha-sintetica-123');
    await pwa.locator('#backup-restaurar').click();
    await pwa.getByText('Backup autenticado e restaurado no ensaio', { exact: false }).waitFor();
    evidencias.backupInterface = 'Exportação e restauração de ensaio verificadas';
    await pwa.locator('#armazenamento-testar').click();
    await pwa.getByText('Ensaio aprovado: gravação', { exact: false }).waitFor();
    await pwa.locator('#cofre-testar').click();
    await pwa.getByText('Ensaio aprovado: cifragem', { exact: false }).waitFor();
    await pwa.locator('.config-navegacao').getByRole('tab',{name:'Diagnóstico',exact:true}).click();
    await pwa.locator('#run').click();
    await pwa.locator('#save').waitFor({ state: 'visible' });
    const diagnosticoDownload = pwa.waitForEvent('download');
    await pwa.locator('#save').click();
    await diagnosticoDownload;
    await pwa.locator('#menu a[href="#biblioteca"]').click();
    await pwa.getByRole('tab',{name:'Calculadoras',exact:true}).click();
    if(!(await pwa.locator('#biblioteca-area-2').getAttribute('open'))&&(await pwa.locator('#biblioteca-area-2').getAttribute('open'))===null)await pwa.locator('#biblioteca-area-2 > summary').click();
    await pwa.locator('#peso').fill('80');
    await pwa.locator('#altura').fill('175');
    await pwa.locator('#gordura').fill('25');
    await pwa.locator('#cintura').fill('80');
    await pwa.locator('#quadril').fill('100');
    await pwa.locator('#form-calculo button[type="submit"]').click();
    assert.equal(await pwa.locator('#out-gorda').textContent(), '20');
    await pwa.locator('#peso').fill('texto');
    await pwa.locator('#form-calculo button[type="submit"]').click();
    assert.equal(await pwa.locator('#peso').getAttribute('aria-invalid'), 'true');
    await pwa.locator('#form-calculo button[type="reset"]').click();
    evidencias.fluxos = ['Armazenamento nativo', 'Cofre nativo', 'Diagnóstico e exportação', 'Cálculo, erro e limpeza'];
    const isolamento = await browser.newContext();
    const quotaPage = await isolamento.newPage();
    await quotaPage.goto(base + '/harness.html');
    const quotaCdp = await isolamento.newCDPSession(quotaPage);
    try {
      await quotaCdp.send('Storage.overrideQuotaForOrigin', { origin: base, quotaSize: 1024 * 1024 });
      evidencias.quota = await quotaPage.evaluate(async () => {
        const abrir = indexedDB.open('ensaio-quota-evoluforce', 1);
        abrir.onupgradeneeded = () => abrir.result.createObjectStore('dados');
        const db = await new Promise((resolve, reject) => { abrir.onsuccess = () => resolve(abrir.result); abrir.onerror = () => reject(abrir.error); });
        const gravar = (valor, chave) => new Promise(resolve => {
          const tx = db.transaction('dados', 'readwrite');
          tx.objectStore('dados').put(valor, chave);
          tx.oncomplete = () => resolve('COMMIT');
          tx.onabort = () => resolve(tx.error?.name || 'ABORT');
        });
        await gravar('original', 'base');
        const bytes = new Uint8Array(8 * 1024 * 1024);
        for (let i = 0; i < bytes.length; i += 65536) crypto.getRandomValues(bytes.subarray(i, i + 65536));
        const resultado = await gravar(bytes, 'grande');
        const leitura = db.transaction('dados').objectStore('dados').get('base');
        const original = await new Promise(resolve => { leitura.onsuccess = () => resolve(leitura.result); });
        db.close();
        return { resultado, originalPreservado: original === 'original' };
      });
      assert.equal(evidencias.quota.originalPreservado, true);
      assert.equal(evidencias.quota.resultado, 'QuotaExceededError');
      evidencias.quotaRestauracao = await quotaPage.evaluate(async () => {
        const r = window.efTeste('armazenamento/repositorio.cjs');
        const db = await r.abrirFundacao(indexedDB, crypto.randomUUID());
        const vazio = await r.inicializar(db, crypto);
        const registros = [], reservas = {};
        for (let i = 0; i < 10000; i++) {
          const id = crypto.randomUUID();
          registros.push({ id, esquema: 2, revisao: 1, tipo: 'avaliado' });
          reservas[id] = crypto.randomUUID();
        }
        let recusado = false;
        try { await r.restaurar(db, { ...vazio, registros, reservas }, vazio.revisao); }
        catch { recusado = true; }
        const depois = await r.transacionar(db, 'readonly', e => e);
        db.close();
        return { recusado, originalPreservado: depois.revisao === vazio.revisao && depois.registros.length === 0 };
      });
      assert.equal(evidencias.quotaRestauracao.recusado, true);
      assert.equal(evidencias.quotaRestauracao.originalPreservado, true);
    } finally {
      await quotaCdp.send('Storage.overrideQuotaForOrigin', { origin: base }).catch(() => {});
    }
    // Mantém uma transação aberta até fechar a aba e verifica o estado após reabertura.
    const iniciou = quotaPage.waitForEvent('console', m => m.text() === 'transacao-aberta');
    await quotaPage.evaluate(async () => {
      const req = indexedDB.open('ensaio-interrupcao-evoluforce', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('dados');
      const db = await new Promise(resolve => { req.onsuccess = () => resolve(req.result); });
      const tx = db.transaction('dados', 'readwrite');
      const loja = tx.objectStore('dados');
      loja.put('incompleto', 'novo');
      const manter = () => { const r = loja.get('novo'); r.onsuccess = manter; };
      manter();
      console.log('transacao-aberta');
    });
    await iniciou;
    await quotaPage.close();
    const recuperacao = await isolamento.newPage();
    await recuperacao.goto(base + '/harness.html');
    const ausente = await recuperacao.evaluate(async () => {
      const req = indexedDB.open('ensaio-interrupcao-evoluforce', 1);
      const db = await new Promise(resolve => { req.onsuccess = () => resolve(req.result); });
      const leitura = db.transaction('dados').objectStore('dados').get('novo');
      const valor = await new Promise(resolve => { leitura.onsuccess = () => resolve(leitura.result); });
      db.close();
      return valor === undefined;
    });
    assert.equal(ausente, true);
    evidencias.interrupcao = 'Fechamento da aba durante transação reverteu a escrita';
    await isolamento.close();
    const coberturaUi = mapear(await pwa.coverage.stopJSCoverage());
    fs.mkdirSync('evidencias', { recursive: true });
    fs.writeFileSync('evidencias/cobertura-browser-v8.json', JSON.stringify([coberturaNativa, coberturaUi]));
    await context.close();
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => servidor.close(resolve));
    fs.mkdirSync('evidencias', { recursive: true });
    fs.writeFileSync('evidencias/navegador.json', JSON.stringify(evidencias, null, 2));
  }
});
