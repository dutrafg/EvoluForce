// @ts-check
'use strict';
const {REVISAO}=require('../src/nucleo/versao.cjs');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const raiz=path.resolve(__dirname,'..'),dist=path.join(raiz,'dist');
/** Incorpora o bundle validado e aplica CSP por hash, sem permissões de script arbitrário. */
function gerar(){
  const js=fs.readFileSync(path.join(dist,'app.js'),'utf8').replace(/\r\n?/g,'\n');
  const css=fs.readFileSync(path.join(dist,'app.css'),'utf8').replace(/\r\n?/g,'\n');
  if(/<\/script/i.test(js)||/<\/style/i.test(css))throw new Error('Fechamento de tag inesperado no bundle.');
  /** @param {string} s */
  const hash=s=>crypto.createHash('sha256').update(s).digest('base64');
  const csp="default-src 'none'; script-src 'sha256-"+hash(js)+"'; style-src 'sha256-"+hash(css)+"'; img-src data:; connect-src 'none'; worker-src 'none'; manifest-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none';";
  const html='<!doctype html>\n<html lang="pt-BR" data-tema="sistema" data-distribuicao="inspecao">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta http-equiv="Content-Security-Policy" content="'+csp+'">\n<title>EvoluForce 2.0 — '+REVISAO+' | Inspeção</title>\n<style>'+css+'</style>\n</head>\n<body>\n<a class="pular" href="#conteudo">Pular para conteúdo</a>\n<div id="app"></div>\n<noscript>Ative JavaScript para utilizar o HTML de inspeção.</noscript>\n<script>'+js+'</script>\n</body>\n</html>\n';
  const destino=path.resolve(process.argv[2]||path.join(raiz,'..','EvoluForce-2.0-'+REVISAO+'-INSPECAO.html'));
  fs.writeFileSync(destino,html);console.log('HTML autônomo:',destino,Buffer.byteLength(html),'bytes');
}
gerar();
