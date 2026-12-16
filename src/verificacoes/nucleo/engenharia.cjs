'use strict';

const { criarEstado, LIMITE_TRANSICOES } = require('../../nucleo/estado.cjs');

/** Casos sintéticos para os contratos de notificação e isolamento de falhas. */
module.exports = [
  ['ENG01', 'Exceção em assinante não interrompe os demais', () => {
    /** @type {string[]} */
    const falhas = [];
    const estado = criarEstado('inicio', (codigo) => falhas.push(codigo));
    let recebido = '';
    estado.assinar(() => { throw new Error('sintético'); });
    estado.assinar((snapshot) => { recebido = snapshot.rota; });
    return estado.navegar('fisica') && recebido === 'fisica' && falhas.join() === 'assinante_falhou';
  }],
  ['ENG02', 'Reentrância conserva ordem e snapshot', () => {
    const estado = criarEstado();
    /** @type {string[]} */
    const rotas = [];
    estado.assinar((s) => { if (s.rota === 'fisica') estado.navegar('muscular'); });
    estado.assinar((s) => rotas.push(s.rota));
    return estado.navegar('fisica') && rotas.join() === 'fisica,avaliar';
  }],
  ['ENG03', 'Cancelamento durante evento tem efeito imediato', () => {
    const estado = criarEstado();
    let chamadas = 0;
    let cancelar = () => false;
    estado.assinar(() => cancelar());
    cancelar = estado.assinar(() => chamadas++);
    estado.navegar('fisica');
    return chamadas === 0 && cancelar() === false;
  }],
  ['ENG04', 'Cascata de navegação é limitada e recuperável', () => {
    /** @type {string[]} */
    const falhas = [];
    const estado = criarEstado('inicio', (codigo) => falhas.push(codigo));
    let chamadas = 0;
    const cancelar = estado.assinar((s) => {
      chamadas++;
      estado.navegar(s.rota === 'fisica' ? 'muscular' : 'fisica');
    });
    estado.navegar('fisica');
    cancelar();
    return chamadas === LIMITE_TRANSICOES && falhas.includes('limite_navegacao') && estado.navegar('inicio');
  }],
  ['ENG05', 'Falha do observador técnico é isolada', () => {
    const estado = criarEstado('inicio', () => { throw new Error('sintético'); });
    estado.assinar(() => { throw new Error('sintético'); });
    let chamadas = 0;
    estado.assinar(() => chamadas++);
    return estado.navegar('fisica') && chamadas === 1;
  }],
  ['ENG06', 'Novo assinante só recebe transições seguintes', () => {
    const estado = criarEstado();
    let chamadas = 0;
    const ouvir = () => chamadas++;
    estado.assinar(() => estado.assinar(ouvir));
    estado.navegar('fisica');
    estado.navegar('muscular');
    return chamadas === 1;
  }],
  ['ENG07', 'Cancelamento antigo não remove nova assinatura', () => {
    const estado = criarEstado();
    let chamadas = 0;
    const ouvir = () => chamadas++;
    const antigo = estado.assinar(ouvir);
    antigo();
    estado.assinar(ouvir);
    antigo();
    estado.navegar('fisica');
    return chamadas === 1;
  }],
];
