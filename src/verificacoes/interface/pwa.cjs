'use strict';

const { RECURSOS, permitePwa, recursoLocal, prefixoCache, cachesAntigos } = require('../../pwa/politica.cjs');
const ESCOPO = 'https://exemplo.invalid/avaliacao/';
const ATUAL = prefixoCache(ESCOPO) + 'atual';
const ANTIGO = prefixoCache(ESCOPO) + 'antigo';
const OUTRO = prefixoCache('https://exemplo.invalid/outro/') + 'antigo';

// Exercita a política compartilhada pelo cliente e pelo worker, sem rede nem dados reais.
module.exports = [
  ['PWA01', 'Distribuição segura aceita', () => permitePwa('pwa', 'https:', true, true)],
  ['PWA02', 'Localhost seguro aceito', () => permitePwa('pwa', 'http:', true, true)],
  ['PWA03', 'HTML isolado não registra worker', () => !permitePwa('html', 'https:', true, true)],
  ['PWA04', 'Arquivo local não registra worker', () => !permitePwa('pwa', 'file:', true, true)],
  ['PWA05', 'Contexto inseguro rejeitado', () => !permitePwa('pwa', 'http:', false, true)],
  ['PWA06', 'Ausência de suporte tratada', () => !permitePwa('pwa', 'https:', true, false)],
  ['PWA07', 'Raiz resolve para índice', () => recursoLocal(ESCOPO, ESCOPO) === 'index.html'],
  ['PWA08', 'Todos os recursos estáticos reconhecidos', () => RECURSOS.every((nome) => recursoLocal(ESCOPO + nome, ESCOPO) === nome)],
  ['PWA09', 'Recurso externo rejeitado', () => recursoLocal('https://outro.invalid/avaliacao/index.html', ESCOPO) === null],
  ['PWA10', 'Dados e backups não entram no cache', () => ['backup.json', 'avaliacoes.json', 'api/dados'].every((nome) => recursoLocal(ESCOPO + nome, ESCOPO) === null)],
  ['PWA11', 'Consulta e fragmento rejeitados', () => ['?token=x', '#x'].every((s) => recursoLocal(ESCOPO + 'index.html' + s, ESCOPO) === null)],
  ['PWA12', 'Caminho fora do escopo rejeitado', () => recursoLocal('https://exemplo.invalid/index.html', ESCOPO) === null],
  ['PWA13', 'URL inválida rejeitada', () => recursoLocal('inválida', ESCOPO) === null],
  ['PWA14', 'Limpeza preserva cache atual e outros aplicativos', () => JSON.stringify(cachesAntigos([ATUAL, ANTIGO, OUTRO, 'evolufisico-1'], ESCOPO, ATUAL)) === JSON.stringify([ANTIGO])],
  ['PWA15', 'Lista de recursos imutável e exclusiva', () => Object.isFrozen(RECURSOS) && new Set(RECURSOS).size === 5],
  ['PWA16', 'Cache isolado por escopo', () => !OUTRO.startsWith(prefixoCache(ESCOPO))],
];
