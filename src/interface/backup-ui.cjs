// @ts-check
'use strict';
const {baixarLocal}=require('./download-local.cjs');
const { exigirElemento } = require('./dom.cjs');
const { abrirFundacao, inicializar, alterar, restaurar } = require('../armazenamento/repositorio.cjs');
const { sessaoBackup, importar, LIMITE } = require('../seguranca/backup.cjs');

/** Demonstra exportação e restauração apenas em um banco descartável. @param {Document} doc */
function iniciarBackup(doc) {
  const senha = exigirElemento(doc, 'backup-senha', HTMLInputElement);
  const arquivo = exigirElemento(doc, 'backup-arquivo', HTMLInputElement);
  const exportar = exigirElemento(doc, 'backup-exportar', HTMLButtonElement);
  const restaurarBotao = exigirElemento(doc, 'backup-restaurar', HTMLButtonElement);
  const status = exigirElemento(doc, 'backup-status', HTMLElement);

  /** Executa o ensaio em banco isolado e sempre tenta removê-lo. @param {boolean} importarArquivo */
  async function executar(importarArquivo) {
    if (!window.isSecureContext || !window.indexedDB || !window.crypto?.subtle) {
      status.textContent = 'Abra em uma origem segura com armazenamento disponível.';
      return;
    }
    const selecionado = arquivo.files?.[0];
    if (importarArquivo && (!selecionado || selecionado.size > Math.ceil(LIMITE * 4 / 3) + 1024)) {
      status.textContent = 'Selecione um arquivo de backup dentro do limite permitido.';
      return;
    }
    exportar.disabled = restaurarBotao.disabled = true;
    let banco;
    let sessao;
    const id = crypto.randomUUID();
    try {
      sessao = await sessaoBackup(crypto, senha.value);
      banco = await abrirFundacao(indexedDB, id);
      let estado = await inicializar(banco, crypto);
      if (importarArquivo && selecionado) {
        const dados = await importar(crypto, senha.value, await selecionado.text());
        estado = await restaurar(banco, dados, estado.revisao);
        status.textContent = 'Backup autenticado e restaurado no ensaio com ' + estado.registros.length + ' registros.';
      } else {
        estado = await alterar(banco, crypto, { incluir: [novo => ({ id: novo, esquema: 2, revisao: 1, tipo: 'avaliado' })] });
        const dados = await sessao.exportar(estado);
        baixarLocal(doc,new Blob([JSON.stringify(dados)],{type:'application/json'}),'EVOLUFORCE-BACKUP-ENSAIO.json');
        status.textContent = 'Backup sintético cifrado gerado.';
      }
    } catch {
      status.textContent = 'Ensaio recusado. Confira a senha de pelo menos 12 caracteres, o arquivo e sua compatibilidade.';
    } finally {
      senha.value = '';
      sessao?.bloquear();
      banco?.close();
      if (banco) {
        const nome = banco.name;
        const pedido = indexedDB.deleteDatabase(nome);
        pedido.onblocked = () => { status.textContent += ' A limpeza do ensaio está bloqueada por outra conexão.'; };
        pedido.onerror = () => { status.textContent += ' Não foi possível limpar o ensaio.'; };
      }
      exportar.disabled = restaurarBotao.disabled = false;
    }
  }
  exportar.addEventListener('click', () => { void executar(false); });
  restaurarBotao.addEventListener('click', () => { void executar(true); });
}
module.exports = { iniciarBackup };
