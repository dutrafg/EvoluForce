// @ts-check
'use strict';
const { perfilSft } = require('../funcional/sft-perfil.cjs');
/** Mostra uma leitura equivalente em texto e barras, sem depender de cor.
 * @param {HTMLElement} destino @param {import('../funcional/contrato.cjs').Teste[]} testes
 * @param {number|null} idade @param {string} sexo
 */
function mostrarPerfilSft(destino, testes, idade, sexo) {
  const doc = destino.ownerDocument, dados = perfilSft(testes, idade, sexo);
  const painel = doc.createElement('section'); painel.className = 'perfil-sft';
  const titulo = doc.createElement('h3'); titulo.textContent = 'Perfil de aptidão funcional';
  const resumo = doc.createElement('p'); resumo.className = 'perfil-sft-total';
  resumo.textContent = dados.total === null ? `${dados.classificados} de 6 testes classificados · IAFG indisponível` : `IAFG: ${dados.total.toLocaleString('pt-BR')} / 100 pontos`;
  painel.append(titulo, resumo);
  for (const item of dados.linhas) {
    const linha = doc.createElement('div'); linha.className = 'perfil-sft-linha';
    const nome = doc.createElement('strong'); nome.textContent = item.nome;
    const detalhe = doc.createElement('span'); detalhe.className = 'muted';
    detalhe.textContent = (item.resultado === null ? '' : `${item.resultado.toLocaleString('pt-BR')} ${item.unidade} · `) + (item.classe ? `${item.classe} · ${item.pontos?.toLocaleString('pt-BR')} / ${item.maximo.toLocaleString('pt-BR')} pontos` : item.motivo);
    linha.append(nome, detalhe);
    if (item.percentual !== null) {
      const barra = doc.createElement('progress'); barra.max = 100; barra.value = item.percentual;
      barra.setAttribute('aria-label', `${item.nome}: ${item.percentual}% da pontuação máxima`); linha.append(barra);
    }
    painel.append(linha);
  }
  const nota = doc.createElement('small'); nota.className = 'muted'; nota.textContent = 'Barras proporcionais aos pontos máximos de cada teste, não percentis populacionais. Referência fornecida ainda não homologada independentemente.'; painel.append(nota);
  destino.append(painel);
  return painel;
}
module.exports = { mostrarPerfilSft };
