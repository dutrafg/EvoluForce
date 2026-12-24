// @ts-check
'use strict';
const {novoId}=require('../nucleo/contratos.cjs');
const {compromisso,meta,recorrencia,situacao,progresso}=require('../planejamento/contrato.cjs');
const {validarEventos}=require('../nucleo/eventos.cjs');
const {sinteticos}=require('./dados.cjs');
const {validarRegistros}=require('../armazenamento/repositorio.cjs');
const {dadosDoAvaliado}=require('../privacidade/exportacao.cjs');
const {sandbox}=require('./sandbox.cjs');
const backup=require('../backup/arquivo.cjs');
const {sessao}=require('../sessoes/contrato.cjs');
const {equipamento}=require('../equipamentos/contrato.cjs');
const {PROTOCOLO,eh101,suspensao,disponibilidade,tipoCompativel,testePreensao,MANUAL_PRE,MANUAL_INF,leituraProtocolo}=require('../muscular/preensao.cjs');
/** Cria fixture inteiramente fictícia para os contratos. */
function amostra(){const [p,q]=sinteticos(2),c={id:novoId(),tipo:'compromisso',rev:1,excluido:false,dados:compromisso({avaliadoId:p.id,data:'2024-02-29',hora:'09:00',titulo:'Fictício'})},m={id:novoId(),tipo:'meta',rev:1,excluido:false,dados:meta({avaliadoId:p.id,indicador:'sft-cadeira-30s-v1',alvo:10,sentido:'maior',arquivada:false})};return {p,q,c,m};}
/** @param {()=>unknown} fn */
function rejeita(fn){try{fn();return false;}catch{return true;}}
const rapidos=/** @type {[string,string,string,()=>boolean,string?][]} */([
 ['D-R75-01','Recorrência civil e ano bissexto','Agenda',()=>recorrencia(amostra().c.dados,30,3).map(c=>c.data).join(',')==='2024-02-29,2024-03-30,2024-04-29'],
 ['D-R75-02','Intervalo, total e horário inválidos recusados','Agenda',()=>{const c=amostra().c.dados;return rejeita(()=>recorrencia(c,0,2))&&rejeita(()=>recorrencia(c,30,13))&&rejeita(()=>compromisso({...c,hora:'25:00'}));}],
 ['D-R75-03','Agenda atrasada não modifica sessão','Agenda',()=>situacao(amostra().c.dados,'2024-03-01')==='atrasada'],
 ['D-R75-04','Metas incompatíveis não classificadas','Metas',()=>progresso(amostra().m.dados,[{data:'2024-01-01',valor:12,origem:'a'},{data:'2024-01-02',valor:8,origem:'b'}]).valor===null],
 ['D-R75-05','Meta de comparação inequívoca, zero preservado','Metas',()=>{const m=amostra().m.dados;return progresso(m,[{data:'2024-01-01',valor:12,origem:'a'}]).estado==='atingida'&&progresso(m,[{data:'2024-01-01',valor:0,origem:'a'}]).valor===0&&progresso(m,[{data:'2024-01-01',valor:8,origem:'a'},{data:'2024-01-01',valor:12,origem:'a'}]).valor===null;}],
 ['D-R75-06','Planejamento órfão e campos extras bloqueados','Armazenamento',()=>{const {p,c,m}=amostra();return rejeita(()=>validarRegistros([c]))&&rejeita(()=>validarRegistros([p,{...m,dados:{...m.dados,extra:'x'}}]));}],
 ['D-R75-07','Cópia individual inclui somente planejamento do UUID','Privacidade e backup',()=>{const {p,q,c,m}=amostra(),outro={...c,id:novoId(),dados:{...c.dados,avaliadoId:q.id}},r=dadosDoAvaliado([p,q,c,m,outro],p.id);return r.length===3&&!r.some(x=>x.id===q.id||x.id===outro.id);}],
 ['D-R75-12','EH101: aliases explícitos e modelo divergente recusado','Equipamentos',()=>eh101({tipo:'dinamometro',modelo:'Camry EH-101'})&&eh101({tipo:'dinamometro',modelo:'',nome:'Camry EH101'})&&!eh101({tipo:'dinamometro',modelo:'EH102',nome:'Camry EH101'})],
 ['D-R75-13','Balança sem modelo sinalizada ao usuário','Equipamentos',()=>!suspensao({tipo:'suspensao',modelo:''})&&disponibilidade({tipo:'suspensao',modelo:''}).includes('força inferior manual')&&suspensao({tipo:'suspensao',modelo:'SINTÉTICO'})],
 ['D-R79-01','Fitmetria e outros dinamômetros disponíveis para registro manual','Equipamentos',()=>{const eq={tipo:'dinamometro',nome:'Fictício Fitmetria',modelo:'Fitmetria',edicao:'A',rev:1};return tipoCompativel(eq,false)&&!eh101(eq)&&!tipoCompativel(eq,true)&&testePreensao({id:novoId(),tipo:'preensao',protocolo:MANUAL_PRE,unidade:'kg',lado:'direito',dominancia:'nao-informada',equipamentoId:novoId(),equipamento:eq,tentativas:[]}).equipamento?.modelo==='Fitmetria';}],
 ['D-R79-02','Registro manual sem instrumento: identidade nula, zero e decimal','Avaliação muscular',()=>{const t=testePreensao({id:novoId(),tipo:'suspensao',protocolo:MANUAL_INF,unidade:'kg',lado:'direito',dominancia:'nao-informada',equipamentoId:null,equipamento:null,perfil200:false,tentativas:[{id:novoId(),valor:0,interrompida:false}]});const ausente=testePreensao({...t,id:novoId(),naoRealizado:true,tentativas:[]}),d=sessao({avaliadoId:novoId(),data:'2024-02-29',modelo:'muscular',estado:'concluida',muscular:[t,ausente]});return t.equipamentoId===null&&t.equipamento===null&&t.tentativas[0].valor===0&&d.muscular?.[1].naoRealizado===true&&rejeita(()=>sessao({...d,muscular:[ausente]}))&&leituraProtocolo('100,5',MANUAL_PRE)===100.5&&rejeita(()=>leituraProtocolo(-1,MANUAL_INF));}],
 ['D-R82-01','CSV tabular escapa fórmulas e preserva números negativos','Relatórios',()=>{const {p}=amostra(),f='sft-alcance-sentado-v1',s=sessao({avaliadoId:p.id,data:'2024-02-29',modelo:'funcional',estado:'concluida',resultados:{[f]:-5},testeIds:{[f]:novoId()}});const c=require('../relatorios/pdf.cjs').csvSessao({id:p.id,dados:{nome:'=1+1'}},{id:novoId(),dados:s});return c.includes('Valor')&&c.includes("'=1+1")&&c.includes(';-5;');}],
 ['D-R75-08','Log técnico remove texto e campos pessoais','Segurança',()=>{const r=validarEventos([{codigo:'ERRO_INTERFACE',data:'2025-01-01T00:00:00.000Z',nome:'fictício'},{codigo:'nome pessoal',data:'2025-01-01T00:00:00.000Z'}]);return r.length===1&&Object.keys(r[0]).length===2;}]
]);
const completos=/** @type {[string,string,string,()=>boolean|Promise<any>,string?][]} */([
 ['D-R80-01','Troca de equipamento em rascunho, arquivamento e retomada segura','Avaliação muscular',()=>sandbox(async(r,abrir)=>{
   const {p}=amostra(),eqId=novoId(),sid=novoId(),tid=novoId(),aid=novoId(),eq=equipamento({tipo:'dinamometro',nome:'Fictício',modelo:'EH101',edicao:'A'});
   await r.salvar([{...p,rev:0},{id:eqId,tipo:'equipamento',rev:0,dados:eq}]);
   const t={id:tid,tipo:'preensao',lado:'direito',dominancia:'direita',protocolo:PROTOCOLO,unidade:'kg',equipamentoId:eqId,equipamento:{...eq,rev:1},ajuste:'A',posicao:'Sentada',tentativas:[{id:aid,valor:30,interrompida:false}]};
   const d=sessao({avaliadoId:p.id,data:'2024-02-29',modelo:'muscular',estado:'rascunho',muscular:[t]});
   await r.salvar([{id:sid,tipo:'sessao',rev:0,dados:d}]);
   const manual=sessao({...d,muscular:[{...t,protocolo:MANUAL_PRE,equipamentoId:null,equipamento:null,ajuste:''}]});
   await r.salvar([{...r.obter(sid),dados:manual}]);await r.salvar([{...r.obter(p.id),dados:{...p.dados,arquivado:true}}]);
   const b=await abrir();try{await b.salvar([{...b.obter(sid),dados:sessao({...manual,estado:'concluida'})}]);return false;}catch{}
   await b.salvar([{...b.obter(p.id),dados:{...p.dados,arquivado:false}}]);await b.salvar([{...b.obter(sid),dados:sessao({...manual,estado:'concluida'})}]);
   const c=b.obter(sid).dados;return c.estado==='concluida'&&c.muscular[0].equipamentoId===null&&c.muscular[0].tentativas[0].id===aid;
 },true),'NATIVO'],
 ['D-R84-01','Atualização autenticada mantém revisão de edição concorrente','Armazenamento',()=>sandbox(async(r,abrir)=>{const {p}=amostra();await r.salvar([{...p,rev:0}]);const b=await abrir(),antigo=b.obter(p.id);await r.salvar([{...r.obter(p.id),dados:{...p.dados,nome:'Alterado'}}]);await b.atualizarLeitura();try{await b.salvar([{...antigo,dados:{...antigo.dados,nome:'Conflitante'}}]);return false;}catch{return b.obter(p.id).dados.nome==='Alterado';}},true),'NATIVO'],
 ['D-R75-09','Persistência nativa de cadastro, avaliação funcional, instrumento, preferências, agenda e meta após reabertura','Armazenamento',()=>sandbox(async(r,abrir)=>{
   const {p,c,m}=amostra(),s={id:novoId(),tipo:'sessao',rev:0,dados:sessao({avaliadoId:p.id,data:'2024-02-29',modelo:'funcional',estado:'concluida',resultados:{'sft-cadeira-30s-v1':0},testeIds:{'sft-cadeira-30s-v1':novoId()}})},eq={id:novoId(),tipo:'equipamento',rev:0,dados:equipamento({tipo:'cronometro',nome:'Fictício',edicao:'A'})},pref={id:novoId(),tipo:'preferencias',rev:0,dados:{profissional:'Fictício'}};
   await r.salvar([p,c,m].map(x=>({...x,rev:0})).concat([]));await r.salvar([s,eq,pref]);
   const b=await abrir();return b.exportar().length===6&&JSON.stringify(b.exportar().sort((a,b)=>a.id.localeCompare(b.id)))===JSON.stringify(r.exportar().sort((a,b)=>a.id.localeCompare(b.id)))&&(await b.verificarIntegridade()).estado==='PASS';
 },true),'NATIVO'],
 ['D-R75-10','Recorrência e vínculo: rollback e identidade invariável','Armazenamento',()=>sandbox(async r=>{const {p,q,c}=amostra();await r.salvar([p,q,c].map(x=>({...x,rev:0})));const antes=JSON.stringify(r.exportar());try{await r.salvar([{...c,dados:{...c.dados,avaliadoId:q.id}}]);return false;}catch{}try{await r.salvar([{...c,id:novoId(),rev:0},{...c,id:novoId(),rev:0,dados:{...c.dados,avaliadoId:novoId()}}]);return false;}catch{return JSON.stringify(r.exportar())===antes;}},true),'NATIVO'],
 ['D-R75-11','Backup cifrado com novos registros e restauração nativa','Backup',()=>sandbox(async r=>{const {p,c,m}=amostra(),dados=[p,c,m],arquivo=await backup.exportar(dados,'senha-ficticia-123');const restaurado=await backup.importar(arquivo,'senha-ficticia-123');await r.restaurar(restaurado);return r.listar('compromisso').length===1&&r.listar('meta').length===1&&(await r.verificarIntegridade()).estado==='PASS';},true),'NATIVO']
]);
module.exports={rapidos,completos};
