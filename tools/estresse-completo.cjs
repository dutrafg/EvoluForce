// Mede o ciclo de cifra de sessões completas fictícias sem alterar limites de segurança.
'use strict';
const {webcrypto,randomUUID:id}=require('node:crypto');
const {performance}=require('node:perf_hooks');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const {validarCadastro}=require('../src/avaliados/estado.cjs');
const {abrirSessao}=require('../src/avaliados/cofre.cjs');
const {POLITICA}=require('../src/seguranca/envelope.cjs');
const {CIRC,DOBRAS}=require('../src/fisica/contrato.cjs');
const {vazio}=require('../src/contexto.cjs');
const {linhas}=require('../src/longitudinal/motor.cjs');
const hoje=()=> '2026-12-15';
/** Constrói um modelo válido, com todos os domínios representados. */
function construir(){
  const c=criarCadastro(webcrypto,hoje),a=c.incluir({nome:'Fictício',nascimento:'1995-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''});
  const campos={peso:'80',estatura:'175',gordura:'25',equipamentoAnt:'Instrumentos sintéticos',equipamentoBia:'Balança sintética',objetivo:'Ensaio sintético',...Object.fromEntries(CIRC.map(k=>[k,'50'])),...Object.fromEntries(DOBRAS.map(k=>[k,'15']))};
  const musculares=['direito','esquerdo'].map(lado=>({id:id(),tipo:'preensao',modo:'sintetico',campos:{lado,unidade:'N',equipamento:'Dinamômetro sintético',protocolo:'preensao-sintetica-v1',posicao:'Sentado',ajuste:'2',dominante:'direito'},tentativas:[{id:id(),valor:'100',descanso:'60',desconforto:'',interrupcao:''}]}));
  const funcionais=['joelho-parede-v1','marcha-v1','prancha-v1'].map(protocolo=>({id:id(),protocolo,modo:'sintetico',lado:'direito',condicoes:'Ensaio sintético',auxilio:'',equipamentoId:'',tentativas:[{id:id(),distancia:'6',tempo:'4',repeticoes:'',observacoes:'',interrupcao:'',fadiga:''}]}));
  const contexto=vazio();contexto.mapaId=id();contexto.marcas.push({regiao:'joelhos',vista:'anterior',lado:'direito',tipo:'dor relatada',intensidade:'3',observacao:''});
  contexto.posturaId=id();contexto.postura.push({regiao:'ombros',vista:'posterior',lado:'bilateral',posicao:'Em pé',observacao:'Observação sintética',limitacao:''});
  contexto.questionarios.push({id:id(),versao:'personalizado-v1',titulo:'Questionário sintético',respostas:[{pergunta:'Intensidade relatada',tipo:'escala',opcoes:'',valor:'3'}]});
  c.salvarSessao(a.id,1,hoje(),campos,'concluida',null,musculares,funcionais,null,contexto);
  return c.snapshot();
}
/** Replica as fichas fictícias com identidade própria e referências explícitas. */
function massa(base,n){
  const avaliacoes=[],sessoes=[];
  for(let i=0;i<n;i++){
    const s=structuredClone(base.sessoes[0]);s.id=id();s.avaliacoes=[];s.campos.peso=String(70+i%30);
    for(const f of base.avaliacoes){const r={...f,id:id(),medidas:{...f.medidas,peso:70+i%30}};avaliacoes.push(r);s.avaliacoes.push(r.id);}
    for(const t of [...s.musculares,...s.funcionais]){t.id=id();for(const x of t.tentativas)x.id=id();}
    s.contexto.mapaId=id();s.contexto.posturaId=id();for(const q of s.contexto.questionarios)q.id=id();sessoes.push(s);
  }
  return {...base,avaliacoes,sessoes};
}
/** Valida, cifra e reabre volumes; recusa excessos em vez de remover limites. */
async function executar(){
  const base=construir(),cofre=await abrirSessao(webcrypto,'senha-de-estresse-sintetico-01',hoje),resultados=[];
  try{
    for(const n of [100,1000,10000,50000]){
      const ini=performance.now(),entrada=massa(base,n),bytes=Buffer.byteLength(JSON.stringify(entrada));
      const r={sessoes:n,avaliacoesFisicas:entrada.avaliacoes.length,bytes,limiteBytes:POLITICA.limiteBytes,geracaoMs:Math.round(performance.now()-ini)};
      try{
        const t=performance.now(),valida=validarCadastro(entrada,hoje());r.validacaoMs=Math.round(performance.now()-t);
        if(bytes>POLITICA.limiteBytes){r.status='BLOCKED';r.codigo='LIMITE_COFRE';}
        else{
          const t2=performance.now(),env=await cofre.cifrar(valida,1);r.cifraMs=Math.round(performance.now()-t2);
          const t3=performance.now(),lido=await cofre.abrir(env);r.aberturaMs=Math.round(performance.now()-t3);
          const t4=performance.now(),l=linhas(base.perfis[0].id,lido.sessoes,lido.avaliacoes);r.consultaMs=Math.round(performance.now()-t4);r.linhas=l.length;
          r.status=l.length===n&&lido.avaliacoes.length===2*n?'PASS':'FAIL';
        }
      }catch(e){r.status=['LIMITE_COFRE','AVALIACOES_INVALIDAS'].includes(e.message)?'BLOCKED':'FAIL';r.codigo=e.message;}
      resultados.push(r);console.error(n,r.status,r.codigo||'');
    }
  }finally{cofre.bloquear();}
  console.log(JSON.stringify({escopo:'Node Web Crypto, duas avaliações físicas, duas preensões, três testes funcionais, mapa, postura e questionário por sessão. Não testa IndexedDB nem quota física.',resultados},null,2));
}
if(require.main===module)executar().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={construir,massa};
