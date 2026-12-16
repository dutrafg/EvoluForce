// Mede validação, cifragem e leitura de snapshots de sessões sintéticas.
'use strict';

const {randomUUID, webcrypto} = require('node:crypto');
const {performance} = require('node:perf_hooks');
const {criarCadastro} = require('../src/avaliados/cadastro.cjs');
const {validarCadastro} = require('../src/avaliados/estado.cjs');
const {abrirSessao} = require('../src/avaliados/cofre.cjs');

async function medir() {
  const hoje = () => '2026-12-15';
  const base = criarCadastro(webcrypto, hoje);
  const aluno = base.incluir({nome:'Aluno de ensaio', nascimento:'1990-01-01',
    objetivo:'', atividade:'', dor:'', restricoes:'', medicamentos:'', observacoes:''});
  const snapshot = base.snapshot();
  const cofre = await abrirSessao(webcrypto, 'senha-de-estresse-ficticia-0', hoje);
  const resultados = [];
  try {
    for (const quantidade of [100, 1000, 10000, 50000]) {
      const inicio = performance.now();
      const memoria = process.memoryUsage().heapUsed;
      const entrada = {...snapshot, formato:4, sessoes: Array.from({length:quantidade}, () => ({
        id:randomUUID(), avaliadoId:aluno.id, revisao:1, criadaEm:hoje(), alteradaEm:hoje(), data:hoje(),
        estado:'rascunho', campos:{peso:'80',gordura:'25',objetivo:'Ensaio fictício'}, avaliacoes:[],
      }))};
      const validada = validarCadastro(entrada, hoje());
      const validacaoMs = performance.now() - inicio;
      const bytes = Buffer.byteLength(JSON.stringify(validada));
      const resultado = {quantidade, bytes, validacaoMs, heapDeltaBytes:process.memoryUsage().heapUsed-memoria};
      try {
        const antesCifra = performance.now();
        const envelope = await cofre.cifrar(validada, 1);
        const cifraMs = performance.now() - antesCifra;
        const antesLeitura = performance.now();
        const lido = await cofre.abrir(envelope);
        if (lido.sessoes?.length !== quantidade) throw Error('CONTAGEM_DIVERGENTE');
        resultados.push({...resultado, status:'PASS', cifraMs, leituraMs:performance.now()-antesLeitura});
      } catch (erro) {
        resultados.push({...resultado, status:erro.message === 'LIMITE_COFRE' ? 'BLOCKED' : 'FAIL', codigo:erro.message});
      }
    }
  } finally { cofre.bloquear(); }
  console.log(JSON.stringify({escopo:'Node Web Crypto, um avaliado fictício e múltiplos rascunhos. Sem IndexedDB.',resultados},null,2));
}

medir().catch(erro => { console.error(erro.message); process.exitCode = 1; });
