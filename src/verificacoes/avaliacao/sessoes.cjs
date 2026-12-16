// @ts-check
'use strict';

const { criarCadastro } = require('../../avaliados/cadastro.cjs');
const {avaliacoesVigentes}=require('../../fisica/contrato.cjs');
const { unirCadastros } = require('../../avaliados/estado.cjs');

/** Gera uma base descartável com dois homônimos e identificadores determinísticos de ensaio. */
function base() {
  let contador = 0;
  const crypto = {randomUUID: () => /** @type {ReturnType<Crypto['randomUUID']>} */ (
    '19a60aa0-1ace-4dbd-a210-' + String(++contador).padStart(12, '0')
  )};
  const hoje = () => '2026-05-01';
  const cadastro = criarCadastro(crypto, hoje);
  const perfil = {nome:'Pessoa fictícia', nascimento:'1990-01-01', objetivo:'', atividade:'', dor:'', restricoes:'', medicamentos:'', observacoes:''};
  const a = cadastro.incluir(perfil);
  const b = cadastro.incluir(perfil);
  return {cadastro, a, b, hoje, crypto};
}

const dados = Object.freeze({peso:'80', cintura:'82', quadril:'100', gordura:'25', equipamentoAnt:'Fita fictícia', equipamentoBia:'Balança fictícia'});

/** @param {()=>unknown} executar */
function recusa(executar) {
  try { executar(); return false; } catch { return true; }
}

/** @type {[string,string,()=>boolean][]} */
const casos = [
  ['SES01', 'Rascunho persistível conserva UUID, medidas e vínculo com o avaliado', () => {
    const {cadastro, a, b, hoje, crypto} = base();
    const r = cadastro.salvarSessao(a.id, a.revisao, hoje(), dados, 'rascunho');
    const reaberto = criarCadastro(crypto, hoje, cadastro.snapshot());
    return reaberto.listarSessoes(a.id)[0]?.id === r.id
      && reaberto.listarSessoes(a.id)[0]?.campos.cintura === '82'
      && reaberto.listarSessoes(b.id).length === 0 && reaberto.listarAvaliacoes(a.id).length === 0;
  }],
  ['SES02', 'Conclusão de uma sessão cria registros distintos de antropometria e BIA', () => {
    const {cadastro, a, hoje} = base();
    const r = cadastro.salvarSessao(a.id, a.revisao, hoje(), dados, 'concluida');
    const [ant, bia] = cadastro.listarAvaliacoes(a.id);
    return r.avaliacoes.length === 2 && ant.id !== bia.id && ant.metodo === 'antropometria'
      && bia.metodo === 'bia' && ant.medidas.gordura === undefined && bia.medidas.cintura === undefined;
  }],
  ['SES03', 'Falha em um dos métodos deixa o rascunho e o histórico intactos', () => {
    const {cadastro, a, hoje} = base();
    const r = cadastro.salvarSessao(a.id, a.revisao, hoje(), dados, 'rascunho');
    const antes = JSON.stringify(cadastro.snapshot());
    return recusa(() => cadastro.salvarSessao(a.id, a.revisao, hoje(), {...dados,gordura:'200'}, 'concluida', r))
      && JSON.stringify(cadastro.snapshot()) === antes;
  }],
  ['SES04', 'Homônimos não conseguem modificar o mesmo rascunho', () => {
    const {cadastro, a, b, hoje} = base();
    const r = cadastro.salvarSessao(a.id, a.revisao, hoje(), dados, 'rascunho');
    return recusa(() => cadastro.salvarSessao(b.id, b.revisao, hoje(), dados, 'rascunho', r));
  }],
  ['SES05', 'Backup antigo divergente não reabre um rascunho concluído ou cancelado', () => {
    const {cadastro, a, hoje} = base();
    const r = cadastro.salvarSessao(a.id, a.revisao, hoje(), dados, 'rascunho');
    const anterior = cadastro.snapshot();
    cadastro.salvarSessao(a.id, a.revisao, hoje(), {}, 'cancelada', r);
    return recusa(() => unirCadastros(cadastro.snapshot(), anterior, hoje()));
  }],
  ['SES06', 'Revisão antiga e clique repetido não duplicam registros concluídos', () => {
    const {cadastro, a, hoje} = base();
    const r = cadastro.salvarSessao(a.id, a.revisao, hoje(), dados, 'rascunho');
    cadastro.salvarSessao(a.id, a.revisao, hoje(), dados, 'concluida', r);
    return recusa(() => cadastro.salvarSessao(a.id, a.revisao, hoje(), dados, 'concluida', r))
      && cadastro.listarAvaliacoes(a.id).length === 2;
  }],
  ['SES07', 'Avaliações antigas na mesma data permanecem independentes', () => {
    const {cadastro, a, hoje} = base();
    cadastro.registrarAvaliacao(a.id, a.revisao, {metodo:'bia',data:hoje(),protocolo:'manual-v1',idade:null,
      equipamento:'Balança fictícia',medidas:{peso:80},observacao:''});
    const antiga = cadastro.listarAvaliacoes(a.id)[0];
    const sessao = cadastro.salvarSessao(a.id, a.revisao, hoje(), dados, 'concluida');
    return cadastro.listarAvaliacoes(a.id).length === 3 && !sessao.avaliacoes.includes(antiga.id);
  }],
  ['SES08','Revisão integral mantém a versão anterior e troca somente os resultados vigentes',()=>{
    const {cadastro,a,b,hoje}=base();
    const s=cadastro.salvarSessao(a.id,1,hoje(),dados,'concluida');
    cadastro.salvarSessao(a.id,1,hoje(),{...dados,peso:'81'},'concluida',null,[],[],{anteriorId:s.id,motivo:'Corrigir peso'});
    const vigentes=avaliacoesVigentes(cadastro.listarAvaliacoes(a.id),a.perfil.nascimento);
    return vigentes.length===2&&vigentes.every(r=>r.medidas.peso===81)&&cadastro.listarSessoes(a.id)[0].campos.peso==='80'
      &&recusa(()=>cadastro.salvarSessao(b.id,1,hoje(),{},'anulada',null,[],[],{anteriorId:s.id,motivo:'Homônimo'}));
  }],
  ['SES09','Anulação da sessão é preservada ao importar um backup anterior',()=>{
    const {cadastro,a,hoje}=base();
    const s=cadastro.salvarSessao(a.id,1,hoje(),dados,'concluida');
    const antes=cadastro.snapshot();
    cadastro.salvarSessao(a.id,1,hoje(),{},'anulada',null,[],[],{anteriorId:s.id,motivo:'Registro duplicado'});
    const unido=unirCadastros(cadastro.snapshot(),antes,hoje());
    return unido.sessoes?.at(-1)?.estado==='anulada'&&avaliacoesVigentes(unido.avaliacoes,a.perfil.nascimento).length===0;
  }],
];

module.exports = casos;
