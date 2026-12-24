// @ts-check
'use strict';
const {exigir,idValido,decimal,texto,objetoDados}=require('../nucleo/contratos.cjs');
const {equipamento}=require('../equipamentos/contrato.cjs');
const PROTOCOLO='preensao-eh101-visor-v1';
const SUSPENSAO='isometria-suspensao-visor-v1';
const MANUAL_PRE='preensao-manual-visor-v1',MANUAL_INF='isometria-manual-visor-v1';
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
/** Verifica o tipo cadastrado, independentemente da marca ou do modelo.
 * @param {unknown} eq @param {boolean} inferior */
function tipoCompativel(eq,inferior){return objetoDados(eq)&&eq.tipo===(inferior?'suspensao':'dinamometro');}
/** Escolhe o protocolo específico apenas quando sua identificação foi comprovada no cadastro.
 * @param {boolean} inferior @param {unknown} eq @param {boolean} perfil200 */
function protocoloLeitura(inferior,eq,perfil200){return inferior?(perfil200&&suspensao(eq)?SUSPENSAO:MANUAL_INF):(eh101(eq)?PROTOCOLO:MANUAL_PRE);}
/** Valida a leitura manual sem inventar capacidade para um aparelho desconhecido.
 * @param {unknown} entrada @param {string} protocolo */
function leituraProtocolo(entrada,protocolo){
  if(protocolo===PROTOCOLO||protocolo===SUSPENSAO)return leitura(entrada,protocolo===SUSPENSAO);
  const v=decimal(entrada);if(v===null)return null;
  exigir(v>=0&&Number.isSafeInteger(Math.round(v*10))&&Math.abs(v*10-Math.round(v*10))<1e-8,'MEDIDA','Informe uma leitura não negativa em kg, com uma casa decimal.');
  return Math.round(v*10)/10;
}
/** Valida teste, contexto, tentativas e identificação histórica do aparelho.
 * @param {any} t */
function testePreensao(t){
  const inferior=t?.tipo==='suspensao';
  exigir(t&&idValido(t.id)&&['preensao','suspensao'].includes(t.tipo)&&[inferior?SUSPENSAO:PROTOCOLO,inferior?MANUAL_INF:MANUAL_PRE].includes(t.protocolo)&&t.unidade==='kg','PROTOCOLO','Teste muscular inválido.');
  exigir((inferior?['direito','esquerdo','bilateral']:['direito','esquerdo']).includes(t.lado),'MEDIDA','Lado inválido.');
  exigir(['direita','esquerda','ambidestra','nao-informada'].includes(t.dominancia),'MEDIDA','Dominância inválida.');
  const semEquip=t.equipamentoId===null&&t.equipamento===null;
  exigir(semEquip||(idValido(t.equipamentoId)&&tipoCompativel(t.equipamento,inferior)&&Number.isSafeInteger(t.equipamento.rev)&&t.equipamento.rev>=1),'EQUIPAMENTO','Selecione um instrumento do tipo correto ou registre sem equipamento.');
  const perfil200=inferior&&t.perfil200===true;
  exigir(t.protocolo===protocoloLeitura(inferior,t.equipamento,perfil200) ,'EQUIPAMENTO','Protocolo incompatível com o equipamento informado.');
  if(perfil200)exigir(t.protocolo===SUSPENSAO,'EQUIPAMENTO','O perfil de 200 kg exige uma balança identificada.');
  const snapshot=semEquip?null:{...equipamento(t.equipamento),rev:t.equipamento.rev};
  exigir(t.naoRealizado===undefined||t.naoRealizado===true,'MEDIDA','Estado do teste muscular inválido.');
  const ajuste=texto(t.ajuste??'',100),posicao=texto(t.posicao??'',200);
  exigir(Array.isArray(t.tentativas)&&t.tentativas.length<=12,'LIMITE','Máximo de 12 tentativas por teste.');
  const ids=new Set([t.id]);
  const tentativas=/** @type {unknown[]} */(t.tentativas).map(a=>{
    exigir(objetoDados(a)&&typeof a.id==='string'&&idValido(a.id)&&!ids.has(a.id),'IDENTIDADE','Tentativa duplicada ou inválida.');ids.add(a.id);
    exigir(typeof a.interrompida==='boolean','MEDIDA','Estado de interrupção inválido.');
    const valor=leituraProtocolo(a.valor,t.protocolo),descanso=decimal(a.descanso);
    exigir(descanso===null||(Number.isInteger(descanso)&&descanso>=0&&descanso<=3600),'MEDIDA','Descanso deve estar entre 0 e 3600 segundos.');
    return {id:a.id,valor,descanso,desconforto:texto(a.desconforto??'',300),interrompida:a.interrompida};
  });
  return {id:t.id,tipo:inferior?'suspensao':'preensao',protocolo:t.protocolo,unidade:'kg',lado:t.lado,dominancia:t.dominancia,ajuste,posicao,...(inferior?{perfil200,movimento:texto(t.movimento??'',120),grupo:texto(t.grupo??'',120)}:{}),equipamentoId:t.equipamentoId,equipamento:snapshot,tentativas,...(t.naoRealizado===true?{naoRealizado:true}:{})};
}
/** Resume somente tentativas válidas; zero é leitura legítima. 
 * @param {{tentativas:{interrompida:boolean,valor:number|null}[],naoRealizado?:boolean}} t */
function resumo(t){
  /** @type {number[]} */ const valores=t.naoRealizado?[]:t.tentativas.flatMap(a=>!a.interrompida&&a.valor!==null?[a.valor]:[]);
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
  if(eq.tipo==='dinamometro')return eh101(eq)?'Disponível na preensão EH101.':'Disponível para preensão manual, sem validação específica do modelo.';
  if(eq.tipo==='suspensao')return suspensao(eq)?'Disponível para registro experimental de força inferior, sem classificação normativa.':'Disponível para força inferior manual, sem capacidade verificada.';
  return 'Disponível como instrumento geral da avaliação, não como dinamômetro ou balança de suspensão.';
}
/** Somente protocolos específicos exigem contexto técnico na conclusão.
 * Leituras manuais continuam descritivas, sem validar equipamento ou método.
 * @param {string} protocolo */
function requisitosMusculares(protocolo){
  return protocolo===PROTOCOLO?['ajuste','posicao']:protocolo===SUSPENSAO?['ajuste','posicao','movimento','grupo']:[];
}
/** Pendências de um teste normalizado. Ausência explícita nunca gera medida.
 * @param {ReturnType<typeof testePreensao>} t */
function pendenciasMusculares(t){
  const validas=t.tentativas.filter(a=>!a.interrompida&&a.valor!==null).length;
  if(t.naoRealizado)return validas?[{campo:'naoRealizado',mensagem:'Há uma leitura válida. Desmarque Não realizado ou corrija a tentativa sem apagar o histórico.'}]:[];
  const mensagens={ajuste:'Informe o ajuste do aparelho para este protocolo.',posicao:'Informe a posição de coleta para este protocolo.',movimento:'Informe o movimento realizado.',grupo:'Informe o grupo muscular avaliado.'};
  const campos=requisitosMusculares(t.protocolo).filter(c=>!Reflect.get(t,c)).map(c=>({campo:c,mensagem:Reflect.get(mensagens,c)}));
  if(!validas)campos.push({campo:'tentativa',mensagem:'Registre ao menos uma tentativa válida ou marque Não realizado se o teste não foi concluído.'});
  return campos;
}
/** A comparação precisa do contexto completo, mesmo quando o registro bruto é permitido.
 * @param {ReturnType<typeof testePreensao>} t */
function contextoComparavel(t){
  return Boolean(!t.naoRealizado&&t.equipamentoId&&t.ajuste&&t.posicao&&(t.tipo!=='suspensao'||('movimento' in t&&t.movimento&&t.grupo)));
}
module.exports={requisitosMusculares,pendenciasMusculares,contextoComparavel,MANUAL_PRE,MANUAL_INF,tipoCompativel,protocoloLeitura,leituraProtocolo,disponibilidade,PROTOCOLO,SUSPENSAO,INDICADORES,eh101,suspensao,leitura,testePreensao,resumo,muscular};
