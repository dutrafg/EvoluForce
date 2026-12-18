// @ts-check
'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
/** Verificação estrutural mínima, não substitui ESLint/TypeScript. */
/** @param {string} dir @returns {string[]} */
function listar(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?listar(path.join(dir,e.name)):[path.join(dir,e.name)]);}
const arquivos=[...listar('src'),...listar('scripts'),...listar('test')].filter(n=>n.endsWith('.cjs'));let falhas=0;
for(const a of arquivos){const r=spawnSync(process.execPath,['--check',a]);if(r.status!==0){console.error(r.stderr.toString());falhas++;}}
const css=fs.readFileSync('public/app.css','utf8');if(css.includes('!important')){console.error('CSS com sobreposição proibida.');falhas++;}
console.log('Verificação sintática:',arquivos.length,'arquivos;',falhas,'falhas.');process.exitCode=falhas?1:0;
