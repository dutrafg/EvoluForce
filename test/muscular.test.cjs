'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {novoId}=require('../src/nucleo/contratos.cjs');
const {PROTOCOLO,SUSPENSAO,leitura,testePreensao,muscular,resumo}=require('../src/muscular/preensao.cjs');
const {sessao}=require('../src/sessoes/contrato.cjs');
const {serie,analisar}=require('../src/longitudinal/motor.cjs');
const {linhasRelatorio}=require('../src/relatorios/pdf.cjs');
const {validarRegistros}=require('../src/armazenamento/repositorio.cjs');
const {sinteticos}=require('../src/diagnostico/central.cjs');
/** Produz exclusivamente dados sintéticos para teste. */
function exemplo(inferior=false){
 const equipamento={tipo:inferior?'suspensao':'dinamometro',nome:'Instrumento fictício',modelo:inferior?'200-TESTE':'EH101',edicao:'1',observacoes:'',rev:1};
 return {id:novoId(),tipo:inferior?'suspensao':'preensao',protocolo:inferior?SUSPENSAO:PROTOCOLO,unidade:'kg',lado:'direito',dominancia:'direita',equipamentoId:novoId(),equipamento,ajuste:'A',posicao:'B',...(inferior?{perfil200:true,movimento:'M',grupo:'G'}:{}),tentativas:[{id:novoId(),valor:0,descanso:null,desconforto:'',interrompida:false},{id:novoId(),valor:20.1,descanso:60,desconforto:'',interrompida:false},{id:novoId(),valor:40,descanso:60,desconforto:'',interrompida:true}]};
}
test('Leitura de visor: limites, zero, vírgula e resolução',()=>{
 assert.equal(leitura('90,0'),90);assert.equal(leitura('200,0',true),200);assert.equal(leitura(''),null);assert.equal(leitura(0),0);
 for(const v of [-0.1,90.1,0.01,'1e2'])assert.throws(()=>leitura(v));
 assert.throws(()=>leitura(200.1,true));
});
test('Resumo exclui interrupção e preserva zero',()=>assert.deepEqual(resumo(testePreensao(exemplo())),{n:2,pico:20.1,media:10.05}));
test('Tipo de instrumento, lado, declaração de capacidade, unidade',()=>{
 const g=exemplo(),i=exemplo(true);
 assert.throws(()=>testePreensao({...g,lado:'bilateral'}));assert.equal(testePreensao({...i,lado:'bilateral'}).lado,'bilateral');
 assert.throws(()=>testePreensao({...i,perfil200:false}));
 assert.throws(()=>testePreensao({...g,equipamento:i.equipamento}));
 assert.throws(()=>testePreensao({...g,unidade:'N'}));
 assert.throws(()=>testePreensao({...i,equipamento:{...i.equipamento,modelo:''}}));
});
test('Identidades de testes e tentativas exclusivas',()=>{const g=exemplo();assert.throws(()=>muscular([g,g]));assert.throws(()=>testePreensao({...g,tentativas:[g.tentativas[0],g.tentativas[0]]}));});
test('Conclusão de preensão e de registro experimental de força inferior; compatibilidade antiga',()=>{
 const b={avaliadoId:novoId(),data:'2025-01-01',modelo:'muscular',estado:'concluida',resultados:{}};
 assert.equal(sessao({...b,muscular:[exemplo()]}).estado,'concluida');
 assert.equal(sessao({...b,muscular:[exemplo(true)]}).estado,'concluida');
 assert.throws(()=>sessao({...b,muscular:[{...exemplo(true),movimento:''}]}),{codigo:'PENDENCIA'});
 assert.equal(sessao({...b,estado:'rascunho',muscular:[exemplo(true)]}).muscular[0].perfil200,true);
 assert.equal('muscular' in sessao({...b,modelo:'funcional',estado:'rascunho'}),false);
});
test('Relatório identifica medida sem rótulos técnicos repetitivos',()=>{
 const b={avaliadoId:novoId(),data:'2025-01-01',modelo:'muscular',estado:'rascunho',resultados:{},muscular:[exemplo(true)]};
 const l=linhasRelatorio({dados:{nome:'Teste',nascimento:'1990-01-01'}},{id:novoId(),dados:sessao(b)},false).join('\n');
 assert.match(l,/Força inferior —/);assert.doesNotMatch(l,/Força inferior experimental|não validados|Ressalva:/);assert.match(l,/kg \(visor\)/);assert.match(l,/interrompida/);
});
test('Evolução exclui rascunho, separa lados e impede comparação de contextos',()=>{
 const id=novoId(),g=exemplo(),i=exemplo(true),dados={avaliadoId:id,estado:'concluida',data:'2025-01-01',muscular:[g]};
 const registros=[{id:novoId(),dados},{id:novoId(),dados:{...dados,data:'2025-02-01',muscular:[{...g,id:novoId(),ajuste:'C'}]}},{id:novoId(),dados:{...dados,estado:'rascunho',muscular:[i]}}];
 const p=serie(registros,id,'preensao-direita-pico-v1');assert.equal(p.length,2);assert.equal(analisar(p).comparavel,false);
 assert.equal(serie(registros,id,'suspensao-direito-pico-v1').length,0);assert.equal(serie(registros,id,'preensao-esquerda-pico-v1').length,0);
});
test('Vínculo real de equipamento e proteção de snapshot',()=>{
 const p=sinteticos(1)[0],g=exemplo(),{rev,...dados}=g.equipamento;
 const eq={id:g.equipamentoId,tipo:'equipamento',rev,excluido:false,dados};
 const s={id:novoId(),tipo:'sessao',rev:1,excluido:false,dados:sessao({avaliadoId:p.id,data:'2025-01-01',modelo:'muscular',estado:'rascunho',muscular:[g]})};
 assert.equal(validarRegistros([p,eq,s]).size,3);assert.throws(()=>validarRegistros([p,s]));assert.throws(()=>validarRegistros([p,{...eq,dados:{...dados,nome:'Outro'}},s]));
});

// R61: a avaliação combinada não abre exceção à segurança científica.
test('R61: sessão combinada exige ambos os componentes e mantém o escopo da combinada',()=>{
 const id=novoId(),base={avaliadoId:id,data:'2025-01-01',modelo:'combinada',estado:'concluida',resultados:{'sft-cadeira-30s-v1':12},testeIds:{'sft-cadeira-30s-v1':novoId()},muscular:[exemplo()]};
 assert.equal(sessao(base).modelo,'combinada');
 assert.throws(()=>sessao({...base,muscular:[]}));
 assert.throws(()=>sessao({...base,resultados:{}}));
 assert.throws(()=>sessao({...base,muscular:[...base.muscular,exemplo(true)]}),/não inclui força inferior/);
 const r=sessao(base);
 const pdf=linhasRelatorio({id,dados:{nome:'Fictício',nascimento:'1980-01-01'}},{id:novoId(),dados:r},false);
 assert.ok(pdf.some(x=>x.includes('Tipo de avaliação: Combinada')));
 assert.ok(pdf.some(x=>x.includes('12 repetições')));
 assert.ok(pdf.some(x=>x.includes('Preensão palmar')));
});

test('R77: completa conclui somente com os três componentes; suspensao sem contexto continua recusada',()=>{
 const g=exemplo(),i=exemplo(true),f='sft-cadeira-30s-v1',base={avaliadoId:novoId(),data:'2025-01-01',modelo:'completa',estado:'concluida',resultados:{[f]:12},testeIds:{[f]:novoId()},muscular:[g,i]};
 const r=sessao(base);
 assert.equal(r.estado,'concluida');
 for(const v of [{muscular:[g]},{muscular:[i]},{resultados:{}},{muscular:[g,{...i,grupo:''}]},{muscular:[g,{...i,tentativas:i.tentativas.map(t=>({...t,interrompida:true}))}]}])assert.throws(()=>sessao({...base,...v}),{codigo:'PENDENCIA'});
 const linhas=linhasRelatorio({dados:{nome:'Fictício',nascimento:'1980-01-01'}},{id:novoId(),dados:r},false).join('\n');
 assert.match(linhas,/Concluída/);assert.doesNotMatch(linhas,/não validados|Ressalva:/);assert.match(linhas,/12 repetições/);
});

// R79: equipamento opcional, sem adulterar o protocolo específico do EH101.
test('R79: Fitmetria mantém identificação real e não recebe limite do EH101',()=>{
 const {MANUAL_PRE}=require('../src/muscular/preensao.cjs'),g=exemplo();
 const outro={...g,protocolo:MANUAL_PRE,equipamento:{...g.equipamento,modelo:'Fitmetria'},tentativas:[{...g.tentativas[0],valor:95.2}]};
 assert.equal(resumo(testePreensao(outro)).pico,95.2);
 assert.equal(testePreensao(outro).equipamento.modelo,'Fitmetria');
 assert.throws(()=>testePreensao({...outro,protocolo:PROTOCOLO}));
 assert.throws(()=>testePreensao({...outro,equipamento:{...outro.equipamento,tipo:'cronometro'}}));
});
test('R79: avaliação completa sem instrumentos persiste, exporta e não mistura comparações',()=>{
 const {MANUAL_PRE,MANUAL_INF}=require('../src/muscular/preensao.cjs');
 const {compararLados}=require('../src/muscular/bilateral.cjs');
 const {dadosDoAvaliado}=require('../src/privacidade/exportacao.cjs');
 const p=sinteticos(1)[0],g={...exemplo(),protocolo:MANUAL_PRE,equipamentoId:null,equipamento:null,ajuste:''},i={...exemplo(true),protocolo:MANUAL_INF,equipamentoId:null,equipamento:null,perfil200:false,ajuste:''};
 const f='sft-cadeira-30s-v1',base={avaliadoId:p.id,data:'2025-01-01',modelo:'completa',estado:'concluida',resultados:{[f]:12},testeIds:{[f]:novoId()},muscular:[g,i]};
 const s={id:novoId(),tipo:'sessao',rev:1,excluido:false,dados:sessao(base)};
 assert.equal(validarRegistros([p,s]).size,2);
 assert.equal(dadosDoAvaliado([p,s],p.id).length,2);
 assert.equal(s.dados.muscular[0].equipamentoId,null);
 assert.deepEqual(sessao(JSON.parse(JSON.stringify(s.dados))),s.dados);
 assert.match(linhasRelatorio(p,s,false).join('\n'),/Equipamento: Não informado/);assert.doesNotMatch(linhasRelatorio(p,s,false).join('\n'),/registro manual|Protocolo provisório/i);
 assert.equal(compararLados([g,{...g,id:novoId(),lado:'esquerdo'}]).comparavel,false);
 const outro={...s,id:novoId(),dados:{...s.dados,data:'2025-02-01',muscular:[{...g,id:novoId()}]}};
 assert.equal(analisar(serie([s,outro],p.id,'preensao-direita-pico-v1')).comparavel,false);
 assert.throws(()=>testePreensao({...g,equipamentoId:novoId()}));
});
