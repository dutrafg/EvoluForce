// @ts-check
'use strict';

const { exigirElemento } = require('./dom.cjs');

const { CAMPOS, validarMedida } = require('./formularios.cjs');
const { massas } = require('../numeros.cjs');
const { imc, rcq } = require('../antropometria.cjs');

/** Formata valores finitos em português, distinguindo ausência e zero. */
/** @param {number|null} valor */
function formatar(valor) {
  return valor === null ? '—' : valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}

/** Conecta a interface ao motor puro da F01; não persiste nem registra medições. */
/** @param {Document} doc */
function iniciarCalculadoras(doc) {
  const form = exigirElemento(doc, 'form-calculo', HTMLFormElement);

  /** Obtém o texto original de uma medida para validação no motor central. */
  /** @param {string} id */
  function ler(id) {
    return exigirElemento(doc, id, HTMLInputElement).value;
  }

  /** Calcula independentemente cada indicador e mantém resultados ausentes visíveis. */
  /** @param {Event} evento */
  function calcular(evento) {
    evento.preventDefault();
    // Sinaliza apenas entradas fornecidas e inválidas; campos opcionais vazios são aceitos.
    const erros = [];
    for (const id of CAMPOS) {
      const campo = exigirElemento(doc, id, HTMLInputElement);
      const aviso = exigirElemento(doc, 'erro-' + id, HTMLElement);
      const erro = validarMedida(id, campo.value);
      aviso.textContent = erro;
      aviso.hidden = !erro;
      campo.setAttribute('aria-invalid', String(Boolean(erro)));
      if (erro) erros.push(campo);
    }
    const composicao = massas(ler('peso'), ler('gordura'));
    const resultados = {
      imc: imc(ler('peso'), ler('altura')),
      rcq: rcq(ler('cintura'), ler('quadril')),
      gorda: composicao?.gordura ?? null,
      livre: composicao?.livreDeGordura ?? null,
    };
    for (const [id, valor] of Object.entries(resultados)) {
      exigirElemento(doc, 'out-' + id, HTMLElement).textContent = formatar(valor);
    }
    exigirElemento(doc, 'aviso-calculo', HTMLElement).textContent = erros.length
      ? 'Confira os campos sinalizados. Os demais indicadores válidos foram calculados.'
      : Object.values(resultados).includes(null)
        ? 'Indicadores com medidas ausentes ou inválidas permanecem sem resultado.'
        : 'Resultados matemáticos calculados. Use peso e gordura do mesmo método.';
    if (erros.length) erros[0].focus();
  }

  /** Limpa resultados anteriores ao limpar ou editar qualquer entrada. */
  function limpar() {
    for (const id of CAMPOS) {
      exigirElemento(doc, id, HTMLInputElement).removeAttribute('aria-invalid');
      const aviso = exigirElemento(doc, 'erro-' + id, HTMLElement);
      aviso.hidden = true;
      aviso.textContent = '';
    }
    for (const id of ['imc', 'rcq', 'gorda', 'livre']) {
      exigirElemento(doc, 'out-' + id, HTMLElement).textContent = '—';
    }
    exigirElemento(doc, 'aviso-calculo', HTMLElement).textContent = 'Informe as medidas disponíveis e selecione Calcular.';
  }

  form.addEventListener('submit', calcular);
  form.addEventListener('reset', limpar);
  form.addEventListener('input', limpar);
}

module.exports = { iniciarCalculadoras };
