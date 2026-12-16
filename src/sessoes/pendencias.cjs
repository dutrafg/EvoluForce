// @ts-check
'use strict';
const {validarTestes}=require('../muscular/contrato.cjs');
const {validar,PROTOCOLOS,duracaoFixa,medir}=require('../funcional/contrato.cjs');
const {numero}=require('../numeros.cjs');
/** Aponta cada teste incompleto sem descartar dados, alterar resultados ou relaxar o contrato.
 * @param {import('../muscular/contrato.cjs').Teste[]} musculares
 * @param {import('../funcional/contrato.cjs').Teste[]} funcionais
 * @returns {{etapa:number,texto:string}[]}
 */
function pendenciasColeta(musculares,funcionais){
  const problemas=[];
  for(const t of musculares){
    try{validarTestes([t],true);}catch(e){
      const c=t.campos, inferior=t.tipo==='isometria', nome=inferior?'Força dos membros inferiores':'Força dos membros superiores';
      const falta=[];
      if(!c.equipamento?.trim())falta.push('identificação do equipamento');
      if(inferior){if(!c.movimento?.trim())falta.push('movimento');if(!c.grupo?.trim())falta.push('grupo muscular');}
      else{if(!c.dominante)falta.push('mão dominante');if(!c.ajuste?.trim())falta.push('ajuste do dinamômetro');if(!c.posicao?.trim())falta.push('posição corporal');}
      if(!t.tentativas.length)falta.push('ao menos uma tentativa');
      const codigo=e instanceof Error?e.message:'';
      if(codigo==='MUSCULAR_FORCA_INVALIDA')falta.push('força válida em cada tentativa não interrompida');
      if(codigo==='MUSCULAR_DESCANSO_INVALIDO')falta.push('descanso válido');
      problemas.push({etapa:inferior?5:6,texto:nome+' · '+(c.lado||'lado não informado')+': '+(falta.length?'Confira '+falta.join(', '):'Confira unidade, protocolo, lateralidade e tentativas.')});
    }
  }
  for(const t of funcionais){
    try{validar([t],true);}catch{
      const p=PROTOCOLOS[t.protocolo], falta=[];
      if(p.lateral&&!['direito','esquerdo'].includes(t.lado))falta.push('lado testado');
      if(!t.tentativas.length)falta.push('ao menos uma tentativa');
      if(t.protocolo==='sft-braco-v1'&&t.tentativas.some(a=>!a.interrupcao.trim())&&!(Number(numero(t.auxilio))>0&&Number(numero(t.auxilio))<=100))falta.push('carga utilizada');
      const fixo=duracaoFixa(t.protocolo);
      t.tentativas.forEach((a,i)=>{if(a.interrupcao.trim())return;if(fixo!==null&&numero(a.tempo)!==fixo)falta.push('tentativa '+(i+1)+': duração efetiva de '+fixo+' s ou motivo de interrupção');else if(medir(a,t.protocolo)===null)falta.push('tentativa '+(i+1)+': resultado válido ou motivo de interrupção');});
      problemas.push({etapa:p.fase-5,texto:p.nome+': '+(falta.length?'Confira '+falta.join('; '):'Confira os campos e tentativas.')});
    }
  }
  return problemas;
}
module.exports={pendenciasColeta};
