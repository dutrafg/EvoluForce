// Servidor local restrito à distribuição de teste.
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { versao } = require('../src/nucleo/versao.cjs');
/** Valida somente versões semânticas e a revisão de inspeção, sem caracteres de código. */
function revisaoValida(valor){return typeof valor==='string'&&/^\d+\.\d+\.\d+(?:-cont\.\d+)?(?![\s\S])/.test(valor);}
/** Cria servidor de homologação. A revisão de ensaio permite testar uma atualização real do worker. */
function criarServidor() {
  let revisao = versao;
  const raiz = path.resolve(__dirname, '../dist');
  const servidor = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const nome = url.pathname === '/' ? '/pwa/index.html' : url.pathname;
    const arquivo = path.resolve(raiz, '.' + nome);
    if (!arquivo.startsWith(raiz + path.sep) || !fs.existsSync(arquivo) || !fs.statSync(arquivo).isFile()) {
      res.writeHead(404).end(); return;
    }
    const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript',
      '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
    res.setHeader('Content-Type', tipos[path.extname(arquivo)] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    let dados = fs.readFileSync(arquivo);
    if (nome.endsWith('/sw.js')) dados = Buffer.from(dados.toString().replace("PREFIXO + '" + versao + "'", "PREFIXO + '" + revisao + "'"));
    res.end(dados);
  });
  return { servidor, definirRevisao(valor) { if (revisaoValida(valor)) revisao = valor; } };
}
if (require.main === module) criarServidor().servidor.listen(8080, '127.0.0.1', () => console.log('http://127.0.0.1:8080/'));
module.exports = { criarServidor, revisaoValida };
