// @ts-check
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const raiz=path.resolve(__dirname,'..'),src=path.join(raiz,'src'),dist=path.join(raiz,'dist');
/** Empacota apenas módulos alcançáveis pelo ponto de entrada, sem eval. */
function empacotar(){
  const modulos=new Map();
  /** @param {string} arq @returns {string} */
  function visitar(arq){
    const id=path.relative(src,arq).replaceAll('\\','/');
    if(modulos.has(id))return id;
    let codigo=fs.readFileSync(arq,'utf8');modulos.set(id,'');
    codigo=codigo.replace(/require\(['"]([^'"]+)['"]\)/g,(_,ref)=>{
      if(!ref.startsWith('.'))throw new Error('Dependência externa no navegador: '+ref);
      const dep=visitar(path.resolve(path.dirname(arq),ref));return 'require('+JSON.stringify(dep)+')';
    });modulos.set(id,codigo);return id;
  }
  const entrada=visitar(path.join(src,'interface/app.cjs'));
  return '(()=>{"use strict";const mods={'+[...modulos].sort(([a],[b])=>a.localeCompare(b)).map(([id,c])=>JSON.stringify(id)+':function(module,exports,require){\n'+c+'\n}').join(',\n')+'};const cache={};function req(id){if(cache[id])return cache[id].exports;const m={exports:{}};cache[id]=m;mods[id](m,m.exports,req);return m.exports;}req('+JSON.stringify(entrada)+');})();\n';
}
fs.rmSync(dist,{recursive:true,force:true});fs.mkdirSync(dist,{recursive:true});
fs.cpSync(path.join(raiz,'public'),dist,{recursive:true});fs.writeFileSync(path.join(dist,'app.js'),empacotar());
/** Hash do conjunto de assets para versão de cache determinística. */
const hash=crypto.createHash('sha256');for(const nome of fs.readdirSync(dist).sort()){hash.update(nome);hash.update(fs.readFileSync(path.join(dist,nome)));}
const versao=hash.digest('hex').slice(0,16);const sw=path.join(dist,'sw.js');fs.writeFileSync(sw,fs.readFileSync(sw,'utf8').replace('__BUILD__',versao));
const hashes=fs.readdirSync(dist).sort().map(n=>crypto.createHash('sha256').update(fs.readFileSync(path.join(dist,n))).digest('hex')+'  '+n);
fs.writeFileSync(path.join(dist,'SHA256.txt'),hashes.join('\n')+'\n');
console.log('Build PWA:',versao,hashes.length,'arquivos.');
