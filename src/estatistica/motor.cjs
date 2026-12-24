// @ts-check
'use strict';
const {exigir,objetoDados,idValido,dataCivil,decimal,texto}=require('../nucleo/contratos.cjs');
const {hojeCivil}=require('../nucleo/data-coleta.cjs');
const {somarDias}=require('../planejamento/contrato.cjs');
/** Grupos e limites equivalentes ao motor P2 do EvoluFísico2, main fde999a. */
const GRUPOS=Object.freeze(['Peito','Costas','Ombros','Bíceps','Tríceps','Quadríceps','Posteriores','Glúteos','Panturrilhas','Abdômen','Outros']);
/** @param {number} n */
const arredondar=n=>Math.round(n*100)/100;
/** @param {string} s */
const chaveTexto=s=>s.trim().replace(/\s+/g,' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
/** Registra carga externa, nunca medidas de avaliação. Dados canônicos e vínculo UUID.
 * @param {unknown} entrada */
function treino(entrada){
  exigir(objetoDados(entrada)&&idValido(entrada.avaliadoId),'VINCULO','Selecione um avaliado válido.');
  const exercicio=texto(entrada.exercicio,100,true).replace(/\s+/g,' '),variante=texto(entrada.variante??'',80).replace(/\s+/g,' ');
  exigir(exercicio.length>=2,'TREINO','Informe o exercício (2 a 100 caracteres).');
  const grupo=entrada.grupo;exigir(typeof grupo==='string'&&GRUPOS.includes(grupo),'TREINO','Selecione o grupo muscular.');
  const data=dataCivil(entrada.data),series=decimal(entrada.series),repeticoes=decimal(entrada.repeticoes),carga=decimal(entrada.carga);
  exigir(series!==null&&Number.isInteger(series)&&series>=1&&series<=30,'TREINO','Séries devem estar entre 1 e 30.');
  exigir(repeticoes!==null&&Number.isInteger(repeticoes)&&repeticoes>=1&&repeticoes<=100,'TREINO','Repetições devem estar entre 1 e 100.');
  exigir(carga!==null&&carga>=0&&carga<=1000,'TREINO','Informe uma carga entre 0 e 1000 kg; zero é permitido.');
  const resultado={avaliadoId:entrada.avaliadoId,data,exercicio,variante,grupo,series,repeticoes,carga};
  return {...resultado,volume:volume(resultado)};
}
/** @typedef {ReturnType<typeof treino>} Treino */
/** @typedef {{id:string,rev:number,tipo:string,dados:Treino}} RegistroTreino */
/** Volume externo; zero preservado. @param {{series:number,repeticoes:number,carga:number}} t */
function volume(t){return arredondar(t.series*t.repeticoes*t.carga);}
/** Epley conforme origem: não extrapolar >12 reps ou carga zero. @param {Treino} t */
function epley(t){return t.carga>0&&t.repeticoes<=12?(t.repeticoes===1?t.carga:arredondar(t.carga*(1+t.repeticoes/30))):null;}
/** Identidade por exercício, grupo e variante, sem acentos. @param {Treino} t */
function chaveExercicio(t){return JSON.stringify([chaveTexto(t.exercicio),t.grupo,chaveTexto(t.variante)]);}
/** Intervalo restrito à data civil local, sem dados futuros. @param {string} inicio @param {string} fim @param {string} [referencia] */
function periodo(inicio,fim,referencia=hojeCivil()){const a=dataCivil(inicio),b=dataCivil(fim);exigir(a<=b&&b<=referencia,'DATA','Informe um período válido, sem datas futuras.');return {inicio:a,fim:b};}
/** Nunca agrega dados de pessoas diferentes. @param {RegistroTreino[]} registros @param {string} id @param {string} inicio @param {string} fim @param {string} grupo */
function recorte(registros,id,inicio,fim,grupo='todos'){return registros.filter(r=>r.dados.avaliadoId===id&&r.dados.data>=inicio&&r.dados.data<=fim&&(grupo==='todos'||r.dados.grupo===grupo)).sort((a,b)=>a.dados.data.localeCompare(b.dados.data)||a.id.localeCompare(b.id));}
/** @typedef {{chave:string,nome:string,grupo:string,variante:string,registros:number,series:number,volume:number,maiorCarga:number|null,dataRecorde:string|null,maiorVolume:number|null,maior1RM:number|null,pontos:{data:string,carga:number,volume:number}[],primeira:number|null,ultima:number|null,delta:number|null,percentual:number|null,progressoes:number}} Exercicio */
/** Consolida catálogo histórico e análise do período; histórico fora do recorte não entra em indicadores.
 * @param {RegistroTreino[]} registros @param {RegistroTreino[]} catalogo */
function analisar(registros,catalogo=registros){
  /** @type {Map<string,Exercicio>} */const mapa=new Map();
  /** @type {Map<string,Map<string,{data:string,carga:number,volume:number}>>} */const diarios=new Map();
  for(const r of [...catalogo,...registros]){const t=r.dados,k=chaveExercicio(t);if(!mapa.has(k)){mapa.set(k,{chave:k,nome:t.exercicio,grupo:t.grupo,variante:t.variante,registros:0,series:0,volume:0,maiorCarga:null,dataRecorde:null,maiorVolume:null,maior1RM:null,pontos:[],primeira:null,ultima:null,delta:null,percentual:null,progressoes:0});diarios.set(k,new Map());}}
  for(const r of registros){const t=r.dados,k=chaveExercicio(t),x=mapa.get(k),d=diarios.get(k);if(!x||!d)continue;
    x.registros++;x.series+=t.series;x.volume=arredondar(x.volume+volume(t));
    if(x.maiorCarga===null||t.carga>x.maiorCarga||t.carga===x.maiorCarga&&t.data<(x.dataRecorde||'')){x.maiorCarga=t.carga;x.dataRecorde=t.data;}
    x.maiorVolume=Math.max(x.maiorVolume??0,volume(t));const rm=epley(t);if(rm!==null)x.maior1RM=Math.max(x.maior1RM??0,rm);
    const anterior=d.get(t.data);if(!anterior||t.carga>anterior.carga||t.carga===anterior.carga&&volume(t)>anterior.volume)d.set(t.data,{data:t.data,carga:t.carga,volume:volume(t)});
  }
  for(const [k,x] of mapa){x.pontos=[...(diarios.get(k)?.values()||[])].sort((a,b)=>a.data.localeCompare(b.data));if(!x.pontos.length)continue;
    x.primeira=x.pontos[0].carga;x.ultima=x.pontos.at(-1)?.carga??null;
    if(x.pontos.length>=2&&x.ultima!==null){x.delta=arredondar(x.ultima-x.primeira);x.percentual=x.primeira>0?arredondar(x.delta/x.primeira*100):null;}
    let pico=-1;x.pontos.forEach((p,i)=>{if(p.carga>pico){if(i)x.progressoes++;pico=p.carga;}});
  }
  return [...mapa.values()].sort((a,b)=>(b.maiorCarga??-1)-(a.maiorCarga??-1)||b.volume-a.volume||a.nome.localeCompare(b.nome,'pt-BR'));
}
/** Totais, distribuição muscular e frequência observada (dias, não sessões inferidas).
 * @param {RegistroTreino[]} registros @param {Exercicio[]} exercicios */
function resumo(registros,exercicios=analisar(registros)){
  const grupos=GRUPOS.map(grupo=>({grupo,series:0,volume:0})),porGrupo=new Map(grupos.map(g=>[g.grupo,g])),dias=new Set();
  let series=0,repeticoes=0,total=0;
  for(const r of registros){const t=r.dados,v=volume(t),g=porGrupo.get(t.grupo);series+=t.series;repeticoes+=t.series*t.repeticoes;total+=v;dias.add(t.data);if(g){g.series+=t.series;g.volume=arredondar(g.volume+v);}}
  return {registros:registros.length,series,repeticoes,volume:arredondar(total),dias:dias.size,exercicios:exercicios.filter(x=>x.registros).length,progressoes:exercicios.reduce((s,x)=>s+x.progressoes,0),grupos:grupos.filter(g=>g.series).sort((a,b)=>b.series-a.series)};
}
/** Oito semanas civis, segunda a domingo, incluindo semana parcial; independente do filtro temporal.
 * @param {RegistroTreino[]} registros @param {string} referencia */
function semanas(registros,referencia){const d=new Date(referencia+'T12:00:00Z'),segunda=somarDias(referencia,-(d.getUTCDay()+6)%7),blocos=Array.from({length:8},(_,i)=>({data:somarDias(segunda,(i-7)*7),volume:0,series:0}));
  for(const r of registros){const t=r.dados;if(t.data<blocos[0].data||t.data>referencia)continue;for(let i=7;i>=0;i--)if(t.data>=blocos[i].data){blocos[i].volume=arredondar(blocos[i].volume+volume(t));blocos[i].series+=t.series;break;}}return blocos;}
/** Recibo cifrado de importação, apenas identidades novas e revisões iniciais.
 * @param {unknown} entrada */
function reciboImportacao(entrada){
  exigir(objetoDados(entrada)&&idValido(entrada.avaliadoId)&&Array.isArray(entrada.itens)&&entrada.itens.length>0&&entrada.itens.length<=50000,'BACKUP','Recibo de importação inválido.');
  const data=dataCivil(entrada.data);const ids=new Set();
  const itens=entrada.itens.map(x=>{exigir(objetoDados(x)&&idValido(x.id)&&typeof x.rev==='number'&&Number.isSafeInteger(x.rev)&&x.rev>=1&&!ids.has(x.id),'BACKUP','Identidade de importação inválida.');ids.add(x.id);return {id:x.id,rev:x.rev};});
  return {avaliadoId:entrada.avaliadoId,data,itens};
}
/** Reverte exclusivamente registros novos da importação não modificados. CAS impede alterações concorrentes.
 * @param {any} recibo @param {any[]} registros */
function planoReversao(recibo,registros){
  exigir(recibo?.tipo==='treino-importacao'&&!recibo.excluido,'BACKUP','Importação não localizada.');
  const dados=reciboImportacao(recibo.dados),mapa=new Map(registros.map(r=>[r.id,r]));
  const itens=dados.itens.map(x=>mapa.get(x.id));
  exigir(itens.every((x,i)=>x&&!x.excluido&&x.tipo==='treino'&&x.dados.avaliadoId===dados.avaliadoId&&x.rev===dados.itens[i].rev),'CONFLITO','Há registros importados alterados ou excluídos. Reversão não executada.');
  return [...itens.map(x=>({id:x.id,tipo:x.tipo,rev:x.rev,dados:null,excluido:true})),{id:recibo.id,tipo:recibo.tipo,rev:recibo.rev,dados:null,excluido:true}];
}
module.exports={GRUPOS,treino,volume,epley,chaveExercicio,periodo,recorte,analisar,resumo,semanas,reciboImportacao,planoReversao};
