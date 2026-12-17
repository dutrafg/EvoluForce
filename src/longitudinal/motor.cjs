// @ts-check
'use strict';
const {calcular,idadeCompativel,DOBRAS,CIRC}=require('../fisica/contrato.cjs');
const {calcular:forca,compararSimetria}=require('../muscular/contrato.cjs');
const {PROTOCOLOS,medir,vo2Cooper}=require('../funcional/contrato.cjs');
const {referencias}=require('../equipamentos/contrato.cjs');
/** @typedef {import('../sessoes/contrato.cjs').Sessao} Sessao */
/** @typedef {import('../fisica/contrato.cjs').Avaliacao} Avaliacao */
/** @typedef {{chave:string,nome:string,grupo:string,unidade:string,origem:string,comparavel:boolean,valor:number}} Indicador */
/** @typedef {{id:string,data:string,indicadores:Indicador[],contexto?:import('../contexto.cjs').Contexto,dados?:Record<string,string>}} Linha */

// As chaves incluem protocolo, método e edição do equipamento. Descrições livres
// permanecem visíveis isoladamente e não comprovam comparabilidade longitudinal.
/** @param {string} grupo @param {string} nome @param {string} unidade @param {number|null|undefined} valor @param {string} origem @param {boolean} comparavel @returns {Indicador|null} */
function indicador(grupo,nome,unidade,valor,origem,comparavel){
  return typeof valor==='number'&&Number.isFinite(valor)?{chave:JSON.stringify([grupo,nome,unidade,origem]),grupo,nome,unidade,valor,origem,comparavel}:null;
}
/** Extrai somente sessões vigentes do UUID escolhido e resultados presentes.
 * @param {string} alunoId @param {Sessao[]} sessoes @param {Avaliacao[]} registros
 * @param {string} [inicio] @param {string} [fim] @param {string} [nascimento] @returns {Linha[]}
 */
function linhas(alunoId,sessoes,registros,inicio='',fim='',nascimento=''){
  const doAluno=sessoes.filter(s=>s.avaliadoId===alunoId);
  const superadas=new Set(doAluno.flatMap(s=>s.auditoria?[s.auditoria.anteriorId]:[]));
  const fisicas=registros.filter(r=>r.avaliadoId===alunoId);
  const mapa=new Map(fisicas.map(r=>[r.id,r]));
  const sucessores=new Map(fisicas.filter(r=>r.auditoria).map(r=>[r.auditoria?.anteriorId,r]));
  const vinculados=new Set(doAluno.flatMap(s=>s.avaliacoes));
  /** Resolve a cadeia sem reutilizar o original ou associar registros pelo nome/data. @param {string} id */
  function vigente(id){
    let r=mapa.get(id);const vistos=new Set();
    while(r&&sucessores.has(r.id)){
      if(vistos.has(r.id))return null;
      vistos.add(r.id);r=sucessores.get(r.id);
    }
    return r&&r.auditoria?.acao!=='anulacao'&&idadeCompativel(r,nascimento)?r:null;
  }
  /** @param {string} data */
  const periodo=data=>(!inicio||data>=inicio)&&(!fim||data<=fim);
  /** @type {Linha[]} */ const independentes=[];
  /** Converte medidas físicas em indicadores, preservando sua origem. @param {Avaliacao} r @param {(i:Indicador|null)=>void} adicionar */
  function extrairFisica(r,adicionar){
        const refs=referencias(r.equipamento), origem=JSON.stringify([r.metodo,r.protocolo,refs||r.id]);
        const c=calcular(r);
        const medidas={...r.medidas};
        for(const [k,v] of Object.entries(medidas)){
          const grupo=k==='peso'||k==='estatura'||r.metodo==='bia'?'Composição corporal':DOBRAS.includes(k)||CIRC.includes(k)?'Antropometria':'Outros';
          const unidade=k==='peso'||k==='muscularKg'?'kg':k==='estatura'||CIRC.includes(k)?'cm':DOBRAS.includes(k)?'mm':k==='idadeMetabolica'?'anos':k==='tmbInformada'?'kcal/dia':k==='indiceVisceral'?(r.escalaVisceral||'escala informada'):'%';
          adicionar(indicador(grupo,k,unidade,v,origem,!!refs));
        }
        for(const [k,v,u] of /** @type {Array<[string,number|null,string]>} */ ([
          ['IMC',c.imc,'kg/m²'],['RCQ',c.rcq,'razão'],['Gordura calculada/informada',c.gordura,'%'],
          ['Massa gorda',c.massaGorda,'kg'],['Massa livre de gordura',c.massaLivre,'kg'],
          ['Soma 7 dobras',c.soma7,'mm'],['Soma 9 dobras',c.soma9,'mm'],['Soma 15 perímetros',c.soma15Perimetros,'cm']
        ]))adicionar(indicador(k.startsWith('Soma')?'Antropometria':'Composição corporal',k,u,v,origem,!!refs));
        if(c.distribuicao9)for(const [regiao,valor] of Object.entries(c.distribuicao9))
          adicionar(indicador('Antropometria','Participação nas 9 dobras · '+regiao,'%',valor,origem,!!refs));
  }
  /** @param {Avaliacao} r */
  function incluirIndependente(r){
    if(!periodo(r.data))return;
    /** @type {Indicador[]} */ const indicadores=[];
    extrairFisica(r,i=>{if(i)indicadores.push(i);});
    independentes.push({id:r.id,data:r.data,indicadores});
  }
  for(const r of fisicas){
    if(!r.auditoria&&!vinculados.has(r.id)){
      const atual=vigente(r.id);if(atual)incluirIndependente(atual);
    }
  }
  const linhasSessao=doAluno.filter(s=>s.estado==='concluida'&&!superadas.has(s.id)).map(s=>{
      /** @type {Indicador[]} */ const itens=[];
      /** @param {Indicador|null} i */ const adicionar=i=>{if(i)itens.push(i);};
      for(const id of s.avaliacoes){
        const atual=vigente(id);if(!atual)continue;
        // Uma correção com outra data não é atribuída à data antiga da sessão.
        if(atual.data===s.data)extrairFisica(atual,adicionar);else incluirIndependente(atual);
      }
      for(const t of s.musculares||[]){
        const c=forca(t,s.campos.peso);if(!c)continue;
        // Grupo muscular e dominância também identificam a configuração da coleta.
        const origem=JSON.stringify([t.tipo,t.campos.protocolo,t.campos.movimento,t.campos.lado,t.campos.posicao,t.campos.ajuste,t.campos.equipamentoId||t.id,t.campos.grupo||'',t.campos.dominante||'']);
        const grupo=t.tipo==='preensao'?'Preensão palmar':'Força muscular';
        adicionar(indicador(grupo,(t.campos.movimento||'Preensão')+' · '+t.campos.lado,'N',c.maximo,origem,!!t.campos.equipamentoId));
        adicionar(indicador(grupo,'Força relativa · '+(t.campos.movimento||'Preensão')+' · '+t.campos.lado,'N/kg',c.relativa,origem,!!t.campos.equipamentoId));
      }
      for(const par of compararSimetria(s.musculares||[])){
        // Resultado derivado, somente na consulta. Não adiciona etapas à coleta atual.
        // A série entre datas exige a mesma edição do equipamento e configuração bilateral.
        const origem=par.comparavel?par.assinatura:JSON.stringify(['Par bilateral na sessão',par.nome,s.id]);
        adicionar(indicador('Simetria','Assimetria · '+par.nome,'%',par.assimetria,origem,par.comparavel));
      }
      for(const q of s.contexto?.questionarios||[])for(const r of q.respostas){
        if(!['numero','escala'].includes(r.tipo)||!r.valor.trim())continue;
        const v=Number(r.valor);
        const origem=JSON.stringify(['personalizado-v1',q.titulo,r.pergunta,r.tipo,r.opcoes]);
        adicionar(indicador('Mapas e questionários',q.titulo+' · '+r.pergunta,r.tipo==='escala'?'escala 0–10':'valor',v,origem,true));
      }
      for(const t of s.funcionais||[]){
        const p=PROTOCOLOS[t.protocolo],origem=JSON.stringify([t.protocolo,t.lado,t.condicoes,t.auxilio,t.equipamentoId||t.id]);
        const valores=t.tentativas.map(x=>medir(x,t.protocolo)).filter((x)=>x!==null);
        const grupo=t.protocolo.startsWith('sft-')?'Senior Fitness Test':t.protocolo==='cooper-12min-v1'?'Teste de Cooper':'Mobilidade e funcional';
        const nome=[p.nome,t.lado].filter(Boolean).join(' · ');
        if(valores.length===1)adicionar(indicador(grupo,nome,p.unidade,valores[0],origem,!!t.equipamentoId));
        else if(valores.length>1)valores.forEach((valor,i)=>adicionar(indicador(grupo,nome+' · tentativa válida '+(i+1),p.unidade,valor,JSON.stringify([origem,t.id,i]),false)));
        if(t.protocolo==='cooper-12min-v1'){
          const estimativas=t.tentativas.map(vo2Cooper).filter(v=>v!==null);
          estimativas.forEach((v,i)=>adicionar(indicador(grupo,'VO2 máximo estimado'+(estimativas.length>1?' · tentativa válida '+(i+1):''),'mL/kg/min',v,estimativas.length===1?origem:JSON.stringify([origem,t.id,i]),estimativas.length===1&&!!t.equipamentoId)));
        }
      }
      // Não escolhe arbitrariamente uma entre duas coletas com a mesma assinatura.
      const contagens=new Map();
      for(const i of itens)contagens.set(i.chave,(contagens.get(i.chave)||0)+1);
      const ocorrencias=new Map();
      const indicadores=itens.map(i=>{
        if(contagens.get(i.chave)===1)return i;
        const n=(ocorrencias.get(i.chave)||0)+1;ocorrencias.set(i.chave,n);
        return {...i,nome:i.nome+' · registro '+n,chave:JSON.stringify([i.chave,s.id,n]),comparavel:false};
      });
      return {id:s.id,data:s.data,indicadores,contexto:s.contexto,
        dados:Object.fromEntries(['peso','estatura','idade','avaliador','estabelecimento','objetivo','objetivosSecundarios','limitacoes','observacao','relatoProfissional','proximaReavaliacao'].filter(k=>s.campos?.[k]?.trim()).map(k=>[k,s.campos[k]]))};
    });
  return [...linhasSessao.filter(l=>periodo(l.data)),...independentes].sort((a,b)=>a.data.localeCompare(b.data)||a.id.localeCompare(b.id));
}
/** Estatística descritiva amostral, sem imputar valores ausentes.
 * @param {number[]} valores
 */
function resumir(valores){
  if(!valores.length||valores.some(v=>!Number.isFinite(v)))return null;
  const a=[...valores].sort((x,y)=>x-y),n=a.length,media=a.reduce((s,v)=>s+v,0)/n;
  const mediana=n%2?a[(n-1)/2]:(a[n/2-1]+a[n/2])/2;
  const amplitude=a[n-1]-a[0],desvio=n>1?Math.sqrt(a.reduce((s,v)=>s+(v-media)**2,0)/(n-1)):null;
  if(![media,mediana,amplitude].every(Number.isFinite)||(desvio!==null&&!Number.isFinite(desvio)))return null;
  return {n,min:a[0],max:a[n-1],media,mediana,amplitude,desvio};
}
/** Compara apenas origens comprovadas e a mesma unidade. @param {Indicador} a @param {Indicador} b */
function comparar(a,b){
  if(!a.comparavel||!b.comparavel||a.chave!==b.chave||a.origem!==b.origem||a.unidade!==b.unidade||!Number.isFinite(a.valor)||!Number.isFinite(b.valor))return null;
  const delta=b.valor-a.valor;
  if(!Number.isFinite(delta))return null;
  const relativo=a.valor===0?null:100*(delta/a.valor);
  return {delta,relativo:relativo!==null&&Number.isFinite(relativo)?relativo:null,unidade:a.unidade==='%'?'p.p.':a.unidade};
}
/** Agrupa observações comparáveis. Origens livres são mantidas em grupos individuais.
 * @param {Linha[]} dados
 */
function series(dados){
  /** @type {Map<string,{indicador:Indicador,pontos:Array<{data:string,id:string,valor:number}>}>} */ const grupos=new Map();
  /** @type {Map<string,Set<string>>} */ const vistos=new Map();
  for(const l of dados)for(const i of l.indicadores){
    const chave=i.comparavel?JSON.stringify([i.chave,i.origem,i.unidade]):JSON.stringify([i.chave,l.id,i.origem,i.unidade]);
    const g=grupos.get(chave)||{indicador:i,pontos:[]};
    const ids=vistos.get(chave)||new Set();
    if(ids.has(l.id))continue;
    ids.add(l.id);vistos.set(chave,ids);
    g.pontos.push({data:l.data,id:l.id,valor:i.valor});grupos.set(chave,g);
  }
  return [...grupos.values()];
}
// Mantém metadados legíveis na interface e nos relatórios.
/** @param {string} origem */
function descreverOrigem(origem){
  try{
    const valores=JSON.parse(origem);
    if(!Array.isArray(valores))return origem;
    return valores.filter(v=>typeof v==='string'&&!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(v))
      .map(v=>v.replace(/eq:[0-9a-f,-]+/gi,'equipamento cadastrado').replace(/^[0-9a-f,-]{36,}$/i,'equipamento cadastrado')).join(' · ');
  }catch{return origem;}
}
module.exports={linhas,resumir,comparar,series,descreverOrigem};
