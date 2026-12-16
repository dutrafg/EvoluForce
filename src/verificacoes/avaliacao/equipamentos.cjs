// @ts-check
'use strict';
const {criarCadastro}=require('../../avaliados/cadastro.cjs');
const {validarCadastro,unirCadastros}=require('../../avaliados/estado.cjs');
const {normalizarEquipamento,situacao,validarEquipamentos,referencias}=require('../../equipamentos/contrato.cjs');
const {PROTOCOLOS}=require('../../equipamentos/protocolos.cjs');
const HOJE='2026-12-15';
/** @returns {import('../../equipamentos/contrato.cjs').Entrada} */
function modelo(){return {tipo:'bioimpedancia',nome:'Balança fictícia',modelo:'Modelo ensaio',serie:'',unidade:'kg',capacidade:150,resolucao:0.1,verificacao:'2026-01-01',validade:'2026-12-31',evidencia:'Referência fictícia',manual:'Manual fictício',pico:'desconhecido',ancoragem:'',arquivado:false};}
function base(){let n=1;const crypto=/** @type {Crypto} */(/** @type {unknown} */({randomUUID:()=>`12345678-1234-4123-8123-${String(n++).padStart(12,'0')}`}));const c=criarCadastro(crypto,()=>HOJE);const aluno=c.incluir({nome:'Ensaio',nascimento:'2000-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''});const eq=c.salvarEquipamento(modelo());const a={metodo:'bia',data:HOJE,equipamento:'eq:'+eq.id,protocolo:'manual-v1',idade:null,medidas:{peso:80},observacao:''};return {c,aluno,eq,a};}
/** @param {()=>unknown} fn @param {string} erro */
function recusa(fn,erro){try{fn();return false;}catch(e){return e instanceof Error&&e.message===erro;}}
/** @type {[string,string,()=>boolean][]} */
const casos=[
  ['EQ01','Contrato documental completo',()=>!!normalizarEquipamento(modelo(),HOJE)],
  ['EQ02','Unidade incompatível recusada',()=>!normalizarEquipamento({...modelo(),unidade:'N'},HOJE)],
  ['EQ03','Capacidade desconhecida não vira zero',()=>normalizarEquipamento({...modelo(),capacidade:''},HOJE)?.capacidade===null],
  ['EQ04','Resolução maior que capacidade recusada',()=>!normalizarEquipamento({...modelo(),resolucao:151},HOJE)],
  ['EQ05','Validade anterior à verificação recusada',()=>!normalizarEquipamento({...modelo(),validade:'2025-01-01'},HOJE)],
  ['EQ06','Verificação futura recusada',()=>!normalizarEquipamento({...modelo(),verificacao:'2026-12-16'},HOJE)],
  ['EQ07','Documento ausente impede verificação declarada',()=>!normalizarEquipamento({...modelo(),evidencia:''},HOJE)],
  ['EQ08','Campo extra recusado',()=>!normalizarEquipamento({...modelo(),liberado:true},HOJE)],
  ['EQ09','Suspensão continua bloqueada mesmo com documentação',()=>{const {c}=base();const e=c.salvarEquipamento({...modelo(),tipo:'suspensao',unidade:'kgf',pico:'sim',ancoragem:'Ensaio'});return situacao(e,HOJE).startsWith('Bloqueado');}],
  ['EQ10','kg indicado não é força confirmada',()=>{const {c}=base();const e=c.salvarEquipamento({...modelo(),tipo:'preensao',unidade:'kg indicado'});return situacao(e,HOJE)==='Unidade de força não confirmada';}],
  ['EQ11','Validade documental expirada',()=>{const {eq}=base();return situacao(eq,'2027-01-01')==='Verificação fora da validade';}],
  ['EQ12','Revisão possui UUID próprio e conserva original',()=>{const {c,eq}=base();const e=c.salvarEquipamento({...modelo(),nome:'Nova edição'},eq.id);return e.id!==eq.id&&c.listarEquipamentos().length===1&&c.listarEquipamentos(true)[0].nome===eq.nome;}],
  ['EQ13','Ramificação de edição recusada',()=>{const {c,eq}=base();c.salvarEquipamento(modelo(),eq.id);return recusa(()=>c.salvarEquipamento(modelo(),eq.id),'REVISAO_EQUIPAMENTO');}],
  ['EQ14','Tipo de equipamento imutável na revisão',()=>{const {c,eq}=base();return recusa(()=>c.salvarEquipamento({...modelo(),tipo:'fita',unidade:'cm'},eq.id),'REVISAO_EQUIPAMENTO');}],
  ['EQ15','Vínculo físico por edição persistente',()=>{const {c,aluno,eq,a}=base();const r=c.registrarAvaliacao(aluno.id,1,a);c.salvarEquipamento({...modelo(),arquivado:true},eq.id);return validarCadastro(c.snapshot(),HOJE).avaliacoes[0].equipamento===r.equipamento;}],
  ['EQ16','Edição arquivada ou superada não recebe novas avaliações',()=>{const {c,aluno,eq,a}=base();c.salvarEquipamento({...modelo(),arquivado:true},eq.id);return recusa(()=>c.registrarAvaliacao(aluno.id,1,a),'REFERENCIA_EQUIPAMENTO');}],
  ['EQ17','Capacidade insuficiente bloqueia registro',()=>{const {c,aluno,a}=base();return recusa(()=>c.registrarAvaliacao(aluno.id,1,{...a,medidas:{peso:151}}),'CAPACIDADE_EQUIPAMENTO');}],
  ['EQ18','Referência órfã bloqueada',()=>{const {c,aluno,a}=base();return recusa(()=>c.registrarAvaliacao(aluno.id,1,{...a,equipamento:'eq:'+aluno.id}),'REFERENCIA_EQUIPAMENTO');}],
  ['EQ19','Referência malformada não é texto livre',()=>recusa(()=>referencias('eq:abc'),'REFERENCIA_EQUIPAMENTO')],
  ['EQ20','Protocolo de suspensão não liberado e catálogo congelado',()=>Object.isFrozen(PROTOCOLOS)&&PROTOCOLOS.every(Object.isFrozen)&&PROTOCOLOS.find(p=>p.id==='forca-suspensao-v1')?.estado==='bloqueado'],
  ['EQ21','Backup com edição divergente recusado',()=>{const {c}=base();const s=c.snapshot();s.equipamentos[0].nome='Outra identidade';return recusa(()=>unirCadastros(c.snapshot(),s,HOJE),'CONFLITO_EQUIPAMENTO');}],
  ['EQ22','Migração de formato 2 preserva histórico livre',()=>{const {c,aluno,a}=base();c.registrarAvaliacao(aluno.id,1,{...a,equipamento:'Legado'});const {equipamentos,...s}=c.snapshot();const r=validarCadastro({...s,formato:2},HOJE);return r.formato===3&&!r.equipamentos.length&&r.avaliacoes[0].equipamento==='Legado';}],
  ['EQ23','Referências repetidas recusadas',()=>{const {eq}=base();return recusa(()=>referencias('eq:'+eq.id+','+eq.id),'REFERENCIA_EQUIPAMENTO');}],
  ['EQ24','Getter de equipamento não executado',()=>{let executado=false;const e={...modelo(),get nome(){executado=true;return 'X';}};return !normalizarEquipamento(e,HOJE)&&!executado;}],
  ['EQ25','ID de equipamento não pode colidir com aluno',()=>{const {c,aluno}=base();const s=c.snapshot();s.equipamentos[0].id=aluno.id;return recusa(()=>validarCadastro(s,HOJE),'COLISAO_ID');}],
  ['EQ26','Coleção não aceita ID repetido',()=>{const {eq}=base();return recusa(()=>validarEquipamentos([eq,eq],HOJE),'EQUIPAMENTO_INVALIDO');}],
  ['EQ27','Antropometria exige cada instrumento primário',()=>{const {c,aluno,eq,a}=base();const f=c.salvarEquipamento({...modelo(),tipo:'fita',unidade:'cm'}),d=c.salvarEquipamento({...modelo(),tipo:'adipometro',unidade:'mm',capacidade:80});const m={...a,metodo:'antropometria',medidas:{peso:80,cintura:90,coxa:20},equipamento:'eq:'+eq.id+','+f.id+','+d.id};return !!c.registrarAvaliacao(aluno.id,1,m)&&recusa(()=>c.registrarAvaliacao(aluno.id,1,{...m,equipamento:'eq:'+f.id}),'EQUIPAMENTO_INCOMPATIVEL');}],
  ['EQ28','Backup antigo não reativa equipamento arquivado',()=>{const {c,eq}=base();const antigo=c.snapshot();c.salvarEquipamento({...modelo(),arquivado:true},eq.id);const s=unirCadastros(c.snapshot(),antigo,HOJE);return criarCadastro(/** @type {Crypto} */({}),()=>HOJE,s).listarEquipamentos()[0].arquivado;}],
];
module.exports={casos,modelo};
