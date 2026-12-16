// @ts-check
'use strict';

const { ensaiarCofre } = require('../seguranca/ensaio.cjs');
const { ensaiarRelacional } = require('../armazenamento/ensaio-relacional.cjs');
const { exigirElemento } = require('./dom.cjs');
const { abrirBanco, criarRepositorio, removerBanco } = require('../armazenamento/indexeddb.cjs');

/** Executa um ensaio pequeno e descartável somente em origem segura; nunca lê dados reais. @param {Document} doc */
function iniciarArmazenamento(doc) {
  const cofre = exigirElemento(doc, 'cofre-testar', HTMLButtonElement);
  const cofreStatus = exigirElemento(doc, 'cofre-status', HTMLElement);
  cofre.addEventListener('click', async () => {
    if (!window.isSecureContext || !['http:', 'https:'].includes(location.protocol) || !window.crypto?.subtle || !window.indexedDB) {
      cofreStatus.textContent = 'O teste de cofre requer a PWA aberta pelo servidor local ou em HTTPS.';
      return;
    }
    cofre.disabled = true;
    cofreStatus.textContent = 'Executando ensaio criptográfico descartável…';
    try {
      cofreStatus.textContent = await ensaiarCofre(window.crypto, window.indexedDB) ? 'Ensaio aprovado: cifragem, persistência e reabertura.' : 'Ensaio não aprovado.';
    } catch { cofreStatus.textContent = 'Ensaio não aprovado. Nenhum dado real foi utilizado.'; }
    finally { cofre.disabled = false; }
  });
  const botao = exigirElemento(doc, 'armazenamento-testar', HTMLButtonElement);
  const status = exigirElemento(doc, 'armazenamento-status', HTMLElement);
  botao.addEventListener('click', async () => {
    if (!window.isSecureContext || !['http:', 'https:'].includes(location.protocol) || !window.indexedDB || !window.crypto?.randomUUID) {
      status.textContent = 'O HTML aberto como arquivo usa modo temporário. Abra a PWA pelo servidor local ou em HTTPS para testar a gravação.';
      return;
    }
    botao.disabled = true;
    status.textContent = 'Testando um banco descartável…';
    const id = window.crypto.randomUUID();
    /** @type {IDBDatabase|null} */
    let banco = null;
    let aprovado = false;
    try {
      banco = await abrirBanco(window.indexedDB, id);
      const repo = criarRepositorio(banco);
      const registro = { id: window.crypto.randomUUID(), revisao: 1, valor: 42 };
      await repo.inserirLote([registro]);
      const novo = await repo.modificar(registro.id, 1, 43);
      if (novo?.valor !== 43 || (await repo.buscar(registro.id))?.revisao !== 2) throw new Error('ENSAIO_INCONSISTENTE');
      await repo.modificar(registro.id, 2, null);
      aprovado = await repo.contar() === 0 && await ensaiarRelacional(window.indexedDB, () => window.crypto.randomUUID());
    } catch {
      aprovado = false;
    } finally {
      banco?.close();
      try { await removerBanco(window.indexedDB, id); }
      catch { aprovado = false; }
      status.textContent = aprovado ? 'Ensaio aprovado: gravação, leitura, edição, exclusão e vínculos confirmados.' : 'Ensaio não aprovado. Nenhum dado real foi usado.';
      botao.disabled = false;
    }
  });
}

module.exports = { iniciarArmazenamento };
