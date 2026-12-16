// @ts-check
'use strict';

const verificacoesLongitudinal=require('./verificacoes/analises/longitudinal.cjs');
const verificacoesFuncional=require('./verificacoes/avaliacao/funcional.cjs');
const verificacoesMuscular = require('./verificacoes/avaliacao/muscular.cjs');
const verificacoesSessoes = require('./verificacoes/avaliacao/sessoes.cjs');
const verificacoesComplementos=require('./verificacoes/avaliacao/complementos.cjs');
const verificacoesPerfil=require('./verificacoes/avaliacao/perfil.cjs');
const {casos:verificacoesEquipamentos}=require('./verificacoes/avaliacao/equipamentos.cjs');
const verificacoesRevisaoFisica = require('./verificacoes/avaliacao/revisao-fisica.cjs');
const verificacoesFisica = require('./verificacoes/avaliacao/fisica.cjs');
const verificacoesCadastroPersistente = require('./verificacoes/armazenamento/cadastro-persistente.cjs');
const verificacoesCadastro = require('./verificacoes/avaliacao/cadastro.cjs');
const verificacoesFundacao = require('./verificacoes/nucleo/fundacao.cjs');
const verificacoesIdentidade = require('./verificacoes/nucleo/identidade.cjs');
const verificacoesCofre = require('./verificacoes/seguranca/cofre.cjs');
const { casos: verificacoesRelacionais } = require('./verificacoes/armazenamento/relacional.cjs');
const verificacoesArmazenamento = require('./verificacoes/armazenamento/armazenamento.cjs');
const verificacoesSeguranca = require('./verificacoes/seguranca/seguranca.cjs');
const verificacoesEngenharia = require('./verificacoes/nucleo/engenharia.cjs');
const versao = require('./nucleo/versao.cjs');
const {agrupar}=require('./verificacoes/dominios.cjs');
const verificacoesEstatistica = require('./verificacoes/analises/estatistica.cjs');
const verificacoesVisual = require('./verificacoes/interface/visual.cjs');
const verificacoesPwa = require('./verificacoes/interface/pwa.cjs');
const verificacoesArquitetura = require('./verificacoes/nucleo/arquitetura.cjs');

const verificacoesNumericas = require('./verificacoes/nucleo/numeros.cjs');
const verificacoesDatas = require('./verificacoes/nucleo/datas.cjs');
const verificacoesComparacao = require('./verificacoes/nucleo/comparacao.cjs');
const verificacoesContratos = require('./verificacoes/nucleo/contratos.cjs');
const verificacoesAntropometria = require('./verificacoes/avaliacao/antropometria.cjs');

/**
 * Executa um caso isolado. Exceções contam como falhas e não vazam dados no JSON.
 * @param {[string, string, () => unknown]} caso Identificador, descrição e função de verificação.
 * @returns {{id:string,nome:string,status:'PASS'|'FAIL'}} Identificação e status.
 */
function executarCaso([id, nome, verificar]) {
  try {
    return { id, nome, status: verificar() === true ? 'PASS' : 'FAIL' };
  } catch {
    return { id, nome, status: 'FAIL' };
  }
}

/** Valida o catálogo antes da execução para impedir casos duplicados ou malformados. */
/** @param {unknown[]} casos */
function executarVerificacoes(casos) {
  const ids = new Set();
  for (const caso of casos) {
    if (!Array.isArray(caso) || caso.length !== 3 ||
      typeof caso[0] !== 'string' || !/^[A-Z]+\d+$/.test(caso[0]) ||
      typeof caso[1] !== 'string' || !caso[1].trim() || typeof caso[2] !== 'function' ||
      ids.has(caso[0])) {
      throw new Error('Catálogo de diagnóstico inválido');
    }
    ids.add(caso[0]);
  }
  return casos.map((caso) => executarCaso(/** @type {[string,string,()=>unknown]} */ (caso)));
}

/**
 * Consolida verificações de módulos usando somente entradas sintéticas.
 * É compartilhado pelo navegador e pela execução de testes em Node.js.
 * Retorna relatório serializável, sem dados de avaliados.
 */
function catalogo() {
  const casos = [
    ...verificacoesNumericas.filter(([id]) => id !== 'EST01'),
    ...verificacoesDatas,
    ...verificacoesComparacao,
    ...verificacoesContratos,
    ...verificacoesAntropometria,
    ...verificacoesNumericas.filter(([id]) => id === 'EST01'),
  ];
  casos.push(...verificacoesArquitetura, ...verificacoesPwa, ...verificacoesVisual, ...verificacoesEstatistica, ...verificacoesEngenharia, ...verificacoesSeguranca, ...verificacoesArmazenamento, ...verificacoesRelacionais, ...verificacoesCofre, ...verificacoesIdentidade, ...verificacoesFundacao, ...verificacoesCadastro, ...verificacoesCadastroPersistente, ...verificacoesFisica, ...verificacoesRevisaoFisica, ...verificacoesEquipamentos, ...verificacoesPerfil, ...verificacoesComplementos, ...verificacoesSessoes, ...verificacoesMuscular, ...verificacoesFuncional, ...verificacoesLongitudinal,...require('./verificacoes/regressao/pos-f20.cjs'),...require('./verificacoes/avaliacao/avaliacao-atual.cjs'),...require('./verificacoes/avaliacao/avaliacao-r14.cjs'),...require('./verificacoes/avaliacao/sft.cjs'),...require('./verificacoes/regressao/pos-r18.cjs'),...require('./verificacoes/regressao/estabilizacao-r31.cjs'),...require('./verificacoes/regressao/estabilizacao-r32.cjs'),...require('./verificacoes/regressao/estabilizacao-r34.cjs'),...require('./verificacoes/regressao/estabilizacao-r35.cjs'),...require('./verificacoes/regressao/estabilizacao-r36.cjs'),...require('./verificacoes/regressao/estabilizacao-r40.cjs'),...require('./verificacoes/regressao/estabilizacao-r41.cjs'),...require('./verificacoes/regressao/estabilizacao-r42.cjs'),...require('./verificacoes/regressao/estabilizacao-r47.cjs'),...require('./verificacoes/regressao/estabilizacao-r50.cjs'),...require('./verificacoes/armazenamento/migracao-pares.cjs'),...require('./verificacoes/analises/otimizacao.cjs'),...require('./verificacoes/interface/organizacao.cjs'));
  return casos;
}

/** Gera o relatório com casos sintéticos, sem acessar cadastros. */
function diagnostico() {
  const resultados = executarVerificacoes(catalogo());

  return {
    ...versao, canal:require('./nucleo/distribuicao.cjs').canal,
    escopo: 'funções puras, núcleo de arquitetura e política PWA e preferências visuais e contratos e migrações relacionais em sandbox sintético; contratos de envelopes criptográficos; contratos de cadastro, anamnese, reserva permanente, avaliações físicas e restauração conservadora, catálogo de equipamentos e protocolos; Web Crypto e IndexedDB real testados separadamente',
    categorias: ['Núcleo', 'Cálculos', 'Navegação', 'Interface', 'Acessibilidade', 'Armazenamento', 'Integridade', 'Identidade', 'Migrações', 'Criptografia', 'Backup', 'Restauração', 'PWA', 'Desempenho', 'Segurança', 'Cadastro e anamnese', 'Bioimpedância', 'Adipometria e antropometria', 'Equipamentos e protocolos', 'Sessões e rascunhos', 'Força isométrica e preensão sintéticas', 'Simetria, motor científico, mobilidade, funcional e resistência', 'Mapas e questionários', 'Evolução e Estatística', 'Relatórios'],
    homologacaoExterna: { status: 'WARN', motivo: 'IndexedDB, acessibilidade, PWA e desempenho exigem os ensaios externos do projeto.' },
    resultados,
    dominios:agrupar(resultados),
    pass: resultados.filter((item) => item.status === 'PASS').length,
    fail: resultados.filter((item) => item.status === 'FAIL').length,
  };
}

module.exports = { diagnostico, executarVerificacoes, catalogo };
