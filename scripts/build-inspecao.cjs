// @ts-check
'use strict';
const demo=process.argv.includes('--demo');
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
  // Reutiliza a estrutura semântica oficial; a inspeção não instala nem comunica externamente.
  const modelo=fs.readFileSync(path.join(raiz,'public/index.html'),'utf8');
  const html=modelo.replace('<html lang="pt-BR" data-tema="sistema">','<html lang="pt-BR" data-tema="sistema" data-distribuicao="inspecao"'+(demo?' data-demonstracao="sim"':'')+'>')
    .replace(/<meta http-equiv="Content-Security-Policy" content="[^"]*">/,'<meta http-equiv="Content-Security-Policy" content="'+csp+'">')
    .replace('<title>EvoluForce 2.0</title>','<title>EvoluForce 2.0 — '+REVISAO+(demo?' | Demonstração':' | Inspeção')+'</title>')
    .replace(/<link rel="manifest"[^>]*>\n|<link rel="icon"[^>]*>\n|<meta name="theme-color"[^>]*>\n/g,'')
    .replace('<link rel="stylesheet" href="app.css">',()=>'<style>'+css+'</style>')
    .replace('<script src="app.js" defer></script>\n','')
    .replace('</body>',()=>'<script>'+js+'</script>\n</body>');
  const destino=path.resolve(process.argv.slice(2).find(a=>a!=='--demo')||path.join(raiz,'..','EvoluForce-2.0-'+REVISAO+(demo?'-DEMO.html':'-INSPECAO.html')));
  fs.writeFileSync(destino,html);console.log('HTML autônomo:',destino,Buffer.byteLength(html),'bytes');
}
gerar();
