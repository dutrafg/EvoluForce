'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {randomUUID,webcrypto}=require('node:crypto');
const {perfilSft}=require('../src/funcional/sft-perfil.cjs');
const {SFT_ATUAIS}=require('../src/funcional/contrato.cjs');
const {montarCompleto}=require('../src/relatorios/sessao-completa.cjs');
const {gerar}=require('../src/relatorios/pdf.cjs');
const {padrao}=require('../src/relatorios/preferencias.cjs');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
function teste(protocolo='sft-cadeira-v1',repeticoes='14') {return {id:randomUUID(),protocolo,modo:'sintetico',lado:'',condicoes:'',auxilio:'',equipamentoId:'',tentativas:[{id:randomUUID(),distancia:'',tempo:'30',repeticoes,observacoes:'',interrupcao:'',fadiga:''}]};}
test('Perfil SFT respeita ordem, ausências e pontos máximos',()=>{
 const r=perfilSft([teste()],70,'feminino');
 assert.deepEqual(r.linhas.map(x=>x.protocolo),[...SFT_ATUAIS]);assert.equal(r.classificados,1);assert.equal(r.total,null);assert.equal(r.linhas[0].percentual,60);assert.equal(r.linhas[1].percentual,null);assert.equal(r.linhas[5].maximo,25);
});
test('Perfil SFT não pontua duplicação ou exceção da fonte',()=>{
 assert.equal(perfilSft([teste(),teste()],70,'feminino').classificados,0);
 assert.equal(perfilSft([teste('sft-cadeira-v1','13')],76,'feminino').linhas[0].percentual,null);
 assert.equal(perfilSft([teste()],58,'feminino').total,null);
});
test('PDF SFT contém barras independentes e texto, usando a idade congelada',()=>{
 const hoje=()=> '2026-12-15',c=criarCadastro(webcrypto,hoje),a=c.incluir({nome:'Pessoa fictícia',nascimento:'1956-12-15',sexoSft:'feminino',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''});
 const s=c.salvarSessao(a.id,a.revisao,hoje(),{fluxo:'funcional-v3',etapas:'000000100000'},'concluida',null,[],[teste()]);
 const r=montarCompleto(s,a),bloco=r.secoes.find(x=>x.barras);
 assert.equal(bloco.barras.length,1);assert.equal(bloco.barras[0].valor,60);assert.match(bloco.linhas.join(' '),/não percentis/);
 const pdf=Buffer.from(gerar(r,padrao())).toString('ascii');assert.match(pdf,/264\.00 8 re f/);assert.match(pdf,/60%/);
});
const {ultimoModelo,etapasModelo,modeloMuscular,modeloFuncional}=require('../src/sessoes/modelo.cjs');
const {validarCampos}=require('../src/sessoes/contrato.cjs');
test('Rascunhos preservam etapa e rejeitam índice fora do fluxo',()=>{
 assert.equal(validarCampos({etapaRascunho:'8'}).etapaRascunho,'8');assert.throws(()=>validarCampos({etapaRascunho:'15'}),/ETAPA_RASCUNHO_INVALIDA/);
});
test('Modelo somente vigente e da mesma ficha, sem etapas removidas nem medições',()=>{
 const s={id:'s1',avaliadoId:'a',estado:'concluida',data:'2026-12-01',alteradaEm:'2026-12-01',campos:{etapas:'111111111111'},musculares:[{tipo:'isometria',campos:{lado:'direito',movimento:'Extensão',equipamentoId:'e',equipamento:'Antigo',observacoes:'Não copiar'},tentativas:[{valor:'123'}]}],funcionais:[{...teste('sft-braco-v1'),lado:'direito',auxilio:'2',equipamentoId:'e'}]};
 assert.equal(ultimoModelo([s,{...s,id:'s2',avaliadoId:'b'}],'a').id,'s1');assert.equal(ultimoModelo([s,{...s,id:'s3',estado:'anulada',auditoria:{anteriorId:'s1'}}],'a'),null);
 assert.equal(etapasModelo(s),'000110111110');assert.deepEqual(modeloMuscular(s,'isometria','direito',new Set()),{movimento:'Extensão'});
 assert.deepEqual(modeloFuncional(s,'sft-braco-v1',new Set(['e'])),{lado:'direito',auxilio:'2',equipamentoId:'e'});
 assert.deepEqual(modeloFuncional(s,'sft-marcha-v1',new Set()),{});
});
