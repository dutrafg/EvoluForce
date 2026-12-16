// @ts-check
'use strict';
const {catalogo,executarVerificacoes}=require('./diagnostico.cjs');
const {resumir}=require('./longitudinal/motor.cjs');
const {ensaiarCadastroAtual}=require('./avaliados/ensaio-atual.cjs');
const {ensaiarCofre}=require('./seguranca/ensaio.cjs');
const {ensaiarArquivoTrabalho}=require('./avaliados/ensaio-arquivo.cjs');
const {ensaiarIncremental}=require('./armazenamento/ensaio/index.cjs');
const {agrupar}=require('./verificacoes/dominios.cjs');
const versao=require('./nucleo/versao.cjs');
/** Executa casos sintéticos em lotes, cedendo a interface entre lotes.
 * O cancelamento é verificado antes de cada caso. Nenhum acesso a dados pessoais.
 * @param {'rapido'|'completo'|'auditoria'} modo
 * @param {{cancelado:()=>boolean,progresso:(n:number,total:number)=>void}} controle
 */
async function executarModo(modo,controle){
  if(!['rapido','completo','auditoria'].includes(modo))throw Error('MODO_INVALIDO');
  const todos=catalogo();
  const casos=modo==='rapido'?todos.filter(([id])=>/^(ARQ0[1-5]|VER0[12]|ID[0-9]+|NUM0[1-3]|SEG0[1-3]|PWA0[1-3])$/.test(String(id))):todos;
  const resultados=[];
  const total=casos.length+(modo==='auditoria'?8:0);
  for(let i=0;i<casos.length;i++){
    if(controle.cancelado())break;
    resultados.push(...executarVerificacoes([casos[i]]));
    if(i%16===15||i===casos.length-1){
      controle.progresso(i+1,total);
      await new Promise(resolve=>setTimeout(resolve,0));
    }
  }
  const externos=[];
  if(modo==='auditoria'&&!controle.cancelado()){
    for(const n of [100,1000,10000,50000]){
      if(controle.cancelado())break;
      const inicio=Date.now(),r=resumir(Array.from({length:n},(_,i)=>i%101));
      externos.push({id:'VOLUME'+n,nome:'Estatística sintética · '+n,status:r?.n===n?'PASS':'FAIL',ms:Date.now()-inicio});
      controle.progresso(resultados.length+externos.length,total);
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    if(!controle.cancelado()){
      if(typeof indexedDB==='undefined'||typeof crypto==='undefined'||!crypto.subtle){
        externos.push({id:'NATIVO',nome:'IndexedDB e Web Crypto isolados',status:'BLOCKED',ms:0});
      }else{
        const inicio=Date.now();
        try{const ok=await ensaiarCofre(crypto,indexedDB);externos.push({id:'NATIVO',nome:'IndexedDB e Web Crypto isolados',status:ok?'PASS':'FAIL',ms:Date.now()-inicio});}
        catch{externos.push({id:'NATIVO',nome:'IndexedDB e Web Crypto isolados',status:'FAIL',ms:Date.now()-inicio});}
      }
      controle.progresso(resultados.length+externos.length,total);
    }
    if(!controle.cancelado()){
      const inicio=Date.now(),nome='Cadastro atual · sessão, homônimos, backup portátil e reabertura';
      if(typeof indexedDB==='undefined'||typeof crypto==='undefined'||!crypto.subtle||!crypto.randomUUID)externos.push({id:'CADNATIVO',nome,status:'BLOCKED',ms:0});
      else try{externos.push({id:'CADNATIVO',nome,status:await ensaiarCadastroAtual(crypto,indexedDB)?'PASS':'FAIL',ms:Date.now()-inicio});}
      catch{externos.push({id:'CADNATIVO',nome,status:'FAIL',ms:Date.now()-inicio});}
      controle.progresso(resultados.length+externos.length,total);
    }
    if(!controle.cancelado()){
      const inicio=Date.now(),nome='Arquivo de trabalho · cifragem, reabertura e revisão sintética';
      if(typeof crypto==='undefined'||!crypto.subtle||!crypto.randomUUID)externos.push({id:'ARQTRABALHO',nome,status:'BLOCKED',ms:0});
      else try{externos.push({id:'ARQTRABALHO',nome,status:await ensaiarArquivoTrabalho(crypto)?'PASS':'FAIL',ms:Date.now()-inicio});}
      catch{externos.push({id:'ARQTRABALHO',nome,status:'FAIL',ms:Date.now()-inicio});}
      controle.progresso(resultados.length+externos.length,total);
    }
    if(!controle.cancelado()){
      const inicio=Date.now(),nome='Armazenamento incremental · migração, cadastro, backup e reabertura em banco descartável';
      if(typeof indexedDB==='undefined'||typeof crypto==='undefined'||!crypto.subtle||!crypto.randomUUID)externos.push({id:'INCREMENTAL',nome,status:'BLOCKED',ms:0});
      else try{externos.push({id:'INCREMENTAL',nome,status:await ensaiarIncremental(crypto,indexedDB,()=>new Date().toISOString().slice(0,10))?'PASS':'FAIL',ms:Date.now()-inicio});}
      catch{externos.push({id:'INCREMENTAL',nome,status:'FAIL',ms:Date.now()-inicio});}
      controle.progresso(resultados.length+externos.length,total);
    }
  }
  const cancelado=resultados.length+externos.length!==total||controle.cancelado();
  const categorias=/** @type {Record<string,{pass:number,fail:number,blocked:number}>} */({});
  for(const r of [...resultados,...externos]){const grupo=r.id.replace(/[0-9]+$/,'');const c=categorias[grupo]||{pass:0,fail:0,blocked:0};if(r.status==='PASS')c.pass++;else if(r.status==='FAIL')c.fail++;else if(r.status==='BLOCKED')c.blocked++;categorias[grupo]=c;}
  return {...versao,canal:require('./nucleo/distribuicao.cjs').canal,modo,cancelado,categorias,dominios:agrupar([...resultados,...externos]),executados:resultados.length+externos.length,total,resultados,externos,
    pass:[...resultados,...externos].filter(r=>r.status==='PASS').length,fail:[...resultados,...externos].filter(r=>r.status==='FAIL').length,blocked:externos.filter(r=>r.status==='BLOCKED').length,
    limites:['Verificações internas sintéticas.','Instalação, leitores de tela e qualificação física exigem ensaios externos.']};
}
module.exports={executarModo};
