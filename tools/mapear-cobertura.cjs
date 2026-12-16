// Converte posições do pacote do navegador em posições dos arquivos originais.
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
/** Preserva os intervalos V8 dentro de cada módulo empacotado. */
function mapear(entradas) {
  const resultado = [];
  for (const entrada of entradas) {
    const fonte = entrada.source;
    if (!fonte || !fonte.includes('/* EF_MODULO_INICIO:')) continue;
    const marcador = /\/\* EF_MODULO_INICIO:([^*]+) \*\/\n/g;
    for (const m of fonte.matchAll(marcador)) {
      const id = m[1];
      const arquivo = path.resolve(__dirname, '../src', id);
      if (!arquivo.startsWith(path.resolve(__dirname, '../src') + path.sep) || !fs.existsSync(arquivo)) continue;
      const inicio = m.index + m[0].length;
      const fim = fonte.indexOf('/* EF_MODULO_FIM */', inicio);
      if (fim < inicio || fonte.slice(inicio, fim) !== fs.readFileSync(arquivo, 'utf8')) continue;
      const raiz = entrada.functions.filter(f => {
        const r = f.ranges[0];
        return r.startOffset <= inicio && r.endOffset >= fim;
      }).sort((a,b) => (a.ranges[0].endOffset-a.ranges[0].startOffset) - (b.ranges[0].endOffset-b.ranges[0].startOffset))[0];
      if (!raiz || raiz.ranges[0].startOffset < inicio - 150) continue;
      const funcoes = [raiz, ...entrada.functions.filter(f => f !== raiz && f.ranges[0].startOffset >= inicio && f.ranges[0].endOffset <= fim)];
      resultado.push({ url: pathToFileURL(arquivo).href, scriptId: id, functions: funcoes.map(f => ({
        ...f, ranges: f.ranges.map(r => ({ ...r, startOffset: Math.max(0, r.startOffset - inicio),
          endOffset: Math.min(fim - inicio, r.endOffset - inicio) })).filter(r => r.endOffset > r.startOffset)
      })) });
    }
  }
  return { result: resultado };
}
module.exports = { mapear };
