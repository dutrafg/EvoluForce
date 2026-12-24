// @ts-check
'use strict';
const {novoId,idValido,decimal,idadeEm}=require('../nucleo/contratos.cjs');
const {validarRegistros,simularRestauracao}=require('../armazenamento/repositorio.cjs');
const {vo2Cooper,media,velocidade}=require('../cientifico/motor.cjs');
const {resultado}=require('../funcional/protocolos.cjs');
const {analisar}=require('../longitudinal/motor.cjs');
const {novoSal,derivar,cifrar,abrir}=require('../seguranca/cofre.cjs');
const {gerarPdf}=require('../relatorios/pdf.cjs');
const {leitura,resumo,testePreensao,PROTOCOLO,SUSPENSAO}=require('../muscular/preensao.cjs');
const {compararLados}=require('../muscular/bilateral.cjs');
const {auditarNormas,simular}=require('../funcional/sft-normas.cjs');
const {sessao}=require('../sessoes/contrato.cjs');
const {sinteticos}=require('./dados.cjs');
const cenarios=require('./cenarios.cjs');
const novos=require('./novos-cenarios.cjs');
const regressoes=require('./regressoes-r03.cjs');
const ux=require('./regressoes-r20.cjs');
const consolidacao=require('./regressoes-r30.cjs');
const r45=require('./regressoes-r45.cjs');
const r60=require('./regressoes-r60.cjs');
const r75=require('./regressoes-r75.cjs');
const r91=require('./regressoes-r91.cjs');
const r94=require('./regressoes-r94.cjs');
const {sandbox,SENHA}=require('./sandbox.cjs');
const {VERSAO,REVISAO}=require('../nucleo/versao.cjs');
 /** Cria medidas inteiramente fictícias para o diagnóstico, nunca a partir de um avaliado.
 * @param {boolean} [inferior] */
function testeMuscular(inferior=false){
  return testePreensao({id:novoId(),tipo:inferior?'suspensao':'preensao',protocolo:inferior?SUSPENSAO:PROTOCOLO,unidade:'kg',lado:'direito',dominancia:'direita',equipamentoId:novoId(),equipamento:{tipo:inferior?'suspensao':'dinamometro',modelo:inferior?'Sintético 200':'EH101',nome:'Instrumento fictício',edicao:'1',rev:1},ajuste:'A',posicao:'B',perfil200:inferior,movimento:'M',grupo:'G',tentativas:[{id:novoId(),valor:10,descanso:60,desconforto:'',interrompida:false},{id:novoId(),valor:20,descanso:60,desconforto:'',interrompida:true}]});
}
/** Permite que o navegador processe cliques entre lotes. */
function ceder(){return new Promise(resolve=>setTimeout(resolve,0));}
/** Registros em lotes de 512; cancelamento não converte um teste interrompido em falha.
 * @param {number} total @param {()=>boolean} cancelar */
async function volume(total,cancelar){
  const itens=[];
  for(let i=0;i<total;i+=512){
    if(cancelar())return null;
    itens.push(...sinteticos(Math.min(512,total-i)));
    await ceder();
  }
  if(cancelar())return null;
  return validarRegistros(itens).size===total;
}
/** Verifica rejeição de entrada sem divulgar conteúdo.
 * @param {()=>unknown} fn */
function rejeita(fn){try{fn();return false;}catch{return true;}}
/** @typedef {{nome:string,estado:string,ms?:number,id?:string,modulo?:string,objetivo?:string,natureza?:string,detalhe?:string,evidencia?:string,erro?:string,limitacoes?:string,metricas?:Record<string,number>}} ResultadoDiagnostico */
/** @typedef {boolean|null|{estado:string,detalhe?:string,metricas?:Record<string,number>}} Veredito */
/** Executa verificações em lotes; nunca consulta o cofre real.
 * @param {'rapido'|'completo'|'auditoria'} modo @param {()=>boolean} cancelar @param {(r:ResultadoDiagnostico,i:number,total:number)=>void} progresso */
async function executar(modo,cancelar=()=>false,progresso=()=>{}){
  /** @type {[string,()=>Veredito|Promise<Veredito>,string?,string?,string?][]} */
  const testes=[
    ['UUID v4',()=>idValido(novoId())],['Zero preservado',()=>decimal('0')===0],['Idade na avaliação',()=>idadeEm('1980-12-31','2020-12-30')===39],
    ['Cooper rotulado',()=>vo2Cooper(2400)?.estimativa===true],['Ausência distinta de zero',()=>decimal('')===null],['Decimal ambíguo rejeitado',()=>rejeita(()=>decimal('1.234,56'))],
    ['Teste funcional: zero válido',()=>resultado('sft-cadeira-30s-v1',0)===0],['Tempo zero recusado',()=>rejeita(()=>resultado('sft-244-v1',0))],
    ['Preensão: limites do visor',()=>leitura(90)===90&&rejeita(()=>leitura(90.1))],
    ['Balança experimental: limite do visor',()=>leitura(200,true)===200&&rejeita(()=>leitura(200.1,true))],
  ];
  if(modo!=='rapido')testes.push(
    ['Homônimos distintos',()=>validarRegistros(sinteticos(2)).size===2],
    ['UUID duplicado rejeitado',()=>{const [p]=sinteticos(1);return rejeita(()=>validarRegistros([p,p]));}],
    ['Média preserva zero',()=>media([0,null,4])===2],['Divisão por zero rejeitada',()=>rejeita(()=>velocidade(1,0))],
    ['Comparação incompatível bloqueada',()=>!analisar([{data:'2025-01-01',valor:1,origem:'a'},{data:'2025-02-01',valor:2,origem:'b'}]).comparavel],
    ['Percentual com zero inicial indisponível',()=>analisar([{data:'2025-01-01',valor:0,origem:'a'},{data:'2025-02-01',valor:2,origem:'a'}]).percentual===null],
    ['Percentual com base negativa indisponível',()=>{const r=analisar([{data:'2025-01-01',valor:-10,origem:'a'},{data:'2025-02-01',valor:-5,origem:'a'}]);return r.diferenca===5&&r.percentual===null;}],
    ['Espaços em branco tratados como ausência',()=>decimal('   ')===null],
    ['Restauração idempotente',()=>{const p=sinteticos(2);return simularRestauracao(p,p).novos.length===0;}],
    ['Restauração preserva conflito',()=>{const [p]=sinteticos(1);return simularRestauracao([p],[{...p,rev:2}]).conflitos.length===1;}],
    ['Tentativa interrompida excluída',()=>{const r=resumo(testeMuscular());return r.n===1&&r.pico===10;}],
    ['Comparação bilateral compatível',()=>{const a=testeMuscular(),b={...a,id:novoId(),lado:'esquerdo',tentativas:a.tentativas.map(t=>({...t,id:novoId()}))};return compararLados([a,b]).comparavel&&!compararLados([a,{...b,ajuste:'C'}]).comparavel;}],
    ['Conclusão de força inferior experimental e completa com dados mínimos',()=>{const b={avaliadoId:novoId(),modelo:'completa',data:'2025-01-01',estado:'concluida',resultados:{'sft-cadeira-30s-v1':12},testeIds:{'sft-cadeira-30s-v1':novoId()},muscular:[testeMuscular(),testeMuscular(true)]};return sessao(b).estado==='concluida'&&rejeita(()=>sessao({...b,muscular:[b.muscular[0]]}))&&rejeita(()=>sessao({...b,resultados:{}}));}],
    ['SFT: oito exceções históricas preservadas',()=>{const a=auditarNormas();return a.integridade&&a.encontrados.length===8;}],
    ['SFT: unidades não verificadas bloqueadas',()=>simular('sft-6min-v1',500,70,'masculina').classe===null],
    ['PDF: assinatura e paginação',()=>new TextDecoder().decode(gerarPdf(['Sintético'])).startsWith('%PDF-1.4')],
    ['Cofre autentica contexto',async()=>{const k=await derivar('senha-ficticia-123',novoSal()),e=await cifrar(k,{n:0},'teste');try{await abrir(k,e,'outro');return false;}catch{return (await abrir(k,e,'teste')).n===0&&!k.extractable;}}]
  );
  // Os modos compartilham as verificações rápidas; os adicionais cobrem os fluxos persistentes.
  testes.push(['Isolamento de séries e estados de avaliação',cenarios.longitudinal,'Evolução e estatística','SINTETICO'],
    ['Referência anterior por pessoa e data',novos.anterior,'Avaliações','SINTETICO'],
    ['Catálogo de referências e limites',novos.referencias,'Laboratório e contratos','SINTETICO'],
    ['Permissão negada e fallback sem pasta',cenarios.permissoes,'Arquivos e permissões','SIMULADO'],
    ['Contexto seguro e recursos PWA',cenarios.ambientePwa,'Dispositivo e PWA','AMBIENTAL'],
    ['Capacidade de armazenamento',cenarios.capacidade,'Armazenamento','AMBIENTAL'],
    ['Estimativa de heap JavaScript',cenarios.memoria,'Desempenho e memória','AMBIENTAL']);
  if(modo!=='rapido')testes.push(
    ['Integridade do cofre sintético nativo e reabertura',()=>cenarios.lote(100,cancelar),'Armazenamento','NATIVO'],
    ['Cadastro: homônimos, reservas e preferências',cenarios.cadastroPreferencias,'Avaliados e ajustes','NATIVO'],
    ['Recuperação: cancelamento antes do commit e senha incorreta',cenarios.recuperacao,'Recuperação e segurança','NATIVO'],
    ['Concorrência entre conexões e rollback atômico',cenarios.concorrencia,'Armazenamento','NATIVO'],
    ['Autosave: debounce, retomada e conclusão',cenarios.autosave,'Avaliações','NATIVO'],
    ['Histórico de equipamentos e recuperação por snapshot',cenarios.historico,'Equipamentos','NATIVO'],
    ['Integridade cifrada: adulteração, bloqueio e recuperação',cenarios.integridadeCifrada,'Segurança','NATIVO'],
    ['Estatística: revisão, período e indicadores',cenarios.estatistica,'Evolução e estatística','SINTETICO'],
    ['Mediana e amostragem visual de 50 mil',novos.grafico,'Evolução e estatística','SINTETICO'],
    ['Perfil profissional cifrado e cabeçalho HOM35',novos.perfil,'Relatórios','NATIVO'],
    ['Calibração declarada e edição histórica',novos.calibracao,'Equipamentos','NATIVO'],
    ['Cópia individual cifrada e conferência sem restauração',novos.privacidade,'Privacidade e backup','SINTETICO'],
    ['Seletor tardio cancelado sem reter pasta',novos.pastaTardia,'Arquivos e permissões','SIMULADO'],
    ['Backup cifrado: restauração, senha e truncamento',cenarios.backupCifrado,'Backup','SINTETICO'],
    ['Arquivos OPFS: backup, PDF, nomes e integridade',cenarios.arquivos,'Arquivos e permissões','NATIVO'],
    .../** @type {const} */(['completo','executivo','periodo']).map(m=>/** @type {[string,()=>boolean,string,string]} */(['PDF HOM35 '+m,()=>cenarios.pdf(m),'Relatórios','SINTETICO'])));
  if(modo==='auditoria')for(const n of [100,1000,10000,50000]){
    testes.push(['Identidade e esquema: '+n,()=>volume(n,cancelar),'Avaliados','SINTETICO']);
    testes.push(['IndexedDB nativo: '+n+' registros',()=>cenarios.lote(n,cancelar),'Desempenho e memória','NATIVO']);
  }
  // Novos IDs não deslocam a numeração dos diagnósticos históricos (inclusive externos).
  const legadoTotal=testes.length;
  for(const [id,nome,modulo,verificar,natureza] of [...regressoes.rapidos,...(modo==='rapido'?[]:regressoes.completos),...ux.rapidos,...(modo==='rapido'?[]:ux.completos)])testes.push([nome,verificar,modulo,natureza||'SINTETICO',id]);
  if(modo!=='rapido')testes.push(
    ['Entrada direta: chave local e reabertura',()=>sandbox(async(a,abrir)=>{const [p]=sinteticos(1);await a.restaurar([p]);const b=await abrir();return b.obter(p.id)?.id===p.id&&!b.chaveAtiva().extractable;},true),'Armazenamento','NATIVO','D-R21-01'],
    ['Migração autenticada de entrada legada',()=>sandbox(async(a)=>{const [p]=sinteticos(1);await a.restaurar([p]);a.bloquear();if(await a.abrirLocal()!=='senha-legada')return false;let recusada=false;try{await a.abrirLocal('senha-incorreta-sintetica');}catch{recusada=true;}if(!recusada)return false;await a.abrirLocal(SENHA);a.bloquear();await a.abrirLocal();return a.obter(p.id)?.id===p.id&&(await a.verificarIntegridade()).estado==='PASS';}),'Armazenamento','NATIVO','D-R21-02']);
  for(const [id,nome,modulo,verificar,natureza] of [...consolidacao.rapidos,...(modo==='rapido'?[]:consolidacao.completos)])testes.push([nome,verificar,modulo,natureza||'SINTETICO',id]);
  for(const [id,nome,modulo,verificar,natureza] of [...r45.rapidos,...(modo==='rapido'?[]:r45.completos),...r60.rapidos,...(modo==='rapido'?[]:r60.completos),...r75.rapidos,...(modo==='rapido'?[]:r75.completos),...r91.rapidos,...r94.rapidos])testes.push([nome,verificar,modulo,natureza||'SINTETICO',id]);
  /** @type {ResultadoDiagnostico[]} */ const resultados=[];
  for(const [nome,verificar,modulo,natureza,id] of testes){
    /** @type {ResultadoDiagnostico} */ const r={id:id||'D'+String(resultados.length+1).padStart(3,'0'),nome,modulo:modulo||moduloBase(nome),objetivo:'Verificar '+nome.toLowerCase()+'.',natureza:natureza||'SINTETICO',estado:'NAO_EXECUTADO',ms:0};
    const t=performance.now();
    if(!cancelar()){
      try{
        const valor=await verificar();
        if(valor!==null&&typeof valor==='object')Object.assign(r,valor);
        else r.estado=valor===null?'NAO_EXECUTADO':valor?'PASS':'FAIL';
      }catch(e){
        const codigo=e&&typeof e==='object'&&'codigo' in e?e.codigo:null;
        const tipo=e&&typeof e==='object'&&'name' in e?e.name:null;
        r.estado=codigo==='CANCELADO'?'NAO_EXECUTADO':['QUOTA','ARMAZENAMENTO'].includes(String(codigo))||['SecurityError','QuotaExceededError','NotAllowedError'].includes(String(tipo))?'BLOQUEADO':'FAIL';
        r.detalhe=r.estado==='BLOQUEADO'?'Ambiente recusou a operação isolada.':r.estado==='FAIL'?'Verificação não concluída ou divergência detectada.':'Cancelado antes do commit.';
        if(r.estado==='FAIL')r.erro=r.detalhe;
      }
      if(r.estado==='FAIL'&&!r.erro)r.erro='Critério de verificação não atendido.';
      r.ms=Math.round(performance.now()-t);
      r.evidencia=r.detalhe||(r.estado==='PASS'?'Verificação concluída em ambiente isolado sem divergências.':r.estado);
      if(r.natureza==='AMBIENTAL'||r.natureza==='SIMULADO')r.limitacoes='Resultado restrito ao ambiente simulado ou estimado do navegador.';
    }
    if(!r.evidencia)r.evidencia='Não executado por cancelamento.';
    resultados.push(r);progresso(r,resultados.length,testes.length);if(!cancelar())await ceder();
  }
  let externo=legadoTotal;
  for(const [nome,detalhe] of [
    ['Validação científica independente','Normas e protocolos exigem validação profissional independente.'],
    ['Validação da balança de suspensão','Exige calibração e validação física do método.'],
    ['Seletor de pasta do sistema e autorização real','OPFS não equivale a selecionar uma pasta externa no aparelho.'],
    ['Quota física e memória total do aparelho','Medições do navegador não substituem ensaio de espaço esgotado e perfil de memória no dispositivo.'],
    ['Instalação e funcionamento em aparelho real','Exige Windows e Android físicos, inclusive reabertura offline.'],
    ['Direitos de distribuição, privacidade e finalidade comercial','Exige assessoria independente, política e autorização quando aplicável.'],
    ['Auditoria independente de segurança e acessibilidade','Verificações automatizadas não substituem revisão independente e testes manuais.']]){
    resultados.push({id:'D'+String(++externo).padStart(3,'0'),nome,objetivo:'Validar requisito externo: '+nome.toLowerCase()+'.',estado:'BLOQUEADO',ms:0,modulo:'Homologação externa',natureza:'EXTERNO',detalhe,evidencia:'Validação externa pendente.',limitacoes:detalhe});
  }
  return resultados;
}
/** Identifica o módulo dos testes de contrato originais. @param {string} nome */
function moduloBase(nome){
  if(/UUID|Homônimos|Idade/.test(nome))return 'Avaliados';
  if(/Cooper|SFT|funcional|Tempo/.test(nome))return 'Avaliação funcional';
  if(/Preensão|Balança|bilateral|Tentativa|força inferior/.test(nome))return 'Avaliação muscular';
  if(/Restauração/.test(nome))return 'Backup';
  if(/PDF/.test(nome))return 'Relatórios';
  if(/Cofre/.test(nome))return 'Segurança';
  return 'Laboratório e contratos';
}
/** Contabiliza estados explicitamente, sem transformar bloqueio em aprovação.
 * @param {{estado:string}[]} itens */
function contar(itens){
  const r={PASS:0,FAIL:0,WARN:0,BLOQUEADO:0,NAO_EXECUTADO:0};
  for(const item of itens){if(Object.hasOwn(r,item.estado))r[/** @type {keyof typeof r} */(item.estado)]++;}
  return r;
}
/** Agrupa contagens por módulo sem incluir dados pessoais. @param {ResultadoDiagnostico[]} itens */
function porModulo(itens){return Object.fromEntries([...new Set(itens.map(r=>r.modulo||'Outros'))].map(m=>[m,contar(itens.filter(r=>(r.modulo||'Outros')===m))]));}
/** Agrupa resultados por natureza da evidência para não confundir simulação e ensaio nativo. @param {ResultadoDiagnostico[]} itens */
function porNatureza(itens){return Object.fromEntries([...new Set(itens.map(r=>r.natureza||'Outros'))].map(n=>[n,contar(itens.filter(r=>(r.natureza||'Outros')===n))]));}
/** Cria o relatório integral sem depender do DOM nem ler registros do cofre.
 * @param {'rapido'|'completo'|'auditoria'} modo @param {string} inicio @param {boolean} cancelado @param {ResultadoDiagnostico[]} itens */
function relatorioDiagnostico(modo,inicio,cancelado,itens){
  return {esquema:2,versao:VERSAO,revisao:REVISAO,modo,data:new Date().toISOString(),inicio,cancelado,sandbox:'dados sintéticos',contagem:contar(itens),porModulo:porModulo(itens),porNatureza:porNatureza(itens),resultados:itens};
}
module.exports={executar,sinteticos,contar,porModulo,porNatureza,relatorioDiagnostico};
