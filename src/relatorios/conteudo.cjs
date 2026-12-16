// @ts-check
'use strict';
const {series,resumir,comparar,descreverOrigem}=require('../longitudinal/motor.cjs');
/** Formata ausência sem transformá-la em zero. @param {number|null} n */
function formatar(n){return n===null?'Não informado':n.toLocaleString('pt-BR',{maximumFractionDigits:2});}
/** Monta seções a partir de linhas já filtradas por identidade e vigência.
 * @param {import('../longitudinal/motor.cjs').Linha[]} linhas @param {string} nome
 * @param {string} parecer @param {string[]} [grupos] @param {'periodo'|'individual'|'comparativo'} [tipo]
 */
function montar(linhas,nome,parecer,grupos=[],tipo='periodo'){
  const gruposVisiveis=series(linhas).filter(s=>!grupos.length||grupos.includes(s.indicador.grupo));
  const secoes=gruposVisiveis.map(s=>{
    const i=s.indicador, valores=s.pontos.map(p=>p.valor),r=resumir(valores);
    const tituloGrupo=(/** @type {Record<string,string>} */ ({'Força muscular':'Força Membros inferiores','Preensão palmar':'Força Membros superiores'}))[i.grupo]||i.grupo;
    return {titulo:tituloGrupo+' · '+i.nome,linhas:[
      i.unidade+' · '+descreverOrigem(i.origem),
      ...s.pontos.map(p=>p.data+' · '+formatar(p.valor)+' '+i.unidade),
      ...(tipo==='periodo'&&r&&valores.length>1?['Média '+formatar(r.media)+' · Mediana '+formatar(r.mediana)+' · Desvio amostral '+formatar(r.desvio)]:[]),
      ...(tipo==='comparativo'?(()=>{
        const a=linhas[0]?.indicadores.find(v=>v.chave===i.chave),b=linhas[1]?.indicadores.find(v=>v.chave===i.chave);
        const dif=a&&b&&comparar(a,b);
        return dif?['Diferença: '+formatar(dif.delta)+' '+dif.unidade+' · Variação relativa: '+(dif.relativo===null?'Não calculável':formatar(dif.relativo)+'%')]:['Comparação indisponível para este indicador.'];
      })():[]),
      ...(!i.comparavel?['Origem sem comparabilidade longitudinal comprovada.']:[])
    ],...(i.comparavel&&valores.length>1?{grafico:valores}:{})};
  });
  const nomes={peso:'Peso (kg)',estatura:'Estatura (cm)',idade:'Idade na avaliação',avaliador:'Avaliador',estabelecimento:'Estabelecimento',objetivo:'Objetivo principal',objetivosSecundarios:'Objetivos secundários',limitacoes:'Limitações relatadas',observacao:'Observações anteriores',relatoProfissional:'Relato profissional',proximaReavaliacao:'Próxima reavaliação'};
  for(const l of linhas){
    if(l.dados&&(!grupos.length||grupos.includes('Dados e objetivos'))){
      const textos=Object.entries(l.dados).filter(([,v])=>v).map(([k,v])=>(nomes[/** @type {keyof typeof nomes} */(k)]||k)+' · '+v);
      if(textos.length)secoes.unshift({titulo:'Dados da sessão · '+l.data,linhas:textos});
    }
    if(!l.contexto)continue;
    const c=l.contexto;
    const notas=[...c.marcas.map(m=>[m.regiao,m.vista,m.lado,m.tipo,m.intensidade&&'Intensidade relatada '+m.intensidade,m.observacao].filter(Boolean).join(' · ')),
      ...c.postura.map(m=>[m.regiao,m.vista,m.lado,m.posicao,m.observacao,m.limitacao].filter(Boolean).join(' · ')),
      ...c.questionarios.flatMap(q=>[q.titulo+' (personalizado, não validado)',...q.respostas.map(r=>r.pergunta+' · '+(r.valor||'Não informado'))])];
    if(notas.length&&(!grupos.length||grupos.includes('Mapas e questionários')))secoes.push({titulo:'Observações · '+l.data,linhas:notas});
  }
  if(parecer.trim())secoes.push({titulo:'Parecer do profissional',linhas:[parecer.trim()]});
  if(!secoes.length)secoes.push({titulo:'Resultados',linhas:['Nenhum registro disponível no período selecionado.']});
  return {titulo:tipo==='comparativo'?'Relatório comparativo':tipo==='individual'||linhas.length===1?'Relatório de avaliação':'Relatório estatístico por período',subtitulo:nome+' · '+(linhas.length?linhas[0].data+' a '+linhas[linhas.length-1].data:'Sem sessões'),secoes};
}
module.exports={montar,formatar};
