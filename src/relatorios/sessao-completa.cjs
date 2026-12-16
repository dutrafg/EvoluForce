// @ts-check
'use strict';
const {calcular:forca}=require('../muscular/contrato.cjs');
const {PROTOCOLOS,SFT_ATUAIS,medir,vo2Cooper}=require('../funcional/contrato.cjs');
const {formatarData}=require('../datas.cjs');
const {avaliar,descricao,iafg,FONTE}=require('../funcional/sft-normas.cjs');
const {perfilSft}=require('../funcional/sft-perfil.cjs');
const {formatar}=require('./conteudo.cjs');
const {DOBRAS,CIRC,CAMPOS_BIA}=require('../fisica/contrato.cjs');
/** @typedef {import('../sessoes/contrato.cjs').Sessao} Sessao */
/** @typedef {import('../avaliados/cadastro.cjs').Avaliado} Avaliado */
/** @typedef {import('../equipamentos/contrato.cjs').Equipamento} Equipamento */
/** @typedef {{titulo:string,linhas:string[],barras?:Array<{rotulo:string,valor:number}>}} Secao */
const DADOS={peso:'Peso (kg)',estatura:'Estatura (cm)',idade:'Idade na avaliação (anos)',avaliador:'Avaliador responsável',estabelecimento:'Estabelecimento',proximaReavaliacao:'Próxima reavaliação',objetivo:'Objetivo anterior',objetivosSecundarios:'Objetivos anteriores',limitacoes:'Limitações relatadas',observacao:'Observações anteriores'};
/** Descreve apenas os valores efetivamente informados, inclusive zero textual. @param {Array<[string,string|undefined]>} itens */
function campos(itens){return itens.filter(([,v])=>v?.trim()).map(([k,v])=>k+': '+v);}
/** @param {number|null} n @param {string} unidade */
function numero(n,unidade){return n===null?'Não calculado':formatar(n)+' '+unidade;}
/** Exporta a sessão confirmada, sem filtros longitudinais e sem dados de outro avaliado.
 * Mantém tentativas interrompidas e dados brutos; nenhuma classificação clínica é inventada.
 * @param {Sessao} s @param {Avaliado} aluno @param {Equipamento[]} [equipamentos]
 */
function montarCompleto(s,aluno,equipamentos=[]){
  if(s.avaliadoId!==aluno.id||s.estado!=='concluida')throw Error('RELATORIO_SESSAO_INVALIDA');
  /** @type {Secao[]} */ const secoes=[];
  /** @param {string} titulo @param {string[]} linhas */
  function incluir(titulo,linhas){if(linhas.length)secoes.push({titulo,linhas});}
  /** @param {string} id @param {string} [nome] */
  function equipamento(id,nome=''){
    const e=equipamentos.find(x=>x.id===id);
    return e?[e.nome,e.modelo,e.unidade,e.verificacao&&'Verificação: '+formatarData(e.verificacao)].filter(Boolean).join(' · '):nome||'Não informado';
  }
  const c=s.campos;
  const idadeSft=c.sftNorma==='pdf-v1'?Number(c.idade||NaN):null, sexoSft=c.sexoSft||'';
  incluir('Identificação e dados da avaliação',[
    'Avaliado: '+aluno.perfil.nome,'Data: '+formatarData(s.data),
    ...campos(Object.entries(DADOS).map(([k,n])=>[n,k==='proximaReavaliacao'?formatarData(c[k]):c[k]])),
    'Relatório de inspeção · Dados sintéticos. Não substitui avaliação clínica.',
  ]);
  // Os campos físicos de sessões legadas permanecem exportáveis, sem reintroduzi-los na coleta nova.
  for(const [titulo,chaves,unidade] of /** @type {Array<[string,readonly string[],string]>} */ ([['Perimetria anterior',CIRC,'cm'],['Adipometria anterior',DOBRAS,'mm'],['Bioimpedância anterior',CAMPOS_BIA,'']])){
    incluir(titulo,campos(chaves.map(k=>[k+(unidade?' ('+unidade+')':''),c[k]])));
  }
  incluir('Métodos de avaliações anteriores',campos([['Protocolo',c.protocolo],['Equipamento antropométrico',c.equipamentoAnt?.startsWith('eq:')?'Vinculado ao registro histórico':c.equipamentoAnt],['Equipamento BIA',c.equipamentoBia?.startsWith('eq:')?'Vinculado ao registro histórico':c.equipamentoBia],['Escala visceral',c.escalaVisceral]]));
  for(const tipo of /** @type {const} */ (['isometria','preensao'])){
    const testes=(s.musculares||[]).filter(t=>t.tipo===tipo);
    for(const lado of ['direito','esquerdo','bilateral'])for(const t of testes.filter(x=>x.campos.lado===lado)){
      const d=t.campos,r=forca(t,c.peso);
      const linhas=[...campos([['Movimento',d.movimento||(tipo==='preensao'?'Preensão palmar':'')],['Grupo muscular',d.grupo],['Lado',lado],['Mão dominante',d.dominante],['Posição',d.posicao],['Ajuste',d.ajuste],['Equipamento',equipamento(d.equipamentoId||'',d.equipamento)],['Unidade original',d.unidade],['Protocolo',d.protocolo],['Observações',d.observacoes]])];
      for(const [i,a] of t.tentativas.entries())linhas.push('Tentativa '+(i+1)+' · '+(a.interrupcao?'Interrompida':'Concluída'),...campos([['Força registrada',a.valor?a.valor+' '+d.unidade:''],['Descanso (s)',a.descanso],['Dor/desconforto',a.desconforto],['Motivo de interrupção',a.interrupcao]]));
      if(r)linhas.push('Máxima: '+numero(r.maximo,'N')+' · Média: '+numero(r.media,'N')+' · Mínima: '+numero(r.minimo,'N'),'Tentativas válidas: '+r.validas+' · Variação: '+numero(r.amplitude,'N')+' · Força relativa: '+numero(r.relativa,'N/kg'));
      else linhas.push('Sem tentativa válida para cálculo de força.');
      incluir((tipo==='preensao'?'Força Membros superiores':'Força Membros inferiores')+' · Lado '+lado,linhas);
    }
  }
  // Ordem fixa da bateria atual. Os testes legados mantêm seu próprio identificador.
  const ordem=[...SFT_ATUAIS,'sft-marcha-v1','cooper-12min-v1'];
  const rank=(/** @type {string} */ p)=>ordem.includes(p)?ordem.indexOf(p):ordem.length;
  for(const t of [...(s.funcionais||[])].sort((a,b)=>rank(a.protocolo)-rank(b.protocolo))){
    const p=PROTOCOLOS[t.protocolo];
    const linhas=campos([['Lado',t.lado],['Condições',t.condicoes],[t.protocolo==='sft-braco-v1'?'Carga (kg)':'Auxílio',t.auxilio],['Equipamento',equipamento(t.equipamentoId)],['Protocolo',t.protocolo]]);
    for(const [i,a] of t.tentativas.entries()){
      linhas.push('Tentativa '+(i+1)+' · '+(a.interrupcao?'Interrompida':'Concluída'),...campos([['Distância registrada'+(p.metrica==='distancia'?' ('+p.unidade+')':' (m)'),a.distancia],['Tempo registrado (s)',a.tempo],['Repetições',a.repeticoes],['Fadiga relatada',a.fadiga],['Observações',a.observacoes],['Motivo de interrupção',a.interrupcao]]));
      linhas.push('Resultado válido: '+numero(medir(a,t.protocolo),p.unidade));
      if(t.protocolo==='cooper-12min-v1')linhas.push('VO2 máximo estimado: '+numero(vo2Cooper(a),'mL/kg/min')+' · Estimativa indireta');
    }
    if((/** @type {readonly string[]} */(SFT_ATUAIS)).includes(t.protocolo)){const r=avaliar(t,idadeSft,sexoSft);linhas.push(descricao(r));if(r.classe)linhas.push('Valor de referência: '+numero(r.valor,p.unidade));}
    incluir(p.nome+(t.protocolo==='sft-marcha-v1'?' (histórico)':''),linhas);
  }
  if((s.funcionais||[]).some(t=>(/** @type {readonly string[]} */(SFT_ATUAIS)).includes(t.protocolo))){const n=iafg(s.funcionais||[],idadeSft,sexoSft);incluir('Classificação SFT e IAFG',[FONTE,'Sexo de referência: '+(sexoSft||'Não informado'),n===null?'IAFG: não calculado (bateria incompleta ou sem classificação).':'IAFG: '+formatar(n)+' / 100 pontos','Referência fornecida, não homologada independentemente. Não representa diagnóstico clínico.']);}
  if((s.funcionais||[]).some(t=>(/** @type {readonly string[]} */(SFT_ATUAIS)).includes(t.protocolo))){
    const perfil=perfilSft(s.funcionais||[],idadeSft,sexoSft);
    secoes.push({titulo:'Perfil funcional — pontuação por teste',linhas:perfil.linhas.map(l=>l.nome+': '+(l.classe?l.classe+' · '+formatar(l.pontos)+' / '+formatar(l.maximo)+' pontos':l.motivo)).concat('Barras em porcentagem da pontuação máxima, não percentis.'),barras:perfil.linhas.flatMap(l=>l.percentual===null?[]:[{rotulo:l.nome,valor:l.percentual}])});
  }
  const contexto=s.contexto;
  if(contexto){
    incluir('Mapa corporal',contexto.marcas.flatMap((m,i)=>['Registro '+(i+1),...campos([['Região',m.regiao],['Vista',m.vista],['Lado',m.lado],['Tipo',m.tipo],['Intensidade relatada (0–10)',m.intensidade],['Observação',m.observacao]])]));
    incluir('Postura observacional',contexto.postura.flatMap((m,i)=>['Registro '+(i+1),...campos([['Região',m.regiao],['Vista',m.vista],['Lado',m.lado],['Posição',m.posicao],['Observação',m.observacao],['Limitação',m.limitacao]])]));
    incluir('Questionários históricos',contexto.questionarios.flatMap(q=>[q.titulo,...q.respostas.map(r=>r.pergunta+': '+(r.valor||'Não informado'))]));
  }
  incluir('Observações do profissional',c.relatoProfissional?.trim()?[c.relatoProfissional]:[]);
  if(s.auditoria)incluir('Revisão da sessão',['Motivo: '+s.auditoria.motivo]);
  return {titulo:'Relatório completo da avaliação',subtitulo:aluno.perfil.nome+' · '+formatarData(s.data),secoes};
}
/** Relatório resumido da mesma sessão vigente; não inventa dados ou metas. @param {Sessao} s @param {Avaliado} aluno @param {Equipamento[]} [equipamentos] */
function montarResumo(s,aluno,equipamentos=[]){
  const completo=montarCompleto(s,aluno,equipamentos);
  const perfil=perfilSft(s.funcionais||[],s.campos.sftNorma==='pdf-v1'?Number(s.campos.idade||NaN):null,s.campos.sexoSft||'');
  const linhas=perfil.linhas.filter(l=>l.resultado!==null).map(l=>l.nome+': '+formatar(l.resultado)+' '+l.unidade+' · '+(l.classe||l.motivo||'Sem classificação'));
  const secoes=[{titulo:'Resultados de aptidão funcional',linhas:linhas.length?linhas:['Nenhum resultado SFT classificado nesta sessão.']}];
  if(perfil.total!==null)secoes[0].linhas.push('Pontuação geral: '+formatar(perfil.total)+' / 100');
  const forcas=(s.musculares||[]).flatMap(t=>{const r=forca(t,s.campos.peso);return r?[`${t.tipo==='preensao'?'Membros superiores':'Membros inferiores'} · ${t.campos.lado||'Lado não informado'}: ${numero(r.maximo,'N')} (maior tentativa válida)`]:[];});
  if(forcas.length)secoes.push({titulo:'Resultados de força',linhas:forcas});
  for(const secao of completo.secoes){if(/cooper|observações do profissional/i.test(secao.titulo))secoes.push(secao);}
  secoes.push({titulo:'Como interpretar',linhas:['Resumo de resultados registrados. Não substitui o relatório completo nem avaliação profissional. Referências SFT fornecidas, sem homologação independente.']});
  return {titulo:'Resumo da avaliação',subtitulo:completo.subtitulo,secoes};
}
module.exports={montarCompleto,montarResumo};
