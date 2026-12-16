// @ts-check
'use strict';
/** Protege campos de texto contra fórmulas de planilha; mantém UTF-8 e aspas. @param {unknown} valor */
function celula(valor){let s=String(valor??'');if(typeof valor==='number'&&Number.isFinite(valor))return '"'+s+'"';if(/^\s*[=+@-]/u.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
/** Exporta exclusivamente o conjunto escolhido; não contém anamnese. @param {import('../avaliados/cadastro.cjs').Avaliado[]} registros */
function csvAvaliados(registros){return '\ufeff'+[['ID','Nome','Nascimento','Turma','Situação'],...registros.map(r=>[r.id,r.perfil.nome,r.perfil.nascimento,r.perfil.turma||'',r.arquivado?'Arquivado':'Ativo'])].map(l=>l.map(celula).join(';')).join('\r\n');}
/** Exporta apenas medidas numéricas vigentes, com UUID e unidade; sem anamnese ou parecer.
 * @param {{id:string,turma:string,linhas:import('../longitudinal/motor.cjs').Linha[]}[]} registros */
function csvResultados(registros){
  /** @type {(string|number)[][]} */
  const linhas=[['Ficha','Turma','Sessão','Data','Grupo','Indicador','Unidade','Valor','Origem','Comparável']];
  for(const r of registros)for(const l of r.linhas)for(const i of l.indicadores)if(Number.isFinite(i.valor))linhas.push([r.id,r.turma,l.id,l.data,i.grupo,i.nome,i.unidade,i.valor,i.origem,i.comparavel?'Sim':'Não']);
  return '\ufeff'+linhas.map(l=>l.map(celula).join(';')).join('\r\n');
}
module.exports={celula,csvAvaliados,csvResultados};
