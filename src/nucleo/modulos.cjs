// @ts-check
'use strict';

// Catálogo central: o menu não depende de módulos clínicos ainda inexistentes.
const MODULOS = Object.freeze([
  ['inicio', 'Início', 'Acompanhamento dos avaliados', 'F02', 'base'],
  ['avaliados', 'Avaliados', 'Cadastro, anamnese e histórico individual', 'F05', 'base'],
  ['avaliacoes', 'Avaliações', 'Histórico, rascunhos e novas avaliações', 'F16', 'base'],
  ['evolucao', 'Evolução', 'Compare os resultados de duas avaliações', 'F17–F18', 'base'],
  ['estatistica', 'Estatística', 'Tendências e indicadores por período', 'F17–F18', 'base'],
  ['avaliar', 'Nova avaliação', 'Avaliação unificada', 'F16', 'base'],
  ['biblioteca', 'Biblioteca', 'Calculadoras, equipamentos e protocolos científicos', 'F08–F12', 'base'],
  ['configuracoes', 'Configurações', 'Preferências, manutenção e diagnóstico', 'F02–F19', 'base'],
].map(([id, nome, descricao, fase, estado]) => Object.freeze({ id, nome, descricao, fase, estado })));

// Rotas históricas mantidas para compatibilidade; não são destinos principais.
const LEGADOS = Object.freeze([
  ['fisica', 'Medidas anteriores', 'Consulta e revisão do histórico', 'F06–F07', 'base'],
].map(([id, nome, descricao, fase, estado]) => Object.freeze({ id, nome, descricao, fase, estado })));

/** Localiza um módulo por identificador exato; entradas desconhecidas retornam null. */
/** @param {unknown} id */
function obterModulo(id) {
  return MODULOS.find((modulo) => modulo.id === id) || LEGADOS.find((modulo) => modulo.id === id) || null;
}

/** Resolve uma rota interna sem aceitar URLs, parâmetros ou conteúdo arbitrário. */
/** @param {unknown} valor */
function resolverRota(valor) {
  const id = typeof valor === 'string' ? valor.replace(/^#/, '') : '';
  // A lista explícita conserva atalhos antigos sem aceitar parâmetros livres.
  if (['avaliacao-unificada', 'muscular', 'funcional'].includes(id)) return 'avaliar';
  if (id === 'laboratorio') return 'biblioteca';
  return obterModulo(id)?.id || 'inicio';
}

// Uma única fonte dos destinos para a lateral e o menu flutuante.
const DESTINOS = Object.freeze(MODULOS.filter(m => m.id !== 'avaliar'));
/** Sinaliza o destino principal também durante uma avaliação ou consulta histórica. @param {string} rota */
function destinoAtivo(rota) { return ['avaliar','fisica'].includes(rota) ? 'avaliacoes' : rota; }
module.exports = { MODULOS, LEGADOS, DESTINOS, destinoAtivo, obterModulo, resolverRota };
