// @ts-check
'use strict';

const { resolverRota } = require('./modulos.cjs');

// Limita cascatas síncronas causadas por assinantes que navegam continuamente.
const LIMITE_TRANSICOES = 64;

/**
 * Cria um controlador de navegação independente do DOM.
 * Navegações reentrantes são enfileiradas; cada assinante recebe o mesmo snapshot.
 * @param {unknown} rotaInicial Rota inicial, com retorno seguro ao início.
 * @param {function(string):void} informarFalha Recebe apenas códigos técnicos.
 * Retorna API imutável de consulta, navegação e assinatura.
 */
function criarEstado(rotaInicial = 'inicio', informarFalha = () => { }) {
  if (typeof informarFalha !== 'function') throw new TypeError('Observador de falhas inválido');
  let estado = Object.freeze({ rota: resolverRota(rotaInicial) });
  /** @type {Map<(snapshot: Readonly<{rota:string}>) => void, () => boolean>} */
  const ouvintes = new Map();
  /** @type {string[]} */
  const fila = [];
  let notificando = false;
  let processadas = 0;

  /** Notifica falhas sem propagar exceções ou expor conteúdo de usuários. */
  /** @param {string} codigo */
  function reportar(codigo) {
    try {
      informarFalha(codigo);
    } catch {
      // O observador técnico não pode interromper a entrega de eventos.
    }
  }

  /** Retorna o snapshot imutável vigente. */
  function consultar() {
    return estado;
  }

  /** Entrega uma transição por vez, mantendo a ordem e isolando assinantes. */
  /** @param {unknown} rota */
  function navegar(rota) {
    const destino = resolverRota(rota);
    if (destino === (fila.at(-1) ?? estado.rota)) return false;
    if (processadas + fila.length >= LIMITE_TRANSICOES) return false;
    fila.push(destino);
    if (notificando) return true;

    notificando = true;
    try {
      while (fila.length) {
        const proxima = fila.shift();
        if (proxima === undefined) break;
        estado = Object.freeze({ rota: proxima });
        processadas++;
        const snapshot = estado;
        for (const [ouvinte, assinatura] of [...ouvintes]) {
          // Cancelamentos durante uma notificação têm efeito imediato.
          if (ouvintes.get(ouvinte) !== assinatura) continue;
          try {
            ouvinte(snapshot);
          } catch {
            reportar('assinante_falhou');
          }
        }
      }
      if (processadas === LIMITE_TRANSICOES) reportar('limite_navegacao');
    } finally {
      fila.length = 0;
      processadas = 0;
      notificando = false;
    }
    return true;
  }

  /** Registra um assinante e devolve um cancelamento idempotente. */
  /** @param {(snapshot: Readonly<{rota:string}>) => void} ouvinte */
  function assinar(ouvinte) {
    if (typeof ouvinte !== 'function') throw new TypeError('Assinante inválido');
    const existente = ouvintes.get(ouvinte);
    if (existente) return existente;
    const cancelar = () => {
      if (ouvintes.get(ouvinte) !== cancelar) return false;
      return ouvintes.delete(ouvinte);
    };
    ouvintes.set(ouvinte, cancelar);
    return cancelar;
  }

  return Object.freeze({ consultar, navegar, assinar });
}

module.exports = { criarEstado, LIMITE_TRANSICOES };
