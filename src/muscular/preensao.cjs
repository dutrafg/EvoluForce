// @ts-check
'use strict';
const {exigir,idValido,decimal,texto,objetoDados}=require('../nucleo/contratos.cjs');
const {equipamento}=require('../equipamentos/contrato.cjs');
const PROTOCOLO='preensao-eh101-visor-v1';
const SUSPENSAO='isometria-suspensao-visor-v1';
const INDICADORES=Object.freeze([
  {id:'preensao-direita-pico-v1',nome:'Preensão palmar direita — pico',unidade:'kg (visor)',tipo:'preensao',lado:'direito',metrica:'pico'},
  {id:'preensao-esquerda-pico-v1',nome:'Preensão palmar esquerda — pico',unidade:'kg (visor)',tipo:'preensao',lado:'esquerdo',metrica:'pico'},
  {id:'preensao-direita-media-v1',nome:'Preensão palmar direita — média',unidade:'kg (visor)',tipo:'preensao',lado:'direito',metrica:'media'},
  {id:'preensao-esquerda-media-v1',nome:'Preensão palmar esquerda — média',unidade:'kg (visor)',tipo:'preensao',lado:'esquerdo',metrica:'media'}
  ,...['direito','esquerdo','bilateral'].flatMap(lado=>['pico','media'].map(metrica=>({id:'suspensao-'+lado+'-'+metrica+'-v1',nome:'Força inferior experimental '+lado+' — '+(metrica==='pico'?'pico':'média'),unidade:'kg (visor)',tipo:'suspensao',lado,metrica})))
]);
/** Reconhece somente o modelo confirmado, não atesta calibração do instrumento.
 * @param {unknown} eq */
function eh101(eq){
  if(!objetoDados(eq)||eq.tipo!=='dinamometro')return false;
  // Aceita apenas aliases explícitos do mesmo modelo. Se o campo modelo estiver preenchido, o nome não substitui um modelo divergente.
  const identificacao=String(eq.modelo??'').trim()||String(eq.nome??'');
  return ['EH101','CAMRYEH101'].includes(identificacao.replace(/[^a-z0-9]/gi,'').toUpperCase());
}
/** Leitura bruta do visor em kg: 0–90 e resolução de um décimo.
 * Não representa massa corporal e não converte para outra unidade.
 * @param {unknown} entrada @param {boolean} [inferior] */
function leitura(entrada, inferior=false){
  const v=decimal(entrada);if(v===null)return null;
  exigir(v>=0&&v<=(inferior?200:90)&&Math.abs(v*10-Math.round(v*10))<1e-8,'MEDIDA','Informe a leitura entre 0 e '+(inferior?200:90)+' kg, com uma casa decimal.');
  return Math.round(v*10)/10;
}
 /** Identifica o cadastro declarado para a balança experimental, sem atestar calibração.
 * @param {unknown} eq */
function suspensao(eq){return objetoDados(eq)&&eq.tipo==='suspensao'&&typeof eq.modelo==='string'&&eq.modelo.trim().length>0;}
/** Valida teste, contexto, tentativas e identificação histórica do aparelho.
 * @param {any} t */
function testePreensao(t){
  const inferior=t?.tipo==='suspensao';
  exigir(t&&idValido(t.id)&&['preensao','suspensao'].includes(t.tipo)&&t.protocolo===(inferior?SUSPENSAO:PROTOCOLO)&&t.unidade==='kg','PROTOCOLO','Teste muscular inválido.');
  exigir((inferior?['direito','esquerdo','bilateral']:['direito','esquerdo']).includes(t.lado),'MEDIDA','Lado inválido.');
  exigir(['direita','esquerda','ambidestra','nao-informada'].includes(t.dominancia),'MEDIDA','Dominância inválida.');
  exigir(idValido(t.equipamentoId)&&(inferior?suspensao(t.equipamento):eh101(t.equipamento))&&Number.isSafeInteger(t.equipamento.rev)&&t.equipamento.rev>=1,'EQUIPAMENTO','Selecione o equipamento compatível cadastrado.');
  if(inferior)exigir(t.perfil200===true,'EQUIPAMENTO','Confirme a indicação declarada de 200 kg / 0,1 kg no equipamento.');
  const snapshot={...equipamento(t.equipamento),rev:t.equipamento.rev};
  const ajuste=texto(t.ajuste??'',100),posicao=texto(t.posicao??'',200);
  exigir(Array.isArray(t.tentativas)&&t.tentativas.length<=12,'LIMITE','Máximo de 12 tentativas por teste.');
  const ids=new Set([t.id]);
  const tentativas=/** @type {unknown[]} */(t.tentativas).map(a=>{
    exigir(objetoDados(a)&&typeof a.id==='string'&&idValido(a.id)&&!ids.has(a.id),'IDENTIDADE','Tentativa duplicada ou inválida.');ids.add(a.id);
    exigir(typeof a.interrompida==='boolean','MEDIDA','Estado de interrupção inválido.');
    const valor=leitura(a.valor,inferior),descanso=decimal(a.descanso);
    exigir(descanso===null||(Number.isInteger(descanso)&&descanso>=0&&descanso<=3600),'MEDIDA','Descanso deve estar entre 0 e 3600 segundos.');
    return {id:a.id,valor,descanso,desconforto:texto(a.desconforto??'',300),interrompida:a.interrompida};
  });
  return {id:t.id,tipo:inferior?'suspensao':'preensao',protocolo:inferior?SUSPENSAO:PROTOCOLO,unidade:'kg',lado:t.lado,dominancia:t.dominancia,ajuste,posicao,...(inferior?{perfil200:true,movimento:texto(t.movimento??'',120),grupo:texto(t.grupo??'',120)}:{}),equipamentoId:t.equipamentoId,equipamento:snapshot,tentativas};
}
/** Resume somente tentativas válidas; zero é leitura legítima. 
 * @param {{tentativas:{interrompida:boolean,valor:number|null}[]}} t */
function resumo(t){
  /** @type {number[]} */ const valores=t.tentativas.flatMap(a=>!a.interrompida&&a.valor!==null?[a.valor]:[]);
  return {n:valores.length,pico:valores.length?Math.max(...valores):null,media:valores.length?valores.reduce((a,b)=>a+b,0)/valores.length:null};
}
/** Valida o conjunto, incluindo limites e unicidade de testes e tentativas.
 * @param {unknown} entrada */
function muscular(entrada){
  exigir(Array.isArray(entrada)&&entrada.length<=30,'LIMITE','Máximo de 30 testes musculares.');
  const testes=entrada.map(testePreensao),ids=new Set();
  for(const t of testes){for(const id of [t.id,...t.tentativas.map(a=>a.id)]){exigir(!ids.has(id),'IDENTIDADE','Identidade muscular repetida.');ids.add(id);}}
  return testes;
}
/** Explica a disponibilidade antes de iniciar a coleta, sem inferir compatibilidade. @param {unknown} eq */
function disponibilidade(eq){
  if(!objetoDados(eq))return 'Cadastro inválido.';
  if(eq.tipo==='dinamometro')return eh101(eq)?'Disponível na preensão EH101.':'Preensão indisponível: informe o modelo EH101 ou Camry EH101 somente se for o aparelho real.';
  if(eq.tipo==='suspensao')return suspensao(eq)?'Disponível para registro experimental de força inferior, sem classificação normativa.':'Força inferior indisponível: informe o modelo real da balança.';
  return 'Disponível como instrumento geral da avaliação, não como dinamômetro ou balança de suspensão.';
}
module.exports={disponibilidade,PROTOCOLO,SUSPENSAO,INDICADORES,eh101,suspensao,leitura,testePreensao,resumo,muscular};
