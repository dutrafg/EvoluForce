'use strict';

const { POLITICA, codificar, decodificar, normalizarEnvelope, senhaValida, dadosAutenticados } = require('../../seguranca/envelope.cjs');
/** @returns {import('../../seguranca/envelope.cjs').Envelope} */
const modelo = () => ({ formato: 1, cofreId: '12345678-1234-4123-8123-123456789012', revisao: 1, iteracoes: 600000, sal: codificar(new Uint8Array(16)), iv: codificar(new Uint8Array(12)), cifra: codificar(new Uint8Array(16)) });
module.exports = [
  ['CRP01', 'Política criptográfica versionada e imutável', () => Object.isFrozen(POLITICA) && POLITICA.iteracoes === 600000 && POLITICA.ivBytes === 12],
  ['CRP02', 'Envelope sintético estruturalmente válido', () => !!normalizarEnvelope(modelo())],
  ['CRP03', 'Formato desconhecido rejeitado', () => !normalizarEnvelope({ ...modelo(), formato: 2 })],
  ['CRP04', 'Custo externo de derivação rejeitado', () => !normalizarEnvelope({ ...modelo(), iteracoes: 1 })],
  ['CRP05', 'Sal de tamanho inválido rejeitado', () => !normalizarEnvelope({ ...modelo(), sal: 'AAAA' })],
  ['CRP06', 'IV de tamanho inválido rejeitado', () => !normalizarEnvelope({ ...modelo(), iv: 'AAAA' })],
  ['CRP07', 'Cifra sem tag mínima rejeitada', () => !normalizarEnvelope({ ...modelo(), cifra: 'AAAA' })],
  ['CRP08', 'Campos extras e segredos rejeitados', () => !normalizarEnvelope({ ...modelo(), senha: 'teste' })],
  ['CRP09', 'Getter rejeitado sem execução', () => { let n = 0; const m = { ...modelo(), get cifra() { n++; return ''; } }; return !normalizarEnvelope(m) && n === 0; }],
  ['CRP10', 'Base64 não canônico rejeitado', () => decodificar('AB==', 1, 1) === null],
  ['CRP11', 'Senha curta e espaços isolados rejeitados', () => !senhaValida('curta') && !senhaValida(' '.repeat(12)) && senhaValida('ensaio-sintetico-123')],
  ['CRP12', 'Dados autenticados vinculam a revisão', () => String(dadosAutenticados(modelo())) !== String(dadosAutenticados({ ...modelo(), revisao: 2 }))],
  ['CRP13', 'UUID de cofre inválido rejeitado', () => !normalizarEnvelope({ ...modelo(), cofreId: 'invalido' })],
  ['CRP14', 'Revisão insegura rejeitada', () => !normalizarEnvelope({ ...modelo(), revisao: Number.MAX_SAFE_INTEGER + 1 })],
];
