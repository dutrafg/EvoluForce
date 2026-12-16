// @ts-check
'use strict';
const {siri}=require('../cientifico/motor.cjs');
const { camposProprios } = require('../armazenamento/esquema.cjs');
const { idValido } = require('../armazenamento/contrato.cjs');
const { numero, massas } = require('../numeros.cjs');
const { imc, rcq } = require('../antropometria.cjs');
const { formatarData } = require('../datas.cjs');

// Limites de entrada de engenharia, não intervalos de normalidade clínica.
const COMUNS = Object.freeze({ peso: [1, 500], estatura: [30, 250] });
const BIA = Object.freeze({ ...COMUNS, gordura: [0, 100], muscularKg: [0, 500], agua: [0, 100], muscularPct: [0, 100], idadeMetabolica: [0, 150], tmbInformada: [1, 10000], indiceVisceral: [0, 1000] });
const CAMPOS_BIA = Object.freeze(Object.keys(BIA).filter(k => !Object.hasOwn(COMUNS,k)));
const DOBRAS7 = Object.freeze(['peitoral', 'axilar', 'triceps', 'subescapular', 'abdominal', 'suprailiaca', 'coxa']);
const DOBRAS = Object.freeze([...DOBRAS7, 'biceps', 'panturrilha']);
const CIRC = Object.freeze(['cintura', 'quadril', 'torax', 'abdomen', 'bracoD', 'bracoE', 'bracoFlexD', 'bracoFlexE', 'antebracoD', 'antebracoE', 'coxaD', 'coxaE', 'panturrilhaD', 'panturrilhaE', 'ombros']);
const ANT = Object.freeze({ ...COMUNS, ...Object.fromEntries(DOBRAS.map(k => [k, [0.1, 100]])), ...Object.fromEntries(CIRC.map(k => [k, [1, 300]])) });
/** @typedef {{metodo:'bia'|'antropometria',data:string,equipamento:string,protocolo:'manual-v1'|'jp3-m-v1'|'jp3-f-v1'|'jp7-m-v1'|'jp7-f-v1',idade:number|null,medidas:Record<string,number>,observacao:string,escalaVisceral?:string}} Entrada */
/** @typedef {{acao:'correcao'|'anulacao',anteriorId:string,motivo:string,dataRegistro:string}} Auditoria */
/** @typedef {Entrada & {id:string,avaliadoId:string,auditoria?:Auditoria}} Avaliacao */

/** Idade em anos completos na data da medição; aniversário de 29/02 em ano comum completa em 01/03.
 * @param {string} nascimento @param {string} data
 */
function idadeCivil(nascimento, data) {
  if (!formatarData(nascimento) || !formatarData(data) || nascimento > data) return null;
  return Number(data.slice(0,4)) - Number(nascimento.slice(0,4)) - (data.slice(5) < nascimento.slice(5) ? 1 : 0);
}

/** A idade declarada deve coincidir com o nascimento conhecido; sem nascimento, preserva a declaração.
 * @param {Entrada} e @param {string} nascimento
 */
function idadeCompativel(e, nascimento) {
  if (!nascimento) return true;
  const idade = idadeCivil(nascimento,e.data);
  return idade !== null && (e.protocolo === 'manual-v1' || idade === e.idade);
}

/** Identifica registros substituídos ou anulados sem modificar o original.
 * @param {Avaliacao[]} registros
 */
function idsSuperados(registros) {
  return new Set(registros.flatMap(r => r.auditoria ? [r.auditoria.anteriorId] : []));
}

/** Seleciona resultados utilizáveis: originais superados, anulações e idades divergentes ficam fora.
 * O histórico bruto permanece acessível para auditoria. @param {Avaliacao[]} registros @param {string} nascimento
 */
function avaliacoesVigentes(registros,nascimento) {
  const superados=idsSuperados(registros);
  return registros.filter(r => !superados.has(r.id) && r.auditoria?.acao !== 'anulacao' && idadeCompativel(r,nascimento)).map(copiarAvaliacao);
}

/** Motivo obrigatório, normalizado e limitado; não aceita caracteres de controle.
 * @param {unknown} motivo
 */
function normalizarMotivo(motivo) {
  return typeof motivo === 'string' && motivo.trim().length >= 3 && motivo.length <= 300 && !/[\u0000-\u001f\u007f]/.test(motivo) ? motivo.trim() : null;
}

/** Cópia defensiva de uma avaliação, inclusive metadados de auditoria.
 * @param {Avaliacao} r
 */
function copiarAvaliacao(r) {
  return {...r,medidas:{...r.medidas},...(r.auditoria ? {auditoria:{...r.auditoria}} : {})};
}

/** Normaliza entrada manual sem inferir ausências ou aceitar propriedades extras.
 * @param {unknown} entrada @param {string} hoje @returns {Entrada|null}
 */
function normalizar(entrada, hoje) {
  const e = camposProprios(entrada);
  if (!e || Object.keys(e).length !== (Object.hasOwn(e,'escalaVisceral') ? 8 : 7) || !['metodo','data','equipamento','protocolo','idade','medidas','observacao'].every(k=>Object.hasOwn(e,k)) || typeof e.data !== 'string' || !formatarData(e.data) || !formatarData(hoje) || e.data > hoje) return null;
  if (typeof e.equipamento !== 'string' || !e.equipamento.trim() || e.equipamento.length > 120 || typeof e.observacao !== 'string' || e.observacao.length > 500) return null;
  if (e.metodo !== 'bia' && e.metodo !== 'antropometria') return null;
  if (e.protocolo !== 'manual-v1' && e.protocolo !== 'jp3-m-v1' && e.protocolo !== 'jp3-f-v1' && e.protocolo !== 'jp7-m-v1' && e.protocolo !== 'jp7-f-v1') return null;
  if (e.metodo === 'bia' && e.protocolo !== 'manual-v1') return null;
  const idade = e.idade === null ? null : numero(e.idade);
  if (e.idade !== null && (idade === null || !Number.isInteger(idade) || idade < 0 || idade > 120)) return null;
  const m = camposProprios(e.medidas), limites = e.metodo === 'bia' ? BIA : ANT;
  if (!m) return null;
  /** @type {Record<string,number>} */ const medidas = {};
  for (const [k, v] of Object.entries(m)) {
    if (!Object.hasOwn(limites, k)) return null;
    const n = numero(v), faixa = limites[/** @type {keyof typeof limites} */ (k)];
    if (n === null || n < faixa[0] || n > faixa[1]) return null;
    medidas[k] = n;
  }
  if (!Object.keys(medidas).length) return null;
  if (e.metodo === 'bia' && (!Object.hasOwn(medidas, 'peso') || (medidas.muscularKg !== undefined && medidas.muscularKg > medidas.peso))) return null;
  // O índice visceral é um indicador proprietário, não percentual. Exige escala documentada.
  // Aceita notas explicativas com %, mas não uma unidade percentual isolada ou um valor percentual.
  const escala = e.escalaVisceral;
  if (Object.hasOwn(medidas,'indiceVisceral')) {
    if (typeof escala !== 'string' || !escala.trim() || escala.length > 120 || /[\u0000-\u001f\u007f]/.test(escala) || /^(?:[+-]?\s*(?:\d+(?:[.,]\d+)?|[.,]\d+)\s*)?%$/.test(escala.trim())) return null;
  } else if (Object.hasOwn(e,'escalaVisceral')) return null;
  if (e.protocolo !== 'manual-v1' && estimarGordura(e.protocolo, idade, medidas) === null) return null;
  return { metodo: e.metodo, data: e.data, equipamento: e.equipamento.trim(), protocolo: e.protocolo, idade, medidas, observacao: e.observacao.trim(), ...(typeof escala === 'string' ? {escalaVisceral:escala.trim()} : {}) };
}

/** Jackson–Pollock 3 dobras e Siri. Não extrapola fora da faixa etária estudada.
 * @param {string} protocolo @param {number|null} idade @param {Record<string,number>} m
 */
function estimarJP3(protocolo, idade, m) {
  const masculino = protocolo === 'jp3-m-v1';
  if ((!masculino && protocolo !== 'jp3-f-v1') || idade === null || !Number.isInteger(idade) || idade < 18 || idade > (masculino ? 61 : 55)) return null;
  const pontos = masculino ? ['peitoral', 'abdominal', 'coxa'] : ['triceps', 'suprailiaca', 'coxa'];
  if (pontos.some(k => !Number.isFinite(m[k]) || m[k] < 0.1 || m[k] > 100)) return null;
  const soma = pontos.reduce((s,k) => s + m[k], 0);
  // A regressão quadrática perde monotonicidade após o vértice: não extrapolar esse trecho.
  if (soma >= (masculino ? 0.0008267/(2*0.0000016) : 0.0009929/(2*0.0000023))) return null;
  const densidade = masculino ? 1.10938 - 0.0008267*soma + 0.0000016*soma**2 - 0.0002574*idade : 1.0994921 - 0.0009929*soma + 0.0000023*soma**2 - 0.0001392*idade;
  return siri(densidade);
}

/** Soma somente conjuntos completos e positivos, sem imputar dados ausentes.
 * @param {readonly string[]} pontos @param {Record<string,number>} m
 */
function somarConjunto(pontos,m) {
  return pontos.every(k=>Object.hasOwn(m,k)&&Number.isFinite(m[k])&&m[k]>0) ? pontos.reduce((s,k)=>s+m[k],0) : null;
}

/** Jackson–Pollock 7 pontos: equações de densidade (1978/1980) e Siri.
 * Bíceps e panturrilha não fazem parte da equação. Limites etários da amostra e
 * trecho monotônico são requisitos mínimos, não garantia de adequação clínica.
 * @param {string} protocolo @param {number|null} idade @param {Record<string,number>} m
 */
function estimarJP7(protocolo,idade,m) {
  const masculino=protocolo==='jp7-m-v1';
  if ((!masculino&&protocolo!=='jp7-f-v1') || idade===null || !Number.isInteger(idade) || idade<18 || idade>(masculino?61:55)) return null;
  if (DOBRAS7.some(k=>!Number.isFinite(m[k])||m[k]<0.1||m[k]>100)) return null;
  const soma=somarConjunto(DOBRAS7,m);
  if (soma===null || soma >= (masculino?0.00043499/(2*0.00000055):0.00046971/(2*0.00000056))) return null;
  const d=masculino?1.112-0.00043499*soma+0.00000055*soma**2-0.00028826*idade:1.097-0.00046971*soma+0.00000056*soma**2-0.00012828*idade;
  return siri(d);
}

/** Seleção explícita de equação; as versões antigas conservam seus coeficientes.
 * @param {string} protocolo @param {number|null} idade @param {Record<string,number>} m
 */
function estimarGordura(protocolo,idade,m) {
  return protocolo.startsWith('jp7-')?estimarJP7(protocolo,idade,m):estimarJP3(protocolo,idade,m);
}

/** Proporções das espessuras dos nove pontos (não gordura regional).
 * Conjunto v1: braços (bíceps/tríceps), pernas (coxa/panturrilha), tronco (cinco pontos).
 * @param {Record<string,number>} m
 */
function distribuicaoDobras(m) {
  const total=somarConjunto(DOBRAS,m);
  if(total===null)return null;
  return {mmss:100*(m.biceps+m.triceps)/total,mmii:100*(m.coxa+m.panturrilha)/total,tronco:100*(m.peitoral+m.axilar+m.subescapular+m.abdominal+m.suprailiaca)/total};
}

/** Resultados derivados sempre do próprio registro, sem misturar métodos.
 * @param {Entrada} e
 */
function calcular(e) {
  const m=e.medidas, ant=e.metodo==='antropometria';
  const gordura=ant?estimarGordura(e.protocolo,e.idade,m):m.gordura??null;
  const massasDerivadas=massas(m.peso,gordura);
  return {imc:imc(m.peso,m.estatura),rcq:ant?rcq(m.cintura,m.quadril):null,gordura,massaGorda:massasDerivadas?.gordura??null,massaLivre:massasDerivadas?.livreDeGordura??null,soma7:ant?somarConjunto(DOBRAS7,m):null,soma9:ant?somarConjunto(DOBRAS,m):null,soma15Perimetros:ant?somarConjunto(CIRC,m):null,distribuicao9:ant?distribuicaoDobras(m):null};
}

/** Verifica registros imutáveis recuperados do cofre, inclusive vínculos e duplicatas.
 * @param {unknown} entrada @param {ReadonlySet<string>} ativos @param {string} hoje @param {boolean} [ensaioAmpliado] @returns {Avaliacao[]}
 */
function validarAvaliacoes(entrada, ativos, hoje, ensaioAmpliado = false) {
  // O limite legado permanece; somente o repositório segmentado isolado usa a faixa ampliada.
  if (!Array.isArray(entrada) || entrada.length > (ensaioAmpliado === true ? 100000 : 50000)) throw new Error('AVALIACOES_INVALIDAS');
  /** @type {Map<string,Avaliacao>} */ const vistos = new Map();
  const superados = new Set();
  return Array.from(entrada, item => {
    const r = camposProprios(item);
    if (!r || !idValido(r.id) || !idValido(r.avaliadoId) || vistos.has(r.id) || !ativos.has(r.avaliadoId)) throw new Error('VINCULO_AVALIACAO');
    const {id, avaliadoId, auditoria, ...dados} = r;
    const e = normalizar(dados, hoje);
    if (!e) throw new Error('AVALIACAO_INVALIDA');
    /** @type {Avaliacao} */ const registro = {...e,id,avaliadoId};
    if (Object.hasOwn(r,'auditoria')) {
      const a = camposProprios(auditoria);
      if (!a || Object.keys(a).length !== 4 || (a.acao !== 'correcao' && a.acao !== 'anulacao') || !idValido(a.anteriorId) || typeof a.dataRegistro !== 'string' || !formatarData(a.dataRegistro) || a.dataRegistro > hoje) throw new Error('AUDITORIA_INVALIDA');
      const motivo = normalizarMotivo(a.motivo), anterior = vistos.get(a.anteriorId);
      if (!motivo || !anterior || superados.has(a.anteriorId) || anterior.avaliadoId !== avaliadoId || anterior.metodo !== e.metodo || anterior.auditoria?.acao === 'anulacao' || a.dataRegistro < (anterior.auditoria?.dataRegistro || anterior.data) || a.dataRegistro < e.data) throw new Error('AUDITORIA_INVALIDA');
      if (a.acao === 'anulacao') {
        const {id: _id, avaliadoId: _aluno, auditoria: _auditoria, ...original} = anterior;
        if (JSON.stringify(e) !== JSON.stringify(original)) throw new Error('AUDITORIA_INVALIDA');
      }
      registro.auditoria = {acao:a.acao,anteriorId:a.anteriorId,motivo,dataRegistro:a.dataRegistro};
      superados.add(a.anteriorId);
    }
    vistos.set(id,registro);
    return registro;
  });
}
module.exports = { normalizar, calcular, estimarJP3, estimarJP7, validarAvaliacoes, DOBRAS7, DOBRAS, CIRC, CAMPOS_BIA, idadeCivil, idadeCompativel, idsSuperados, normalizarMotivo, copiarAvaliacao, avaliacoesVigentes };
