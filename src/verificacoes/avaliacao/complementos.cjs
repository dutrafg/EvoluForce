// @ts-check
'use strict';
const {normalizar,calcular,estimarJP7,DOBRAS7,DOBRAS,CIRC}=require('../../fisica/contrato.cjs');
const {criarCadastro}=require('../../avaliados/cadastro.cjs');
const {validarCadastro,unirCadastros}=require('../../avaliados/estado.cjs');
const hoje='2026-12-15';
const base={metodo:'antropometria',data:hoje,equipamento:'Modelo de ensaio',protocolo:'manual-v1',idade:null,observacao:''};
const sete=()=>Object.fromEntries(DOBRAS7.map(k=>[k,20]));
const nove=()=>({...sete(),biceps:10,panturrilha:10});
const bia={...base,metodo:'bia',medidas:{peso:80,gordura:25,muscularPct:35,idadeMetabolica:32,tmbInformada:1700,indiceVisceral:8},escalaVisceral:'Índice 1 a 30 — manual fictício'};
/** @param {unknown} e */
function resultado(e){const n=normalizar(e,hoje);if(!n)throw Error('INVALIDO');return calcular(n);}
/** @param {()=>unknown} f */
function recusa(f){try{f();return false;}catch{return true;}}
function cadastro(){let n=1;return criarCadastro(/** @type {Crypto} */(/** @type {unknown} */({randomUUID:()=>`12345678-1234-4123-8123-${String(n++).padStart(12,'0')}`})),()=>hoje);}
const perfil={nome:'Pessoa fictícia',nascimento:'1996-01-01',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
/** Casos de regressão dos campos complementares e estimativas JP7. @type {[string,string,()=>boolean][]} */
const casos=[
  ['CIT01','Quatro indicadores BIA e escala preservados',()=>{const r=normalizar(bia,hoje);return r?.medidas.muscularPct===35&&r.medidas.idadeMetabolica===32&&r.medidas.tmbInformada===1700&&r.medidas.indiceVisceral===8&&r.escalaVisceral===bia.escalaVisceral;}],
  ['CIT02','Músculo percentual não altera massas derivadas',()=>{const r=resultado(bia);return r.massaGorda===20&&r.massaLivre===60;}],
  ['CIT03','Índice visceral exige escala não percentual',()=>!normalizar({...bia,escalaVisceral:''},hoje)&&!normalizar({...bia,escalaVisceral:'%'},hoje)],
  ['CIT04','Escala sem índice é recusada',()=>!normalizar({...bia,medidas:{peso:80}},hoje)],
  ['CIT05','Percentual muscular fora dos limites recusado',()=>!normalizar({...bia,medidas:{...bia.medidas,muscularPct:101}},hoje)],
  ['CIT06','TMB e idade negativas recusadas',()=>!normalizar({...bia,medidas:{...bia.medidas,tmbInformada:-1}},hoje)&&!normalizar({...bia,medidas:{...bia.medidas,idadeMetabolica:-1}},hoje)],
  ['CIT07','BIA antiga mantém estrutura sem campos inventados',()=>{const r=normalizar({...base,metodo:'bia',medidas:{peso:80}},hoje);return !!r&&!Object.hasOwn(r,'escalaVisceral')&&Object.keys(r.medidas).join()==='peso';}],
  ['CIT08','Dois conjuntos distintos de dobras',()=>DOBRAS7.length===7&&DOBRAS.length===9&&resultado({...base,medidas:nove()}).soma7===140&&resultado({...base,medidas:nove()}).soma9===160],
  ['CIT09','Ausências não completam somas',()=>{const r=resultado({...base,medidas:sete()});return r.soma7===140&&r.soma9===null&&r.distribuicao9===null;}],
  ['CIT10','Soma de 15 perímetros exige conjunto fixo',()=>{const m=Object.fromEntries(CIRC.map(k=>[k,30]));return CIRC.length===15&&resultado({...base,medidas:m}).soma15Perimetros===450&&resultado({...base,medidas:{ombros:100}}).soma15Perimetros===null;}],
  ['CIT11','JP7 masculino: referência aritmética',()=>Math.abs((estimarJP7('jp7-m-v1',30,sete())??-1)-19.981208347322024)<1e-9],
  ['CIT12','JP7 feminino: referência aritmética',()=>Math.abs((estimarJP7('jp7-f-v1',30,sete())??-1)-26.709514024023406)<1e-9],
  ['CIT13','Dobras extras não influenciam JP7',()=>estimarJP7('jp7-m-v1',30,nove())===estimarJP7('jp7-m-v1',30,sete())],
  ['CIT14','JP7 recusa ponto ausente e idade fora da amostra',()=>estimarJP7('jp7-m-v1',30,{coxa:20})===null&&estimarJP7('jp7-f-v1',56,sete())===null&&estimarJP7('jp7-m-v1',62,sete())===null&&estimarJP7('jp7-m-v1',17,sete())===null],
  ['CIT15','JP7 não extrapola trecho não monotônico',()=>estimarJP7('jp7-m-v1',30,Object.fromEntries(DOBRAS7.map(k=>[k,80])))===null],
  ['CIT16','JP7 aceita seleção e calcula massas do método',()=>{const r=resultado({...base,protocolo:'jp7-m-v1',idade:30,medidas:{...sete(),peso:80}});return r.gordura!==null&&Math.abs((r.massaGorda??0)+(r.massaLivre??0)-80)<1e-9;}],
  ['CIT17','Proporções regionais correspondem às espessuras',()=>{const r=resultado({...base,medidas:nove()}).distribuicao9;return r?.mmss===18.75&&r.mmii===18.75&&r.tronco===62.5;}],
  ['CIT18','Indicadores proprietários não entram na antropometria',()=>!normalizar({...base,medidas:{muscularPct:35}},hoje)],
  ['CIT19','Cadastro e restauração preservam novos campos e UUID',()=>{const c=cadastro(),p=c.incluir(perfil),r=c.registrarAvaliacao(p.id,1,bia),s=c.snapshot();const v=unirCadastros(s,validarCadastro(s,hoje),hoje);return v.avaliacoes.length===1&&v.avaliacoes[0].id===r.id&&v.avaliacoes[0].escalaVisceral===bia.escalaVisceral;}],
  ['CIT20','Anulação preserva escala e impede adulteração',()=>{const c=cadastro(),p=c.incluir(perfil),r=c.registrarAvaliacao(p.id,1,bia);c.revisarAvaliacao(p.id,1,r.id,'anulacao','Ensaio fictício');const s=c.snapshot();if(s.avaliacoes[1].escalaVisceral!==bia.escalaVisceral)return false;s.avaliacoes[1].escalaVisceral='Outra escala';return recusa(()=>validarCadastro(s,hoje));}],
];
module.exports=casos;
