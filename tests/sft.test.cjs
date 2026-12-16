'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {webcrypto,randomUUID}=require('node:crypto');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const {montarCompleto}=require('../src/relatorios/sessao-completa.cjs');
const {classificar}=require('../src/funcional/sft-normas.cjs');
const {SFT_ATUAIS}=require('../src/funcional/contrato.cjs');
for(const [id,nome,fn] of require('../src/verificacoes/sft.cjs'))test(id+' '+nome,()=>assert.equal(fn(),true));
test('Todas as 84 colunas (6 testes × 2 sexos × 7 idades) classificam ao menos um valor em cada categoria',()=>{
 for(const p of SFT_ATUAIS)for(const sexo of ['masculino','feminino'])for(let idade=60;idade<=90;idade+=5){
  const classes=new Set();const a=p==='sft-caminhada-v1'?0:p==='sft-agilidade-v1'?1:p.includes('alcance')||p.includes('costas')?-200:0;
  const b=p==='sft-caminhada-v1'?1000:p==='sft-agilidade-v1'?200:p.includes('alcance')||p.includes('costas')?200:50;
  for(let i=a;i<=b;i++){const v=p==='sft-agilidade-v1'||p.includes('alcance')||p.includes('costas')?i/10:i;const r=classificar(p,v,idade,sexo);if(r.classe)classes.add(r.classe);}
  assert.equal(classes.size,5,`${p} ${sexo} ${idade}`);
 }
});
test('Cadastro, sessão, restauração e PDF mantêm idade e sexo da data da avaliação mesmo após editar perfil',()=>{
 const hoje=()=> '2026-12-15';const c=criarCadastro(webcrypto,hoje);
 const perfil={nome:'Pessoa fictícia',nascimento:'1961-12-16',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:'',sexoSft:'feminino'};
 const a=c.incluir(perfil);const t={id:randomUUID(),protocolo:'sft-cadeira-v1',modo:'sintetico',lado:'',condicoes:'',auxilio:'',equipamentoId:'',tentativas:[{id:randomUUID(),distancia:'',tempo:'30',repeticoes:'13',observacoes:'',interrupcao:'',fadiga:''}]};
 const s=c.salvarSessao(a.id,a.revisao,hoje(),{fluxo:'funcional-v3',etapas:'000000100000'},'concluida',null,[],[t]);
 assert.equal(s.campos.idade,'64');assert.equal(s.campos.sexoSft,'feminino');assert.equal(s.campos.sftNorma,'pdf-v1');
 c.editar(a.id,a.revisao,{...perfil,sexoSft:'masculino'});
 const rec=criarCadastro(webcrypto,hoje,c.snapshot()),aluno=rec.listar()[0],sessao=rec.listarSessoes(a.id)[0];
 const texto=montarCompleto(sessao,aluno).secoes.flatMap(s=>s.linhas).join('\n');assert.match(texto,/Classificação: Fraco/);assert.match(texto,/Sexo de referência: feminino/);assert.match(texto,/IAFG: não calculado/);
});
