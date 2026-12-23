'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {temForcaInferiorExperimental,indicadorExperimental,AVISO_EXPERIMENTAL}=require('../src/sessoes/liberacao.cjs');
const {planoPeriodo}=require('../src/relatorios/periodo.cjs');

/** Não altera estado nem dados persistidos; detecta somente a leitura inferior. */
test('R78: ressalva deriva do tipo real, e não da modalidade nominal',()=>{
  assert.equal(temForcaInferiorExperimental({modelo:'completa',muscular:[]}),false);
  assert.equal(temForcaInferiorExperimental(undefined),false);
  assert.equal(temForcaInferiorExperimental({muscular:[{tipo:'preensao'}]}),false);
  const dados=Object.freeze({estado:'concluida',muscular:Object.freeze([{tipo:'suspensao'}])});
  assert.equal(temForcaInferiorExperimental(dados),true);
  assert.equal(dados.estado,'concluida');
  assert.equal(indicadorExperimental('suspensao-bilateral-media-v1'),true);
  assert.equal(indicadorExperimental('preensao-direita-media-v1'),false);
  assert.equal(indicadorExperimental('sft-cadeira-30s-v1'),false);
});

/** Os dois formatos de período exibem a ressalva apenas na seção pertinente. */
test('R78: PDF executivo e técnico rotulam leitura experimental sem contaminar outro indicador',()=>{
  const pontos=[{data:'2025-01-01',valor:42,origem:'teste'}],comum={pontos,semMedida:0,total:1};
  const blocos=[{...comum,id:'suspensao-direito-pico-v1',nome:'Inferior',unidade:'kg (visor)'},{...comum,id:'sft-cadeira-30s-v1',nome:'Cadeira',unidade:'repetições'}];
  for(const executivo of [true,false]){
    const doc=planoPeriodo('Fictício','','',blocos,executivo,'');
    assert.ok(doc.secoes[1].linhas.includes('Medidas registradas pelo visor, sem interpretação diagnóstica.'));
    assert.ok(!doc.secoes[2].linhas.includes(AVISO_EXPERIMENTAL));
  }
});

test('R78: todas as sessões vigentes no último dia são reconhecidas sem ordenar por horário inexistente',()=>{
  const {resumirPerfil}=require('../src/avaliados/resumo-perfil.cjs');
  const r=(id,data,estado='concluida',revisaoDe=null)=>({id,excluido:false,dados:{avaliadoId:'a',data,estado,revisaoDe}});
  const dado=resumirPerfil([r('1','2025-01-01'),r('2','2025-02-01'),r('3','2025-02-01'),r('4','2025-03-01','rascunho')],'a');
  assert.deepEqual(dado.naUltimaData.map(x=>x.id),['2','3']);
  assert.equal(dado.rascunhos.length,1);
});
