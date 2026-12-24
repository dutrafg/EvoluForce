// @ts-check
'use strict';
const {validarRegistros}=require('../armazenamento/repositorio.cjs');
const {exigir,idValido,copiar}=require('../nucleo/contratos.cjs');
/** Seleciona somente a pessoa, suas sessões (inclusive histórico) e os instrumentos referenciados.
 * O pacote permanece restaurável sem incluir outros avaliados ou preferências do profissional.
 * @param {unknown[]} registros @param {string} avaliadoId */
function dadosDoAvaliado(registros,avaliadoId){
  exigir(idValido(avaliadoId),'IDENTIDADE','Identidade inválida.');
  const base=validarRegistros(registros),p=base.get(avaliadoId);
  exigir(p&&p.tipo==='avaliado'&&!p.excluido,'IDENTIDADE','Avaliado não encontrado.');
  const sessoes=[...base.values()].filter(r=>r.tipo==='sessao'&&!r.excluido&&r.dados.avaliadoId===avaliadoId);
  const referencias=new Set();for(const r of sessoes){if(r.dados.equipamentoId)referencias.add(r.dados.equipamentoId);for(const t of r.dados.muscular??[])if(t.equipamentoId)referencias.add(t.equipamentoId);}
  const planejamento=[...base.values()].filter(r=>['compromisso','meta','treino'].includes(r.tipo)&&!r.excluido&&r.dados.avaliadoId===avaliadoId);
  const selecionados=[p,...sessoes,...planejamento,...[...referencias].map(id=>base.get(id))];
  validarRegistros(selecionados);return copiar(selecionados);
}
module.exports={dadosDoAvaliado};
